// src/lib/core/agent/tools.server.ts
// AI SDK tool definitions exposed by the orchestrator.
// Each tool is a thin wrapper around the core/* modules and the existing schema store.
import { tool } from "ai";
import { z } from "zod";
import type { DbConnector } from "@/lib/core/connectors/types";
import type { DbSchema } from "@/types/database.types";
import { diffSchemas, type SchemaDiff } from "@/lib/core/snapshots/diff";
import { detectConventions } from "@/lib/convention-detector";
import { searchCodebase, summarizeImpact, type RepoFile } from "@/lib/core/code-scan";

export interface AgentContext {
  connector: DbConnector;
  schema?: DbSchema;
  repoFiles?: RepoFile[];
  snapshots?: { id: string; takenAt: string; schema: DbSchema }[];
  commitLog?: Array<{ sha: string; message: string; date: string; files: string[] }>;
}

export function buildAgentTools(ctx: AgentContext) {
  return {
    get_schema: tool({
      description: "Return the current schema (tables, columns, indexes, constraints, RLS).",
      inputSchema: z.object({}),
      execute: async () => ctx.schema ?? (await ctx.connector.getSchema()),
    }),

    get_snapshot_diff: tool({
      description: "Diff two stored schema snapshots by id. Returns added/removed/modified tables, columns, indexes.",
      inputSchema: z.object({ fromId: z.string(), toId: z.string() }),
      execute: async ({ fromId, toId }): Promise<SchemaDiff | { error: string }> => {
        const from = ctx.snapshots?.find((s) => s.id === fromId);
        const to = ctx.snapshots?.find((s) => s.id === toId);
        if (!from || !to) return { error: "snapshot not found in agent context" };
        return diffSchemas(from.schema, to.schema);
      },
    }),

    run_explain: tool({
      description: "Run EXPLAIN on a SELECT query against the live database. Read-only; mutations are rejected.",
      inputSchema: z.object({ sql: z.string() }),
      execute: async ({ sql }) => ctx.connector.explain(sql),
    }),

    get_pg_stat_statements: tool({
      description: "Return slowest queries from pg_stat_statements (or engine equivalent). Empty array if not available.",
      inputSchema: z.object({ limit: z.number().int().min(1).max(200).default(50) }),
      execute: async ({ limit }) =>
        ctx.connector.getQueryStats ? ctx.connector.getQueryStats(limit) : [],
    }),

    search_codebase: tool({
      description: "Search the connected repo for references to table or column names. Classifies hits by surface (api/orm/sql/component).",
      inputSchema: z.object({ symbols: z.array(z.string()).min(1).max(50) }),
      execute: async ({ symbols }) => {
        if (!ctx.repoFiles) return { error: "no repo connected" };
        const hits = searchCodebase(ctx.repoFiles, symbols);
        return { ...summarizeImpact(hits), hits: hits.slice(0, 200) };
      },
    }),

    get_git_log: tool({
      description: "Return recent commits affecting the migrations directory or a specific path.",
      inputSchema: z.object({ limit: z.number().int().min(1).max(100).default(20) }),
      execute: async ({ limit }) => (ctx.commitLog ?? []).slice(0, limit),
    }),

    get_org_conventions: tool({
      description: "Return the auto-detected organization-wide schema conventions (PK style, naming, RLS adoption, timestamp pattern).",
      inputSchema: z.object({}),
      execute: async () => {
        const schema = ctx.schema ?? (await ctx.connector.getSchema());
        return detectConventions(schema);
      },
    }),
  };
}

export type AgentToolset = ReturnType<typeof buildAgentTools>;
