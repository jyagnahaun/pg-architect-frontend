// src/routes/_dashboard.github.tsx
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { GitBranch, RefreshCw, Search, Sparkles, Play, LogOut, FileCode, MessageSquare } from "lucide-react";
import { useGithubStore, type GithubRepo } from "@/stores/github.store";
import { useConnectionStore } from "@/stores/connection.store";
import { getEngine } from "@/lib/db-engines";
import { MonacoEditor } from "@/components/ui/MonacoEditor";
import type { AIGenerationOutput } from "@/types/migration.types";
import { useAiSettingsStore } from "@/stores/ai-settings.store";

export const Route = createFileRoute("/_dashboard/github")({
  head: () => ({ meta: [{ title: "GitHub Import — SchemaPilot" }] }),
  component: GithubPage,
});

interface ScanResult {
  branch: string;
  fileCount: number;
  truncated: boolean;
  topLevel: string[];
  files: Array<{ path: string; content: string; truncated: boolean; kind: "sql" | "key" }>;
}

interface ProposalOutput extends AIGenerationOutput {
  sourceFiles?: string[];
}

function tryParseJson(text: string): ProposalOutput | null {
  const trimmed = text.trim().replace(/^```json\s*/i, "").replace(/```\s*$/i, "");
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const obj = JSON.parse(trimmed.slice(start, end + 1)) as Partial<ProposalOutput>;
    if (typeof obj.migrationSql !== "string") return null;
    return {
      analysis: obj.analysis ?? "",
      migrationSql: obj.migrationSql,
      rollbackSql: obj.rollbackSql ?? "",
      affectedTables: obj.affectedTables ?? [],
      potentialRisks: obj.potentialRisks ?? [],
      lockingWarnings: obj.lockingWarnings ?? [],
      confidenceScore: obj.confidenceScore ?? 0,
      conventionsDetected: [],
      createdDetails: [],
      sourceFiles: obj.sourceFiles ?? [],
    };
  } catch {
    return null;
  }
}

