// src/lib/core/connectors/postgres.server.ts
import { withClient } from "@/lib/pg-pool.server";
import { extractSchema } from "@/lib/schema-extractor";
import type { DbIndex, DbSchema } from "@/types/database.types";
import {
  assertReadOnlySql,
  type ConnectorMode,
  type DbConnector,
  type ExplainResult,
  type QueryStat,
  type TableStats,
} from "./types";

export function createPostgresConnector(opts: {
  connectionString: string;
  mode?: ConnectorMode;
}): DbConnector {
  const mode = opts.mode ?? "readonly";
  const cs = opts.connectionString;

  return {
    engine: "postgresql",
    mode,

    async getSchema(): Promise<DbSchema> {
      return withClient(cs, (client) => extractSchema(client));
    },

    async explain(sql: string): Promise<ExplainResult> {
      assertReadOnlySql(sql);
      return withClient(cs, async (client) => {
        await client.query("BEGIN READ ONLY");
        try {
          const { rows } = await client.query(`EXPLAIN (FORMAT JSON) ${sql}`);
          const plan = rows[0]?.["QUERY PLAN"]?.[0];
          const planText = (await client.query(`EXPLAIN ${sql}`)).rows
            .map((r: Record<string, string>) => r["QUERY PLAN"])
            .join("\n");
          return {
            raw: plan,
            planText,
            estimatedCost: plan?.Plan?.["Total Cost"],
            estimatedRows: plan?.Plan?.["Plan Rows"],
          };
        } finally {
          await client.query("ROLLBACK");
        }
      });
    },

    async executeReadOnly<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]> {
      assertReadOnlySql(sql);
      return withClient(cs, async (client) => {
        await client.query("BEGIN READ ONLY");
        try {
          const { rows } = await client.query(sql, params);
          return rows as T[];
        } finally {
          await client.query("ROLLBACK");
        }
      });
    },

    async listIndexes(table: string, schema = "public"): Promise<DbIndex[]> {
      const full = await this.getSchema();
      return full.tables.find((t) => t.schema === schema && t.name === table)?.indexes ?? [];
    },

    async getStats(table?: string): Promise<TableStats[]> {
      const sql = `
        SELECT n.nspname AS schema, c.relname AS name,
               c.reltuples::bigint AS row_estimate,
               pg_total_relation_size(c.oid) AS total_bytes,
               pg_indexes_size(c.oid) AS index_bytes
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE c.relkind = 'r'
          AND n.nspname NOT IN ('pg_catalog','information_schema')
          ${table ? "AND c.relname = $1" : ""}
        ORDER BY total_bytes DESC NULLS LAST
        LIMIT 500
      `;
      return withClient(cs, async (client) => {
        const { rows } = await client.query(sql, table ? [table] : []);
        return rows.map((r) => ({
          schema: r.schema,
          name: r.name,
          rowEstimate: r.row_estimate == null ? null : Number(r.row_estimate),
          totalBytes: r.total_bytes == null ? null : Number(r.total_bytes),
          indexBytes: r.index_bytes == null ? null : Number(r.index_bytes),
        }));
      });
    },

    async getQueryStats(limit = 50): Promise<QueryStat[]> {
      const sql = `
        SELECT query, calls, total_exec_time AS total_ms,
               mean_exec_time AS mean_ms, rows
        FROM pg_stat_statements
        ORDER BY total_exec_time DESC
        LIMIT $1
      `;
      try {
        return await withClient(cs, async (client) => {
          const { rows } = await client.query(sql, [limit]);
          return rows.map((r) => ({
            query: r.query,
            calls: Number(r.calls),
            totalTimeMs: Number(r.total_ms),
            meanTimeMs: Number(r.mean_ms),
            rows: Number(r.rows),
          }));
        });
      } catch {
        // pg_stat_statements not installed
        return [];
      }
    },
  };
}
