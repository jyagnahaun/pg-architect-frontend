import { FolderPlus, Plus, Trash2 } from "lucide-react";
import { AGGREGATES, type Aggregate, type CatalogMeta, type FilterCondition, type FilterGroup } from "@/lib/query-builder/definition";
import { useQueryBuilder } from "@/stores/query-builder.store";
import { Button } from "@/components/ui/button";
import { CriteriaEditor } from "./CriteriaEditor";

const sel = "h-7 rounded-md border border-border bg-background px-1.5 text-xs text-foreground";

function useColumns(meta: CatalogMeta | null) {
  const tables = useQueryBuilder((s) => s.def.tables);
  return tables.flatMap((t) => {
    const m = meta?.tables.find((x) => x.schema === t.schema && x.name === t.name);
    return (m?.columns ?? []).map((c) => ({ alias: t.alias, column: c.name, dataType: c.dataType }));
  });
}

function ConditionRow({ c, meta }: { c: FilterCondition; meta: CatalogMeta | null }) {
  const cols = useColumns(meta);
  const update = useQueryBuilder((s) => s.updateItem);
  const remove = useQueryBuilder((s) => s.removeItem);
  const col = cols.find((x) => x.alias === c.alias && x.column === c.column);
  const isAgg = !!c.aggregate && c.aggregate !== "group";
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-border bg-card p-1.5">
      <select
        className={sel}
        aria-label="Filter column"
        value={`${c.alias}.${c.column}`}
        onChange={(e) => {
          const [alias, ...rest] = e.target.value.split(".");
          update(c.id, { alias, column: rest.join(".") });
        }}
      >
        {cols.map((x) => <option key={`${x.alias}.${x.column}`} value={`${x.alias}.${x.column}`}>{x.alias}.{x.column}</option>)}
      </select>
      <select className={sel} aria-label="Apply to" value={c.aggregate ?? ""} onChange={(e) => update(c.id, { aggregate: (e.target.value || null) as Aggregate | null })}>
        <option value="">each row</option>
        {AGGREGATES.filter((a) => a !== "group").map((a) => <option key={a} value={a}>{a.replace("_", " ")} (HAVING)</option>)}
      </select>
      <CriteriaEditor
        dataType={col?.dataType ?? "text"}
        aggregated={isAgg}
        value={{ op: c.op, value: c.value, value2: c.value2, values: c.values }}
        onChange={(v) => (v ? update(c.id, v) : remove(c.id))}
      />
      <button type="button" className="ml-auto text-muted-foreground hover:text-destructive" onClick={() => remove(c.id)} aria-label="Remove filter">
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function Group({ g, meta, root }: { g: FilterGroup; meta: CatalogMeta | null; root?: boolean }) {
  const cols = useColumns(meta);
  const addCondition = useQueryBuilder((s) => s.addCondition);
  const addGroup = useQueryBuilder((s) => s.addGroup);
  const update = useQueryBuilder((s) => s.updateItem);
  const remove = useQueryBuilder((s) => s.removeItem);
  return (
    <div className={`space-y-1.5 rounded-lg border ${root ? "border-transparent" : "border-dashed border-border bg-muted/40 p-2"}`}>
      <div className="flex items-center gap-2 text-xs">
        <span className="text-muted-foreground">Match</span>
        <select className={sel} value={g.op} onChange={(e) => update(g.id, { op: e.target.value as "AND" | "OR" })} aria-label="Group logic">
          <option value="AND">ALL (AND)</option>
          <option value="OR">ANY (OR)</option>
        </select>
        <span className="text-muted-foreground">of the following</span>
        <div className="ml-auto flex gap-1">
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs"
            disabled={cols.length === 0}
            onClick={() => addCondition(g.id, { alias: cols[0].alias, column: cols[0].column, op: "eq", value: "" })}
          >
            <Plus className="mr-1 h-3 w-3" /> Condition
          </Button>
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => addGroup(g.id)}>
            <FolderPlus className="mr-1 h-3 w-3" /> Group
          </Button>
          {!root && (
            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => remove(g.id)} aria-label="Remove group">
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
      {g.items.map((it) => (it.kind === "group" ? <Group key={it.id} g={it} meta={meta} /> : <ConditionRow key={it.id} c={it} meta={meta} />))}
      {root && g.items.length === 0 && (
        <div className="rounded-md border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
          No filters yet. Add conditions or nested groups like (status = active OR status = maintenance) AND organization = X.
        </div>
      )}
    </div>
  );
}

export function FilterBuilder({ meta }: { meta: CatalogMeta | null }) {
  const where = useQueryBuilder((s) => s.def.where);
  return (
    <div className="h-full overflow-auto p-3">
      <Group g={where} meta={meta} root />
    </div>
  );
}
