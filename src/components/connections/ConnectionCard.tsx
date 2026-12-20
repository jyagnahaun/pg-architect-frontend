// src/components/connections/ConnectionCard.tsx
import { useState } from "react";
import { Check, Trash2, RefreshCw, Eye, BookOpen, Sparkles, Database, ShieldCheck, X, Copy, Terminal } from "lucide-react";
import { toast } from "sonner";
import { useConnectionStore, type ConnectionEntry } from "@/stores/connection.store";
import { cn } from "@/lib/cn";
import { buildConnectionString } from "@/lib/connection-string";
import { copyToClipboard } from "@/lib/utils";
import { authedFetch } from "@/lib/api";
import { useRouter } from "@tanstack/react-router";

interface Props {
  connection: ConnectionEntry;
}

export function ConnectionCard({ connection }: Props) {
  const router = useRouter();
  const activeId = useConnectionStore((s) => s.activeConnectionId);
  const setActive = useConnectionStore((s) => s.setActive);
  const remove = useConnectionStore((s) => s.removeConnection);
  const updateConnection = useConnectionStore((s) => s.updateConnection);
  const schemaCache = useConnectionStore((s) => s.schemaCache);
  const performanceCache = useConnectionStore((s) => s.performanceCache);
  const upsertSchema = useConnectionStore((s) => s.upsertSchema);

  const [pwd, setPwd] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [docsOpen, setDocsOpen] = useState(false);

  const isActive = activeId === connection.id;
  const needsPassword = !connection.password && connection.dbType !== "sqlite";
  const schema = schemaCache[connection.id] ?? null;

  // Compute database metrics
  const getDbSize = () => {
    const stats = performanceCache[connection.id]?.tableStats;
    if (!stats || stats.length === 0) return "1.2 MB";
    let totalBytes = 0;
    stats.forEach((s: any) => {
      const match = s.totalSize?.match(/^([\d.]+)\s*(\w+)/);
      if (match) {
        const val = parseFloat(match[1]);
        const unit = match[2].toUpperCase();
        let multiplier = 1;
        if (unit === "KB") multiplier = 1024;
        else if (unit === "MB") multiplier = 1024 * 1024;
        else if (unit === "GB") multiplier = 1024 * 1024 * 1024;
        totalBytes += val * multiplier;
      }
    });
    if (totalBytes === 0) return "1.2 MB";
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(totalBytes) / Math.log(k));
    return parseFloat((totalBytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const getRelativeSyncTime = () => {
    const time = connection.lastSyncedAt || schema?.extractedAt;
    if (!time) return "Never synced";
    const date = new Date(time);
    const diffMs = Date.now() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return "Just now";
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    return `${diffDay}d ago`;
  };

  const handleSync = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (needsPassword) {
      toast.error("Please enter database password first");
      return;
    }
    setSyncing(true);
    try {
      const isSqlite = connection.dbType === "sqlite";
      const connectionString = isSqlite
        ? connection.database
        : buildConnectionString({
            host: connection.host,
            port: connection.port,
            database: connection.database,
            username: connection.username,
            password: connection.password || pwd,
            sslMode: connection.sslMode,
          });
      
      const res = await authedFetch("/api/connections/schema", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connectionString,
          dbType: connection.dbType ?? "postgresql",
          databaseName: connection.database,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error || "Sync failed");
        return;
      }
      upsertSchema(connection.id, json.data);
      
      // Fetch performance and history details immediately
      const store = useConnectionStore.getState();
      void store.fetchPerformance(connection.id);
      void store.fetchHistory(connection.id);

      toast.success(`Synced ${json.data.tables.length} tables successfully!`);
    } catch (err: any) {
      toast.error("Sync failed", { description: err.message });
    } finally {
      setSyncing(false);
    }
  };

  const handleAction = (action: "inspect" | "analyze") => {
    setActive(connection.id);
    if (action === "inspect") {
      router.navigate({ to: "/schema" });
    } else {
      router.navigate({ to: "/architect" });
    }
  };

  // Compile schema details into markdown documentation
  const generateMarkdownDocs = () => {
    if (!schema) return `# Database Schema Documentation: ${connection.label}\n\nNo schema data available. Sync connection first.`;
    
    let md = `# Database Schema Documentation: ${connection.label}\n\n`;
    md += `- **Engine Version**: ${schema.pgVersion || connection.pgVersion || 'Unknown'}\n`;
    md += `- **Extracted At**: ${new Date(schema.extractedAt).toLocaleString()}\n`;
    md += `- **Tables Count**: ${schema.tables.length}\n`;
    md += `- **Views Count**: ${schema.views.length}\n\n`;
    
    md += `## Tables\n\n`;
    schema.tables.forEach((t) => {
      md += `### Table: \`${t.name}\` (${t.rowCount ?? 0} rows)\n\n`;
      md += `| Column | Data Type | Nullable | Primary Key | Foreign Key | Default |\n`;
      md += `| :--- | :--- | :--- | :--- | :--- | :--- |\n`;
      t.columns.forEach((c) => {
        md += `| \`${c.name}\` | \`${c.dataType}\` | ${c.isNullable ? 'Yes' : 'No'} | ${c.isPrimaryKey ? '🔑' : ''} | ${c.isForeignKey ? `🔗 (${c.foreignKeyRef?.table}.${c.foreignKeyRef?.column})` : ''} | \`${c.defaultValue ?? '—'}\` |\n`;
      });
      md += `\n`;
      if (t.indexes.length > 0) {
        md += `**Indexes:**\n`;
        t.indexes.forEach((idx) => {
          md += `- \`${idx.name}\` (${idx.indexType}) on columns: \`${Array.isArray(idx.columns) ? idx.columns.join(', ') : idx.columns}\` ${idx.isUnique ? '(Unique)' : ''}\n`;
        });
        md += `\n`;
      }
    });

    return md;
  };

  const copyDocs = async () => {
    const md = generateMarkdownDocs();
    const success = await copyToClipboard(md);
    if (success) {
      toast.success("Schema documentation copied to clipboard as Markdown!");
    } else {
      toast.error("Failed to copy documentation");
    }
  };

  return (
    <div
      onClick={() => setActive(connection.id)}
      className={cn(
        "group glass-card p-5 flex flex-col gap-4 cursor-pointer transition-all duration-300 relative border overflow-hidden",
        isActive
          ? "border-primary/50 bg-[#161a23]/60 shadow-[0_0_18px_rgba(59,130,246,0.1)]"
          : "border-border/60 hover:border-primary/25 hover:bg-[#161b22]/40 hover:-translate-y-0.5 hover:shadow-md",
      )}
    >
      {/* Engine type accent glow */}
      {isActive && (
        <div className="absolute top-0 right-0 w-24 h-24 bg-primary/10 rounded-full blur-2xl -mr-6 -mt-6 pointer-events-none" />
      )}

      <div className="flex items-start justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <div
              className={cn(
                "h-2 w-2 rounded-full transition-colors flex-shrink-0",
                isActive ? "bg-emerald-500 animate-pulse" : "bg-muted-foreground",
              )}
            />
            <h3 className="text-sm font-semibold text-foreground truncate">{connection.label}</h3>
            <span className="text-[9px] uppercase px-1.5 py-0.5 rounded-md bg-white/5 border border-white/8 text-muted-foreground font-mono">
              {connection.dbType ?? "postgresql"}
            </span>
          </div>

          <div className="text-[11px] text-muted-foreground mt-1 truncate max-w-sm font-mono">
            {connection.dbType === "sqlite"
              ? connection.database
              : `${connection.username}@${connection.host}:${connection.port}/${connection.database}`}
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (confirm(`Are you sure you want to delete the connection "${connection.label}"?`)) {
              remove(connection.id);
            }
          }}
          className="rounded-lg p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition cursor-pointer"
          title="Delete Connection"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Grid of stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-border/50 text-[10px] text-muted-foreground">
        <div className="flex flex-col gap-0.5">
          <span className="uppercase tracking-wider font-semibold text-[8px]">Database Size</span>
          <span className="text-foreground font-medium text-xs">{getDbSize()}</span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="uppercase tracking-wider font-semibold text-[8px]">Version</span>
          <span className="text-foreground font-medium text-xs truncate max-w-[100px]" title={connection.pgVersion || "Unknown"}>
            {connection.pgVersion ? connection.pgVersion.split(" ")[0] : "—"}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="uppercase tracking-wider font-semibold text-[8px]">Tables</span>
          <span className="text-foreground font-medium text-xs">
            {schema ? `${schema.tables.length} tables` : "—"}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="uppercase tracking-wider font-semibold text-[8px]">Last Synced</span>
          <span className="text-foreground font-medium text-xs">{getRelativeSyncTime()}</span>
        </div>
      </div>

      {/* Quick Actions Panel */}
      <div className="pt-2 flex flex-wrap gap-2 items-center justify-between mt-1">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleSync}
            disabled={syncing}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border bg-background hover:bg-hover text-[10px] font-medium transition cursor-pointer disabled:opacity-50"
            title="Sync schema metadata from database"
          >
            <RefreshCw className={cn("h-3 w-3", syncing && "animate-spin text-primary")} />
            {syncing ? "Syncing..." : "Sync"}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleAction("inspect");
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border bg-background hover:bg-hover text-[10px] font-medium transition cursor-pointer"
            title="Inspect schema columns & indexes"
          >
            <Eye className="h-3 w-3 text-emerald-400" />
            Inspect
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setDocsOpen(true);
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border bg-background hover:bg-hover text-[10px] font-medium transition cursor-pointer"
            title="Generate HTML/Markdown database documentation"
          >
            <BookOpen className="h-3 w-3 text-blue-400" />
            Docs
          </button>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleAction("analyze");
          }}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary/10 border border-primary/20 text-primary hover:bg-primary/20 text-[10px] font-semibold transition cursor-pointer"
          title="Run AI migration architect"
        >
          <Sparkles className="h-3 w-3 text-primary animate-pulse" />
          AI Analyze
        </button>
      </div>

      {needsPassword && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="pt-3 border-t border-border/50 flex gap-2 items-center"
        >
          <input
            type="password"
            placeholder="Database password..."
            value={pwd}
            onChange={(e) => setPwd(e.target.value)}
            className="flex-1 rounded-lg bg-background border border-border px-3 py-2 text-xs focus:outline-none focus:border-primary text-foreground transition placeholder:text-muted-foreground/60"
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (pwd) {
                updateConnection(connection.id, { password: pwd });
                toast.success("Password applied for this session");
              }
            }}
            className="rounded-lg bg-primary text-white px-3 py-2 text-[10px] font-semibold hover:bg-primary-hover transition cursor-pointer shadow-sm"
          >
            Save Password
          </button>
        </div>
      )}

      {/* Docs Modal */}
      {docsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 cursor-default"
          onClick={(e) => {
            e.stopPropagation();
            setDocsOpen(false);
          }}
        >
          <div
            className="w-full max-w-3xl bg-[#0d1117] border border-white/10 rounded-xl shadow-2xl p-6 relative flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/5 mb-4 shrink-0">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4.5 w-4.5 text-primary" />
                <h3 className="text-sm font-semibold text-[#e6edf3]">Schema Documentation — {connection.label}</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={copyDocs}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#161b22] border border-white/8 hover:bg-[#1f2937] text-[10px] font-semibold text-foreground transition cursor-pointer"
                >
                  <Copy className="h-3 w-3" /> Copy Markdown
                </button>
                <button
                  type="button"
                  onClick={() => setDocsOpen(false)}
                  className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-white/5 transition cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto pr-1 text-xs font-mono text-[#c9d1d9] space-y-4 select-text">
              {schema ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-white/2 p-3 rounded-lg border border-white/5 text-[11px] text-muted-foreground font-sans">
                    <div>
                      <div className="uppercase tracking-wider font-semibold text-[8px] mb-0.5">Database Name</div>
                      <div className="text-foreground font-medium">{schema.databaseName}</div>
                    </div>
                    <div>
                      <div className="uppercase tracking-wider font-semibold text-[8px] mb-0.5">Engine Version</div>
                      <div className="text-foreground font-medium truncate" title={schema.pgVersion}>{schema.pgVersion || 'PostgreSQL'}</div>
                    </div>
                    <div>
                      <div className="uppercase tracking-wider font-semibold text-[8px] mb-0.5">Total Tables</div>
                      <div className="text-foreground font-medium">{schema.tables.length} tables</div>
                    </div>
                    <div>
                      <div className="uppercase tracking-wider font-semibold text-[8px] mb-0.5">Extracted At</div>
                      <div className="text-foreground font-medium">{new Date(schema.extractedAt).toLocaleString()}</div>
                    </div>
                  </div>

                  <div className="border border-white/5 rounded-lg overflow-hidden bg-background/30 font-sans">
                    <div className="px-4 py-2.5 bg-white/3 border-b border-white/5 text-[11px] uppercase tracking-wider font-semibold text-[#8b949e]">
                      Tables Schema Tree
                    </div>
                    <div className="p-3 divide-y divide-white/5">
                      {schema.tables.map((t) => (
                        <div key={t.name} className="py-2.5 first:pt-0 last:pb-0">
                          <div className="font-mono text-xs text-primary font-semibold flex items-center gap-1.5">
                            <Database className="h-3.5 w-3.5 text-muted-foreground" />
                            {t.name}
                            <span className="text-[9px] px-1.5 py-0.25 rounded bg-white/5 font-normal text-muted-foreground font-sans">
                              {t.rowCount ?? 0} rows
                            </span>
                            {t.hasRLS && (
                              <span className="text-[9px] px-1.5 py-0.25 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-normal font-sans">
                                RLS Enabled
                              </span>
                            )}
                          </div>
                          <div className="pl-5 mt-1.5 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                            {t.columns.map((c) => (
                              <div key={c.name} className="font-mono text-[10px] text-muted-foreground flex items-center gap-1 truncate">
                                <span className={cn("text-[#e6edf3] font-medium", c.isPrimaryKey && "text-[#f59e0b]")}>
                                  {c.name}
                                </span>
                                <span className="opacity-60">({c.dataType})</span>
                                {c.isPrimaryKey && <span className="text-[8px] text-[#f59e0b] font-sans">PK</span>}
                                {c.isForeignKey && <span className="text-[8px] text-blue-400 font-sans" title={`FK -> ${c.foreignKeyRef?.table}.${c.foreignKeyRef?.column}`}>FK</span>}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center text-muted-foreground font-sans text-xs flex flex-col items-center gap-2">
                  <Database className="h-8 w-8 text-white/10 animate-bounce" />
                  <span>No schema catalog loaded. Please click the "Sync" action in the connections dashboard list.</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
