// src/components/architect/MigrationReview.tsx
import { useState } from "react";
import { AlertTriangle, Check, Copy, ShieldAlert, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { MonacoEditor } from "@/components/ui/MonacoEditor";
import { useUIStore } from "@/stores/ui.store";
import { cn } from "@/lib/cn";
import type { AIGenerationOutput } from "@/types/migration.types";

interface Props {
  output: AIGenerationOutput;
}

export function MigrationReview({ output }: Props) {
  const tab = useUIStore((s) => s.architectTab);
  const setTab = useUIStore((s) => s.setArchitectTab);
  const [copied, setCopied] = useState<"migration" | "rollback" | null>(null);
  const confidence = Math.round(output.confidenceScore * 100);

  const copy = async (which: "migration" | "rollback"): Promise<void> => {
    const sql = which === "migration" ? output.migrationSql : output.rollbackSql;
    try {
      await navigator.clipboard.writeText(sql);
      setCopied(which);
      toast.success(`${which === "migration" ? "Migration" : "Rollback"} SQL copied`);
      setTimeout(() => setCopied((c) => (c === which ? null : c)), 1500);
    } catch {
      toast.error("Copy failed");
    }
  };

  const currentSql = tab === "migration" ? output.migrationSql : output.rollbackSql;

  return (
    <div className="space-y-4">
      <div className="glass-card p-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#3b82f6]" /> Analysis
          </h3>
          <div className="text-xs text-[#8b949e]">
            Confidence: <span className="text-[#e6edf3] font-medium">{confidence}%</span>
          </div>
        </div>
        <p className="text-sm text-[#e6edf3] whitespace-pre-wrap">{output.analysis}</p>
        {output.conventionsDetected.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1">
            {output.conventionsDetected.map((c) => (
              <span
                key={c}
                className="text-[10px] px-2 py-0.5 rounded bg-[#161b22] border border-white/8 text-[#8b949e]"
              >
                {c}
              </span>
            ))}
          </div>
        )}
      </div>

      {(output.potentialRisks.length > 0 || output.lockingWarnings.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {output.potentialRisks.length > 0 && (
            <div className="glass-card p-4">
              <div className="flex items-center gap-2 text-sm font-semibold mb-2 text-[#f59e0b]">
                <AlertTriangle className="h-4 w-4" /> Risks
              </div>
              <ul className="space-y-1 text-xs text-[#8b949e] list-disc pl-4">
                {output.potentialRisks.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          )}
          {output.lockingWarnings.length > 0 && (
            <div className="glass-card p-4">
              <div className="flex items-center gap-2 text-sm font-semibold mb-2 text-[#ef4444]">
                <ShieldAlert className="h-4 w-4" /> Locking
              </div>
              <ul className="space-y-1 text-xs text-[#8b949e] list-disc pl-4">
                {output.lockingWarnings.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="glass-card p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            {(["migration", "rollback"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={cn(
                  "px-3 py-1 rounded-md text-xs capitalize transition",
                  tab === t
                    ? "bg-[#161b22] text-[#e6edf3]"
                    : "text-[#8b949e] hover:text-[#e6edf3]",
                )}
              >
                {t}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => copy(tab)}
            className="flex items-center gap-1.5 btn-primary rounded-md px-3 py-1.5 text-xs font-medium"
          >
            {copied === tab ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            {copied === tab ? "Copied" : `Copy ${tab === "migration" ? "Migration" : "Rollback"}`}
          </button>
        </div>
        <MonacoEditor
          value={currentSql}
          readOnly
          language="sql"
          height="380px"
          filename={tab === "migration" ? "migration.sql" : "rollback.sql"}
        />
        {output.affectedTables.length > 0 && (
          <div className="mt-3 text-xs text-[#8b949e]">
            Affected: {output.affectedTables.join(", ")}
          </div>
        )}
        <p className="mt-3 text-[11px] text-[#8b949e]">
          Review carefully, then paste into your SQL client. Nothing is executed against your
          database from this app.
        </p>
      </div>
    </div>
  );
}
