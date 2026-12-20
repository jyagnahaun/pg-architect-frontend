// src/routes/_dashboard.history.tsx
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { Trash2, Copy, Check, Download, AlertTriangle, Play, ShieldAlert, CheckCircle2, Search, Filter, Database, Sparkles, Eye, X, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useMigrationsStore } from "@/stores/migrations.store";
import { useConnectionStore } from "@/stores/connection.store";
import { copyToClipboard } from "@/lib/utils";
import { authedFetch } from "@/lib/api";
import { MonacoEditor } from "@/components/ui/MonacoEditor";
import { cn } from "@/lib/cn";

export const Route = createFileRoute("/_dashboard/history")({
  head: () => ({ meta: [{ title: "Migration Center — SchemaPilot" }] }),
  component: HistoryPage,
});

function HistoryPage() {
  const entries = useMigrationsStore((s) => s.entries);
  const remove = useMigrationsStore((s) => s.remove);
  const clear = useMigrationsStore((s) => s.clear);
  const updateStatus = useMigrationsStore((s) => s.updateStatus);
  const connections = useConnectionStore((s) => s.connections);

  const [selectedId, setSelectedId] = useState<string | null>(entries[0]?.id ?? null);
  const [copiedUp, setCopiedUp] = useState(false);
  const [copiedDown, setCopiedDown] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [pwd, setPwd] = useState("");
  const [executing, setExecuting] = useState(false);

  const selected = entries.find((e) => e.id === selectedId) ?? entries[0] ?? null;
  const connection = selected ? connections.find((c) => c.id === selected.connectionId) ?? null : null;

  // Filter entries based on search query and status filter
  const filteredEntries = useMemo(() => {
    return entries.filter((e) => {
      const matchesSearch =
        e.prompt.toLowerCase().includes(searchQuery.toLowerCase()) ||
        e.connectionLabel.toLowerCase().includes(searchQuery.toLowerCase()) ||
        e.output.affectedTables.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));

      const status = e.status || "pending";
      const matchesStatus = statusFilter === "all" || status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [entries, searchQuery, statusFilter]);

  const copyUp = async (): Promise<void> => {
    if (!selected) return;
    const success = await copyToClipboard(selected.output.migrationSql);
    if (success) {
      setCopiedUp(true);
      toast.success("Forward SQL copied");
      setTimeout(() => setCopiedUp(false), 1500);
    }
  };

  const copyDown = async (): Promise<void> => {
    if (!selected || !selected.output.rollbackSql) return;
    const success = await copyToClipboard(selected.output.rollbackSql);
    if (success) {
      setCopiedDown(true);
      toast.success("Rollback SQL copied");
      setTimeout(() => setCopiedDown(false), 1500);
    }
  };

  const downloadSql = (sql: string, filename: string) => {
    const blob = new Blob([sql], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`${filename} download started`);
  };

  const handleAction = async (action: "approve" | "execute" | "rollback") => {
    if (!selected) return;

    if (action === "approve") {
      await updateStatus(selected.id, "approved");
      toast.success("Migration approved");
      return;
    }

    if (!connection) {
      toast.error("Database connection configuration not found for this migration");
      return;
    }

    const needsPassword = !connection.password && connection.dbType !== "sqlite" && !pwd;
    if (needsPassword) {
      toast.error("Database password is required to run migrations");
      return;
    }

    const isForward = action === "execute";
    const sql = isForward ? selected.output.migrationSql : selected.output.rollbackSql;
    if (!sql) {
      toast.error("SQL script not found");
      return;
    }

    const confirmMsg = isForward
      ? `Execute forward migration against connection "${connection.label}"? This will apply structural adjustments.`
      : `Rollback migration against connection "${connection.label}"? This will run rollback scripts.`;

    if (!confirm(confirmMsg)) return;

    setExecuting(true);
    try {
      const res = await authedFetch("/api/github/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          host: connection.host,
          port: connection.port,
          database: connection.database,
          username: connection.username,
          password: connection.password || pwd,
          sslMode: connection.sslMode,
          sql,
        }),
      });
      const json = await res.json();
      if (json.success) {
        const nextStatus = isForward ? "applied" : "rolled_back";
        await updateStatus(selected.id, nextStatus, isForward ? new Date().toISOString() : null);
        toast.success(isForward ? "Migration applied successfully!" : "Migration rolled back successfully!");
        setPwd("");
      } else {
        toast.error("Execution failed", { description: json.error });
      }
    } catch (err: any) {
      toast.error("Execution error", { description: err.message });
    } finally {
      setExecuting(false);
    }
  };

  if (entries.length === 0) {
    return (
      <div className="p-8 max-w-3xl mx-auto space-y-6">
        <div className="flex items-center gap-2 pb-4 border-b border-border/50">
          <Database className="h-5 w-5 text-primary" />
          <h1 className="text-xl font-bold text-foreground font-display">Migration Center</h1>
        </div>
        <div className="glass-card p-12 text-center flex flex-col items-center gap-4 max-w-md mx-auto mt-8">
          <div className="h-12 w-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
            <Database className="h-6 w-6 text-muted-foreground" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">No Migrations Logged</h3>
            <p className="text-xs text-muted-foreground mt-1.5 max-w-xs leading-relaxed">
              Create database migration proposals inside the AI Workspace, or inspect active schemas first.
            </p>
          </div>
          <Link
            to="/architect"
            className="inline-flex mt-2 btn-primary rounded-lg px-4 py-2 text-xs font-semibold"
          >
            Create First Migration
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-60px)] min-h-0">
      {/* Sidebar with Search and Lists */}
      <div className="w-80 border-r border-white/8 bg-[#0d1117] flex flex-col shrink-0 min-h-0">
        <div className="p-4 border-b border-white/8 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-bold text-foreground flex items-center gap-1.5">
                <Database className="h-4.5 w-4.5 text-primary" />
                Migration Center
              </div>
              <div className="text-[10px] text-muted-foreground mt-0.5">{entries.length} logged entries</div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (confirm("Clear all migration history?")) {
                  void clear();
                  setSelectedId(null);
                }
              }}
              className="text-[10px] text-muted-foreground hover:text-destructive px-1.5 py-0.5 rounded border border-white/8 hover:bg-destructive/10 transition cursor-pointer"
            >
              Clear
            </button>
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground/60" />
            <input
              type="text"
              placeholder="Search prompt, DB, table..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#070a0f] border border-white/8 rounded-lg pl-8 pr-3 py-2 text-xs focus:outline-none focus:border-primary transition text-foreground placeholder:text-muted-foreground/60"
            />
          </div>

          {/* Status Filters */}
          <div className="flex items-center gap-1 flex-wrap pt-0.5">
            {[
              { id: "all", label: "All" },
              { id: "pending", label: "Pending" },
              { id: "approved", label: "Approved" },
              { id: "applied", label: "Applied" },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={cn(
                  "px-2 py-0.75 rounded text-[9px] font-semibold border transition cursor-pointer",
                  statusFilter === f.id
                    ? "bg-primary/10 border-primary/20 text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Sidebar list items */}
        <div className="flex-1 overflow-y-auto divide-y divide-white/5 scrollbar-thin">
          {filteredEntries.map((e) => {
            const isActive = selected?.id === e.id;
            const status = e.status || "pending";
            
            return (
              <button
                key={e.id}
                type="button"
                onClick={() => {
                  setSelectedId(e.id);
                  setPwd("");
                }}
                className={cn(
                  "w-full text-left px-4 py-3.5 transition relative",
                  isActive ? "bg-white/3 border-l-2 border-primary" : "hover:bg-white/2",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-muted-foreground font-mono">
                    {new Date(e.createdAt).toLocaleString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </span>
                  <span className={cn(
                    "text-[8px] uppercase tracking-wide px-1.5 py-0.25 rounded font-sans font-bold",
                    status === "applied" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" :
                    status === "approved" ? "bg-blue-500/10 text-blue-400 border border-blue-500/20" :
                    status === "rolled_back" ? "bg-red-500/10 text-red-400 border border-red-500/20" :
                    "bg-yellow-500/10 text-yellow-400 border border-yellow-500/20"
                  )}>
                    {status}
                  </span>
                </div>
                <div className="text-xs font-semibold text-foreground mt-1.5 line-clamp-2 leading-relaxed">
                  {e.prompt}
                </div>
                <div className="text-[10px] text-muted-foreground mt-2 truncate flex items-center gap-1">
                  <Database className="h-3 w-3 shrink-0 opacity-60" />
                  <span className="text-foreground">{e.connectionLabel}</span>
                  {e.output.affectedTables.length > 0 && (
                    <>
                      <span>·</span>
                      <span className="truncate">{e.output.affectedTables.join(", ")}</span>
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Migration Details Panel */}
      <div className="flex-1 overflow-y-auto p-6 scrollbar-thin bg-background/20">
        {selected ? (
          <div className="space-y-6 max-w-4xl">
            {/* Header info */}
            <div className="glass-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border border-white/8 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-2 opacity-5 pointer-events-none">
                <Database className="h-24 w-24 text-primary" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={cn(
                    "text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 border rounded-full font-sans",
                    (selected.status || "pending") === "applied" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" :
                    (selected.status || "pending") === "approved" ? "bg-blue-500/10 text-blue-400 border-blue-500/20" :
                    "bg-yellow-500/10 text-yellow-400 border border-yellow-500/20"
                  )}>
                    {selected.status || "pending"}
                  </span>
                  <span className="text-xs text-muted-foreground font-mono">
                    Created at {new Date(selected.createdAt).toLocaleString()} · DB Target: <span className="text-foreground font-semibold font-sans">{selected.connectionLabel}</span>
                  </span>
                </div>
                <h2 className="text-lg font-bold text-foreground mt-2 leading-snug">{selected.prompt}</h2>
              </div>

              {/* Quick approvals & execution operations */}
              <div className="flex flex-wrap items-center gap-2 shrink-0 z-10">
                {(selected.status || "pending") === "pending" && (
                  <button
                    type="button"
                    onClick={() => void handleAction("approve")}
                    className="flex items-center gap-1.5 btn-primary rounded-lg px-4 py-2 text-xs font-semibold transition cursor-pointer"
                  >
                    <Check className="h-4 w-4" /> Approve Migration
                  </button>
                )}
                {(selected.status || "pending") === "approved" && (
                  <button
                    type="button"
                    onClick={() => void handleAction("execute")}
                    disabled={executing}
                    className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg px-4 py-2 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                  >
                    {executing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                    Execute Migration
                  </button>
                )}
                {(selected.status || "pending") === "applied" && selected.output.rollbackSql && (
                  <button
                    type="button"
                    onClick={() => void handleAction("rollback")}
                    disabled={executing}
                    className="flex items-center gap-1.5 bg-destructive hover:bg-destructive/80 text-white rounded-lg px-4 py-2 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                  >
                    {executing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                    Rollback Migration
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (confirm("Delete this migration log entry?")) {
                      void remove(selected.id);
                      setSelectedId(null);
                    }
                  }}
                  className="rounded-lg border border-white/8 bg-[#161b22] hover:bg-white/5 p-2 text-muted-foreground hover:text-destructive transition cursor-pointer"
                  title="Remove Log Entry"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Password input card if credentials missing */}
            {connection && !connection.password && connection.dbType !== "sqlite" && (selected.status === "approved" || selected.status === "applied") && (
              <div className="p-4 rounded-xl border border-amber-500/20 bg-amber-500/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <ShieldAlert className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-xs font-bold text-amber-400">Database Password Required</h4>
                    <p className="text-[10px] text-muted-foreground mt-0.5 leading-relaxed">
                      Target connection credentials do not have a saved password. Enter password to run forward/rollback SQL.
                    </p>
                  </div>
                </div>
                <div className="flex gap-2 items-center shrink-0">
                  <input
                    type="password"
                    placeholder="Enter database password..."
                    value={pwd}
                    onChange={(e) => setPwd(e.target.value)}
                    className="rounded-lg bg-background border border-white/8 px-3 py-1.5 text-xs focus:outline-none focus:border-primary text-foreground transition placeholder:text-muted-foreground/60 w-44"
                  />
                </div>
              </div>
            )}

            {/* Analysis card */}
            {selected.output.analysis && (
              <div className="glass-card p-5">
                <h3 className="text-xs uppercase tracking-wider font-semibold text-muted-foreground mb-2 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-purple-400" />
                  Architect Analysis & Summary
                </h3>
                <p className="text-xs text-foreground leading-relaxed whitespace-pre-wrap font-sans">
                  {selected.output.analysis}
                </p>
              </div>
            )}

            {/* Migration risks list if present */}
            {selected.output.potentialRisks && selected.output.potentialRisks.length > 0 && (
              <div className="glass-card p-5 border border-red-500/10 bg-red-500/2">
                <h3 className="text-xs uppercase tracking-wider font-semibold text-red-400 mb-2 flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 text-red-500 animate-pulse" />
                  Migration Risk Log
                </h3>
                <ul className="text-xs text-muted-foreground list-disc pl-4 space-y-1.5 font-sans">
                  {selected.output.potentialRisks.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Tabbed Monaco Editors: Up SQL / Down SQL */}
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-1 flex-wrap gap-2">
                <div className="text-xs font-bold text-foreground">Migration SQL Scripts</div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={copyUp}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#161b22] border border-white/8 hover:bg-[#1f2937] text-[10px] font-semibold text-foreground transition cursor-pointer"
                  >
                    {copiedUp ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    Copy Up
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadSql(selected.output.migrationSql, "migration_up.sql")}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#161b22] border border-white/8 hover:bg-[#1f2937] text-[10px] font-semibold text-foreground transition cursor-pointer"
                  >
                    <Download className="h-3 w-3" /> Download Up
                  </button>
                </div>
              </div>
              <MonacoEditor
                value={selected.output.migrationSql}
                readOnly
                language="sql"
                height="320px"
                filename="migration_up.sql"
              />
            </div>

            {selected.output.rollbackSql && (
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between pb-1 flex-wrap gap-2">
                  <div className="text-xs font-bold text-foreground">Rollback (Down) SQL Scripts</div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={copyDown}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#161b22] border border-white/8 hover:bg-[#1f2937] text-[10px] font-semibold text-foreground transition cursor-pointer"
                    >
                      {copiedDown ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      Copy Down
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadSql(selected.output.rollbackSql, "migration_down.sql")}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#161b22] border border-white/8 hover:bg-[#1f2937] text-[10px] font-semibold text-foreground transition cursor-pointer"
                    >
                      <Download className="h-3 w-3" /> Download Down
                    </button>
                  </div>
                </div>
                <MonacoEditor
                  value={selected.output.rollbackSql}
                  readOnly
                  language="sql"
                  height="220px"
                  filename="migration_down.sql"
                />
              </div>
            )}
          </div>
        ) : (
          <div className="h-full flex items-center justify-center text-sm text-muted-foreground font-sans italic">
            Select a migration log from the sidebar to inspect SQL, manage approvals, and execute.
          </div>
        )}
      </div>
    </div>
  );
}
