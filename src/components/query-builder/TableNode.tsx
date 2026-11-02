import { memo, useState } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { KeyRound, Link2, Pencil, X } from "lucide-react";
import { typeFamily, type TableMeta } from "@/lib/query-builder/definition";
import { useQueryBuilder } from "@/stores/query-builder.store";

export interface TableNodeData extends Record<string, unknown> {
  alias: string;
  meta: TableMeta | null;
  schema: string;
  name: string;
}

const typeBadge: Record<string, string> = { number: "123", text: "Aa", date: "📅", bool: "✓", other: "{}" };

function TableNodeImpl({ data }: NodeProps) {
  const d = data as TableNodeData;
  const fields = useQueryBuilder((s) => s.def.fields);
  const toggleField = useQueryBuilder((s) => s.toggleField);
  const setAll = useQueryBuilder((s) => s.setAllFields);
  const removeTable = useQueryBuilder((s) => s.removeTable);
  const renameAlias = useQueryBuilder((s) => s.renameAlias);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(d.alias);
  const selected = new Set(fields.filter((f) => f.alias === d.alias).map((f) => f.column));
  const cols = d.meta?.columns ?? [];
  const allOn = cols.length > 0 && cols.every((c) => selected.has(c.name));

  const commit = () => {
    const v = draft.trim().toLowerCase();
    if (/^[a-z_][a-z0-9_]{0,30}$/.test(v)) renameAlias(d.alias, v);
    else setDraft(d.alias);
    setEditing(false);
  };

  return (
    <div className="w-60 rounded-lg border border-border bg-card text-card-foreground shadow-lg">
      <div className="flex items-center gap-1.5 rounded-t-lg border-b border-border bg-muted px-2 py-1.5">
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-semibold" title={`${d.schema}.${d.name}`}>{d.name}</div>
          {editing ? (
            <input
              autoFocus
              className="nodrag w-full rounded border border-border bg-background px-1 text-[11px]"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => e.key === "Enter" && commit()}
              aria-label="Table alias"
            />
          ) : (
            <button type="button" className="nodrag flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground" onClick={() => { setDraft(d.alias); setEditing(true); }}>
              as <span className="font-mono">{d.alias}</span> <Pencil className="h-2.5 w-2.5" />
            </button>
          )}
        </div>
        <button type="button" className="nodrag rounded p-1 text-muted-foreground hover:bg-background hover:text-destructive" onClick={() => removeTable(d.alias)} aria-label={`Remove ${d.alias}`}>
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      {!d.meta ? (
        <div className="p-2 text-[11px] text-destructive">Table no longer available</div>
      ) : (
        <div className="nowheel max-h-72 overflow-y-auto py-1">
          <label className="nodrag flex cursor-pointer items-center gap-2 px-2 py-0.5 text-[11px] italic text-muted-foreground hover:bg-muted">
            <input type="checkbox" checked={allOn} onChange={(e) => setAll(d.alias, cols.map((c) => c.name), e.target.checked)} />* (all columns)
          </label>
          {cols.map((c) => (
            <div key={c.name} className="relative flex items-center gap-2 px-2 py-0.5 text-[11px] hover:bg-muted">
              <Handle type="source" position={Position.Left} id={`${c.name}::l`} className="!h-2 !w-2 !border-border !bg-primary" />
              <input
                type="checkbox"
                className="nodrag"
                checked={selected.has(c.name)}
                onChange={() => toggleField(d.alias, c.name)}
                aria-label={`Select ${d.alias}.${c.name}`}
              />
              <span
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("application/x-qb-field", JSON.stringify({ alias: d.alias, column: c.name }));
                  e.dataTransfer.effectAllowed = "copy";
                }}
                className="nodrag min-w-0 flex-1 cursor-grab truncate font-mono"
                title={`${c.name} · ${c.dataType}${c.fk ? ` → ${c.fk.table}.${c.fk.column}` : ""}`}
              >
                {c.name}
              </span>
              {c.isPk && <KeyRound className="h-3 w-3 shrink-0 text-amber-500" aria-label="Primary key" />}
              {c.fk && <Link2 className="h-3 w-3 shrink-0 text-primary" aria-label="Foreign key" />}
              <span className="w-6 shrink-0 text-right text-[9px] text-muted-foreground">{typeBadge[typeFamily(c.dataType)]}</span>
              <Handle type="source" position={Position.Right} id={`${c.name}::r`} className="!h-2 !w-2 !border-border !bg-primary" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export const TableNode = memo(TableNodeImpl);
