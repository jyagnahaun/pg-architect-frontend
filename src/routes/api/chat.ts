// src/routes/api/chat.ts
// Streaming chat endpoint with tools for schema/repo aware DB assistance.
import { createFileRoute } from "@tanstack/react-router";
import {
  convertToModelMessages,
  streamText,
  stepCountIs,
  tool,
  createUIMessageStream,
  createUIMessageStreamResponse,
  type UIMessage,
} from "ai";
import { z } from "zod";
import { getAiModel } from "@/lib/ai-provider.server";
import { runArchitectureAnalysis } from "@/lib/architecture-analyzer";
import { requireUser, authErrorResponse } from "@/lib/auth.server";

interface CustomConventions {
  enabled: boolean;
  pkType: string;
  namingPattern: string;
  requiredAuditColumns: string[];
  rules: string;
}

function formatCustomConventionsForPrompt(c: CustomConventions): string | null {
  if (!c.enabled) return null;
  const lines: string[] = ["USER-DEFINED CUSTOM CONVENTIONS (MANDATORY — override auto-detected conventions):"];
  if (c.pkType) lines.push(`- Primary key type: ${c.pkType}`);
  if (c.namingPattern) lines.push(`- Naming pattern: ${c.namingPattern}`);
  if (c.requiredAuditColumns?.length)
    lines.push(`- Required audit columns on every new table: ${c.requiredAuditColumns.join(", ")}`);
  if (c.rules?.trim()) lines.push(`- Additional rules:\n${c.rules.trim()}`);
  if (lines.length === 1) return null;
  lines.push(
    "You MUST validate every proposed migration against these rules. If a request would violate them, point it out before calling propose_sql, and either adjust the DDL to comply or ask the user how to proceed.",
  );
  return lines.join("\n");
}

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
  customConventions?: CustomConventions | null;
}

