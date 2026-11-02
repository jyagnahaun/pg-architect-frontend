// Server-only helpers for the visual query builder. Imported dynamically from route handlers.
import type pg from "pg";
import { z } from "zod";
import type { CatalogMeta, TableMeta } from "./definition";

export const ConnSchema = z.object({ connectionString: z.string().min(1).max(4096) });

export function json(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export function friendlyDbError(err: unknown): string {
  const e = err as { message?: string; code?: string; detail?: string; hint?: string };
  const map: Record<string, string> = {
    "57014": "The query took too long and was stopped (15s limit). Add filters or reduce joined tables.",
    "42501": "Your database user is not allowed to read one of these tables.",
    "25006": "Only read-only queries are allowed.",
    "28P01": "Database authentication failed. Re-enter the password on the Connections page.",
    "22P02": "A filter value doesn't match the column type.",
    "42883": "A filter or join compares values of incompatible types.",
  };
  const base = (e.code && map[e.code]) || e.message || String(err);
  return [base, e.detail, e.hint].filter(Boolean).join(" — ");
}

/** Opens a client and runs `fn` inside a READ ONLY transaction that is always rolled back. */
export async function withReadOnly<T>(connectionString: string, fn: (c: pg.Client) => Promise<T>): Promise<T> {
  const { withClient } = await import("@/lib/pg-pool.server");
  return withClient(
    connectionString,
    async (client) => {
      await client.query("BEGIN READ ONLY");
      try {
        await client.query("SET LOCAL statement_timeout = '15000'");
        await client.query("SET LOCAL idle_in_transaction_session_timeout = '20000'");
        return await fn(client);
      } finally {
        await client.query("ROLLBACK").catch(() => undefined);
      }
    },
    20000,
  );
}

const EXCLUDED = `('pg_catalog','information_schema','pg_toast')`;

/** Reads tables/columns/PK/FK that the connected role may SELECT. */
export async function loadCatalog(client: pg.Client): Promise<CatalogMeta> {
  const tables = await client.query<{ oid: number; schema: string; name: string; relkind: string }>(
    `SELECT c.oid::int AS oid, n.nspname AS schema, c.relname AS name, c.relkind::text AS relkind
       FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE c.relkind IN ('r','v','m','p','f')
        AND n.nspname NOT IN ${EXCLUDED} AND n.nspname NOT LIKE 'pg\\_%'
        AND has_schema_privilege(n.oid, 'USAGE')
        AND has_table_privilege(c.oid, 'SELECT')
      ORDER BY n.nspname, c.relname
      LIMIT 2000`,
  );
  if (tables.rows.length === 0) return { tables: [] };
  const oids = tables.rows.map((r) => r.oid);
  const cols = await client.query<{ oid: number; name: string; type: string; notnull: boolean }>(
    `SELECT a.attrelid::int AS oid, a.attname AS name, format_type(a.atttypid, a.atttypmod) AS type, a.attnotnull AS notnull
       FROM pg_attribute a
      WHERE a.attrelid = ANY($1::oid[]) AND a.attnum > 0 AND NOT a.attisdropped
        AND has_column_privilege(a.attrelid, a.attnum, 'SELECT')
      ORDER BY a.attrelid, a.attnum`,
    [oids],
  );
  const pks = await client.query<{ oid: number; name: string }>(
    `SELECT con.conrelid::int AS oid, a.attname AS name
       FROM pg_constraint con
       JOIN LATERAL unnest(con.conkey) k(attnum) ON true
       JOIN pg_attribute a ON a.attrelid = con.conrelid AND a.attnum = k.attnum
      WHERE con.contype = 'p' AND con.conrelid = ANY($1::oid[])`,
    [oids],
  );
  const fks = await client.query<{ oid: number; col: string; fschema: string; ftable: string; fcol: string }>(
    `SELECT con.conrelid::int AS oid, a.attname AS col, fn.nspname AS fschema, fc.relname AS ftable, fa.attname AS fcol
       FROM pg_constraint con
       JOIN LATERAL unnest(con.conkey, con.confkey) AS k(attnum, fattnum) ON true
       JOIN pg_attribute a ON a.attrelid = con.conrelid AND a.attnum = k.attnum
       JOIN pg_class fc ON fc.oid = con.confrelid
       JOIN pg_namespace fn ON fn.oid = fc.relnamespace
       JOIN pg_attribute fa ON fa.attrelid = con.confrelid AND fa.attnum = k.fattnum
      WHERE con.contype = 'f' AND con.conrelid = ANY($1::oid[])`,
    [oids],
  );
  const pkSet = new Set(pks.rows.map((r) => `${r.oid}.${r.name}`));
  const fkMap = new Map(fks.rows.map((r) => [`${r.oid}.${r.col}`, { schema: r.fschema, table: r.ftable, column: r.fcol }]));
  const byOid = new Map<number, TableMeta>();
  for (const t of tables.rows) {
    byOid.set(t.oid, { schema: t.schema, name: t.name, kind: t.relkind === "v" || t.relkind === "m" ? "view" : "table", columns: [] });
  }
  for (const c of cols.rows) {
    byOid.get(c.oid)?.columns.push({
      name: c.name,
      dataType: c.type,
      nullable: !c.notnull,
      isPk: pkSet.has(`${c.oid}.${c.name}`),
      fk: fkMap.get(`${c.oid}.${c.name}`) ?? null,
    });
  }
  return { tables: Array.from(byOid.values()).filter((t) => t.columns.length > 0) };
}

// ---------------- Caller identity ----------------

function b64urlToBytes(s: string): Uint8Array<ArrayBuffer> {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "="));
  return Uint8Array.from(b, (ch) => ch.charCodeAt(0));
}

