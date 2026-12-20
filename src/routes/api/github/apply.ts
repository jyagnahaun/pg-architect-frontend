// src/routes/api/github/apply.ts
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { requireUser, authErrorResponse } from "@/lib/auth.server";

const BodySchema = z.object({
  host: z.string().min(1).max(255),
  port: z.number().int().min(1).max(65535),
  database: z.string().min(1).max(128),
  username: z.string().min(1).max(128),
  password: z.string().max(512),
  sslMode: z.enum(["require", "disable", "prefer"]),
  sql: z.string().min(1).max(200_000),
});

export const Route = createFileRoute("/api/github/apply")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          await requireUser(request);
        } catch (authErr) {
          return authErrorResponse(authErr);
        }
        const raw = await request.json().catch(() => null);
        const parsed = BodySchema.safeParse(raw);
        if (!parsed.success) {
          return new Response(JSON.stringify({ success: false, error: "Invalid body" }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }
        try {
          const { buildConnectionString, createPgClient } = await import("@/lib/pg-pool.server");
          const cs = buildConnectionString({
            host: parsed.data.host,
            port: parsed.data.port,
            database: parsed.data.database,
            username: parsed.data.username,
            password: parsed.data.password,
            sslMode: parsed.data.sslMode,
          });
          const client = await createPgClient({ connectionString: cs, statementTimeoutMs: 60_000 });
          try {
            await client.query("BEGIN");
            await client.query(parsed.data.sql);
            await client.query("COMMIT");
            return new Response(JSON.stringify({ success: true }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            });
          } catch (err) {
            try {
              await client.query("ROLLBACK");
            } catch {
              // ignore
            }
            const msg = err instanceof Error ? err.message : String(err);
            return new Response(JSON.stringify({ success: false, error: msg }), {
              status: 400,
              headers: { "Content-Type": "application/json" },
            });
          } finally {
            try {
              await client.end();
            } catch {
              // ignore
            }
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          return new Response(JSON.stringify({ success: false, error: msg }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});
