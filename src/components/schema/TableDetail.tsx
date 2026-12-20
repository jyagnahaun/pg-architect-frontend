// src/components/schema/TableDetail.tsx
import { useEffect, useState } from "react";
import { Key, Link2, ShieldCheck, Sparkles, HelpCircle, ArrowRight, Activity, Cpu } from "lucide-react";
import type { DbTable } from "@/types/database.types";
import { useAiSettingsStore } from "@/stores/ai-settings.store";
import { cn } from "@/lib/cn";
import { authedFetch } from "@/lib/api";

interface Props {
  table: DbTable;
  allTables?: DbTable[];
}

export function TableDetail({ table, allTables = [] }: Props) {
  const [summary, setSummary] = useState<string>("");
  const [loadingSummary, setLoadingSummary] = useState(false);

  // 1. Calculate relationships
  const outgoing = table.columns
    .filter((c) => c.isForeignKey && c.foreignKeyRef)
    .map((c) => `References table "${c.foreignKeyRef!.table}" on column "${c.foreignKeyRef!.column}" via "${c.name}"`);

  const incoming: string[] = [];
  allTables.forEach((t) => {
    if (t.name === table.name) return;
    t.columns.forEach((c) => {
      if (c.isForeignKey && c.foreignKeyRef?.table === table.name) {
        incoming.push(`Table "${t.name}" references this table on column "${c.foreignKeyRef.column}" via column "${c.name}"`);
      }
    });
  });

  // 2. Fetch AI summary on table change
  useEffect(() => {
    // Instant rule-based fallback
    const pkCols = table.columns.filter(c => c.isPrimaryKey).map(c => c.name);
    const fkCols = table.columns.filter(c => c.isForeignKey).map(c => `${c.name} (references ${c.foreignKeyRef?.table})`);
    let fallback = `This table stores ${table.name} records.`;
    if (pkCols.length > 0) fallback += ` Identified by: ${pkCols.join(", ")}.`;
    if (fkCols.length > 0) fallback += ` Links to: ${fkCols.join(", ")}.`;
    
    setSummary(fallback);

    const fetchSummary = async () => {
      setLoadingSummary(true);
      try {
        const settings = useAiSettingsStore.getState();
        const res = await authedFetch("/api/ai/summary", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-ai-provider": settings.provider,
            "x-ai-model": settings.model,
            "x-ai-api-key": settings.apiKey,
          },
          body: JSON.stringify({
            tableName: table.name,
            columns: table.columns,
            relationships: outgoing.concat(incoming),
          }),
        });
        const json = await res.json();
        if (json.success && json.summary) {
          setSummary(json.summary);
        }
      } catch (err) {
        console.error("AI Summary fetch failed:", err);
      } finally {
        setLoadingSummary(false);
      }
    };

    void fetchSummary();
  }, [table.name]);

  return (
    <div className="space-y-6">
      {/* Table Title and Metadata Header */}
      <div className="glass-card p-6">
        <header className="flex items-center justify-between mb-4 flex-wrap gap-4">
          <div>
            <div className="text-xs text-muted-foreground uppercase tracking-wider font-semibold font-mono">{table.schema || "public"}</div>
            <h2 className="text-2xl font-bold font-display text-foreground mt-0.5">{table.name}</h2>
          </div>
          <div className="text-xs text-muted-foreground flex items-center gap-3">
            <span className="px-2.5 py-1 bg-white/5 border border-white/8 rounded-full text-foreground font-semibold">
              {table.rowCount ?? "—"} rows (est.)
            </span>
            {table.hasRLS && (
              <span className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-full font-semibold">
                <ShieldCheck className="h-3.5 w-3.5" /> RLS Enabled
              </span>
            )}
          </div>
        </header>

        {/* AI-Generated Table Summary */}
        <div className="relative rounded-xl border border-primary/20 bg-primary/5 p-4 mt-2 overflow-hidden shadow-inner">
          <div className="absolute top-0 right-0 p-2 opacity-5 pointer-events-none">
            <Sparkles className="h-24 w-24 text-primary" />
          </div>
          <div className="flex items-start gap-3">
            <div className="mt-0.5 h-6 w-6 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
              <Sparkles className="h-3.5 w-3.5 text-primary animate-pulse" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-semibold text-primary font-display tracking-wider">AI Table Insight</span>
                {loadingSummary && (
                  <span className="h-1.5 w-1.5 rounded-full bg-primary animate-ping" />
                )}
              </div>
              <p className={cn(
                "text-xs mt-1 leading-relaxed text-foreground",
                loadingSummary ? "opacity-60 italic" : ""
              )}>
                {summary}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Columns List Table */}
      <div className="glass-card p-6">
        <h3 className="text-sm font-semibold mb-4 text-[#e6edf3]">Columns ({table.columns.length})</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-muted-foreground border-b border-border/50">
                <th className="py-2.5">Column</th>
                <th className="py-2.5">Type</th>
                <th className="py-2.5 text-center">Nullable</th>
                <th className="py-2.5">Default</th>
                <th className="py-2.5">Refs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {table.columns.map((c) => (
                <tr key={c.name} className="hover:bg-white/2 transition-colors">
                  <td className="py-2.5 font-mono text-xs text-foreground flex items-center gap-1.5">
                    {c.isPrimaryKey && <Key className="h-3.5 w-3.5 text-[#f59e0b]" aria-label="Primary Key" />}
                    {c.isForeignKey && <Link2 className="h-3.5 w-3.5 text-[#3b82f6]" aria-label="Foreign Key" />}
                    <span className={cn(c.isPrimaryKey && "text-[#f59e0b] font-semibold")}>
                      {c.name}
                    </span>
                  </td>
                  <td className="py-2.5 text-xs text-[#8b949e] font-mono">{c.dataType}</td>
                  <td className="py-2.5 text-xs text-center">
                    <span className={cn(
                      "px-1.5 py-0.5 rounded text-[10px]",
                      c.isNullable ? "bg-[#1f2937]/30 text-muted-foreground" : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                    )}>
                      {c.isNullable ? "NULL" : "NOT NULL"}
                    </span>
                  </td>
                  <td className="py-2.5 text-xs text-muted-foreground font-mono truncate max-w-[180px]" title={c.defaultValue ?? ""}>
                    {c.defaultValue ?? "—"}
                  </td>
                  <td className="py-2.5 text-xs text-[#8b949e]">
                    {c.foreignKeyRef ? (
                      <span className="font-mono bg-blue-500/5 border border-blue-500/10 text-blue-400 px-1.5 py-0.5 rounded text-[10px] inline-flex items-center gap-1">
                        <Link2 className="h-2.5 w-2.5" />
                        {c.foreignKeyRef.table}.{c.foreignKeyRef.column}
                      </span>
                    ) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Constraints Section */}
      <div className="glass-card p-6">
        <h3 className="text-sm font-semibold mb-4 text-[#e6edf3]">Constraints ({table.constraints?.length || 0})</h3>
        {!table.constraints || table.constraints.length === 0 ? (
          <div className="text-xs text-muted-foreground italic py-2">No database constraints detected.</div>
        ) : (
          <div className="space-y-3 font-mono text-xs">
            {table.constraints.map((c) => (
              <div key={c.name} className="p-3 bg-white/2 border border-white/5 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[#e6edf3] font-semibold">{c.name}</span>
                    <span className={cn(
                      "text-[9px] uppercase px-1.5 py-0.25 rounded font-sans font-semibold",
                      c.type === "PRIMARY KEY" ? "bg-[#f59e0b]/10 text-[#f59e0b] border border-[#f59e0b]/20" :
                      c.type === "FOREIGN KEY" ? "bg-blue-500/10 text-blue-400 border border-blue-500/20" :
                      "bg-white/5 text-muted-foreground border border-white/10"
                    )}>
                      {c.type}
                    </span>
                  </div>
                  <div className="text-[10px] text-muted-foreground mt-1">Columns: {c.columns.join(", ")}</div>
                </div>
                <div className="text-[10px] text-[#8b949e] font-mono break-all max-w-md bg-background/50 p-1.5 rounded border border-white/5">
                  {c.definition}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Database Relationships Section */}
      <div className="glass-card p-6">
        <h3 className="text-sm font-semibold mb-4 text-[#e6edf3]">Relationships ({outgoing.length + incoming.length})</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Outgoing relationships */}
          <div className="p-4 rounded-xl border border-white/5 bg-[#0a0c10] space-y-3">
            <div className="text-xs font-semibold text-foreground uppercase tracking-wider font-display flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-500" /> Outgoing References
            </div>
            {outgoing.length === 0 ? (
              <div className="text-xs text-muted-foreground italic py-2">This table does not reference any other tables.</div>
            ) : (
              <ul className="space-y-2.5">
                {table.columns.filter(c => c.isForeignKey && c.foreignKeyRef).map((c, i) => (
                  <li key={i} className="text-xs text-[#8b949e] font-mono flex items-center gap-2">
                    <span className="text-[#e6edf3] font-semibold">{table.name}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                    <span>
                      <span className="text-blue-400 font-semibold">{c.foreignKeyRef!.table}</span>
                      <span className="text-[10px] text-muted-foreground ml-1">({c.name} ➔ {c.foreignKeyRef!.column})</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Incoming relationships */}
          <div className="p-4 rounded-xl border border-white/5 bg-[#0a0c10] space-y-3">
            <div className="text-xs font-semibold text-foreground uppercase tracking-wider font-display flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Incoming References
            </div>
            {incoming.length === 0 ? (
              <div className="text-xs text-muted-foreground italic py-2">No other tables reference this table.</div>
            ) : (
              <ul className="space-y-2.5">
                {allTables.map(t => 
                  t.columns.filter(c => c.isForeignKey && c.foreignKeyRef?.table === table.name).map((c, i) => (
                    <li key={`${t.name}-${i}`} className="text-xs text-[#8b949e] font-mono flex items-center gap-2">
                      <span className="text-emerald-400 font-semibold">{t.name}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                      <span>
                        <span className="text-[#e6edf3] font-semibold">{table.name}</span>
                        <span className="text-[10px] text-muted-foreground ml-1">({c.name} ➔ {c.foreignKeyRef!.column})</span>
                      </span>
                    </li>
                  ))
                )}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Indexes List */}
      {table.indexes.length > 0 && (
        <div className="glass-card p-6">
          <h3 className="text-sm font-semibold mb-4 text-[#e6edf3]">Indexes ({table.indexes.length})</h3>
          <div className="space-y-3 font-mono text-xs">
            {table.indexes.map((idx) => {
              const cols = Array.isArray(idx.columns)
                ? idx.columns
                : typeof (idx.columns as unknown) === "string"
                  ? (idx.columns as unknown as string)
                      .replace(/^\{|\}$/g, "")
                      .split(",")
                      .map((s) => s.trim().replace(/^"|"$/g, ""))
                      .filter(Boolean)
                  : [];
              return (
                <div key={idx.name} className="p-3 bg-white/2 border border-white/5 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[#e6edf3] font-semibold">{idx.name}</span>
                      <span className="text-[9px] uppercase px-1.5 py-0.25 bg-[#1f2937]/50 rounded text-muted-foreground border border-white/5">
                        {idx.indexType}
                      </span>
                      {idx.isUnique && (
                        <span className="text-[9px] uppercase px-1.5 py-0.25 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded">
                          Unique
                        </span>
                      )}
                      {idx.isPrimary && (
                        <span className="text-[9px] uppercase px-1.5 py-0.25 bg-[#f59e0b]/10 text-[#f59e0b] border border-[#f59e0b]/20 rounded">
                          Primary
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-1">Columns: {cols.join(", ")}</div>
                  </div>
                  <div className="text-[10px] text-muted-foreground flex items-center gap-3">
                    <span className="flex items-center gap-1">
                      <Activity className="h-3 w-3 text-muted-foreground" /> Scans: {idx.scansCount}
                    </span>
                    {idx.isPartial && idx.predicate && (
                      <span className="text-[10px] text-amber-400 bg-amber-500/5 px-1.5 py-0.5 rounded border border-amber-500/10" title={idx.predicate}>
                        Partial Filter
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
