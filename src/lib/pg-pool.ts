// src/lib/pg-pool.ts
// User-supplied connection strings are short-lived: we create a fresh Client
// per request instead of pooling. A real "pool" singleton across arbitrary
// foreign databases would leak connections and credentials.
import pg from "pg";

export interface ConnectionInput {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  sslMode: "require" | "disable" | "prefer";
}

export function buildConnectionString(input: ConnectionInput): string {
  const enc = encodeURIComponent;
  return `postgres://${enc(input.username)}:${enc(input.password)}@${input.host}:${input.port}/${enc(
    input.database,
  )}?sslmode=${input.sslMode}`;
}

export interface PgClientOptions {
  connectionString: string;
  statementTimeoutMs?: number;
}

export async function createPgClient(opts: PgClientOptions): Promise<pg.Client> {
  const useSsl = /sslmode=require/i.test(opts.connectionString);
  const client = new pg.Client({
    connectionString: opts.connectionString,
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
    statement_timeout: opts.statementTimeoutMs ?? 15000,
  });
  await client.connect();
  return client;
}

export async function withClient<T>(
  connectionString: string,
  fn: (client: pg.Client) => Promise<T>,
  timeoutMs = 15000,
): Promise<T> {
  let client: pg.Client | null = null;
  try {
    client = await createPgClient({ connectionString, statementTimeoutMs: timeoutMs });
    return await fn(client);
  } finally {
    if (client) {
      try {
        await client.end();
      } catch {
        // ignore end errors
      }
    }
  }
}
