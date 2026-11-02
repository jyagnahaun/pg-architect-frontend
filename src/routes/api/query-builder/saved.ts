import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { QueryDefinitionSchema } from "@/lib/query-builder/definition";

const conn = z.string().min(1).max(4096);
const name = z.string().trim().min(1).max(120);
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("list"), connectionString: conn, search: z.string().max(120).optional() }),
  z.object({ action: z.literal("get"), connectionString: conn, id: z.string().uuid() }),
  z.object({
    action: z.literal("create"), connectionString: conn, name,
    description: z.string().max(2000).default(""), connectionKey: z.string().max(200).default(""),
    definition: QueryDefinitionSchema,
  }),
  z.object({
    action: z.literal("update"), connectionString: conn, id: z.string().uuid(),
    name: name.optional(), description: z.string().max(2000).optional(), definition: QueryDefinitionSchema.optional(),
  }),
  z.object({ action: z.literal("duplicate"), connectionString: conn, id: z.string().uuid() }),
  z.object({ action: z.literal("delete"), connectionString: conn, id: z.string().uuid() }),
]);

const COLS = "id, name, description, connection_key AS \"connectionKey\", definition, created_at AS \"createdAt\", updated_at AS \"updatedAt\"";

export const Route = createFileRoute("/api/query-builder/saved")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const qb = await import("@/lib/query-builder/qb.server");
        let userId: string;
        try {
          ({ userId } = await qb.requireUser(request));
        } catch (err) {
          return qb.json({ success: false, error: err instanceof Error ? err.message : "Unauthorized" }, 401);
        }
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) {
          return qb.json({ success: false, error: "Invalid request", details: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }, 400);
        }
        const b = parsed.data;
        try {
          return await qb.withSavedStore(b.connectionString, async (c) => {
            switch (b.action) {
              case "list": {
                const r = await c.query(
                  `SELECT ${COLS} FROM schemapilot.saved_queries WHERE user_id = $1 AND ($2 = '' OR name ILIKE '%' || $2 || '%' OR description ILIKE '%' || $2 || '%') ORDER BY updated_at DESC LIMIT 200`,
                  [userId, b.search ?? ""],
                );
                return qb.json({ success: true, data: r.rows });
              }
              case "get": {
                const r = await c.query(`SELECT ${COLS} FROM schemapilot.saved_queries WHERE id = $1 AND user_id = $2`, [b.id, userId]);
                if (!r.rows[0]) return qb.json({ success: false, error: "Saved query not found" }, 404);
                return qb.json({ success: true, data: r.rows[0] });
              }
              case "create": {
                const r = await c.query(
                  `INSERT INTO schemapilot.saved_queries (user_id, name, description, connection_key, definition) VALUES ($1,$2,$3,$4,$5) RETURNING ${COLS}`,
                  [userId, b.name, b.description, b.connectionKey, JSON.stringify(b.definition)],
                );
                return qb.json({ success: true, data: r.rows[0] }, 201);
              }
              case "update": {
                const r = await c.query(
                  `UPDATE schemapilot.saved_queries SET name = COALESCE($3, name), description = COALESCE($4, description),
                     definition = COALESCE($5::jsonb, definition), updated_at = now()
                   WHERE id = $1 AND user_id = $2 RETURNING ${COLS}`,
                  [b.id, userId, b.name ?? null, b.description ?? null, b.definition ? JSON.stringify(b.definition) : null],
                );
                if (!r.rows[0]) return qb.json({ success: false, error: "Saved query not found" }, 404);
                return qb.json({ success: true, data: r.rows[0] });
              }
              case "duplicate": {
                const src = await c.query<{ name: string }>(`SELECT name FROM schemapilot.saved_queries WHERE id = $1 AND user_id = $2`, [b.id, userId]);
                if (!src.rows[0]) return qb.json({ success: false, error: "Saved query not found" }, 404);
                let copyName = `${src.rows[0].name} (copy)`;
                for (let i = 2; i < 50; i++) {
                  const ex = await c.query(`SELECT 1 FROM schemapilot.saved_queries WHERE user_id = $1 AND lower(name) = lower($2)`, [userId, copyName]);
                  if (!ex.rowCount) break;
                  copyName = `${src.rows[0].name} (copy ${i})`;
                }
                const r = await c.query(
                  `INSERT INTO schemapilot.saved_queries (user_id, name, description, connection_key, definition)
                   SELECT user_id, $3, description, connection_key, definition FROM schemapilot.saved_queries WHERE id = $1 AND user_id = $2
                   RETURNING ${COLS}`,
                  [b.id, userId, copyName],
                );
                return qb.json({ success: true, data: r.rows[0] }, 201);
              }
              case "delete": {
                const r = await c.query(`DELETE FROM schemapilot.saved_queries WHERE id = $1 AND user_id = $2`, [b.id, userId]);
                if (!r.rowCount) return qb.json({ success: false, error: "Saved query not found" }, 404);
                return qb.json({ success: true, data: { id: b.id } });
              }
            }
          });
        } catch (err) {
          const e = err as { code?: string };
          if (e.code === "23505") return qb.json({ success: false, error: "You already have a saved query with that name." }, 409);
          console.error("[query-builder/saved]", err);
          return qb.json({ success: false, error: qb.friendlyDbError(err) }, 500);
        }
      },
    },
  },
});
