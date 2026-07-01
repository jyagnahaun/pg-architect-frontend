import { useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { toast } from "sonner";
import { Database, GitBranch, Settings2, Trash2 } from "lucide-react";
import { motion, LayoutGroup } from "framer-motion";
import authStore from "../../store/authStore";

import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputSubmit,
  PromptInputFooter,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import {
  Tool,
  ToolHeader,
  ToolContent,
  ToolInput,
  ToolOutput,
} from "@/components/ai-elements/tool";
import { MigrationReview } from "@/components/architect/MigrationReview";

import { useConnectionStore } from "@/stores/connection.store";
import { useChatThreadStore, type ContextSource } from "@/stores/chat-thread.store";
import { useCustomConventionsStore } from "@/stores/custom-conventions.store";
import { getEngine } from "@/lib/db-engines";
import { useAiSettingsStore } from "@/stores/ai-settings.store";

export function ChatPanel() {
  const active = useConnectionStore((s) =>
    s.connections.find((c) => c.id === s.activeConnectionId) ?? null,
  );
  const schema = useConnectionStore((s) =>
    active ? s.schemaCache[active.id] ?? null : null,
  );

  const {
    messages: stored,
    setMessages: setStored,
    pendingPrompt,
    setPendingPrompt,
    contextSource,
    setContextSource,
    repoScan,
    setRepoScan,
    reset,
  } = useChatThreadStore();

  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const includeSchema = contextSource === "schema" || contextSource === "both";
  const includeRepo = contextSource === "repo" || contextSource === "both";

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        prepareSendMessagesRequest: ({ messages }) => {
          const settings = useAiSettingsStore.getState();
          const conventions = useCustomConventionsStore.getState();
          return {
            body: {
              messages,
              connection:
                active && (active.dbType ?? "postgresql") === "postgresql"
                  ? {
                      host: active.host,
                      port: active.port,
                      database: active.database,
                      username: active.username,
                      password: active.password,
                      sslMode: active.sslMode,
                      engineLabel: getEngine(active.engine).label,
                    }
                  : null,
              schema: includeSchema ? schema : null,
              repo: includeRepo ? repoScan : null,
              customConventions: conventions.enabled
                ? {
                    enabled: conventions.enabled,
                    pkType: conventions.pkType,
                    namingPattern: conventions.namingPattern,
                    requiredAuditColumns: conventions.requiredAuditColumns,
                    rules: conventions.rules,
                  }
                : null,
            },
            headers: {
              "x-ai-provider": settings.provider,
              "x-ai-model": settings.model,
              "x-ai-api-key": settings.apiKey,
              "Authorization": `Bearer ${authStore.getAuthToken()}`,
            },
          };
        },
      }),
    [active, schema, includeSchema, includeRepo, repoScan],
  );

  const syncChat = useChatThreadStore((s) => s.syncMessages);

  const { messages, sendMessage, status, addToolResult } = useChat({
    id: "schemapilot-shared-thread",
    messages: stored,
    transport,
    onFinish: () => {
      void syncChat();
    },
    onError: (err) => toast.error("Chat error", { description: err.message }),
  });

  // Sync messages back to store (in-memory mirror, no persistence)
  useEffect(() => {
    setStored(messages);
  }, [messages, setStored]);

  // Context source auto fallback if current source becomes disabled
  useEffect(() => {
    if (contextSource === "both" && (!schema || !repoScan)) {
      if (schema) setContextSource("schema");
      else if (repoScan) setContextSource("repo");
    } else if (contextSource === "schema" && !schema) {
      if (repoScan) setContextSource("repo");
    } else if (contextSource === "repo" && !repoScan) {
      if (schema) setContextSource("schema");
    }
  }, [schema, repoScan, contextSource, setContextSource]);

  // Pending prompt prefill from Architect/GitHub pages
  useEffect(() => {
    if (pendingPrompt) {
      setInput(pendingPrompt);
      setPendingPrompt(null);
      textareaRef.current?.focus();
    }
  }, [pendingPrompt, setPendingPrompt]);

  useEffect(() => {
    textareaRef.current?.focus();
  }, [status]);

  const handleSubmit = (
    message: { text?: string },
    e: React.FormEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();
    const text = (message.text ?? input).trim();
    if (!text || status === "submitted" || status === "streaming") return;
    void sendMessage({ text });
    setInput("");
  };

  const handleClear = () => {
    reset();
  };

  const isLoading = status === "submitted" || status === "streaming";
  const conv = useCustomConventionsStore();
  const [convOpen, setConvOpen] = useState(false);

  const isEmpty = messages.length === 0;

  const toolbar = (
    <motion.div
      layout="position"
      layoutId="chat-toolbar"
      transition={{ type: "spring", stiffness: 260, damping: 30 }}
      className="w-full"
    >
      <div className="px-8 py-3 border-b border-white/8 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#8b949e]">Context:</span>
          {(["schema", "repo", "both"] as ContextSource[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setContextSource(s)}
              disabled={
                (s === "schema" && !schema) ||
                (s === "repo" && !repoScan) ||
                (s === "both" && (!schema || !repoScan))
              }
              className={`px-2 py-0.5 rounded-md border transition disabled:opacity-40 ${
                contextSource === s
                  ? "border-blue-500/60 bg-blue-500/10 text-blue-600"
                  : "border-white/10 text-[#8b949e] hover:text-[#e6edf3]"
              }`}
            >
              {s === "schema" ? "Schema" : s === "repo" ? "Repo" : "Both"}
            </button>
          ))}
          <span className="mx-2 text-white/10">|</span>
          <span className="inline-flex items-center gap-1 text-[#8b949e]">
            <Database className="h-3 w-3" />
            {schema && active
              ? `${active.label} · ${schema.tables.length} tables`
              : "no synced schema"}
          </span>
          <span className="inline-flex items-center gap-1 text-[#8b949e]">
            <GitBranch className="h-3 w-3" />
            {repoScan ? `${repoScan.fullName} · ${repoScan.files.length} files` : "no repo scan"}
          </span>
          {repoScan && (
            <button
              type="button"
              onClick={() => setRepoScan(null)}
              className="text-[10px] text-[#8b949e] hover:text-[#e6edf3] underline"
            >
              clear repo
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setConvOpen((o) => !o)}
            className={`text-xs flex items-center gap-1 px-2 py-0.5 rounded-md border ${
              conv.enabled
                ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-200"
                : "border-white/10 text-[#8b949e] hover:text-[#e6edf3]"
            }`}
            title="Custom conventions"
          >
            <Settings2 className="h-3 w-3" /> Conventions{conv.enabled ? " · on" : ""}
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="text-xs text-[#8b949e] hover:text-[#e6edf3] flex items-center gap-1"
          >
            <Trash2 className="h-3 w-3" /> Clear
          </button>
        </div>
      </div>

      {convOpen && (
        <div className="px-8 py-3 border-b border-white/8 bg-white/[0.02] grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <label className="flex items-center gap-2 col-span-full">
            <input
              type="checkbox"
              checked={conv.enabled}
              onChange={(e) => conv.setAll({ enabled: e.target.checked })}
            />
            <span className="text-[#e6edf3]">Enforce my custom conventions in every migration</span>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[#8b949e]">Preferred PK type</span>
            <input
              type="text"
              placeholder="e.g. uuid, bigserial"
              value={conv.pkType}
              onChange={(e) => conv.setAll({ pkType: e.target.value })}
              className="bg-black/30 border border-white/10 rounded-md px-2 py-1 text-[#e6edf3]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[#8b949e]">Naming pattern</span>
            <input
              type="text"
              placeholder="e.g. snake_case, camelCase"
              value={conv.namingPattern}
              onChange={(e) => conv.setAll({ namingPattern: e.target.value })}
              className="bg-black/30 border border-white/10 rounded-md px-2 py-1 text-[#e6edf3]"
            />
          </label>
          <label className="flex flex-col gap-1 col-span-full">
            <span className="text-[#8b949e]">Required audit columns (comma-separated)</span>
            <input
              type="text"
              placeholder="created_at, updated_at, created_by"
              value={conv.requiredAuditColumns.join(", ")}
              onChange={(e) =>
                conv.setAll({
                  requiredAuditColumns: e.target.value
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              className="bg-black/30 border border-white/10 rounded-md px-2 py-1 text-[#e6edf3]"
            />
          </label>
          <label className="flex flex-col gap-1 col-span-full">
            <span className="text-[#8b949e]">Additional rules</span>
            <textarea
              rows={3}
              placeholder="e.g. All FK columns must end in _id. All tables must have RLS enabled."
              value={conv.rules}
              onChange={(e) => conv.setAll({ rules: e.target.value })}
              className="bg-black/30 border border-white/10 rounded-md px-2 py-1 text-[#e6edf3] font-mono"
            />
          </label>
        </div>
      )}
    </motion.div>
  );

  const composer = (
    <motion.div
      layout="position"
      layoutId="chat-composer"
      transition={{ type: "spring", stiffness: 260, damping: 30 }}
      className="w-full px-8"
    >
      <PromptInput onSubmit={handleSubmit}>
        <PromptInputTextarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            active
              ? `Ask about ${active.database}…`
              : "Connect a database first, then ask anything…"
          }
          autoFocus
        />
        <PromptInputFooter className="justify-end">
          <PromptInputSubmit
            status={status}
            disabled={!input.trim() || isLoading}
          />
        </PromptInputFooter>
      </PromptInput>
    </motion.div>
  );

  return (
    <div className="flex flex-col h-full max-w-5xl mx-auto w-full">
      <LayoutGroup>
        {isEmpty ? (
          <div className="flex flex-col items-center justify-center flex-1 w-full gap-6 py-10">
            <motion.div
              layout="position"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="text-center mb-2"
            >
              <h1 className="page-title text-3xl md:text-4xl">What schema shall we ship?</h1>
              <p className="text-sm text-[#8b949e] mt-2">
                Ask anything about your database, repo, or migrations.
              </p>
            </motion.div>
            {composer}
            {toolbar}
            <motion.div
              layout="position"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="text-xs text-[#6e7681] text-center px-8 max-w-xl"
            >
              Try: <em>"What tables are missing indexes on foreign keys?"</em> or{" "}
              <em>"Add a soft-delete column to users and propose the migration."</em>
            </motion.div>
          </div>
        ) : (
          <>
            {toolbar}
            <Conversation className="flex-1 min-h-0">
              <ConversationContent className="px-8 py-6 space-y-4">
                {messages.map((m) => (
                  <Message key={m.id} from={m.role}>
                    <MessageContent>
                      {m.parts.map((part, i) => {
                        if (part.type === "text") {
                          return <MessageResponse key={i}>{part.text}</MessageResponse>;
                        }
                        if (part.type === "data-analysis") {
                          const data = (part as any).data as { text?: string } | undefined;
                          return (
                            <details
                              key={i}
                              className="mb-3 rounded-md border border-blue-500/30 bg-blue-500/5 text-xs"
                            >
                              <summary className="cursor-pointer px-3 py-2 text-blue-200 font-medium select-none">
                                🧠 Understanding Report (pre-generation analysis)
                              </summary>
                              <pre className="px-3 pb-3 pt-1 whitespace-pre-wrap break-words text-[#c9d1d9]">
                                {data?.text ?? ""}
                              </pre>
                            </details>
                          );
                        }
                        if (part.type?.startsWith("tool-") || part.type === "dynamic-tool") {
                          const tp = part as never as {
                            type: string;
                            state: "input-streaming" | "input-available" | "output-available" | "output-error" | "approval-requested" | "approval-responded";
                            input?: unknown;
                            output?: unknown;
                            errorText?: string;
                            toolCallId: string;
                          };
                          const toolName = tp.type.startsWith("tool-")
                            ? tp.type.slice(5)
                            : "tool";
                          const needsApprove = tp.state === "approval-requested";

                          const isProposeSql = toolName === "propose_sql";
                          const proposalData = (tp.output || tp.input) as any;
                          const hasProposal = isProposeSql && proposalData && proposalData.migrationSql;

                          const reviewOutput = hasProposal ? {
                            analysis: proposalData.rationale || proposalData.analysis || "",
                            migrationSql: proposalData.migrationSql || "",
                            rollbackSql: proposalData.rollbackSql || "",
                            affectedTables: proposalData.affectedTables || [],
                            potentialRisks: proposalData.potentialRisks || [],
                            lockingWarnings: proposalData.lockingWarnings || [],
                            confidenceScore: proposalData.confidenceScore || 1.0,
                            conventionsDetected: proposalData.conventionsDetected || [],
                            createdDetails: proposalData.createdDetails || [],
                          } : null;

                          return (
                            <Tool key={i} defaultOpen={isProposeSql}>
                              <ToolHeader type={tp.type as `tool-${string}`} state={tp.state} />
                              <ToolContent>
                                {isProposeSql && reviewOutput ? (
                                  <div className="w-full mt-2">
                                    <MigrationReview
                                      output={reviewOutput}
                                      dbType={active?.dbType || "postgresql"}
                                    />
                                  </div>
                                ) : (
                                  <>
                                    <ToolInput input={tp.input} />
                                    <ToolOutput
                                      output={tp.output ? <pre className="text-xs whitespace-pre-wrap break-words">{JSON.stringify(tp.output, null, 2)}</pre> : null}
                                      errorText={tp.errorText}
                                    />
                                  </>
                                )}
                                {needsApprove && (
                                  <div className="px-4 pb-3 flex gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        addToolResult({
                                          tool: toolName,
                                          toolCallId: tp.toolCallId,
                                          output: { approved: true },
                                        })
                                      }
                                      className="btn-primary rounded-md px-3 py-1 text-xs"
                                    >
                                      Approve & Apply
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        addToolResult({
                                          tool: toolName,
                                          toolCallId: tp.toolCallId,
                                          output: { approved: false, reason: "User rejected" },
                                        })
                                      }
                                      className="rounded-md border border-white/10 px-3 py-1 text-xs text-[#8b949e] hover:text-[#e6edf3]"
                                    >
                                      Reject
                                    </button>
                                  </div>
                                )}
                              </ToolContent>
                            </Tool>
                          );
                        }
                        return null;
                      })}
                    </MessageContent>
                  </Message>
                ))}

                {status === "submitted" && (
                  <Message from="assistant">
                    <MessageContent>
                      <Shimmer>Thinking...</Shimmer>
                    </MessageContent>
                  </Message>
                )}
              </ConversationContent>
              <ConversationScrollButton />
            </Conversation>

            <div className="pb-6 pt-2">{composer}</div>
          </>
        )}
      </LayoutGroup>
    </div>
  );
}
