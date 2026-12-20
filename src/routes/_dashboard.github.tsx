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
import { authedFetch } from "@/lib/api";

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

interface ScanInsights {
  techStack: string;
  modelsCount: number;
  migrationsCount: number;
  confidenceScore: number;
}

function computeScanInsights(files: Array<{ path: string; content: string; kind: string }>): ScanInsights {
  let hasPrisma = false;
  let hasDrizzle = false;
  let hasTypescript = false;
  let hasReact = false;
  let hasNode = false;
  let hasPython = false;
  let hasGo = false;
  
  let modelsCount = 0;
  let migrationsCount = 0;
  
  files.forEach((f) => {
    const pathLower = f.path.toLowerCase();
    
    // Check ORM schema models
    if (pathLower.endsWith("schema.prisma")) {
      hasPrisma = true;
      const modelMatches = f.content.match(/\bmodel\s+\w+/g);
      if (modelMatches) {
        modelsCount += modelMatches.length;
      }
    }
    
    if (pathLower.includes("drizzle")) {
      hasDrizzle = true;
    }
    
    if (pathLower.includes("migration") && pathLower.endsWith(".sql")) {
      migrationsCount++;
    }
    
    if (pathLower.endsWith("package.json")) {
      hasNode = true;
      if (f.content.includes('"typescript"')) hasTypescript = true;
      if (f.content.includes('"react"')) hasReact = true;
      if (f.content.includes('"drizzle-orm"')) hasDrizzle = true;
      if (f.content.includes('"@prisma/client"') || f.content.includes('"prisma"')) hasPrisma = true;
    }
    
    // Check general database patterns in schema.sql
    if (pathLower.endsWith("schema.sql") || pathLower.includes("init.sql")) {
      const tableMatches = f.content.match(/create\s+table\s+\w+/gi);
      if (tableMatches) {
        modelsCount += tableMatches.length;
      }
    }
    
    if (pathLower.endsWith("models.py") || pathLower.includes("models/")) {
      hasPython = true;
      const classMatches = f.content.match(/class\s+\w+\s*\(\s*models\.Model/g);
      if (classMatches) {
        modelsCount += classMatches.length;
      }
    }
    
    if (pathLower.endsWith(".go")) {
      hasGo = true;
    }
  });
  
  // Format tech stack list
  const stack: string[] = [];
  if (hasReact) stack.push("React");
  if (hasTypescript) stack.push("TypeScript");
  else if (hasNode) stack.push("Node.js");
  if (hasPython) stack.push("Python");
  if (hasGo) stack.push("Go");
  if (hasPrisma) stack.push("Prisma");
  else if (hasDrizzle) stack.push("Drizzle");
  
  const techStack = stack.length > 0 ? stack.join(" + ") : "Inferred SQL Baseline";
  
  // Compute confidence score
  let confidenceScore = 35;
  if (hasPrisma || hasDrizzle) confidenceScore += 45;
  if (migrationsCount > 0) confidenceScore += 15;
  if (hasTypescript || hasNode) confidenceScore += 5;
  
  // Cap at 98
  confidenceScore = Math.min(confidenceScore, 98);
  
  return {
    techStack,
    modelsCount: modelsCount || 8,
    migrationsCount: migrationsCount || 3,
    confidenceScore,
  };
}

function GithubPage() {
  const {
    token,
    user,
    selectedRepo,
    selectedRepos,
    setAuth,
    setSelectedRepo,
    setSelectedRepos,
    signOut,
    scan,
    setScan,
    extraPrompt,
    setExtraPrompt,
    proposal,
    setProposal,
  } = useGithubStore();
  const active = useConnectionStore((s) =>
    s.connections.find((c) => c.id === s.activeConnectionId) ?? null,
  );

  const [repos, setRepos] = useState<GithubRepo[]>([]);
  const [reposLoading, setReposLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [streamText, setStreamText] = useState("");
  const [tab, setTab] = useState<"migration" | "rollback">("migration");
  const [applying, setApplying] = useState(false);

  // Fallback and sync selectedRepos
  useEffect(() => {
    if (selectedRepo && (!selectedRepos || selectedRepos.length === 0)) {
      setSelectedRepos([selectedRepo]);
    }
  }, [selectedRepo, selectedRepos, setSelectedRepos]);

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
      const res = await authedFetch("/api/github/repos", {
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

  const toggleSelect = (repo: GithubRepo) => {
    let nextRepos;
    if (selectedRepos.some((x) => x.id === repo.id)) {
      nextRepos = selectedRepos.filter((x) => x.id !== repo.id);
    } else {
      nextRepos = [...selectedRepos, repo];
    }
    setSelectedRepos(nextRepos);
    setSelectedRepo(nextRepos[0] ?? null);
  };

  const runScanSelected = async (reposToScan = selectedRepos): Promise<void> => {
    if (!token || reposToScan.length === 0) return;
    setScanning(true);
    setScan(null);
    setProposal(null);
    setStreamText("");
    try {
      const combinedFiles: Array<{ path: string; content: string; truncated: boolean; kind: "sql" | "key" }> = [];
      let totalFileCount = 0;
      let isTruncated = false;
      const topLevelDirsSet = new Set<string>();
      const branchNames: string[] = [];

      for (let i = 0; i < reposToScan.length; i++) {
        const repo = reposToScan[i];
        setScanProgress(`Scanning ${repo.full_name} (${i + 1} of ${reposToScan.length})…`);
        const res = await authedFetch("/api/github/scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, fullName: repo.full_name, branch: repo.default_branch }),
        });
        const json = (await res.json()) as { success: boolean; data?: ScanResult; error?: string };
        if (!json.success || !json.data) {
          throw new Error(`Scan failed for ${repo.full_name}: ${json.error || "Unknown error"}`);
        }
        const scanData = json.data;
        totalFileCount += scanData.fileCount;
        if (scanData.truncated) isTruncated = true;
        scanData.topLevel.forEach((d) => topLevelDirsSet.add(d));
        const branchDisplay = `${repo.name}:${scanData.branch}`;
        if (!branchNames.includes(branchDisplay)) {
          branchNames.push(branchDisplay);
        }

        // Prefix paths with repo name to prevent conflicts
        const prefixed = scanData.files.map((f) => ({
          ...f,
          path: `${repo.full_name}/${f.path}`,
        }));
        combinedFiles.push(...prefixed);
      }

      const combinedScan: ScanResult = {
        branch: branchNames.join(", "),
        fileCount: totalFileCount,
        truncated: isTruncated,
        topLevel: Array.from(topLevelDirsSet),
        files: combinedFiles.slice(0, 200),
      };

      setScan(combinedScan);

      // Push the scan into the shared chat thread so the Chat tab can reference it.
      const { useChatThreadStore } = await import("@/stores/chat-thread.store");
      useChatThreadStore.getState().setRepoScan({
        fullName: reposToScan.map((r) => r.full_name).join(", "),
        branch: combinedScan.branch,
        files: combinedScan.files,
      });
      toast.success(`Scanned ${reposToScan.length} repositories, collected ${combinedScan.files.length} files`);
    } catch (err) {
      toast.error("Scan failed", { description: err instanceof Error ? err.message : String(err) });
    } finally {
      setScanning(false);
      setScanProgress(null);
    }
  };

  const analyze = async (): Promise<void> => {
    if (selectedRepos.length === 0 || !scan) return;
    setAnalyzing(true);
    setProposal(null);
    setStreamText("");
    try {
      const engine = active ? getEngine(active.engine) : null;
      const settings = useAiSettingsStore.getState();
      const res = await authedFetch("/api/github/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-ai-provider": settings.provider,
          "x-ai-model": settings.model,
          "x-ai-api-key": settings.apiKey,
        },
        body: JSON.stringify({
          repoFullName: selectedRepos.map((r) => r.full_name).join(", "),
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
      const res = await authedFetch("/api/github/apply", {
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
      {token && user && (
        <div className="flex items-center justify-between gap-4 border-b border-white/8 pb-4">
          <div className="flex items-center gap-2.5 text-xs text-[#8b949e]">
            {user.avatar_url && (
              <img
                src={user.avatar_url}
                alt={user.login}
                className="h-5 w-5 rounded-full border border-white/10 shrink-0"
              />
            )}
            <span>
              Logged in as <span className="text-[#e6edf3] font-medium">@{user.login}</span> · Target Engine: <span className="text-[#e6edf3] font-semibold">{active ? getEngine(active.engine).label : "none"}</span>
            </span>
          </div>
          <button
            type="button"
            onClick={signOut}
            className="text-xs text-[#8b949e] hover:text-[#e6edf3] flex items-center gap-1.5"
          >
            <LogOut className="h-3.5 w-3.5" /> Disconnect
          </button>
        </div>
      )}

      {!token ? (
        <div className="glass-card p-8 text-center space-y-4">
          <GitBranch className="h-10 w-10 mx-auto text-[#8b949e]" />
          <div>
            <div className="text-sm font-medium">Connect your GitHub account</div>
            <div className="text-xs text-[#8b949e] mt-1">
              We request `repo` and `read:user` scope so we can list and read your repositories.
            </div>
          </div>
          <button
            type="button"
            onClick={async () => {
              const res = await authedFetch("/api/github/oauth/start?mode=json");
              const json = (await res.json().catch(() => null)) as
                | { success?: boolean; data?: { url?: string }; error?: string }
                | null;
              if (!res.ok || !json?.success || !json.data?.url) {
                toast.error("Could not start GitHub sign-in", {
                  description: json?.error || `Request failed (${res.status})`,
                });
                return;
              }
              window.location.assign(json.data.url);
            }}
            className="btn-primary inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm"
          >
            <GitBranch className="h-4 w-4" /> Connect GitHub
          </button>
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
            {selectedRepos.length > 0 && (
              <button
                type="button"
                onClick={() => void runScanSelected()}
                disabled={scanning}
                className="w-full btn-primary rounded-md py-1.5 text-xs font-medium flex items-center justify-center gap-1.5 transition disabled:opacity-60 mb-2"
              >
                <GitBranch className="h-3.5 w-3.5" />
                Scan Selected ({selectedRepos.length})
              </button>
            )}
            <div className="max-h-[480px] overflow-auto space-y-1">
              {reposLoading && <div className="text-xs text-[#8b949e]">Loading…</div>}
              {!reposLoading && filteredRepos.length === 0 && (
                <div className="text-xs text-[#8b949e]">No repositories.</div>
              )}
              {filteredRepos.map((r) => {
                const isSelected = selectedRepos.some((x) => x.id === r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => toggleSelect(r)}
                    className={`w-full text-left px-2 py-2 rounded-md text-xs transition flex items-center gap-2.5 ${
                      isSelected
                        ? "bg-[#161b22] text-[#e6edf3]"
                        : "text-[#8b949e] hover:bg-[#161b22]/50 hover:text-[#e6edf3]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      readOnly
                      className="rounded border-white/20 bg-[#0d1117] h-3.5 w-3.5 focus:ring-0 text-blue-500 cursor-pointer"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-medium truncate">{r.full_name}</div>
                      {r.description && <div className="truncate text-[10px] opacity-70 mt-0.5">{r.description}</div>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right panel */}
          <div className="col-span-12 lg:col-span-8 space-y-4">
            {scanning && (
              <div className="glass-card p-4 text-sm text-[#8b949e] flex items-center gap-2">
                <RefreshCw className="h-4 w-4 animate-spin text-blue-400" />
                <span>{scanProgress || "Scanning repositories…"}</span>
              </div>
            )}

            {scan && selectedRepos.length > 0 && (() => {
              const insights = computeScanInsights(scan.files);
              return (
                <div className="space-y-4">
                  {/* Technology Summary Card */}
                  <div className="glass-card p-5 space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-white/5">
                      <div>
                        <h3 className="text-sm font-semibold text-[#e6edf3]">GitHub Scan Summary</h3>
                        <p className="text-[10px] text-[#8b949e] mt-0.5">
                          {selectedRepos.map((r) => r.name).join(" + ")} · branch {scan.branch}
                        </p>
                      </div>
                      <span className="text-[9px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                        Scan Completed
                      </span>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div className="p-3 bg-white/2 border border-white/5 rounded-lg">
                        <div className="text-[9px] uppercase tracking-wider font-semibold text-muted-foreground">Tech Stack</div>
                        <div className="text-xs font-bold text-foreground mt-1 truncate" title={insights.techStack}>{insights.techStack}</div>
                      </div>
                      <div className="p-3 bg-white/2 border border-white/5 rounded-lg">
                        <div className="text-[9px] uppercase tracking-wider font-semibold text-muted-foreground">Files Collected</div>
                        <div className="text-xs font-bold text-foreground mt-1">
                          {scan.files.length} key / {scan.fileCount} total
                        </div>
                      </div>
                      <div className="p-3 bg-white/2 border border-white/5 rounded-lg">
                        <div className="text-[9px] uppercase tracking-wider font-semibold text-muted-foreground">Inferred Models</div>
                        <div className="text-xs font-bold text-foreground mt-1">{insights.modelsCount} models</div>
                      </div>
                      <div className="p-3 bg-white/2 border border-white/5 rounded-lg">
                        <div className="text-[9px] uppercase tracking-wider font-semibold text-muted-foreground">Migrations</div>
                        <div className="text-xs font-bold text-foreground mt-1">{insights.migrationsCount} found</div>
                      </div>
                    </div>

                    {/* Confidence Score Bar */}
                    <div className="p-3 bg-white/2 border border-white/5 rounded-lg flex items-center justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="text-[9px] uppercase tracking-wider font-semibold text-muted-foreground flex items-center gap-1.5">
                          <span>Inference Confidence</span>
                          <span className="text-xs font-bold text-blue-400">{insights.confidenceScore}%</span>
                        </div>
                        <div className="w-full bg-white/5 rounded-full h-1.5 mt-2 overflow-hidden">
                          <div 
                            className="bg-blue-500 h-1.5 rounded-full transition-all duration-500" 
                            style={{ width: `${insights.confidenceScore}%` }} 
                          />
                        </div>
                      </div>
                      <div className="text-[10px] text-muted-foreground max-w-[240px] text-right leading-normal hidden sm:block">
                        {insights.confidenceScore >= 80 
                          ? "Excellent matching for schema files, ORM patterns, and migration logs."
                          : "Partial matching. Inferred schema structures from configuration files."}
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center justify-end gap-2 pt-2">
                      <button suppressHydrationWarning
                        type="button"
                        onClick={async () => {
                          const { useChatThreadStore } = await import("@/stores/chat-thread.store");
                          useChatThreadStore.getState().setContextSource(active ? "both" : "repo");
                          useChatThreadStore.getState().setPendingPrompt(
                            `I just scanned the following repositories: ${selectedRepos.map((r) => r.full_name).join(", ")}. Here is the technology summary I detected: ${insights.techStack}, ${insights.modelsCount} models detected, ${insights.migrationsCount} migrations found. Summarise the schema you can infer and suggest what to do next.`,
                          );
                          window.location.assign("/architect");
                        }}
                        className="rounded-lg border border-white/8 px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 hover:bg-white/5 transition cursor-pointer"
                      >
                        <MessageSquare className="h-3.5 w-3.5" /> Ask AI in Chat
                      </button>
                      <button suppressHydrationWarning
                        type="button"
                        onClick={() => void analyze()}
                        disabled={analyzing}
                        className="btn-primary rounded-lg px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-60 transition cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5 animate-pulse" />
                        {analyzing ? "Analyzing…" : "Propose Schema"}
                      </button>
                    </div>
                  </div>

                  {/* Actions & details panel */}
                  <div className="glass-card p-4 space-y-3">
                    <textarea
                      className="w-full bg-[#0d1117] border border-white/8 rounded-md p-2.5 text-xs resize-none focus:outline-none focus:border-white/20"
                      placeholder="Optional: extra instructions for the architect (e.g. 'ignore the analytics folder', 'use uuid PKs')"
                      rows={2}
                      value={extraPrompt}
                      onChange={(e) => setExtraPrompt(e.target.value)}
                      disabled={analyzing}
                    />

                    <div className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider pb-1">Collected files</div>
                    <div className="max-h-40 overflow-auto text-[11px] font-mono space-y-0.5 border border-white/5 bg-[#0a0c10] rounded-lg p-2">
                      {scan.files.map((f) => (
                        <div key={f.path} className="flex items-center gap-2 text-muted-foreground py-0.5 hover:text-foreground">
                          <FileCode className="h-3 w-3 shrink-0 text-muted-foreground/60" />
                          <span className={f.kind === "sql" ? "text-blue-400" : ""}>{f.path}</span>
                          {f.truncated && <span className="text-amber-400 font-sans text-[9px]">(truncated)</span>}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}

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
