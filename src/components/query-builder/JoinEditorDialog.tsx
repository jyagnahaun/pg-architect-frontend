import { AlertTriangle, Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { JOIN_TYPES, typeFamily, type CatalogMeta, type JoinType } from "@/lib/query-builder/definition";
import { useQueryBuilder } from "@/stores/query-builder.store";

const JOIN_HELP: Record<JoinType, string> = {
  INNER: "Only rows that match in both tables",
  LEFT: "All rows from the left table, matches from the right",
  RIGHT: "All rows from the right table, matches from the left",
  FULL: "All rows from both tables",
  CROSS: "Every combination of rows (can be very large)",
};

export const selectCls = "h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground";

export function JoinEditorDialog({ joinId, meta, onClose }: { joinId: string | null; meta: CatalogMeta | null; onClose: () => void }) {
  const def = useQueryBuilder((s) => s.def);
  const updateJoin = useQueryBuilder((s) => s.updateJoin);
  const removeJoin = useQueryBuilder((s) => s.removeJoin);
  const join = def.joins.find((j) => j.id === joinId);
  const tableMeta = (alias: string) => {
    const t = def.tables.find((x) => x.alias === alias);
    return t ? meta?.tables.find((m) => m.schema === t.schema && m.name === t.name) : undefined;
  };
  if (!join) return null;
  const lm = tableMeta(join.leftAlias);
  const rm = tableMeta(join.rightAlias);

  const setCond = (i: number, patch: Partial<{ leftColumn: string; rightColumn: string }>) =>
    updateJoin(join.id, { conditions: join.conditions.map((c, k) => (k === i ? { ...c, ...patch } : c)) });

  return (
    <Dialog open={!!joinId} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Join properties</DialogTitle>
          <DialogDescription>
            <span className="font-mono">{join.leftAlias}</span> ↔ <span className="font-mono">{join.rightAlias}</span>
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {JOIN_TYPES.map((t) => (
            <label key={t} className="flex cursor-pointer items-start gap-2 rounded-md border border-border p-2 text-sm hover:bg-muted">
              <input type="radio" name="jt" checked={join.type === t} onChange={() => updateJoin(join.id, { type: t })} className="mt-1" />
              <span>
                <span className="font-semibold">{t === "FULL" ? "FULL OUTER" : t} JOIN</span>
                <span className="block text-xs text-muted-foreground">{JOIN_HELP[t]}</span>
              </span>
            </label>
          ))}
        </div>
        {join.type !== "CROSS" && (
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Match conditions (all must hold)</div>
            {join.conditions.map((c, i) => {
              const a = lm?.columns.find((x) => x.name === c.leftColumn);
              const b = rm?.columns.find((x) => x.name === c.rightColumn);
              const mismatch = a && b && typeFamily(a.dataType) !== typeFamily(b.dataType);
              return (
                <div key={i} className="flex items-center gap-2">
                  <select className={selectCls} value={c.leftColumn} onChange={(e) => setCond(i, { leftColumn: e.target.value })} aria-label="Left column">
                    {lm?.columns.map((x) => <option key={x.name} value={x.name}>{join.leftAlias}.{x.name}</option>)}
                  </select>
                  <span className="text-xs">=</span>
                  <select className={selectCls} value={c.rightColumn} onChange={(e) => setCond(i, { rightColumn: e.target.value })} aria-label="Right column">
                    {rm?.columns.map((x) => <option key={x.name} value={x.name}>{join.rightAlias}.{x.name}</option>)}
                  </select>
                  {mismatch && <AlertTriangle className="h-4 w-4 text-destructive" aria-label={`Type mismatch: ${a.dataType} vs ${b.dataType}`} />}
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => updateJoin(join.id, { conditions: join.conditions.filter((_, k) => k !== i) })} aria-label="Remove condition">
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              );
            })}
            <Button
              variant="outline"
              size="sm"
              onClick={() => updateJoin(join.id, { conditions: [...join.conditions, { leftColumn: lm?.columns[0]?.name ?? "", rightColumn: rm?.columns[0]?.name ?? "" }] })}
            >
              <Plus className="mr-1 h-3.5 w-3.5" /> Add condition
            </Button>
          </div>
        )}
        <DialogFooter className="sm:justify-between">
          <Button variant="destructive" onClick={() => { removeJoin(join.id); onClose(); }}>
            <Trash2 className="mr-1 h-4 w-4" /> Delete join
          </Button>
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
