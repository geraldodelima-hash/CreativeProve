// Every edge function must reject callers that are not signed in before it
// runs any of its own logic. Run with `npm run test:functions`.
import assert from "node:assert/strict";
import { resetDb } from "./stubs/supabase.ts";

const FUNCTIONS_DIR = new URL("../", import.meta.url);
const ADMIN_ONLY = new Set(["analyze-target", "batch-analyze-targets", "generate-checklist-criteria"]);
// These verify the caller themselves (admin check, ownership) or run before login.
const OWN_CHECKS = new Set(["create-user", "delete-user", "delete-creative", "resolve-username"]);

Deno.env.set("SUPABASE_URL", "http://localhost:1");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");

const names = [...Deno.readDirSync(FUNCTIONS_DIR)]
  .filter((e) => e.isDirectory && !e.name.startsWith("_"))
  .map((e) => e.name)
  .sort();

async function call(handler: (req: Request) => Promise<Response>, token?: string, body: unknown = {}, method = "POST") {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await handler(new Request("http://test/fn", { method, headers, body: method === "POST" ? JSON.stringify(body) : undefined }));
  await response.body?.cancel();
  return response.status;
}

type Handler = (req: Request) => Promise<Response>;
const handlers = new Map<string, Handler>();

// A module registers its handler once, when first imported.
async function load(name: string): Promise<Handler> {
  if (!handlers.has(name)) {
    (globalThis as any).__handler = undefined;
    await import(new URL(`${name}/index.ts`, FUNCTIONS_DIR).href);
    const handler = (globalThis as any).__handler;
    assert.ok(handler, `${name} did not register a handler`);
    handlers.set(name, handler);
  }
  return handlers.get(name)!;
}

const passedGuard = (status: number) => status !== 401 && status !== 403;

Deno.test("no edge function is left without a caller check", () => {
  for (const name of names) {
    if (OWN_CHECKS.has(name)) continue;
    const source = Deno.readTextFileSync(new URL(`${name}/index.ts`, FUNCTIONS_DIR));
    assert.match(source, /await requireUser\(req, corsHeaders/, `${name} does not call requireUser`);
  }
});

for (const name of names.filter((n) => !OWN_CHECKS.has(n))) {
  Deno.test({
    name: `${name} rejects anonymous callers`,
    // Functions that pass the guard start work the stubbed network cuts short.
    sanitizeOps: false,
    sanitizeResources: false,
    fn: async () => {
      resetDb();
      const realFetch = globalThis.fetch;
      globalThis.fetch = async () => new Response("{}", { status: 599 });
      const log = console.log, warn = console.warn, error = console.error;
      console.log = console.warn = console.error = () => {};
      try {
        const handler = await load(name);
        assert.equal(await call(handler, undefined, {}, "OPTIONS"), 200, "CORS preflight");
        assert.equal(await call(handler), 401, "no Authorization header");
        assert.equal(await call(handler, "publishable-key"), 401, "publishable key is not a session");
        assert.equal(await call(handler, "expired-token"), 401, "unknown token");
        const asUser = await call(handler, "user-token");
        if (ADMIN_ONLY.has(name)) assert.equal(asUser, 403, "non-admin user");
        else assert.ok(passedGuard(asUser), `signed-in user got ${asUser}`);
        assert.ok(passedGuard(await call(handler, "admin-token")), "admin");
        assert.ok(passedGuard(await call(handler, "service-key")), "service-to-service call");
      } finally {
        globalThis.fetch = realFetch;
        console.log = log; console.warn = warn; console.error = error;
      }
    },
  });
}

for (const name of ["analyze-eye-tracking", "dynamic-resonance"]) {
  Deno.test({
    name: `${name} keeps prompt test mode for admins`,
    sanitizeOps: false,
    sanitizeResources: false,
    fn: async () => {
      resetDb();
      Deno.env.set("LOVABLE_API_KEY", "test");
      const realFetch = globalThis.fetch;
      globalThis.fetch = async () => new Response("{}", { status: 599 });
      const log = console.log, warn = console.warn, error = console.error;
      console.log = console.warn = console.error = () => {};
      try {
        const handler = await load(name);
        const body = { testMode: true, systemPrompt: "p", imageBase64: "aGk=" };
        assert.equal(await call(handler, "user-token", body), 403);
        assert.ok(passedGuard(await call(handler, "admin-token", body)));
      } finally {
        globalThis.fetch = realFetch;
        console.log = log; console.warn = warn; console.error = error;
        Deno.env.delete("LOVABLE_API_KEY");
      }
    },
  });
}
