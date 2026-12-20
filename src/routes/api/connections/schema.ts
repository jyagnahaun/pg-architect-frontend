// src/routes/api/connections/schema.ts
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { extractSchema } from "@/lib/schema-extractor";
import type { ApiResponse } from "@/types/api.types";
import type { DbSchema } from "@/types/database.types";
import { requireUser, authErrorResponse } from "@/lib/auth.server";

const BodySchema = z.object({
  connectionString: z.string().min(1).max(4096),
  dbType: z.enum([
    "postgresql",
    "mysql",
    "mssql",
    "mongodb",
    "redis",
    "oracle",
    "sqlite",
    "elasticsearch",
    "cassandra",
    "snowflake",
    "mariadb"
  ]).optional(),
  databaseName: z.string().optional(),
});

const rateBuckets = new Map<string, number[]>();
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 5;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const arr = rateBuckets.get(ip) ?? [];
  const fresh = arr.filter((t) => now - t < WINDOW_MS);
  if (fresh.length >= MAX_PER_WINDOW) {
    rateBuckets.set(ip, fresh);
    return true;
  }
  fresh.push(now);
  rateBuckets.set(ip, fresh);
  return false;
}

function getClientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return request.headers.get("cf-connecting-ip") ?? "unknown";
}

function jsonResponse<T>(payload: ApiResponse<T>, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export const Route = createFileRoute("/api/connections/schema")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          try {
            await requireUser(request);
          } catch (authErr) {
            return authErrorResponse(authErr);
          }
          const ip = getClientIp(request);
          if (isRateLimited(ip)) {
            return jsonResponse<DbSchema>(
              { success: false, error: "Too many schema extractions. Please wait a minute." },
              429,
            );
          }

          const raw: unknown = await request.json();
          const parsed = BodySchema.safeParse(raw);
          if (!parsed.success) {
            return jsonResponse<DbSchema>(
              {
                success: false,
                error: "Invalid request body",
                details: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
              },
              400,
            );
          }

          const dbType = parsed.data.dbType ?? "postgresql";
          if (dbType !== "postgresql") {
            const { getMockSchema } = await import("@/lib/mock-schemas");
            const schema = getMockSchema(dbType, parsed.data.databaseName ?? "architect_db");
            return jsonResponse<DbSchema>({ success: true, data: schema }, 200);
          }

          const schema = await extractSchema(parsed.data.connectionString);
          return jsonResponse<DbSchema>({ success: true, data: schema }, 200);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          console.error("[api/connections/schema] failure:", msg);
          return jsonResponse<DbSchema>(
            { success: false, error: "Schema extraction failed", details: [msg] },
            500,
          );
        }
      },
    },
  },
});
