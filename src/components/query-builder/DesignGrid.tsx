import { DndContext, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, horizontalListSortingStrategy, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Trash2 } from "lucide-react";
import { useState } from "react";
import { AGGREGATES, type Aggregate, type CatalogMeta, type QueryField } from "@/lib/query-builder/definition";
import { defaultOutputName } from "@/lib/query-builder/compile";
import { useQueryBuilder } from "@/stores/query-builder.store";
import { CriteriaEditor } from "./CriteriaEditor";

const ROW_LABELS = ["Field", "Table", "Alias", "Total", "Sort", "Show", "Criteria", "Or"];
const AGG_LABEL: Record<Aggregate, string> = { group: "Group By", count: "Count", count_distinct: "Count Distinct", sum: "Sum", avg: "Avg", min: "Min", max: "Max" };
const cellInput = "h-7 w-full rounded-md border border-border bg-background px-1.5 text-xs text-foreground";

function FieldColumn({ field, dataType, tableName, totals }: { field: QueryField; dataType: string; tableName: string; totals: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: field.id });
  const update = useQueryBuilder((s) => s.updateField);
  const setAgg = useQueryBuilder((s) => s.setAggregate);
  const setCrit = useQueryBuilder((s) => s.setFieldCriteria);
  const remove = useQueryBuilder((s) => s.removeField);
  const isAgg = !!field.aggregate && field.aggregate !== "group";
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition, opacity: isDragging ? 0.6 : 1 }}
      className="flex w-48 shrink-0 flex-col border-r border-border"
    >
      <div className="flex h-9 items-center gap-1 border-b border-border bg-muted px-1.5">
        <button type="button" {...attributes} {...listeners} className="cursor-grab text-muted-foreground" aria-label="Reorder column">
          <GripVertical className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-0 flex-1 truncate font-mono text-xs font-semibold" title={dataType}>{field.column}</span>
        <button type="button" onClick={() => remove(field.id)} className="text-muted-foreground hover:text-destructive" aria-label={`Remove ${field.column}`}>
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="flex h-9 items-center border-b border-border px-1.5 text-xs text-muted-foreground" title={tableName}>
        <span className="truncate"><span className="font-mono">{field.alias}</span> · {tableName}</span>
      </div>
      <div className="flex h-9 items-center border-b border-border px-1.5">
        <input
          className={cellInput}
          placeholder={defaultOutputName(field)}
          value={field.outputName ?? ""}
          onChange={(e) => update(field.id, { outputName: e.target.value || undefined })}
          aria-label={`Output name for ${field.column}`}
        />
      </div>
      <div className="flex h-9 items-center border-b border-border px-1.5">
        <select
          className={cellInput}
          value={field.aggregate ?? ""}
          onChange={(e) => setAgg(field.id, (e.target.value || null) as Aggregate | null)}
          aria-label={`Total for ${field.column}`}
          disabled={!totals && false}
        >
          <option value="">{totals ? "Group By?" : "—"}</option>
          {AGGREGATES.map((a) => <option key={a} value={a}>{AGG_LABEL[a]}</option>)}
        </select>
      </div>
      <div className="flex h-9 items-center border-b border-border px-1.5">
        <select className={cellInput} value={field.sort ?? ""} onChange={(e) => update(field.id, { sort: (e.target.value || null) as "asc" | "desc" | null })} aria-label={`Sort ${field.column}`}>
          <option value="">(not sorted)</option>
          <option value="asc">Ascending</option>
          <option value="desc">Descending</option>
        </select>
      </div>
      <div className="flex h-9 items-center justify-center border-b border-border">
        <input type="checkbox" checked={field.show} onChange={(e) => update(field.id, { show: e.target.checked })} aria-label={`Show ${field.column}`} />
      </div>
      <div className="min-h-[3.5rem] border-b border-border p-1.5">
        <CriteriaEditor compact aggregated={isAgg} dataType={dataType} value={field.criteria} onChange={(c) => setCrit(field.id, "criteria", c)} />
      </div>
      <div className="min-h-[3.5rem] p-1.5">
        <CriteriaEditor compact aggregated={isAgg} dataType={dataType} value={field.orCriteria} onChange={(c) => setCrit(field.id, "orCriteria", c)} />
      </div>
    </div>
  );
}

export function DesignGrid({ meta }: { meta: CatalogMeta | null }) {
  const def = useQueryBuilder((s) => s.def);
  const moveField = useQueryBuilder((s) => s.moveField);
  const addField = useQueryBuilder((s) => s.addField);
  const setDistinct = useQueryBuilder((s) => s.setDistinct);
  const [over, setOver] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const totals = def.fields.some((f) => f.aggregate);

  const info = (f: QueryField) => {
    const t = def.tables.find((x) => x.alias === f.alias);
    const m = t && meta?.tables.find((x) => x.schema === t.schema && x.name === t.name);
    return { dataType: m?.columns.find((c) => c.name === f.column)?.dataType ?? "text", tableName: t ? t.name : "?" };
  };

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = def.fields.findIndex((f) => f.id === e.active.id);
    const to = def.fields.findIndex((f) => f.id === e.over!.id);
    if (from >= 0 && to >= 0) moveField(from, to);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-border px-3 py-1.5 text-xs text-muted-foreground">
        <span>{def.fields.length} field(s)</span>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={!!def.distinct} onChange={(e) => setDistinct(e.target.checked)} /> Unique rows only (DISTINCT)
        </label>
        <span className="ml-auto">Criteria in one row are combined with AND; the "Or" row is an alternative.</span>
      </div>
      <div
        className={`flex flex-1 overflow-auto ${over ? "bg-primary/5" : ""}`}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("application/x-qb-field")) {
            e.preventDefault();
            setOver(true);
          }
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          setOver(false);
          const raw = e.dataTransfer.getData("application/x-qb-field");
          if (!raw) return;
          const { alias, column } = JSON.parse(raw) as { alias: string; column: string };
          addField(alias, column);
        }}
      >
        <div className="sticky left-0 z-10 flex w-20 shrink-0 flex-col border-r border-border bg-card text-xs font-semibold text-muted-foreground">
          {ROW_LABELS.map((l, i) => (
            <div key={l} className={`flex items-center border-b border-border px-2 ${i >= 6 ? "min-h-[3.5rem]" : "h-9"}`}>{l}:</div>
          ))}
        </div>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={def.fields.map((f) => f.id)} strategy={horizontalListSortingStrategy}>
            {def.fields.map((f) => <FieldColumn key={f.id} field={f} totals={totals} {...info(f)} />)}
          </SortableContext>
        </DndContext>
        {def.fields.length === 0 && (
          <div className="flex flex-1 items-center justify-center p-6 text-sm text-muted-foreground">
            Tick columns on the canvas or drag a column name here.
          </div>
        )}
      </div>
    </div>
  );
}
