// src/components/schema/AIInsightsPanel.tsx
import { useMemo } from "react";
import { AlertTriangle, Info, ShieldAlert, Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";
import type { DbTable } from "@/types/database.types";

type Severity = "CRITICAL" | "WARNING" | "INFO";

interface Insight {
  id: string;
  severity: Severity;
  title: string;
  description: string;
  prompt: string;
}

interface Props {
  table: DbTable;
  onGenerateFix: (prompt: string) => void;
}

function computeInsights(table: DbTable): Insight[] {
  const out: Insight[] = [];
  const indexCols = new Set<string>();
  for (const idx of table.indexes) {
    if (idx.columns.length > 0) indexCols.add(idx.columns[0]);
  }
  for (const col of table.columns) {
    if (col.isForeignKey && !indexCols.has(col.name) && col.foreignKeyRef) {
      out.push({
        id: `fk-${col.name}`,
        severity: "WARNING",
        title: `FK without index: ${col.name}`,
        description: `Foreign key to ${col.foreignKeyRef.table}.${col.foreignKeyRef.column} has no supporting index — joins and cascades will be slow.`,
        prompt: `Add a btree index on ${table.name}.${col.name} for the foreign key relationship to ${col.foreignKeyRef.table}.${col.foreignKeyRef.column}.`,
      });
    }
  }
  if (table.columns.length > 30) {
    out.push({
      id: "wide",
      severity: "INFO",
      title: "Wide table",
      description: `${table.columns.length} columns — consider denormalizing rarely-read fields into a sibling table.`,
      prompt: `Suggest a denormalization plan for ${table.name}, which has ${table.columns.length} columns.`,
    });
  }
  if (!table.hasRLS && table.policies.length === 0) {
    out.push({
      id: "rls",
      severity: "CRITICAL",
      title: "No RLS",
      description: "Row Level Security is disabled and no policies exist. Public access risk.",
      prompt: `Generate RLS policies for ${table.name} so authenticated users can only access their own rows.`,
    });
  }
  for (const idx of table.indexes) {
    if (idx.scansCount === 0 && !idx.isPrimary) {
      out.push({
        id: `unused-${idx.name}`,
        severity: "INFO",
        title: `Unused index: ${idx.name}`,
        description: "This index has zero scans recorded — it adds write overhead with no read benefit.",
        prompt: `Drop the unused index ${idx.name} on ${table.name} safely.`,
      });
    }
  }
  return out;
}

const ICONS: Record<Severity, typeof AlertTriangle> = {
  CRITICAL: ShieldAlert,
  WARNING: AlertTriangle,
  INFO: Info,
};

const COLORS: Record<Severity, string> = {
  CRITICAL: "text-[#ef4444] border-[#ef4444]/30 bg-[#ef4444]/5",
  WARNING: "text-[#f59e0b] border-[#f59e0b]/30 bg-[#f59e0b]/5",
  INFO: "text-[#3b82f6] border-[#3b82f6]/30 bg-[#3b82f6]/5",
};

export function AIInsightsPanel({ table, onGenerateFix }: Props) {
  const insights = useMemo(() => computeInsights(table), [table]);
  if (insights.length === 0) {
    return (
      <div className="glass-card p-4 text-xs text-[#22c55e]">No issues detected on this table.</div>
    );
  }
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-[#3b82f6]" /> AI Insights
      </h3>
      {insights.map((insight) => {
        const Icon = ICONS[insight.severity];
        return (
          <div key={insight.id} className={cn("rounded-lg border p-4", COLORS[insight.severity])}>
            <div className="flex items-start gap-3">
              <Icon className="h-4 w-4 mt-0.5 shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/30">
                    {insight.severity}
                  </span>
                  <div className="text-sm font-medium text-[#e6edf3]">{insight.title}</div>
                </div>
                <p className="text-xs text-[#8b949e] mt-1">{insight.description}</p>
                <button
                  type="button"
                  onClick={() => onGenerateFix(insight.prompt)}
                  className="mt-3 text-xs btn-primary rounded-md px-3 py-1"
                >
                  Generate Fix
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
