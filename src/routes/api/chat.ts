// src/routes/api/chat.ts
// Streaming chat endpoint with tools for schema/repo aware DB assistance.
import { createFileRoute } from "@tanstack/react-router";
import { convertToModelMessages, streamText, stepCountIs, tool, type UIMessage } from "ai";
import { z } from "zod";
import { getAiModel } from "@/lib/ai-provider.server";

interface ConnectionPayload {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  sslMode: "require" | "disable" | "prefer";
  engineLabel?: string;
}

interface RepoFile {
  path: string;
  content: string;
  kind: "sql" | "key";
}

interface ChatBody {
  messages: UIMessage[];
  connection: ConnectionPayload | null;
  schema: unknown;
  repo: { fullName: string; branch: string; files: RepoFile[] } | null;
}

function truncate(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n)}\n…[truncated ${s.length - n} chars]` : s;
}

function buildSystem(body: ChatBody): string {
  const lines: string[] = [
    "You are SchemaPilot's Architect AI — a senior database migration engineer that lives inside a chat.",
    "You answer questions about the user's schema/repo AND, when asked for any schema change, follow the Architect workflow end-to-end in the same conversation.",
    "",
    "ARCHITECT WORKFLOW (use whenever the user asks for a schema change, new table, column, index, rename, drop, etc.):",
    "1. Detect existing conventions from the schema snapshot and/or repo: PK strategy (uuid vs serial), naming (snake_case vs camelCase), timestamps (created_at/updated_at), soft-delete, FK style, RLS adoption, pluralization.",
    "2. Briefly state the conventions you'll follow and the affected tables.",
    "3. Call the `propose_sql` tool with: rationale, forward `migrationSql`, matching `rollbackSql`, `affectedTables`, `potentialRisks`, `lockingWarnings`, `confidenceScore` (0–1), and `conventionsDetected` tags. The migration MUST follow detected conventions exactly and use zero-downtime patterns (CREATE INDEX CONCURRENTLY, nullable-then-backfill-then-NOT NULL, shadow columns for renames, etc.).",
    "4. After proposing, wait for the user to ask to apply. Only then call `apply_sql` (which requires UI approval).",
    "",
    "GENERAL RULES:",
    "- Be concise. Use markdown. Use fenced ```sql blocks when showing SQL inline outside of tool calls.",
    "- Prefer calling tools over guessing. Use `run_select` for live data questions, `search_repo` to read repo files.",
    "- Never call `apply_sql` without first calling `propose_sql` in the same thread.",
    "- For non-PostgreSQL engines, `apply_sql` and `run_select` are unavailable — emit native SQL/DDL for the user to run manually.",
  ];

  if (body.connection) {
    lines.push(
      "",
      `ACTIVE CONNECTION: ${body.connection.engineLabel ?? "PostgreSQL"} @ ${body.connection.host}:${body.connection.port}/${body.connection.database}`,
    );
  } else {
    lines.push("", "ACTIVE CONNECTION: none");
  }

  if (body.schema) {
    lines.push("", "LIVE SCHEMA SNAPSHOT (JSON, possibly truncated):");
    lines.push(truncate(JSON.stringify(body.schema), 40000));
  }

  if (body.repo) {
    lines.push(
      "",
      `GITHUB REPO IN CONTEXT: ${body.repo.fullName}@${body.repo.branch} (${body.repo.files.length} files collected)`,
      "Use the `search_repo` tool to read file contents. A short index follows:",
      body.repo.files.map((f) => `- ${f.path} [${f.kind}]`).join("\n"),
    );
  }

  return lines.join("\n");
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = (await request.json().catch(() => null)) as ChatBody | null;
        if (!body || !Array.isArray(body.messages)) {
          return new Response("Invalid body", { status: 400 });
        }

        let model;
        try {
          model = getAiModel(request);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          return new Response(msg, { status: 400 });
        }

        const conn = body.connection;
        const isPg = !!conn; // assume postgres for live queries; non-pg engines won't pass connection

        const tools = {
          search_repo: tool({
            description:
              "Return the full content of one collected repository file by exact path. Use this to inspect migrations, schema files, or ORM models.",
            inputSchema: z.object({ path: z.string().min(1).max(512) }),
            execute: async ({ path }) => {
              const f = body.repo?.files.find((x) => x.path === path);
              if (!f) return { error: `File not found in collected set: ${path}` };
              return { path: f.path, content: truncate(f.content, 30000) };
            },
          }),
          propose_sql: tool({
            description:
              "Draft a forward migration (and rollback) following detected conventions and zero-downtime patterns. Returns the structured proposal for the user to review. Does NOT execute.",
            inputSchema: z.object({
              rationale: z.string().min(1).max(2000),
              migrationSql: z.string().min(1).max(50000),
              rollbackSql: z.string().max(50000).optional(),
              affectedTables: z.array(z.string()).max(50).optional(),
              potentialRisks: z.array(z.string()).max(20).optional(),
              lockingWarnings: z.array(z.string()).max(20).optional(),
              confidenceScore: z.number().min(0).max(1).optional(),
              conventionsDetected: z.array(z.string()).max(20).optional(),
            }),
            execute: async (input) => ({ ...input, status: "proposed" as const }),
          }),
          run_select: tool({
            description:
              "Run a read-only SELECT (or EXPLAIN/SHOW) against the active PostgreSQL connection and return up to 50 rows. Rejected for non-SELECT statements.",
            inputSchema: z.object({ sql: z.string().min(1).max(8000) }),
            execute: async ({ sql }) => {
              if (!isPg || !conn) return { error: "No active PostgreSQL connection." };
              const trimmed = sql.trim().replace(/;+\s*$/, "");
              if (!/^(select|with|explain|show)\b/i.test(trimmed)) {
                return { error: "Only SELECT/WITH/EXPLAIN/SHOW are allowed." };
              }
              try {
                const { buildConnectionString, withClient } = await import("@/lib/pg-pool.server");
                const cs = buildConnectionString(conn);
                const rows = await withClient(cs, async (c) => {
                  const r = await c.query(`${trimmed} LIMIT 50`);
                  return r.rows;
                });
                return { rowCount: rows.length, rows: rows.slice(0, 50) };
              } catch (err) {
                return { error: err instanceof Error ? err.message : String(err) };
              }
            },
          }),
          apply_sql: tool({
            description:
              "Execute a previously proposed migration against the active PostgreSQL connection. Wraps in a transaction. Requires the user to approve in the UI.",
            inputSchema: z.object({
              sql: z.string().min(1).max(100000),
              summary: z.string().min(1).max(500),
            }),
            needsApproval: true,
            execute: async ({ sql }) => {
              if (!isPg || !conn) return { error: "No active PostgreSQL connection." };
              try {
                const { buildConnectionString, createPgClient } = await import("@/lib/pg-pool.server");
                const cs = buildConnectionString(conn);
                const client = await createPgClient({ connectionString: cs, statementTimeoutMs: 60_000 });
                try {
                  await client.query("BEGIN");
                  await client.query(sql);
                  await client.query("COMMIT");
                  return { status: "applied" as const };
                } catch (err) {
                  try { await client.query("ROLLBACK"); } catch { /* ignore */ }
                  return { error: err instanceof Error ? err.message : String(err) };
                } finally {
                  try { await client.end(); } catch { /* ignore */ }
                }
              } catch (err) {
                return { error: err instanceof Error ? err.message : String(err) };
              }
            },
          }),
        };

        const result = streamText({
          model,
          system: buildSystem(body),
          messages: await convertToModelMessages(body.messages),
          tools,
          stopWhen: stepCountIs(50),
        });

        return result.toUIMessageStreamResponse({ originalMessages: body.messages });
      },
    },
  },
});