function truncate(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n)}\n…[truncated ${s.length - n} chars]` : s;
}

function buildSystem(body: ChatBody, architectureAnalysis?: string): string {
  const hasContext = !!body.schema || !!body.repo;
  if (!hasContext) {
    return [
      "You are SchemaPilot's general AI assistant.",
      "Since there is no active database schema or repository context loaded, answer the user's questions generally.",
      "Provide helpful, concise general software engineering, coding, SQL, or database design advice.",
      "Do NOT try to analyze specific schemas/repos, run DDL queries, or follow SchemaPilot migration workflows, as they are unavailable in this general conversation mode.",
    ].join("\n");
  }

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
    "- Prefer calling tools over guessing. Use `run_select` for live data questions, `search_repo` to read repo files, `describe_table` to get detailed table structures, `grep_repo` to search inside collected repo files, `detect_drift` to compare the live schema against baseline SQL in the repo, `analyze_impact` to find all code touching a table/column before changing it, and `explain_sql` to estimate cost/locking of a proposed DDL or query.",
    "- Before calling `propose_sql` for a schema change, call `analyze_impact` for each affected table/column and (when a baseline exists in repo) `detect_drift` to surface anything that already drifted.",
    "- For DDL touching existing tables, call `explain_sql` on a representative query against the affected table and summarise locking warnings inside `propose_sql`.",
    "- Never call `apply_sql` without first calling `propose_sql` in the same thread.",
    "- For non-PostgreSQL engines, `apply_sql`, `run_select`, and `explain_sql` are unavailable — emit native SQL/DDL for the user to run manually.",
  ];

  const customText = body.customConventions
    ? formatCustomConventionsForPrompt(body.customConventions)
    : null;
  if (customText) {
    lines.push("", customText);
  }

  if (architectureAnalysis) {
    lines.push(
      "",
      "--- ARCHITECTURAL ANALYSIS PASS RESULTS (AUTHORITATIVE) ---",
      "You MUST base your response on this pre-generation analysis. Never skip these guidelines, affected/related tables, or risks:",
      architectureAnalysis,
      "-----------------------------------------------------------",
    );
  }

  // Force Analysis Before Solution & Understanding as Primary Objective:
  lines.push(
    "",
    "FORCE ANALYSIS BEFORE SOLUTION:",
    "You are a software architect. NEVER generate code immediately without showing analysis first.",
    "Follow these steps in your response:",
    "Step 1: Analyze repository structure and existing patterns.",
    "Step 2: Analyze schema dependencies and relationships.",
    "Step 3: Identify affected files and tables.",
    "Step 4: Explain your understanding and rationale clearly.",
    "Step 5: Only then propose/generate code or call `propose_sql`.",
    "",
    "PRIMARY OBJECTIVE:",
    "Understand the repository and schema, and establish relationships/impacts.",
    "SECONDARY OBJECTIVE:",
    "Generate the final solution/migration. Spend your reasoning budget explaining understanding first."
  );

  if (body.connection) {
    lines.push(
      "",
      `ACTIVE CONNECTION: ${body.connection.engineLabel ?? "PostgreSQL"} @ ${body.connection.host}:${body.connection.port}/${body.connection.database}`,
    );
  } else {
    lines.push("", "ACTIVE CONNECTION: none");
  }

  if (body.schema) {
    lines.push("", "LIVE SCHEMA SUMMARY:");
    const schemaObj = body.schema as any;
    lines.push(`Database: ${schemaObj.databaseName ?? "unknown"} (${schemaObj.tables?.length ?? 0} tables, ${schemaObj.views?.length ?? 0} views, ${schemaObj.materializedViews?.length ?? 0} materialized views)`);
    if (schemaObj.tables && schemaObj.tables.length > 0) {
      lines.push("Tables:");
      schemaObj.tables.forEach((t: any) => {
        const cols = t.columns ? t.columns.map((c: any) => `${c.name} (${c.dataType})`).join(", ") : "";
        lines.push(`- Table "${t.name}" (${t.columns?.length ?? 0} columns: ${truncate(cols, 150)})`);
      });
    }
    if (schemaObj.views && schemaObj.views.length > 0) {
      lines.push("Views:");
      schemaObj.views.forEach((v: any) => {
        lines.push(`- View "${v.name}"`);
      });
    }
    if (schemaObj.materializedViews && schemaObj.materializedViews.length > 0) {
      lines.push("Materialized Views:");
      schemaObj.materializedViews.forEach((mv: any) => {
        lines.push(`- Materialized View "${mv.name}"`);
      });
    }
    lines.push("\nUse the `describe_table` tool to retrieve detailed column properties, indexes, constraints, triggers, and RLS policies for specific tables/views.");
  }

  if (body.repo) {
    lines.push(
      "",
      `GITHUB REPO IN CONTEXT: ${body.repo.fullName}@${body.repo.branch} (${body.repo.files.length} files collected)`,
      "Use the `search_repo` tool to read file contents and `grep_repo` to search inside collected repo files. A short index follows:",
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

        let userId: string;
        try {
          userId = (await requireUser(request)).userId;
        } catch (err) {
          return authErrorResponse(err);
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

        const lastUserMsg = body.messages[body.messages.length - 1];
        const promptText = (lastUserMsg?.parts ?? [])
          .filter((p: any) => p?.type === "text")
          .map((p: any) => p.text)
          .join("\n");

        const hasContext = !!body.schema || !!body.repo;
        let architectureAnalysis = "";
        if (hasContext) {
          try {
            const analysisRes = await runArchitectureAnalysis(
              model,
              promptText,
              body.schema,
              body.repo,
            );
            architectureAnalysis = analysisRes.architectureAnalysis;
          } catch (e) {
            console.error("Architecture analysis pass failed:", e);
          }
        }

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
          describe_table: tool({
            description: "Get the complete detailed schema definition for a specific table or view (including all columns, data types, indexes, constraints, triggers, and RLS policies) from the schema snapshot.",
            inputSchema: z.object({
              tableName: z.string().min(1).max(256),
            }),
            execute: async ({ tableName }) => {
              if (!body.schema) return { error: "No schema snapshot available in context." };
              const schemaObj = body.schema as any;
              const tableNameLower = tableName.toLowerCase();
              const table = schemaObj.tables?.find((t: any) => t.name.toLowerCase() === tableNameLower);
              if (table) return { type: "table", definition: table };

              const view = schemaObj.views?.find((v: any) => v.name.toLowerCase() === tableNameLower);
              if (view) return { type: "view", definition: view };

              const mview = schemaObj.materializedViews?.find((mv: any) => mv.name.toLowerCase() === tableNameLower);
              if (mview) return { type: "materialized_view", definition: mview };

              return { error: `Table/view "${tableName}" not found in schema snapshot.` };
            }
          }),
          grep_repo: tool({
            description: "Search for a query string across all collected repository files. Returns matching lines and paths.",
            inputSchema: z.object({
              query: z.string().min(1).max(256),
              caseInsensitive: z.boolean().optional().default(true),
            }),
            execute: async ({ query, caseInsensitive }) => {
              if (!body.repo || !body.repo.files) {
                return { error: "No repository files available in context." };
              }
              const results: Array<{ path: string; matches: Array<{ line: number; text: string }> }> = [];
              const searchStr = caseInsensitive ? query.toLowerCase() : query;

              for (const file of body.repo.files) {
                const lines = file.content.split("\n");
                const fileMatches: Array<{ line: number; text: string }> = [];

                for (let i = 0; i < lines.length; i++) {
                  const lineText = lines[i];
                  const matchText = caseInsensitive ? lineText.toLowerCase() : lineText;
                  if (matchText.includes(searchStr)) {
                    fileMatches.push({
                      line: i + 1,
                      text: lineText.trim().slice(0, 300),
                    });
                    if (fileMatches.length >= 20) {
                      fileMatches.push({ line: -1, text: "... (more matches truncated)" });
                      break;
                    }
                  }
                }

                if (fileMatches.length > 0) {
                  results.push({ path: file.path, matches: fileMatches });
                }
                if (results.length >= 10) {
                  break;
                }
              }

              return { results, query };
            }
          }),
          detect_drift: tool({
            description:
              "Compare the live schema snapshot against baseline DDL collected from the repository (CREATE TABLE statements in .sql files). Reports tables present only in DB, only in baseline, and column-level differences. Use this before proposing migrations to surface manual changes.",
            inputSchema: z.object({
              tableFilter: z.string().max(256).optional().describe("Optional case-insensitive substring; only tables matching are compared."),
            }),
            execute: async ({ tableFilter }) => {
              const schemaObj = body.schema as any;
              if (!schemaObj?.tables) return { error: "No live schema snapshot available." };
              const files = body.repo?.files ?? [];
              const sqlFiles = files.filter((f) => f.kind === "sql" || /\.sql$/i.test(f.path));
              if (sqlFiles.length === 0)
                return { error: "No baseline .sql files in collected repo. Drift requires a SQL baseline." };

              // Parse CREATE TABLE statements from baseline SQL.
              const baseline: Record<string, { columns: string[]; source: string }> = {};
              const createRe = /create\s+table\s+(?:if\s+not\s+exists\s+)?(?:"?[\w]+"?\.)?"?([\w]+)"?\s*\(([\s\S]*?)\)\s*;/gi;
              for (const f of sqlFiles) {
                let m: RegExpExecArray | null;
                while ((m = createRe.exec(f.content))) {
                  const name = m[1].toLowerCase();
                  const body = m[2];
                  const cols = body
                    .split(/,(?![^()]*\))/g)
                    .map((s) => s.trim())
                    .filter((s) => s && !/^(primary\s+key|foreign\s+key|unique|check|constraint)\b/i.test(s))
                    .map((s) => (s.match(/^"?([\w]+)"?/)?.[1] ?? "").toLowerCase())
                    .filter(Boolean);
                  baseline[name] = { columns: cols, source: f.path };
                }
              }

              const filter = tableFilter?.toLowerCase();
              const liveTables: Record<string, string[]> = {};
              for (const t of schemaObj.tables) {
                const n = t.name.toLowerCase();
                if (filter && !n.includes(filter)) continue;
                liveTables[n] = (t.columns ?? []).map((c: any) => c.name.toLowerCase());
              }

              const onlyInDb: string[] = [];
              const onlyInBaseline: string[] = [];
              const columnDiffs: Array<{ table: string; missingInDb: string[]; missingInBaseline: string[] }> = [];

              for (const name of Object.keys(liveTables)) {
                if (!baseline[name]) {
                  onlyInDb.push(name);
                  continue;
                }
                const liveSet = new Set(liveTables[name]);
                const baseSet = new Set(baseline[name].columns);
                const missingInDb = [...baseSet].filter((c) => !liveSet.has(c));
                const missingInBaseline = [...liveSet].filter((c) => !baseSet.has(c));
                if (missingInDb.length || missingInBaseline.length) {
                  columnDiffs.push({ table: name, missingInDb, missingInBaseline });
                }
              }
              for (const name of Object.keys(baseline)) {
                if (!liveTables[name] && (!filter || name.includes(filter))) onlyInBaseline.push(name);
              }

              const driftCount = onlyInDb.length + onlyInBaseline.length + columnDiffs.length;
              return {
                baselineFileCount: sqlFiles.length,
                baselineTableCount: Object.keys(baseline).length,
                liveTableCount: Object.keys(liveTables).length,
                driftCount,
                onlyInDb,
                onlyInBaseline,
                columnDiffs,
              };
            },
          }),
          analyze_impact: tool({
            description:
              "Find every file/line in the collected repo that references a given table or column. Use before proposing any schema change to enumerate the downstream code impact (ORM models, raw SQL, API handlers).",
            inputSchema: z.object({
              table: z.string().min(1).max(128),
              column: z.string().max(128).optional(),
            }),
            execute: async ({ table, column }) => {
              const files = body.repo?.files ?? [];
              if (files.length === 0) return { error: "No repo files in context." };
              const needles = [table, ...(column ? [column, `${table}.${column}`, `${table}_${column}`] : [])];
              const reList = needles.map((n) => new RegExp(`\\b${n.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\$&")}\\b`, "i"));
              const hits: Array<{ path: string; lines: Array<{ line: number; text: string; needle: string }> }> = [];
              for (const f of files) {
                const lines = f.content.split("\n");
                const matches: Array<{ line: number; text: string; needle: string }> = [];
                for (let i = 0; i < lines.length; i++) {
                  for (let k = 0; k < reList.length; k++) {
                    if (reList[k].test(lines[i])) {
                      matches.push({ line: i + 1, text: lines[i].trim().slice(0, 240), needle: needles[k] });
                      break;
                    }
                  }
                  if (matches.length >= 15) {
                    matches.push({ line: -1, text: "…(more truncated)", needle: "" });
                    break;
                  }
                }
                if (matches.length) hits.push({ path: f.path, lines: matches });
                if (hits.length >= 30) break;
              }
              const byKind: Record<string, number> = {};
              for (const h of hits) {
                const ext = h.path.split(".").pop()?.toLowerCase() ?? "";
                byKind[ext] = (byKind[ext] ?? 0) + 1;
              }
              return { table, column: column ?? null, fileMatchCount: hits.length, byExtension: byKind, hits };
            },
          }),
          explain_sql: tool({
            description:
              "Run `EXPLAIN` (plan only, no ANALYZE) against the live PostgreSQL connection to estimate cost and detect sequential scans / lock-heavy plans for a SELECT or DDL statement. Returns the plan rows. PostgreSQL only.",
            inputSchema: z.object({
              sql: z.string().min(1).max(8000),
              analyze: z.boolean().optional().default(false).describe("Set true ONLY in a non-production environment; runs EXPLAIN ANALYZE which executes the query."),
            }),
            execute: async ({ sql, analyze }) => {
              if (!isPg || !conn) return { error: "No active PostgreSQL connection." };
              const trimmed = sql.trim().replace(/;+\s*$/, "");
              const head = trimmed.toLowerCase();
              if (analyze && !/^(select|with)\b/.test(head)) {
                return { error: "EXPLAIN ANALYZE is only allowed for SELECT/WITH here." };
              }
              try {
                const { buildConnectionString, withClient } = await import("@/lib/pg-pool.server");
                const cs = buildConnectionString(conn);
                const rows = await withClient(cs, async (c) => {
                  const r = await c.query(`EXPLAIN ${analyze ? "(ANALYZE, BUFFERS, FORMAT TEXT) " : ""}${trimmed}`);
                  return r.rows;
                });
                const plan = rows.map((r: any) => r["QUERY PLAN"]).join("\n");
                const warnings: string[] = [];
                if (/Seq Scan/i.test(plan)) warnings.push("Plan contains a Sequential Scan; consider an index.");
                if (/cost=\d+\.\d+\.\.(\d+)\.\d+/.test(plan)) {
                  const max = Math.max(
                    ...[...plan.matchAll(/cost=\d+\.\d+\.\.(\d+)\.\d+/g)].map((m) => Number(m[1])),
                  );
                  if (max > 100000) warnings.push(`High estimated cost (~${max}).`);
                }
                if (/^\s*(create\s+index(?!\s+concurrently)|alter\s+table)/i.test(trimmed))
                  warnings.push("DDL takes ACCESS EXCLUSIVE / SHARE locks. Use CREATE INDEX CONCURRENTLY where possible.");
                return { plan, warnings };
              } catch (err) {
                return { error: err instanceof Error ? err.message : String(err) };
              }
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
              createdDetails: z.array(
                z.object({
                  name: z.string(),
                  purpose: z.string(),
                  columns: z.array(
                    z.object({
                      name: z.string(),
                      type: z.string(),
                      description: z.string(),
                    })
                  ),
                })
              ).optional(),
            }),
            execute: async (input) => {
              if (userId && conn) {
                try {
                  const { withClient } = await import("@/lib/pg-pool.server");
                  const dbUrl = process.env.DATABASE_URL || process.env.AUTH_DATABASE_URL;
                  if (dbUrl) {
                    const connId = await withClient(dbUrl, async (dbClient) => {
                      const res = await dbClient.query(
                        "SELECT id FROM db_connections WHERE user_id = $1 AND host = $2 AND port = $3 AND database_name = $4 LIMIT 1",
                        [userId, conn.host, conn.port, conn.database]
                      );
                      return res.rows[0]?.id || null;
                    });

                    if (connId) {
                      const name = `Migration for ${input.affectedTables?.join(", ") || "schema updates"}`;
                      const aiOutput = {
                        affectedTables: input.affectedTables || [],
                        potentialRisks: input.potentialRisks || [],
                        lockingWarnings: input.lockingWarnings || [],
                        confidenceScore: input.confidenceScore || 0,
                        conventionsDetected: input.conventionsDetected || [],
                        createdDetails: input.createdDetails || []
                      };

                      await withClient(dbUrl, async (dbClient) => {
                        await dbClient.query(
                          `INSERT INTO migrations 
                           (user_id, db_connection_id, name, description, status, type, generated_sql_up, generated_sql_down, ai_output_json) 
                           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
                          [
                            userId,
                            connId,
                            name,
                            input.rationale || "",
                            "pending",
                            "forward",
                            input.migrationSql,
                            input.rollbackSql || null,
                            JSON.stringify(aiOutput)
                          ]
                        );
                      });
                    }
                  }
                } catch (dbErr) {
                  console.error("Failed to automatically save migration proposal to database:", dbErr);
                }
              }
              return { ...input, status: "proposed" as const };
            },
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
                const { buildConnectionString, createPgClient, withClient } = await import("@/lib/pg-pool.server");
                const cs = buildConnectionString(conn);
                const client = await createPgClient({ connectionString: cs, statementTimeoutMs: 60_000 });
                try {
                  await client.query("BEGIN");
                  await client.query(sql);
                  await client.query("COMMIT");

                  if (userId) {
                    const dbUrl = process.env.DATABASE_URL || process.env.AUTH_DATABASE_URL;
                    if (dbUrl) {
                      try {
                        await withClient(dbUrl, async (dbClient) => {
                          await dbClient.query(
                            `UPDATE migrations 
                             SET status = 'applied', applied_at = NOW(), applied_by_user_id = $1, updated_at = NOW() 
                             WHERE user_id = $1 AND generated_sql_up = $2 AND status = 'pending'`,
                            [userId, sql]
                          );
                        });
                      } catch (dbErr) {
                        console.error("Failed to update migration status in DB:", dbErr);
                      }
                    }
                  }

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

        const modelMessages = await convertToModelMessages(body.messages);
        const stream = createUIMessageStream({
          originalMessages: body.messages,
          onError: (error) => {
            console.error("[api/chat] stream error:", error);
            return error instanceof Error ? error.message : String(error);
          },
          execute: ({ writer }) => {
            // Surface the pre-generation Understanding Report as a visible part if context exists.
            if (hasContext && architectureAnalysis) {
              writer.write({
                type: "data-analysis",
                id: `analysis-${Date.now()}`,
                data: { text: architectureAnalysis },
              });
            }

            const result = streamText({
              model,
              system: buildSystem(body, architectureAnalysis),
              messages: modelMessages,
              tools: hasContext ? tools : undefined,
              stopWhen: stepCountIs(50),
            });

            writer.merge(result.toUIMessageStream());
          },
        });

        return createUIMessageStreamResponse({ stream });
      },
    },
  },
});
