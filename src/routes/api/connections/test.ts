// src/routes/api/connections/test.ts
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { buildConnectionString, createPgClient } from "@/lib/pg-pool.server";
import type { ApiResponse } from "@/types/api.types";

const BodySchema = z.object({
  host: z.string().min(1).max(255),
  port: z.number().int().min(1).max(65535),
  database: z.string().min(1).max(128),
  username: z.string().min(1).max(128),
  password: z.string().max(512),
  sslMode: z.enum(["require", "disable", "prefer"]),
});

interface TestData {
  pgVersion: string;
}

function jsonResponse<T>(payload: ApiResponse<T>, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timeout after ${ms}ms`)), ms);
    p.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

export const Route = createFileRoute("/api/connections/test")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const raw: unknown = await request.json();
          const parsed = BodySchema.safeParse(raw);
          if (!parsed.success) {
            return jsonResponse<TestData>(
              {
                success: false,
                error: "Invalid request body",
                details: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
              },
              400,
            );
          }
          const connectionString = buildConnectionString(parsed.data);

          const client = await withTimeout(
            createPgClient({ connectionString, statementTimeoutMs: 8000 }),
            8000,
            "connect",
          );

          try {
            const verRes = await client.query<{ version: string }>("SELECT version() AS version");
            const pgVersion = verRes.rows[0]?.version ?? "unknown";
            return jsonResponse<TestData>({ success: true, data: { pgVersion } }, 200);
          } finally {
            try {
              await client.end();
            } catch {
              // ignore
            }
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          console.error("[api/connections/test] failure:", msg);
          return jsonResponse<TestData>(
            { success: false, error: "Connection failed", details: [msg] },
            400,
          );
        }
      },
    },
  },
});
