// src/components/schema/TableDetail.tsx
import { Key, Link2, ShieldCheck } from "lucide-react";
import type { DbTable } from "@/types/database.types";

interface Props {
  table: DbTable;
}

export function TableDetail({ table }: Props) {
  return (
    <div className="glass-card p-6">
      <header className="flex items-center justify-between mb-4">
        <div>
          <div className="text-xs text-[#8b949e]">{table.schema}</div>
          <h2 className="text-xl font-semibold">{table.name}</h2>
        </div>
        <div className="text-xs text-[#8b949e] flex items-center gap-3">
          <span>{table.rowCount ?? "—"} rows (est.)</span>
          {table.hasRLS && (
            <span className="flex items-center gap-1 text-[#22c55e]">
              <ShieldCheck className="h-3 w-3" /> RLS
            </span>
          )}
        </div>
      </header>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-[#8b949e] border-b border-white/8">
              <th className="py-2">Column</th>
              <th className="py-2">Type</th>
              <th className="py-2">Nullable</th>
              <th className="py-2">Default</th>
              <th className="py-2">Refs</th>
            </tr>
          </thead>
          <tbody>
            {table.columns.map((c) => (
              <tr key={c.name} className="border-b border-white/5">
                <td className="py-2 font-mono text-xs flex items-center gap-1">
                  {c.isPrimaryKey && <Key className="h-3 w-3 text-[#f59e0b]" />}
                  {c.isForeignKey && <Link2 className="h-3 w-3 text-[#3b82f6]" />}
                  {c.name}
                </td>
                <td className="py-2 text-xs text-[#8b949e]">{c.dataType}</td>
                <td className="py-2 text-xs">{c.isNullable ? "yes" : "no"}</td>
                <td className="py-2 text-xs text-[#8b949e] truncate max-w-[200px]">
                  {c.defaultValue ?? "—"}
                </td>
                <td className="py-2 text-xs text-[#8b949e]">
                  {c.foreignKeyRef ? `${c.foreignKeyRef.table}.${c.foreignKeyRef.column}` : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.indexes.length > 0 && (
        <div className="mt-6">
          <div className="text-xs uppercase tracking-wide text-[#8b949e] mb-2">Indexes</div>
          <ul className="space-y-1 text-xs font-mono">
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
                <li key={idx.name} className="text-[#8b949e]">
                  <span className="text-[#e6edf3]">{idx.name}</span> ({idx.indexType}) ·{" "}
                  {cols.join(", ")} · scans: {idx.scansCount}
                  {idx.isUnique ? " · unique" : ""}
                  {idx.isPrimary ? " · primary" : ""}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
