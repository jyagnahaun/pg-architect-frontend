import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { QueryDefinitionSchema, TenantSchema } from "@/lib/query-builder/definition";
import { requireUser, authErrorResponse } from "@/lib/auth.server";

const Body = z.object({
  connectionString: z.string().min(1).max(4096),
  definition: QueryDefinitionSchema,
  tenant: TenantSchema,
  mode: z.enum(["compile", "run", "export"]).default("run"),
  page: z.number().int().min(0).max(1_000_000).default(0),
  pageSize: z.number().int().min(1).max(1000).default(100),
  sortColumn: z.string().max(63).nullable().optional(),
  sortDir: z.enum(["asc", "desc"]).optional(),
  search: z.string().max(200).nullable().optional(),
});

export const Route = createFileRoute("/api/query-builder/run")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          await requireUser(request);
        } catch (authErr) {
          return authErrorResponse(authErr);
        }
        const qb = await import("@/lib/query-builder/qb.server");
        const { compileQuery, buildPagedQueries, QueryValidationError, MAX_EXPORT_ROWS } = await import(
          "@/lib/query-builder/compile"
        );
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) {
          return qb.json(
            { success: false, error: "Invalid query definition", details: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) },
            400,
          );
        }
        const b = parsed.data;
        try {
          return await qb.withReadOnly(b.connectionString, async (client) => {
            // Always re-validate against live, privilege-filtered metadata.
            const meta = await qb.loadCatalog(client);
            const compiled = compileQuery(b.definition, meta, b.tenant ?? null);
            if (b.mode === "compile") {
              return qb.json({ success: true, data: { sql: compiled.displaySql, columns: compiled.columns, warnings: compiled.warnings } });
            }
            const isExport = b.mode === "export";
            const paged = buildPagedQueries(
              compiled,
              {
                page: isExport ? 0 : b.page,
                pageSize: isExport ? MAX_EXPORT_ROWS : b.pageSize,
                sortColumn: b.sortColumn,
                sortDir: b.sortDir,
                search: b.search,
              },
              isExport ? MAX_EXPORT_ROWS : undefined,
            );
            const started = performance.now();
            const data = await client.query({ text: paged.dataSql, values: paged.dataParams, rowMode: "array" });
            const elapsedMs = Math.round(performance.now() - started);
            const total = isExport
              ? data.rows.length
              : Number((await client.query<{ total: string }>(paged.countSql, paged.countParams)).rows[0]?.total ?? 0);
            return qb.json({
              success: true,
              data: {
                columns: compiled.columns,
                rows: data.rows,
                total,
                elapsedMs,
                page: isExport ? 0 : b.page,
                pageSize: b.pageSize,
                sql: compiled.displaySql,
                warnings: compiled.warnings,
                truncated: isExport && data.rows.length >= MAX_EXPORT_ROWS,
              },
            });
          });
        } catch (err) {
          if (err instanceof QueryValidationError) {
            return qb.json({ success: false, error: "The query design has problems", details: err.issues }, 422);
          }
          console.error("[query-builder/run]", err);
          return qb.json({ success: false, error: qb.friendlyDbError(err) }, 500);
        }
      },
    },
  },
});
