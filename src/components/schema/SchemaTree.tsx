// src/components/schema/SchemaTree.tsx
import { Table2 } from "lucide-react";
import { cn } from "@/lib/cn";
import type { DbSchema, DbTable } from "@/types/database.types";

interface Props {
  schema: DbSchema;
  selected: DbTable | null;
  onSelect: (table: DbTable) => void;
}

export function SchemaTree({ schema, selected, onSelect }: Props) {
  const grouped = schema.tables.reduce<Record<string, DbTable[]>>((acc, t) => {
    (acc[t.schema] ??= []).push(t);
    return acc;
  }, {});
  return (
    <div className="p-2">
      {Object.entries(grouped).map(([schemaName, tables]) => (
        <div key={schemaName} className="mb-4">
          <div className="text-[10px] uppercase tracking-wide text-[#8b949e] px-2 mb-1">
            {schemaName}
          </div>
          {tables.map((t) => {
            const isActive = selected?.schema === t.schema && selected?.name === t.name;
            return (
              <button
                key={`${t.schema}.${t.name}`}
                type="button"
                onClick={() => onSelect(t)}
                className={cn(
                  "w-full text-left flex items-center gap-2 rounded-md px-2 py-1.5 text-xs transition",
                  isActive
                    ? "bg-[#161b22] text-[#e6edf3]"
                    : "text-[#8b949e] hover:bg-[#161b22] hover:text-[#e6edf3]",
                )}
              >
                <Table2 className="h-3 w-3" />
                <span className="truncate">{t.name}</span>
                <span className="ml-auto text-[10px] text-[#8b949e]">{t.columns.length}c</span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
