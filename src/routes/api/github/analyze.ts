// src/routes/api/github/analyze.ts
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { streamText } from "ai";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";

const FileSchema = z.object({
  path: z.string().max(512),
  content: z.string().max(80_000),
  truncated: z.boolean(),
  kind: z.enum(["sql", "key"]),
});

const BodySchema = z.object({
  repoFullName: z.string().min(3).max(140),
  branch: z.string().min(1).max(140),
  engineId: z.string().min(1).max(64).optional(),
  engineLabel: z.string().min(1).max(128).optional(),
  dialectHint: z.string().min(1).max(2000).optional(),
  topLevel: z.array(z.string().max(120)).max(80).optional(),
  files: z.array(FileSchema).max(60),
  extraPrompt: z.string().max(2000).optional(),
});

function buildSystemPrompt(engineLabel: string, dialectHint: string): string {
  return `You are a database migration architect. The user is importing a GitHub repository and wants you to derive a database schema for the target engine.

TARGET ENGINE: ${engineLabel}
DIALECT GUIDANCE: ${dialectHint}

You will receive:
- A list of top-level directories in the repo.
- A set of files including any .sql migration files we found plus key configuration/model files (README, package.json, prisma schema, drizzle config, models.py, etc.).

YOUR JOB:
1. Determine which entities/tables this codebase needs.
2. Combine existing SQL migrations (treat as authoritative) with inferred entities from ORM/model files and README context.
3. Emit a single forward migration in the TARGET ENGINE's native syntax that brings an empty database to the desired state.
4. Emit a rollback migration that fully undoes the forward migration.
5. Follow zero-downtime patterns per engine where they apply (CONCURRENTLY for Postgres indexes, ONLINE for MSSQL, background:true for MongoDB).

OUTPUT FORMAT — respond with ONLY a JSON object, no markdown fences, no prose outside JSON:
{
  "analysis": "string — what the repo seems to do and what entities you derived",
  "migrationSql": "string — forward migration in target engine syntax",
  "rollbackSql": "string — rollback in target engine syntax",
  "affectedTables": ["array of table/collection names"],
  "sourceFiles": ["array of repo file paths you derived schema from"],
  "potentialRisks": ["array of risks"],
  "lockingWarnings": ["array of locking concerns"],
  "confidenceScore": 0.0
}`;
}

export const Route = createFileRoute("/api/github/analyze")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const raw = await request.json();
          const parsed = BodySchema.safeParse(raw);
          if (!parsed.success) {
            return new Response(
              JSON.stringify({ success: false, error: "Invalid body", details: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }

          const apiKey = process.env.LOVABLE_API_KEY;
          if (!apiKey) {
            return new Response(JSON.stringify({ success: false, error: "AI gateway not configured" }), {
              status: 500,
              headers: { "Content-Type": "application/json" },
            });
          }

          const gateway = createLovableAiGatewayProvider(apiKey);
          const model = gateway("google/gemini-3-flash-preview");

          const engineLabel = parsed.data.engineLabel ?? "PostgreSQL";
          const dialectHint =
            parsed.data.dialectHint ??
            "PostgreSQL — gen_random_uuid(), jsonb, timestamptz, CREATE INDEX CONCURRENTLY.";
          const systemPrompt = buildSystemPrompt(engineLabel, dialectHint);

          const filesBlock = parsed.data.files
            .map(
              (f) =>
                `--- FILE [${f.kind}] ${f.path}${f.truncated ? " (truncated)" : ""} ---\n${f.content}`,
            )
            .join("\n\n");

          const userMessage = [
            `Repository: ${parsed.data.repoFullName} (branch ${parsed.data.branch})`,
            `Target engine: ${engineLabel}`,
            parsed.data.extraPrompt ? `User additional instructions: ${parsed.data.extraPrompt}` : "",
            `Top-level dirs: ${(parsed.data.topLevel ?? []).join(", ")}`,
            ``,
            `Collected files (${parsed.data.files.length}):`,
            filesBlock,
          ]
            .filter(Boolean)
            .join("\n");

          const result = streamText({
            model,
            system: systemPrompt,
            messages: [{ role: "user", content: userMessage }],
          });

          return result.toTextStreamResponse({
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          console.error("[api/github/analyze] failure:", msg);
          return new Response(JSON.stringify({ success: false, error: msg }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});
