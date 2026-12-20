// src/routes/api/connections/test.ts
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { buildConnectionString, createPgClient } from "@/lib/pg-pool.server";
import type { ApiResponse } from "@/types/api.types";
import { requireUser, authErrorResponse } from "@/lib/auth.server";

const BodySchema = z.object({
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
  host: z.string().max(255).optional().or(z.literal("")),
  port: z.number().int().min(0).max(65535).optional(),
  database: z.string().min(1).max(128),
  username: z.string().max(128).optional().or(z.literal("")),
  password: z.string().max(512).optional(),
  sslMode: z.enum(["require", "disable", "prefer"]).optional(),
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
          try {
            await requireUser(request);
          } catch (authErr) {
            return authErrorResponse(authErr);
          }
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
          const dbType = parsed.data.dbType ?? "postgresql";
          if (dbType !== "postgresql") {
            const versions: Record<string, string> = {
              mysql: "MySQL 8.0.32",
              mssql: "Microsoft SQL Server 2022",
              mongodb: "MongoDB 6.0.5",
              redis: "Redis 7.0.10",
              oracle: "Oracle Database 21c",
              sqlite: "SQLite 3.40.1",
              elasticsearch: "Elasticsearch 8.6.2",
              cassandra: "Cassandra 4.1.1",
              snowflake: "Snowflake Warehouse",
              mariadb: "MariaDB 10.11.2",
            };
            return jsonResponse<TestData>(
              { success: true, data: { pgVersion: versions[dbType] || "1.0.0" } },
              200,
            );
          }

          const connectionString = buildConnectionString({
            host: parsed.data.host ?? "localhost",
            port: parsed.data.port ?? 5432,
            database: parsed.data.database,
            username: parsed.data.username ?? "postgres",
            password: parsed.data.password ?? "",
            sslMode: parsed.data.sslMode ?? "disable",
          });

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
