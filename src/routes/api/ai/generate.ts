// src/routes/api/ai/generate.ts
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { streamText } from "ai";
import { getAiModel } from "@/lib/ai-provider.server";
import { requireUser, authErrorResponse } from "@/lib/auth.server";

const BodySchema = z.object({
  prompt: z.string().min(1).max(8000),
  profile: z.unknown(),
  relevantTables: z.unknown(),
  totalTables: z.number().int().min(0),
  engineId: z.string().min(1).max(64).optional(),
  engineLabel: z.string().min(1).max(128).optional(),
  dialectHint: z.string().min(1).max(2000).optional(),
});

function buildSystemPrompt(engineLabel: string, dialectHint: string): string {
  return `You are an elite database migration engineer. The user will describe a schema change in plain language. You receive:

1. A "profile" object describing the existing database's conventions (PK strategy, naming, timestamps, soft-delete, FK style, RLS adoption, pluralization).
2. A short list of the most relevant existing tables/collections, compactly serialized.

TARGET ENGINE: ${engineLabel}
DIALECT GUIDANCE: ${dialectHint}

Generate \`migrationSql\` (and \`rollbackSql\`) in the NATIVE syntax of the target engine — not PostgreSQL by default. If the engine is non-SQL (MongoDB, Redis, Cassandra/CQL, Cypher, Elasticsearch mappings, vector DB collection configs, etc.), emit the engine's native command language inside the \`migrationSql\` field (label it with a brief comment header). The field name stays "migrationSql" even when the body is not SQL.

CONVENTION RULES — non-negotiable:
- Any new table/collection or column/field you create MUST follow the profile exactly when applicable to the target engine.
- If profile.pkStrategy is "uuid" and the engine supports UUID PKs, use the engine's idiomatic UUID generator.
- If profile.timestamps.createdAt is true, include a created_at field with the engine's idiomatic timestamp type & default.
- If profile.timestamps.updatedAt is true, include updated_at and the engine's idiomatic auto-update mechanism if available.
- profile.naming controls identifier casing. profile.fkStyle controls foreign key column names. profile.pluralization controls new table/collection names.
- If profile.rlsAdoptionPct > 50 AND the engine supports row-level security (Postgres family), enable it and add placeholder policies.

ZERO-DOWNTIME RULES — apply per engine:
- New index: use the engine's online/concurrent variant where available (PostgreSQL: CREATE INDEX CONCURRENTLY; MSSQL: WITH (ONLINE = ON); MySQL: ALGORITHM=INPLACE, LOCK=NONE; MongoDB: { background: true } / rolling build). Mention in lockingWarnings.
- Add NOT NULL column: add nullable with default first, backfill, then enforce, on engines that lock on direct NOT NULL adds.
- Rename: use shadow-column / dual-write pattern across steps.
- Drop anything: wrap in a transaction if supported; explain risk.

OUTPUT FORMAT — respond with ONLY a JSON object, no markdown fences, no prose outside JSON:
{
  "analysis": "string — explain detected conventions used, target dialect, and the change",
  "migrationSql": "string — forward migration in the target engine's native syntax",
  "rollbackSql": "string — rollback in the target engine's native syntax",
  "affectedTables": ["array of table/collection names"],
  "potentialRisks": ["array of risk descriptions"],
  "lockingWarnings": ["array of locking/availability concerns"],
  "confidenceScore": 0.0,
  "conventionsDetected": ["short tags like uuid-pks, snake_case, timestamps"]
}`;
}

export const Route = createFileRoute("/api/ai/generate")({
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
            return new Response(
              JSON.stringify({
                success: false,
                error: "Invalid request body",
                details: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
              }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }

          let model;
          try {
            model = getAiModel(request);
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            return new Response(
              JSON.stringify({ success: false, error: msg }),
              { status: 400, headers: { "Content-Type": "application/json" } }
            );
          }

          const engineLabel = parsed.data.engineLabel ?? "PostgreSQL";
          const dialectHint =
            parsed.data.dialectHint ??
            "PostgreSQL — use gen_random_uuid(), jsonb, timestamptz, CREATE INDEX CONCURRENTLY, RLS policies.";
          const systemPrompt = buildSystemPrompt(engineLabel, dialectHint);

          const userMessage = [
            `User request:`,
            parsed.data.prompt,
            ``,
            `Target engine: ${engineLabel} (id: ${parsed.data.engineId ?? "postgresql"})`,
            `Total tables in database: ${parsed.data.totalTables}`,
            ``,
            `Schema profile (conventions to follow exactly):`,
            JSON.stringify(parsed.data.profile, null, 2),
            ``,
            `Most relevant existing tables (compact snapshot):`,
            JSON.stringify(parsed.data.relevantTables, null, 2),
          ].join("\n");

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
          console.error("[api/ai/generate] failure:", msg);
          return new Response(
            JSON.stringify({ success: false, error: "AI generation failed", details: [msg] }),
            { status: 500, headers: { "Content-Type": "application/json" } },
          );
        }
      },
    },
  },
});
