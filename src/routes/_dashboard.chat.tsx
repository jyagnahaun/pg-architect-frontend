// src/routes/_dashboard.chat.tsx
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { toast } from "sonner";
import { Database, GitBranch, MessageSquare, Settings2, Trash2 } from "lucide-react";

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

export const Route = createFileRoute("/_dashboard/chat")({
  head: () => ({ meta: [{ title: "Chat — SchemaPilot" }] }),
  component: ChatPage,
});

function ChatPage() {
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
            },
          };
        },
      }),
    [active, schema, includeSchema, includeRepo, repoScan],
  );

  const { messages, sendMessage, status, addToolResult, setMessages } = useChat({
    id: "schemapilot-shared-thread",
    messages: stored,
    transport,
    onError: (err) => toast.error("Chat error", { description: err.message }),
  });

  // Sync messages back to store (in-memory mirror, no persistence)
  useEffect(() => {
    setStored(messages);
  }, [messages, setStored]);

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
    setMessages([]);
  };

  const isLoading = status === "submitted" || status === "streaming";

  return (
    <div className="flex flex-col h-full max-w-5xl mx-auto w-full">
      {/* Page Toolbar */}
      <div className="px-8 py-3 border-b border-white/8 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#8b949e]">Context:</span>
          {(["schema", "repo", "both"] as ContextSource[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setContextSource(s)}
              disabled={s === "repo" && !repoScan}
              className={`px-2 py-0.5 rounded-md border transition disabled:opacity-40 ${
                contextSource === s
                  ? "border-blue-500/60 bg-blue-500/10 text-blue-200"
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

        <button
          type="button"
          onClick={handleClear}
          className="text-xs text-[#8b949e] hover:text-[#e6edf3] flex items-center gap-1"
        >
          <Trash2 className="h-3 w-3" /> Clear
        </button>
      </div>

      <Conversation className="flex-1 min-h-0">
        <ConversationContent className="px-8 py-6 space-y-4">
          {messages.length === 0 && (
            <div className="text-sm text-[#8b949e] text-center py-12">
              Try: <em>"What tables are missing indexes on foreign keys?"</em> or{" "}
              <em>"Add a soft-delete column to users and propose the migration."</em>
            </div>
          )}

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

                    // Build standard props structure for MigrationReview component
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

      <div className="px-8 pb-6 pt-2">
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
      </div>
    </div>
  );
}

// Re-export type used by parts narrowing (keeps the file self-contained)
export type _UIMessage = UIMessage;