function GithubPage() {
  const { token, user, selectedRepo, setAuth, setSelectedRepo, signOut } = useGithubStore();
  const active = useConnectionStore((s) =>
    s.connections.find((c) => c.id === s.activeConnectionId) ?? null,
  );

  const [repos, setRepos] = useState<GithubRepo[]>([]);
  const [reposLoading, setReposLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [scanning, setScanning] = useState(false);
  const [extraPrompt, setExtraPrompt] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [streamText, setStreamText] = useState("");
  const [proposal, setProposal] = useState<ProposalOutput | null>(null);
  const [tab, setTab] = useState<"migration" | "rollback">("migration");
  const [applying, setApplying] = useState(false);

  // Read OAuth handoff from URL hash on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const hash = window.location.hash;
    if (hash.startsWith("#token=")) {
      const params = new URLSearchParams(hash.slice(1));
      const t = params.get("token");
      const login = params.get("login") ?? "";
      const avatar = params.get("avatar") ?? "";
      if (t) {
        setAuth(t, { login, avatar_url: avatar });
        window.history.replaceState(null, "", window.location.pathname);
        toast.success(`Connected as @${login}`);
      }
    }
    const err = new URLSearchParams(window.location.search).get("error");
    if (err) toast.error("GitHub OAuth error", { description: err });
  }, [setAuth]);

  const loadRepos = async (): Promise<void> => {
    if (!token) return;
    setReposLoading(true);
    try {
      const res = await fetch("/api/github/repos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const json = (await res.json()) as { success: boolean; data?: GithubRepo[]; error?: string };
      if (!json.success || !json.data) {
        toast.error("Failed to load repos", { description: json.error });
        return;
      }
      setRepos(json.data);
    } catch (err) {
      toast.error("Network error", { description: err instanceof Error ? err.message : String(err) });
    } finally {
      setReposLoading(false);
    }
  };

  useEffect(() => {
    if (token && repos.length === 0) void loadRepos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const filteredRepos = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return repos;
    return repos.filter((r) => r.full_name.toLowerCase().includes(q));
  }, [repos, query]);

  const runScan = async (repo: GithubRepo): Promise<void> => {
    if (!token) return;
    setSelectedRepo(repo);
    setScanning(true);
    setScan(null);
    setProposal(null);
    setStreamText("");
    try {
      const res = await fetch("/api/github/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, fullName: repo.full_name, branch: repo.default_branch }),
      });
      const json = (await res.json()) as { success: boolean; data?: ScanResult; error?: string };
      if (!json.success || !json.data) {
        toast.error("Scan failed", { description: json.error });
        return;
      }
      setScan(json.data);
      // Push the scan into the shared chat thread so the Chat tab can reference it.
      const { useChatThreadStore } = await import("@/stores/chat-thread.store");
      useChatThreadStore.getState().setRepoScan({
        fullName: repo.full_name,
        branch: json.data.branch,
        files: json.data.files.map((f) => ({
          path: f.path,
          content: f.content,
          kind: f.kind,
          truncated: f.truncated,
        })),
      });
      toast.success(`Scanned ${json.data.files.length} files`);
    } catch (err) {
      toast.error("Network error", { description: err instanceof Error ? err.message : String(err) });
    } finally {
      setScanning(false);
    }
  };

  const analyze = async (): Promise<void> => {
    if (!selectedRepo || !scan) return;
    setAnalyzing(true);
    setProposal(null);
    setStreamText("");
    try {
      const engine = active ? getEngine(active.engine) : null;
      const settings = useAiSettingsStore.getState();
      const res = await fetch("/api/github/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-ai-provider": settings.provider,
          "x-ai-model": settings.model,
          "x-ai-api-key": settings.apiKey,
        },
        body: JSON.stringify({
          repoFullName: selectedRepo.full_name,
          branch: scan.branch,
          engineId: engine?.id ?? "postgresql",
          engineLabel: engine?.label ?? "PostgreSQL",
          dialectHint: engine?.dialectHint,
          topLevel: scan.topLevel,
          files: scan.files,
          extraPrompt: extraPrompt.trim() || undefined,
        }),
      });
      if (!res.ok || !res.body) {
        const text = await res.text();
        toast.error("Analyze failed", { description: text.slice(0, 200) });
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        setStreamText(buf);
      }
      const parsed = tryParseJson(buf);
      if (parsed) {
        setProposal(parsed);
        toast.success("Schema proposal ready");
      } else {
        toast.error("Could not parse AI response");
      }
    } catch (err) {
      toast.error("Network error", { description: err instanceof Error ? err.message : String(err) });
    } finally {
      setAnalyzing(false);
    }
  };

  const apply = async (): Promise<void> => {
    if (!proposal || !active) return;
    if ((active.dbType ?? "postgresql") !== "postgresql") {
      toast.error("Apply is currently supported only for PostgreSQL connections");
      return;
    }
    if (!confirm(`Run forward migration against ${active.label} → ${active.database}?`)) return;
    setApplying(true);
    try {
      const res = await fetch("/api/github/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          host: active.host,
          port: active.port,
          database: active.database,
          username: active.username,
          password: active.password,
          sslMode: active.sslMode,
          sql: proposal.migrationSql,
        }),
      });
      const json = (await res.json()) as { success: boolean; error?: string };
      if (json.success) toast.success("Migration applied");
      else toast.error("Apply failed", { description: json.error });
    } catch (err) {
      toast.error("Network error", { description: err instanceof Error ? err.message : String(err) });
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2">
            <GitBranch className="h-5 w-5" /> GitHub Import
          </h1>
          <p className="text-sm text-[#8b949e] mt-1">
            Connect a GitHub repository. We scan SQL migrations and key files, then the AI proposes
            schema for your active connection. Preview, then apply.
          </p>
        </div>
        {token && user && (
          <div className="flex items-center gap-3">
            <div className="text-right text-xs">
              <div className="text-[#e6edf3]">@{user.login}</div>
              <div className="text-[#8b949e]">{active ? `Target: ${getEngine(active.engine).label}` : "No active connection"}</div>
            </div>
            {user.avatar_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={user.avatar_url} alt="" className="h-8 w-8 rounded-full" />
            )}
            <button
              type="button"
              onClick={signOut}
              className="text-xs text-[#8b949e] hover:text-[#e6edf3] flex items-center gap-1"
            >
              <LogOut className="h-3 w-3" /> Disconnect
            </button>
          </div>
        )}
      </header>

      {!token ? (
        <div className="glass-card p-8 text-center space-y-4">
          <GitBranch className="h-10 w-10 mx-auto text-[#8b949e]" />
          <div>
            <div className="text-sm font-medium">Connect your GitHub account</div>
            <div className="text-xs text-[#8b949e] mt-1">
              We request `repo` and `read:user` scope so we can list and read your repositories.
            </div>
          </div>
          <a
            href="/api/github/oauth/start"
            className="btn-primary inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm"
          >
            <GitBranch className="h-4 w-4" /> Connect GitHub
          </a>
        </div>
      ) : (
        <div className="grid grid-cols-12 gap-6">
          {/* Repo list */}
          <div className="col-span-12 lg:col-span-4 glass-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs uppercase tracking-wide text-[#8b949e]">Repositories</div>
              <button
                type="button"
                onClick={loadRepos}
                disabled={reposLoading}
                className="text-[11px] text-[#8b949e] hover:text-[#e6edf3] flex items-center gap-1"
              >
                <RefreshCw className={`h-3 w-3 ${reposLoading ? "animate-spin" : ""}`} /> Refresh
              </button>
            </div>
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-[#8b949e]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter repos…"
                className="w-full bg-[#0d1117] border border-white/8 rounded-md pl-7 pr-2 py-1.5 text-sm focus:outline-none focus:border-white/20"
              />
            </div>
            <div className="max-h-[480px] overflow-auto space-y-1">
              {reposLoading && <div className="text-xs text-[#8b949e]">Loading…</div>}
              {!reposLoading && filteredRepos.length === 0 && (
                <div className="text-xs text-[#8b949e]">No repositories.</div>
              )}
              {filteredRepos.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => void runScan(r)}
                  className={`w-full text-left px-2 py-1.5 rounded-md text-xs transition ${
                    selectedRepo?.id === r.id
                      ? "bg-[#161b22] text-[#e6edf3]"
                      : "text-[#8b949e] hover:bg-[#161b22] hover:text-[#e6edf3]"
                  }`}
                >
                  <div className="font-medium truncate">{r.full_name}</div>
                  {r.description && <div className="truncate text-[10px] opacity-70">{r.description}</div>}
                </button>
              ))}
            </div>
          </div>

          {/* Right panel */}
          <div className="col-span-12 lg:col-span-8 space-y-4">
            {scanning && (
              <div className="glass-card p-4 text-sm text-[#8b949e]">Scanning repository…</div>
            )}

            {scan && selectedRepo && (
              <div className="glass-card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold">{selectedRepo.full_name}</div>
                    <div className="text-[11px] text-[#8b949e]">
                      branch {scan.branch} · {scan.fileCount} files in tree · {scan.files.length} collected
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const { useChatThreadStore } = await import("@/stores/chat-thread.store");
                        useChatThreadStore.getState().setContextSource(active ? "both" : "repo");
                        useChatThreadStore.getState().setPendingPrompt(
                          `I just scanned ${selectedRepo.full_name}@${scan.branch}. Summarise the schema you can infer from these files and suggest what to do next.`,
                        );
                        window.location.assign("/chat");
                      }}
                      className="rounded-md border border-white/10 px-3 py-1.5 text-xs flex items-center gap-1.5 hover:bg-white/5"
                    >
                      <MessageSquare className="h-3 w-3" /> Ask AI in Chat
                    </button>
                    <button
                      type="button"
                      onClick={() => void analyze()}
                      disabled={analyzing}
                      className="btn-primary rounded-md px-3 py-1.5 text-xs flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <Sparkles className="h-3 w-3" />
                      {analyzing ? "Analyzing…" : "Propose schema"}
                    </button>
                  </div>
                </div>

                <textarea
                  className="w-full bg-[#0d1117] border border-white/8 rounded-md p-2 text-xs resize-none focus:outline-none focus:border-white/20"
                  placeholder="Optional: extra instructions for the architect (e.g. 'ignore the analytics folder', 'use uuid PKs')"
                  rows={2}
                  value={extraPrompt}
                  onChange={(e) => setExtraPrompt(e.target.value)}
                  disabled={analyzing}
                />

                <div className="text-[11px] uppercase tracking-wide text-[#8b949e]">Collected files</div>
                <div className="max-h-40 overflow-auto text-[11px] font-mono space-y-0.5">
                  {scan.files.map((f) => (
                    <div key={f.path} className="flex items-center gap-2 text-[#8b949e]">
                      <FileCode className="h-3 w-3 shrink-0" />
                      <span className={f.kind === "sql" ? "text-blue-400" : ""}>{f.path}</span>
                      {f.truncated && <span className="text-amber-400">(truncated)</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {analyzing && streamText && !proposal && (
              <div className="glass-card p-4">
                <div className="text-[11px] uppercase tracking-wide text-[#8b949e] mb-2">Streaming…</div>
                <pre className="text-[11px] font-mono text-[#8b949e] whitespace-pre-wrap max-h-64 overflow-auto">
                  {streamText.slice(-2000)}
                </pre>
              </div>
            )}

            {proposal && (
              <div className="glass-card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold">Proposed schema</div>
                    <div className="text-[11px] text-[#8b949e]">
                      confidence {(proposal.confidenceScore * 100).toFixed(0)}% · {proposal.affectedTables.length} tables
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void apply()}
                    disabled={applying || !active}
                    className="btn-primary rounded-md px-3 py-1.5 text-xs flex items-center gap-1.5 disabled:opacity-60"
                  >
                    <Play className="h-3 w-3" />
                    {applying ? "Applying…" : "Apply to active connection"}
                  </button>
                </div>

                {proposal.analysis && (
                  <p className="text-xs text-[#8b949e] whitespace-pre-wrap">{proposal.analysis}</p>
                )}

                <div className="flex gap-1 text-xs">
                  {(["migration", "rollback"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTab(t)}
                      className={`px-2 py-1 rounded ${
                        tab === t ? "bg-[#161b22] text-[#e6edf3]" : "text-[#8b949e] hover:text-[#e6edf3]"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <MonacoEditor
                  value={tab === "migration" ? proposal.migrationSql : proposal.rollbackSql}
                  readOnly
                  language="sql"
                  height="360px"
                  filename={tab === "migration" ? "migration.sql" : "rollback.sql"}
                />

                {proposal.potentialRisks.length > 0 && (
                  <div className="text-xs">
                    <div className="text-[#8b949e] mb-1">Risks</div>
                    <ul className="list-disc pl-5 text-[#e6edf3] space-y-0.5">
                      {proposal.potentialRisks.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {proposal.sourceFiles && proposal.sourceFiles.length > 0 && (
                  <div className="text-[11px] text-[#8b949e]">
                    Derived from: {proposal.sourceFiles.join(", ")}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
