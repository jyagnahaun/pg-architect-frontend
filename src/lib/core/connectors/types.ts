// src/lib/core/connectors/types.ts
// Shared connector interface. Every Phase 1+ feature talks to this — never to a driver directly.
import type { DbSchema, DbIndex } from "@/types/database.types";
import type { DbEngineId } from "@/lib/db-engines";

export type ConnectorMode = "readonly" | "elevated";

export interface ExplainResult {
  raw: unknown;
  planText: string;
  estimatedCost?: number;
  estimatedRows?: number;
}

export interface TableStats {
  schema: string;
  name: string;
  rowEstimate: number | null;
  totalBytes: number | null;
  indexBytes: number | null;
}

export interface QueryStat {
  query: string;
  calls: number;
  totalTimeMs: number;
  meanTimeMs: number;
  rows: number;
}

export interface DbConnector {
  engine: DbEngineId;
  mode: ConnectorMode;
  getSchema(): Promise<DbSchema>;
  /** Read-only. EXPLAIN <sql> against the live DB. Never executes mutations. */
  explain(sql: string): Promise<ExplainResult>;
  /**
   * Read-only execute. Wraps in a READ ONLY transaction and rejects any DDL/DML
   * regardless of credential. The only query primitive in Phases 1-4.
   */
  executeReadOnly<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  listIndexes(table: string, schema?: string): Promise<DbIndex[]>;
  getStats(table?: string): Promise<TableStats[]>;
  /** pg_stat_statements or engine equivalent. Optional — connectors may return []. */
  getQueryStats?(limit?: number): Promise<QueryStat[]>;
}

export class NotImplementedConnectorError extends Error {
  constructor(engine: DbEngineId) {
    super(`Connector for engine "${engine}" is not implemented yet. Phase 1 ships Postgres only.`);
    this.name = "NotImplementedConnectorError";
  }
}

const READ_ONLY_FORBIDDEN = /\b(INSERT|UPDATE|DELETE|ALTER|DROP|CREATE|TRUNCATE|GRANT|REVOKE|COPY|VACUUM|REINDEX|CLUSTER|REFRESH|MERGE|CALL|DO|LOCK)\b/i;

/** Guard used by every adapter's executeReadOnly to block mutations. */
export function assertReadOnlySql(sql: string): void {
  const stripped = sql.replace(/--[^\n]*\n/g, " ").replace(/\/\*[\s\S]*?\*\//g, " ");
  if (READ_ONLY_FORBIDDEN.test(stripped)) {
    throw new Error("executeReadOnly: statement contains a forbidden DDL/DML keyword. Only SELECT / WITH / EXPLAIN / SHOW are allowed.");
  }
}
