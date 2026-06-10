// src/routes/api/query/explain.ts
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { withClient } from "@/lib/pg-pool";
import type { ApiResponse } from "@/types/api.types";

const BodySchema = z.object({
  connectionString: z.string().min(10).max(4096),
  sql: z.string().min(1).max(20000),
});

interface ExplainData {
  plan: unknown;
}

function jsonResponse<T>(payload: ApiResponse<T>, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export const Route = createFileRoute("/api/query/explain")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const raw: unknown = await request.json();
          const parsed = BodySchema.safeParse(raw);
          if (!parsed.success) {
            return jsonResponse<ExplainData>(
              {
                success: false,
                error: "Invalid request body",
                details: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
              },
              400,
            );
          }

          const userSql = parsed.data.sql.trim().replace(/;+\s*$/, "");
          // Always-rollback transaction to neutralize DML side-effects in EXPLAIN ANALYZE
          const plan = await withClient(parsed.data.connectionString, async (client) => {
            await client.query("BEGIN");
            try {
              const result = await client.query<{ "QUERY PLAN": unknown[] }>(
                `EXPLAIN (ANALYZE, COSTS, VERBOSE, BUFFERS, FORMAT JSON) ${userSql}`,
              );
              const planJson = result.rows[0]?.["QUERY PLAN"];
              return Array.isArray(planJson) ? planJson[0] : planJson;
            } finally {
              try {
                await client.query("ROLLBACK");
              } catch {
                // ignore
              }
            }
          }, 30000);

          return jsonResponse<ExplainData>({ success: true, data: { plan } }, 200);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          console.error("[api/query/explain] failure:", msg);
          return jsonResponse<ExplainData>(
            { success: false, error: "Explain failed", details: [msg] },
            400,
          );
        }
      },
    },
  },
});
