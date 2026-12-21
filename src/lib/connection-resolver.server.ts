// Server-only helper to resolve saved connection credentials from pg-architect-backend
// without ever sending decrypted DB passwords to the browser.
import process from "node:process";
import { buildConnectionString, type ConnectionInput } from "@/lib/pg-pool.server";

export interface ResolvedConnection extends ConnectionInput {
  id: string;
  engine: string;
}

function getApiBase(): string {
  const raw = process.env["API_URL"] ?? process.env["VITE_API_URL"] ?? "http://localhost:3001/api";
  return raw.replace(/\/$/, "");
}

export async function resolveConnection(
  connectionId: string,
  request: Request,
): Promise<ResolvedConnection> {
  const authHeader = request.headers.get("authorization") ?? "";
  if (!authHeader.startsWith("Bearer ") || !authHeader.slice(7).trim()) {
    throw new Error("Please sign in again to inspect saved database connections.");
  }

  const headers: Record<string, string> = {
    Authorization: authHeader,
  };
  const internalSecret = process.env["INTERNAL_SERVICE_SECRET"];
  if (internalSecret) {
    headers["x-internal-secret"] = internalSecret;
  }

  const url = `${getApiBase()}/internal/connections/${encodeURIComponent(connectionId)}`;
  let res: Response;
  try {
    res = await fetch(url, { headers });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Could not reach API server (${getApiBase()}) to resolve saved connection: ${msg}`);
  }

  const body = (await res.json().catch(() => null)) as
    | { success?: boolean; data?: ResolvedConnection; error?: string }
    | null;

  if (!res.ok || !body?.success || !body.data) {
    throw new Error(body?.error || `Failed to load saved connection (${res.status}).`);
  }

  const conn = body.data;
  const engine = String(conn.engine || "postgresql").toLowerCase();
  if (engine !== "postgresql" && engine !== "postgres") {
    throw new Error(`Database Comparison supports PostgreSQL only (got "${conn.engine}").`);
  }
  if (!conn.host || !conn.database || !conn.username) {
    throw new Error(`Connection "${conn.database || connectionId}" is missing host, database, or username.`);
  }
  if (!conn.password) {
    throw new Error(
      `No readable password stored for "${conn.database}". Re-enter and save its password on the Connections page.`,
    );
  }

  return {
    ...conn,
    engine,
    port: Number(conn.port) || 5432,
    sslMode: conn.sslMode === "require" || conn.sslMode === "prefer" ? conn.sslMode : "disable",
  };
}

export async function resolveConnectionString(
  connectionId: string,
  request: Request,
): Promise<{ connectionString: string; connection: ResolvedConnection }> {
  const connection = await resolveConnection(connectionId, request);
  return {
    connectionString: buildConnectionString(connection),
    connection,
  };
}
