// src/routes/api/architect/analyze-repo.ts
// Repository Analyst backend — runs the shared knowledge extraction pass.
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { generateText } from "ai";
import { getAiModel } from "@/lib/ai-provider.server";
import { requireUser, authErrorResponse } from "@/lib/auth.server";

const FileSchema = z.object({
  path: z.string().max(512),
  content: z.string().max(80_000),
  kind: z.enum(["sql", "key"]).optional(),
});

const BodySchema = z.object({
  repoFullName: z.string().min(1).max(500),
  branch: z.string().max(200).optional(),
  files: z.array(FileSchema).max(400),
  topLevel: z.array(z.string()).max(80).optional(),
});

const SYSTEM = `You are the Repository Analyst — a codebase intelligence agent.
Given a set of files from a repository, extract a compact structured knowledge
graph that other AI specialists (Database, Backend, Migration, Query, Docs,
Security Architects) will reuse WITHOUT re-reading the repo.

Return ONLY valid JSON that matches this schema exactly (no markdown, no prose):
{
  "summary": "string — 1-3 sentences describing what this app does",
  "techStack": {
    "language": "string",
    "frameworks": ["string"],
    "databases": ["string"],
    "libraries": ["string"]
  },
  "modules": [{ "name": "string", "description": "string", "files": ["string"] }],
  "entities": [
    { "name": "string", "description": "string",
      "fields": [{ "name": "string", "type": "string", "note": "string" }],
      "source": ["string"] }
  ],
  "relationships": [
    { "from": "string", "to": "string",
      "kind": "one-to-one|one-to-many|many-to-many|reference",
      "via": "string" }
  ],
  "apis": [{ "method": "string", "path": "string", "handler": "string", "file": "string", "purpose": "string" }],
  "forms": [{ "name": "string", "fields": ["string"], "validation": ["string"], "file": "string" }],
  "enums": [{ "name": "string", "values": ["string"], "file": "string" }],
  "workflows": [{ "name": "string", "steps": ["string"] }],
  "auth": { "strategy": "string", "providers": ["string"], "roles": ["string"], "permissions": ["string"], "notes": "string" }
}

Rules:
- Be exhaustive on entities and relationships — this is the primary product.
- Infer entities from ORM models, prisma/drizzle schemas, Zod schemas, SQL files,
  form field groupings, and API payloads.
- Omit unknown fields as empty arrays / empty strings — never invent facts.`;

function extractJson(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("model did not return JSON");
  return JSON.parse(candidate.slice(start, end + 1));
}

export const Route = createFileRoute("/api/architect/analyze-repo")({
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
              JSON.stringify({ success: false, error: "Invalid body", details: parsed.error.issues }),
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

          const filesBlock = parsed.data.files
            .map((f) => `--- FILE ${f.path} ---\n${f.content}`)
            .join("\n\n")
            .slice(0, 400_000);

          const userMessage = [
            `Repository: ${parsed.data.repoFullName}${parsed.data.branch ? " @ " + parsed.data.branch : ""}`,
            `Top-level: ${(parsed.data.topLevel ?? []).join(", ")}`,
            `File count: ${parsed.data.files.length}`,
            "",
            filesBlock,
          ].join("\n");

          const { text } = await generateText({
            model,
            system: SYSTEM,
            prompt: userMessage,
          });

          let json: any;
          try {
            json = extractJson(text);
          } catch (e) {
            return new Response(
              JSON.stringify({ success: false, error: "Model did not return valid JSON", raw: text.slice(0, 4000) }),
              { status: 502, headers: { "Content-Type": "application/json" } },
            );
          }

          const knowledge = {
            version: 1 as const,
            summary: json.summary ?? "",
            techStack: json.techStack ?? {},
            modules: json.modules ?? [],
            entities: json.entities ?? [],
            relationships: json.relationships ?? [],
            apis: json.apis ?? [],
            forms: json.forms ?? [],
            enums: json.enums ?? [],
            workflows: json.workflows ?? [],
            auth: json.auth ?? {},
            sourceRepo: parsed.data.repoFullName,
            sourceBranch: parsed.data.branch,
            sourceFileCount: parsed.data.files.length,
            analyzedAt: new Date().toISOString(),
          };

          return new Response(JSON.stringify({ success: true, knowledge }), {
            headers: { "Content-Type": "application/json" },
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          console.error("[api/architect/analyze-repo]", msg);
          return new Response(JSON.stringify({ success: false, error: msg }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});