async function verifyHs256(token: string, secret: string): Promise<Record<string, unknown> | null> {
  const [h, p, s] = token.split(".");
  if (!h || !p || !s) return null;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("HMAC", key, b64urlToBytes(s), new TextEncoder().encode(`${h}.${p}`));
  if (!ok) return null;
  const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(p))) as Record<string, unknown>;
  if (typeof payload.exp === "number" && payload.exp * 1000 < Date.now()) return null;
  return payload;
}

export class AuthError extends Error {}

/**
 * Resolves the signed-in user from the same bearer token the app's auth API issues.
 * Verifies locally with JWT_SECRET when set, otherwise asks the auth API (`/auth/me`).
 */
export async function requireUser(request: Request): Promise<{ userId: string }> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) throw new AuthError("Please sign in to use saved queries.");
  const secret = process.env["JWT_SECRET"];
  if (secret) {
    const payload = await verifyHs256(token, secret).catch(() => null);
    const id = payload && (payload.sub ?? payload.id ?? payload.userId ?? payload.user_id);
    if (!id) throw new AuthError("Your session is invalid or expired. Please sign in again.");
    return { userId: String(id) };
  }
  const api = process.env["API_URL"] ?? process.env["VITE_API_URL"];
  if (!api) throw new AuthError("Saved queries need the server to verify sign-ins (JWT_SECRET or API_URL is not configured).");
  const res = await fetch(`${api.replace(/\/$/, "")}/auth/me`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
  if (!res || !res.ok) throw new AuthError("Your session is invalid or expired. Please sign in again.");
  const body = (await res.json().catch(() => null)) as { data?: { id?: string }; id?: string } | null;
  const id = body?.data?.id ?? body?.id;
  if (!id) throw new AuthError("Could not identify the signed-in user.");
  return { userId: String(id) };
}

// ---------------- Saved query storage ----------------

const DDL = `
CREATE SCHEMA IF NOT EXISTS schemapilot;
CREATE TABLE IF NOT EXISTS schemapilot.saved_queries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  description text NOT NULL DEFAULT '',
  connection_key text NOT NULL DEFAULT '',
  definition jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS saved_queries_user_name_uq ON schemapilot.saved_queries (user_id, lower(name));
CREATE INDEX IF NOT EXISTS saved_queries_user_idx ON schemapilot.saved_queries (user_id, updated_at DESC);`;

/**
 * Saved queries live in the app database (AUTH_DATABASE_URL / DATABASE_URL) when configured,
 * otherwise in a `schemapilot` schema of the connected database.
 */
export async function withSavedStore<T>(fallbackConn: string, fn: (c: pg.Client) => Promise<T>): Promise<T> {
  const cs = process.env["AUTH_DATABASE_URL"] ?? process.env["DATABASE_URL"] ?? fallbackConn;
  const { withClient } = await import("@/lib/pg-pool.server");
  return withClient(cs, async (client) => {
    await client.query(DDL);
    return fn(client);
  });
}
