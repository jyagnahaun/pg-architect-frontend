import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Eye, KeyRound, Link2, Loader2, Plus, RefreshCw, Search, Table2 } from "lucide-react";
import type { CatalogMeta, TableMeta } from "@/lib/query-builder/definition";
import { ConnectionSelector } from "./ConnectionSelector";

interface Props {
  meta: CatalogMeta | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onAdd: (t: TableMeta) => void;
  onSelectConnection?: (id: string) => void;
}

export function ExplorerSidebar({ meta, loading, error, onRefresh, onAdd, onSelectConnection }: Props) {
  const [q, setQ] = useState("");
  const [colQ, setColQ] = useState("");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [closedSchemas, setClosedSchemas] = useState<Record<string, boolean>>({});

  const grouped = useMemo(() => {
    const term = q.trim().toLowerCase();
    const cterm = colQ.trim().toLowerCase();
    const map = new Map<string, TableMeta[]>();
    for (const t of meta?.tables ?? []) {
      if (term && !t.name.toLowerCase().includes(term) && !`${t.schema}.${t.name}`.includes(term)) continue;
      if (cterm && !t.columns.some((c) => c.name.toLowerCase().includes(cterm))) continue;
      const arr = map.get(t.schema) ?? [];
      arr.push(t);
      map.set(t.schema, arr);
    }
    return Array.from(map.entries());
  }, [meta, q, colQ]);

  return (
    <div className="flex h-full flex-col bg-card text-card-foreground">
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Database explorer</span>
        <button type="button" onClick={onRefresh} className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Refresh tables">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
        </button>
      </div>
      <div className="border-b border-border p-2">
        <ConnectionSelector variant="sidebar" onSelect={onSelectConnection} />
      </div>
      <div className="space-y-1.5 border-b border-border p-2">
        <div className="relative">
          <Search className="absolute left-2 top-2 h-3.5 w-3.5 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tables" className="h-7 w-full rounded-md border border-border bg-background pl-7 pr-2 text-xs" />
        </div>
        <input value={colQ} onChange={(e) => setColQ(e.target.value)} placeholder="Filter by column name" className="h-7 w-full rounded-md border border-border bg-background px-2 text-xs" />
      </div>
      <div className="flex-1 overflow-y-auto p-1 text-xs">
        {error && <div className="m-2 rounded-md border border-destructive/40 bg-destructive/10 p-2 text-destructive">{error}</div>}
        {!error && !loading && grouped.length === 0 && <div className="p-3 text-muted-foreground">No tables found.</div>}
        {grouped.map(([schema, tables]) => (
          <div key={schema} className="mb-1">
            <button type="button" className="flex w-full items-center gap-1 rounded px-1 py-1 font-semibold hover:bg-muted" onClick={() => setClosedSchemas((s) => ({ ...s, [schema]: !s[schema] }))}>
              {closedSchemas[schema] ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
              {schema} <span className="ml-auto text-[10px] font-normal text-muted-foreground">{tables.length}</span>
            </button>
            {!closedSchemas[schema] &&
              tables.map((t) => {
                const key = `${t.schema}.${t.name}`;
                const isOpen = open[key] || !!colQ.trim();
                const cterm = colQ.trim().toLowerCase();
                return (
                  <div key={key} className="ml-2">
                    <div
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData("application/x-qb-table", JSON.stringify({ schema: t.schema, name: t.name }));
                        e.dataTransfer.effectAllowed = "copy";
                      }}
                      className="group flex cursor-grab items-center gap-1 rounded px-1 py-1 hover:bg-muted"
                      title="Drag onto the canvas"
                    >
                      <button type="button" onClick={() => setOpen((o) => ({ ...o, [key]: !o[key] }))} aria-label={`Expand ${t.name}`}>
                        {isOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                      </button>
                      {t.kind === "view" ? <Eye className="h-3 w-3 text-muted-foreground" /> : <Table2 className="h-3 w-3 text-primary" />}
                      <span className="min-w-0 flex-1 truncate font-mono">{t.name}</span>
                      <button type="button" onClick={() => onAdd(t)} className="rounded p-0.5 opacity-0 hover:bg-background group-hover:opacity-100" aria-label={`Add ${t.name} to canvas`}>
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    {isOpen && (
                      <ul className="ml-5 border-l border-border pl-2">
                        {t.columns
                          .filter((c) => !cterm || c.name.toLowerCase().includes(cterm))
                          .map((c) => (
                            <li key={c.name} className="flex items-center gap-1 py-0.5" title={c.fk ? `→ ${c.fk.schema}.${c.fk.table}.${c.fk.column}` : undefined}>
                              <span className="min-w-0 flex-1 truncate font-mono">{c.name}</span>
                              {c.isPk && <KeyRound className="h-2.5 w-2.5 text-amber-500" />}
                              {c.fk && <Link2 className="h-2.5 w-2.5 text-primary" />}
                              <span className="max-w-[80px] truncate text-[10px] text-muted-foreground">{c.dataType}</span>
                            </li>
                          ))}
                      </ul>
                    )}
                  </div>
                );
              })}
          </div>
        ))}
      </div>
    </div>
  );
}
