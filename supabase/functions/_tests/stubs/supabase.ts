// Test stub of supabase-js: an in-memory stand-in with just the surface the
// edge functions use. Tests read and seed it through `globalThis.__db`.
export interface FakeDb {
  users: Record<string, string>; // token -> user id
  admins: Set<string>;
  rows: Record<string, any>; // table -> row returned by single()/maybeSingle()
  writes: Array<{ table: string; op: string; payload: any }>;
}

export function resetDb(): FakeDb {
  const db: FakeDb = {
    users: { "user-token": "u-user", "admin-token": "u-admin" },
    admins: new Set(["u-admin"]),
    rows: {},
    writes: [],
  };
  (globalThis as any).__db = db;
  return db;
}

const db = (): FakeDb => (globalThis as any).__db ?? resetDb();

function query(table: string) {
  const q: any = { filters: {} as Record<string, unknown>, written: null as any };
  for (const m of ["select", "order", "limit", "in", "neq", "gte", "lte", "not", "is", "range"]) q[m] = () => q;
  for (const op of ["insert", "update", "upsert", "delete"]) {
    q[op] = (payload?: unknown) => {
      db().writes.push({ table, op, payload });
      q.written = Array.isArray(payload) ? payload[0] : payload;
      return q;
    };
  }
  q.eq = (column: string, value: unknown) => { q.filters[column] = value; return q; };
  const one = () => {
    if (table === "user_roles") {
      return { data: db().admins.has(q.filters.user_id as string) ? { role: "admin" } : null, error: null };
    }
    if (q.written) return { data: { id: `${table}-id`, ...q.written }, error: null };
    return { data: db().rows[table] ?? null, error: null };
  };
  q.single = async () => one();
  q.maybeSingle = async () => one();
  q.then = (resolve: (v: unknown) => void) => resolve({ data: [], error: null });
  return q;
}

export function createClient(_url: string, _key: string, _options?: unknown) {
  return {
    auth: {
      getUser: async (token?: string) => {
        const id = token ? db().users[token] : undefined;
        return id ? { data: { user: { id } }, error: null } : { data: { user: null }, error: { message: "invalid token" } };
      },
    },
    from: (table: string) => query(table),
    functions: { invoke: async () => ({ data: null, error: null }) },
    rpc: async () => ({ data: null, error: null }),
    storage: { from: () => ({ remove: async () => ({ error: null }) }) },
  } as any;
}
