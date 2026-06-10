// src/routes/api/ai/generate.ts
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { streamText } from "ai";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";

const BodySchema = z.object({
  prompt: z.string().min(1).max(8000),
  schema: z.unknown(),
  connectionId: z.string().min(1).max(128),
});

const SYSTEM_PROMPT = `You are an elite PostgreSQL migration engineer. You will receive:
1. A user's natural language request.
2. A complete JSON snapshot of their current database schema.

Your job is to generate a production-safe PostgreSQL migration.

CONVENTION RULES:
- Analyze the existing schema and infer: naming convention (snake_case vs camelCase),
  primary key strategy (uuid vs serial vs bigserial), timestamp pattern
  (created_at/updated_at with defaults).
- ALL generated objects MUST strictly follow the detected conventions. If existing
  tables use UUID PKs with gen_random_uuid(), your new tables MUST do the same.
  Never mix conventions.

ZERO-DOWNTIME RULES (non-negotiable):
- Adding an index: ALWAYS use CREATE INDEX CONCURRENTLY. NEVER place it inside
  BEGIN/COMMIT. If the user's request would require a transaction, split it into
  a separate migration step and explain this in potentialRisks.
- Adding a NOT NULL column: ALWAYS add with a DEFAULT first, then if the user
  wants to remove the default later, provide that as a separate step in the
  migration.
- Renaming a column: ALWAYS use the multi-step shadow column approach (add new
  column, backfill, add trigger, cut over, drop old column). Explain each step
  in the analysis.
- Dropping anything: ALWAYS wrap in a transaction with a rollback.

OUTPUT FORMAT:
You MUST respond ONLY with a valid JSON object — no markdown fences, no
explanation outside the JSON. The object must conform exactly to:
{
  "analysis": "string — explain what you detected and why",
  "migrationSql": "string — full forward migration SQL",
  "rollbackSql": "string — full rollback SQL",
  "affectedTables": ["array", "of", "table", "names"],
  "potentialRisks": ["array of risk descriptions"],
  "lockingWarnings": ["array of locking concern descriptions"],
  "confidenceScore": 0.0,
  "conventionsDetected": ["uuid-pks", "snake_case", "etc"]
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
              JSON.stringify({
                success: false,
                error: "AI gateway not configured",
                details: ["LOVABLE_API_KEY missing"],
              }),
              { status: 500, headers: { "Content-Type": "application/json" } },
            );
          }

          const gateway = createLovableAiGatewayProvider(apiKey);
          const model = gateway("google/gemini-3-flash-preview");

          const userMessage = `User request:\n${parsed.data.prompt}\n\nCurrent schema JSON:\n${JSON.stringify(
            parsed.data.schema,
          )}`;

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
