// src/routes/api/ai/generate.ts
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { streamText } from "ai";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";

const BodySchema = z.object({
  prompt: z.string().min(1).max(8000),
  profile: z.unknown(),
  relevantTables: z.unknown(),
  totalTables: z.number().int().min(0),
});

const SYSTEM_PROMPT = `You are an elite PostgreSQL migration engineer. The user will describe a schema change in plain language. You receive:

1. A "profile" object describing the existing database's conventions (PK strategy, naming, timestamps, soft-delete, FK style, RLS adoption, pluralization).
2. A short list of the most relevant existing tables, compactly serialized.

CONVENTION RULES — non-negotiable:
- Any new table or column you create MUST follow the profile exactly.
- If profile.pkStrategy is "uuid" and profile.pkDefault contains gen_random_uuid(), every new PK is "id uuid primary key default gen_random_uuid()".
- If profile.timestamps.createdAt is true, every new table includes created_at timestamptz with the same default as profile.sampleTimestampDefault (typically now()).
- If profile.timestamps.updatedAt is true, also include updated_at timestamptz, same default, and add a trigger to keep it current ONLY if the schema already uses such triggers.
- profile.naming controls identifier casing. profile.fkStyle controls foreign key column names (table_id vs tableId). profile.pluralization controls new table names.
- If profile.rlsAdoptionPct > 50, enable ROW LEVEL SECURITY on new tables and include at least placeholder policies.

ZERO-DOWNTIME RULES — non-negotiable:
- New index: ALWAYS CREATE INDEX CONCURRENTLY, never inside BEGIN/COMMIT. Mention in lockingWarnings.
- Add NOT NULL column: add with DEFAULT first; do not combine with constraint changes.
- Rename column: use shadow-column pattern across multiple steps; explain in analysis.
- Drop anything: wrap in transaction; explain risk.

OUTPUT FORMAT — respond with ONLY a JSON object, no markdown fences, no prose outside JSON:
{
  "analysis": "string — explain detected conventions used and the change",
  "migrationSql": "string — forward migration SQL, ready to copy/paste",
  "rollbackSql": "string — rollback SQL",
  "affectedTables": ["array of table names"],
  "potentialRisks": ["array of risk descriptions"],
  "lockingWarnings": ["array of locking concerns"],
  "confidenceScore": 0.0,
  "conventionsDetected": ["short tags like uuid-pks, snake_case, timestamps"]
}`;

export const Route = createFileRoute("/api/ai/generate")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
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

          const apiKey = process.env.LOVABLE_API_KEY;
          if (!apiKey) {
            return new Response(
              JSON.stringify({ success: false, error: "AI gateway not configured" }),
              { status: 500, headers: { "Content-Type": "application/json" } },
            );
          }

          const gateway = createLovableAiGatewayProvider(apiKey);
          const model = gateway("google/gemini-3-flash-preview");

          const userMessage = [
            `User request:`,
            parsed.data.prompt,
            ``,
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
            system: SYSTEM_PROMPT,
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
