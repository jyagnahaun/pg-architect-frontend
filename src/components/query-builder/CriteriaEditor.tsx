import { useState } from "react";
import { X } from "lucide-react";
import { OPERATOR_LABELS, OPERATORS, typeFamily, type Criteria, type Operator } from "@/lib/query-builder/definition";

const BY_FAMILY: Record<string, Operator[]> = {
  number: ["eq", "neq", "gt", "gte", "lt", "lte", "between", "in", "not_in", "is_null", "not_null"],
  date: ["eq", "neq", "gt", "gte", "lt", "lte", "between", "is_null", "not_null"],
  bool: ["eq", "neq", "is_null", "not_null"],
  text: [...OPERATORS],
  other: [...OPERATORS],
};

const inputCls = "h-7 min-w-0 rounded-md border border-border bg-background px-1.5 text-xs text-foreground";

function ValueInput({ family, value, onChange, label }: { family: string; value: unknown; onChange: (v: string) => void; label: string }) {
  if (family === "bool")
    return (
      <select className={inputCls} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} aria-label={label}>
        <option value="">—</option>
        <option value="true">true</option>
        <option value="false">false</option>
      </select>
    );
  return (
    <input
      aria-label={label}
      placeholder={family === "number" ? "e.g. 10" : family === "date" ? "YYYY-MM-DD" : "value…"}
      className={`${inputCls} w-full`}
      type={family === "number" ? "number" : family === "date" ? "date" : "text"}
      value={value === undefined || value === null ? "" : String(value)}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

export function CriteriaEditor({
  dataType,
  value,
  onChange,
  compact,
  aggregated,
}: {
  dataType: string;
  value: Criteria | null | undefined;
  onChange: (c: Criteria | null) => void;
  compact?: boolean;
  aggregated?: boolean;
}) {
  const family = aggregated ? "number" : typeFamily(dataType);
  const ops = BY_FAMILY[family];
  const [chip, setChip] = useState("");
  const op = value?.op;
  return (
    <div className={`flex ${compact ? "flex-col" : "flex-wrap items-center"} gap-1`}>
      <select
        aria-label="Operator"
        className={inputCls}
        value={op ?? ""}
        onChange={(e) => {
          const next = e.target.value as Operator | "";
          if (!next) return onChange(null);
          onChange({ op: next, value: value?.value, value2: value?.value2, values: value?.values });
        }}
      >
        <option value="">{compact ? "—" : "choose…"}</option>
        {ops.map((o) => (
          <option key={o} value={o}>{OPERATOR_LABELS[o]}</option>
        ))}
      </select>
      {op && op !== "is_null" && op !== "not_null" && op !== "in" && op !== "not_in" && (
        <ValueInput family={family} value={value?.value} label="Value" onChange={(v) => onChange({ ...value!, value: v })} />
      )}
      {op === "between" && <ValueInput family={family} value={value?.value2} label="End value" onChange={(v) => onChange({ ...value!, value2: v })} />}
      {(op === "in" || op === "not_in") && (
        <div className="flex flex-wrap items-center gap-1">
          {(value?.values ?? []).map((v, i) => (
            <span key={i} className="inline-flex items-center gap-0.5 rounded bg-muted px-1.5 py-0.5 text-[11px]">
              {String(v)}
              <button type="button" aria-label={`Remove ${String(v)}`} onClick={() => onChange({ ...value!, values: (value?.values ?? []).filter((_, k) => k !== i) })}>
                <X className="h-2.5 w-2.5" />
              </button>
            </span>
          ))}
          <input
            className={`${inputCls} w-20`}
            placeholder="add + Enter"
            value={chip}
            aria-label="Add list value"
            onChange={(e) => setChip(e.target.value)}
            onKeyDown={(e) => {
              if ((e.key === "Enter" || e.key === ",") && chip.trim()) {
                e.preventDefault();
                onChange({ ...value!, values: [...(value?.values ?? []), ...chip.split(",").map((s) => s.trim()).filter(Boolean)] });
                setChip("");
              }
            }}
          />
        </div>
      )}
    </div>
  );
}
