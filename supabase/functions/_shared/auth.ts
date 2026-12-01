import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

/**
 * Caller verification shared by every edge function.
 *
 * The functions run with the service role key, which bypasses row level
 * security, so each one has to establish who is calling before it does
 * anything. `verify_jwt` in config.toml is not relied on: it does not cover
 * role checks, and it rejects the service-to-service calls made by
 * `orchestrate-analysis` when the project uses non-JWT secret keys.
 */

export interface Caller {
  /** Null for service-to-service calls made with the service role key. */
  userId: string | null;
  isInternal: boolean;
  isAdmin: boolean;
}

interface RequireOptions {
  /** Reject callers that do not hold the `admin` role. */
  admin?: boolean;
}

type Headers = Record<string, string>;

function deny(status: number, error: string, corsHeaders: Headers): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function sameSecret(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Returns the verified caller, or a ready-to-send 401/403 response.
 *
 *   const caller = await requireUser(req, corsHeaders);
 *   if (caller instanceof Response) return caller;
 */
export async function requireUser(
  req: Request,
  corsHeaders: Headers,
  options: RequireOptions = {},
): Promise<Caller | Response> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("requireUser: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not configured");
    return deny(500, "Server is not configured", corsHeaders);
  }

  const header = req.headers.get("Authorization") ?? "";
  const token = header.replace(/^Bearer\s+/i, "").trim();
  if (!token) return deny(401, "Authentication required", corsHeaders);

  // Calls from another edge function carry the service role key itself.
  if (sameSecret(token, serviceRoleKey)) {
    return { userId: null, isInternal: true, isAdmin: true };
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return deny(401, "Invalid or expired session", corsHeaders);

  const { data: role, error: roleError } = await admin
    .from("user_roles")
    .select("role")
    .eq("user_id", data.user.id)
    .eq("role", "admin")
    .maybeSingle();

  if (roleError) {
    console.error("requireUser: role lookup failed", roleError.message);
    return deny(500, "Could not verify permissions", corsHeaders);
  }

  const isAdmin = !!role;
  if (options.admin && !isAdmin) return deny(403, "Admin access required", corsHeaders);

  return { userId: data.user.id, isInternal: false, isAdmin };
}
