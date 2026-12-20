// src/routes/api/architect/generate-backend.ts
// Backend Architect generation pass — turns shared Project Knowledge + the
// approved database schema + the selected stack into a production-ready backend.
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { generateText } from "ai";
import { getAiModel } from "@/lib/ai-provider.server";
import { requireUser, authErrorResponse } from "@/lib/auth.server";

const BodySchema = z.object({
  stack: z.string().min(1).max(4000),
  knowledgeContext: z.string().max(120_000).optional(),
  schemaContext: z.string().max(120_000).optional(),
  entities: z.array(z.string()).max(80).optional(),
  roles: z.array(z.string()).max(40).optional(),
  extraInstructions: z.string().max(4000).optional(),
});

const CATEGORIES = [
  "controllers",
  "routes",
  "services",
  "repositories",
  "models",
  "dtos",
  "validation",
  "auth",
  "rbac",
  "middleware",
  "database",
  "migrations",
  "seed",
  "config",
  "utils",
  "tests",
  "docs",
  "infra",
  "other",
] as const;

const SYSTEM = `You are the Backend Architect — a principal engineer who generates
complete, production-ready backend codebases.

You are given: (1) the target technology stack chosen by the user, (2) shared
knowledge extracted from the user's real frontend repository, and (3) the
approved database schema. Generate a backend that fits THAT application — never
generic boilerplate, never TODO placeholders.

Return ONLY valid JSON (no markdown fences, no prose) matching:
{
  "summary": "string — 2-4 sentences on the generated backend",
  "entities": ["string"],
  "endpoints": [{ "method": "GET", "path": "/api/v1/...", "purpose": "string", "auth": "public|user|role:admin" }],
  "notes": ["string — deployment / follow-up notes"],
  "files": [
    { "path": "src/...", "category": "one of ${CATEGORIES.join("|")}",
      "description": "string", "content": "full file source" }
  ]
}

Hard rules:
- Every file MUST contain real, compiling, idiomatic code for the selected
  framework, ORM, validation library and architecture pattern.
- Respect the chosen architecture's folder layout exactly.
- Cover every entity with model, repository, service, controller/route, DTOs and
  validation schemas.
- Implement the chosen authentication and authorization models for real
  (token issuing/verification, guards, role middleware, permission checks).
- Include error handling, logging, config loading and the enabled extra options.
- Include README.md, .env.example, and OpenAPI/Swagger, Docker, Compose, CI and
  tests when those options are enabled.
- Prefer fewer, complete files over many stubs. Aim for 25-60 files.
- Escape all strings correctly so the response parses as strict JSON.`;

function extractJson(raw: string): any {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("model did not return JSON");
  return JSON.parse(candidate.slice(start, end + 1));
}

export const Route = createFileRoute("/api/architect/generate-backend")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const json = (body: unknown, status = 200) =>
          new Response(JSON.stringify(body), {
            status,
            headers: { "Content-Type": "application/json" },
          });

        try {
          try {
            await requireUser(request);
          } catch (authErr) {
            return authErrorResponse(authErr);
          }
          const parsed = BodySchema.safeParse(await request.json());
          if (!parsed.success) {
            return json({ success: false, error: "Invalid body", details: parsed.error.issues }, 400);
          }

          let model;
          try {
            model = getAiModel(request);
          } catch (err) {
            return json({ success: false, error: err instanceof Error ? err.message : String(err) }, 400);
          }

          const d = parsed.data;
          const prompt = [
            "=== TARGET BACKEND STACK ===",
            d.stack,
            "",
            d.entities?.length ? `=== ENTITIES TO IMPLEMENT ===\n${d.entities.join(", ")}` : "",
            d.roles?.length ? `=== ROLES DETECTED ===\n${d.roles.join(", ")}` : "",
            "",
            d.knowledgeContext ? d.knowledgeContext : "(no repository knowledge available)",
            "",
            d.schemaContext ? `=== APPROVED DATABASE SCHEMA ===\n${d.schemaContext}` : "",
            "",
            d.extraInstructions ? `=== EXTRA INSTRUCTIONS ===\n${d.extraInstructions}` : "",
          ]
            .filter(Boolean)
            .join("\n")
            .slice(0, 350_000);

          const { text } = await generateText({ model, system: SYSTEM, prompt });

          let out: any;
          try {
            out = extractJson(text);
          } catch {
            return json(
              { success: false, error: "Model did not return valid JSON", raw: text.slice(0, 4000) },
              502,
            );
          }

          const files = Array.isArray(out.files)
            ? out.files
                .filter((f: any) => f && typeof f.path === "string" && typeof f.content === "string")
                .map((f: any) => ({
                  path: String(f.path).slice(0, 400),
                  content: String(f.content),
                  description: typeof f.description === "string" ? f.description : undefined,
                  category: (CATEGORIES as readonly string[]).includes(f.category) ? f.category : "other",
                }))
            : [];

          if (!files.length) {
            return json({ success: false, error: "Model returned no files" }, 502);
          }

          return json({
            success: true,
            result: {
              summary: typeof out.summary === "string" ? out.summary : "",
              entities: Array.isArray(out.entities) ? out.entities.map(String) : [],
              endpoints: Array.isArray(out.endpoints) ? out.endpoints : [],
              notes: Array.isArray(out.notes) ? out.notes.map(String) : [],
              files,
            },
          });
        } catch (err) {
          return json(
            { success: false, error: err instanceof Error ? err.message : "Generation failed" },
            500,
          );
        }
      },
    },
  },
});
