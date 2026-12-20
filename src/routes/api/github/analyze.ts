// src/routes/api/github/analyze.ts
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { streamText } from "ai";
import { getAiModel } from "@/lib/ai-provider.server";
import { runArchitectureAnalysis } from "@/lib/architecture-analyzer";
import { requireUser, authErrorResponse } from "@/lib/auth.server";

const FileSchema = z.object({
  path: z.string().max(512),
  content: z.string().max(80_000),
  truncated: z.boolean(),
  kind: z.enum(["sql", "key"]),
});

const BodySchema = z.object({
  repoFullName: z.string().min(3).max(1000),
  branch: z.string().min(1).max(1000),
  engineId: z.string().min(1).max(64).optional(),
  engineLabel: z.string().min(1).max(128).optional(),
  dialectHint: z.string().min(1).max(2000).optional(),
  topLevel: z.array(z.string().max(120)).max(80).optional(),
  files: z.array(FileSchema).max(200),
  extraPrompt: z.string().max(2000).optional(),
});

function buildSystemPrompt(engineLabel: string, dialectHint: string, architectureAnalysis?: string): string {
  let prompt = `You are a database migration architect. The user is importing a GitHub repository and wants you to derive a database schema for the target engine.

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
5. Follow zero-downtime patterns per engine where they apply (CONCURRENTLY for Postgres indexes, ONLINE for MSSQL, background:true for MongoDB).`;

  if (architectureAnalysis) {
    prompt += `

--- ARCHITECTURAL ANALYSIS PASS RESULTS (AUTHORITATIVE) ---
You MUST base your response on this pre-generation analysis. Never skip these guidelines, affected/related tables, or risks:
${architectureAnalysis}
-----------------------------------------------------------`;
  }

  prompt += `

FORCE ANALYSIS BEFORE SOLUTION:
You are a software architect. NEVER generate code immediately.
Follow these steps:
Step 1: Analyze repository structure and existing patterns.
Step 2: Analyze schema dependencies and relationships.
Step 3: Identify affected files and tables.
Step 4: Explain your understanding and rationale clearly inside the "analysis" JSON field.
Step 5: Only then generate the forward and rollback SQL migrations inside the "migrationSql" and "rollbackSql" JSON fields.

PRIMARY OBJECTIVE:
Understand the repository and schema, and establish relationships/impacts.
SECONDARY OBJECTIVE:
Generate the solution. Spend your reasoning budget explaining understanding first.

OUTPUT FORMAT — respond with ONLY a JSON object, no markdown fences, no prose outside JSON:
{
  "analysis": "string — detailed architectural analysis, conventions used, table dependencies, and explanation of the change",
  "migrationSql": "string — forward migration in target engine syntax",
  "rollbackSql": "string — rollback in target engine syntax",
  "affectedTables": ["array of table/collection names"],
  "sourceFiles": ["array of repo file paths you derived schema from"],
  "potentialRisks": ["array of risks"],
  "lockingWarnings": ["array of locking concerns"],
  "confidenceScore": 0.0
}`;

  return prompt;
}

export const Route = createFileRoute("/api/github/analyze")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          try {
            await requireUser(request);
          } catch (authErr) {
            return authErrorResponse(authErr);
          }
          const raw = await request.json();
          const parsed = BodySchema.safeParse(raw);
          if (!parsed.success) {
            return new Response(
              JSON.stringify({ success: false, error: "Invalid body", details: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }

          let model;
          try {
            model = getAiModel(request);
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            return new Response(JSON.stringify({ success: false, error: msg }), {
              status: 400,
              headers: { "Content-Type": "application/json" },
            });
          }

          const engineLabel = parsed.data.engineLabel ?? "PostgreSQL";
          const dialectHint =
            parsed.data.dialectHint ??
            "PostgreSQL — gen_random_uuid(), jsonb, timestamptz, CREATE INDEX CONCURRENTLY.";

          const repoPayload = {
            fullName: parsed.data.repoFullName,
            branch: parsed.data.branch,
            files: parsed.data.files,
          };

          const lastPrompt = parsed.data.extraPrompt || "Analyze the imported repository files and propose the database schema.";

          // Run explicit pre-generation architecture analysis pass
          const { architectureAnalysis } = await runArchitectureAnalysis(
            model,
            lastPrompt,
            null, // no database schema cache context
            repoPayload,
          );

          const systemPrompt = buildSystemPrompt(engineLabel, dialectHint, architectureAnalysis);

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
