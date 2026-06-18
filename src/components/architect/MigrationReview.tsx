// src/components/architect/MigrationReview.tsx
import { useState } from "react";
import { AlertTriangle, Check, Copy, ShieldAlert, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { MonacoEditor } from "@/components/ui/MonacoEditor";
import { copyToClipboard } from "@/lib/utils";
import { useUIStore } from "@/stores/ui.store";
import { cn } from "@/lib/cn";
import type { AIGenerationOutput } from "@/types/migration.types";

interface Props {
  output: AIGenerationOutput;
  dbType?: string;
}

export function MigrationReview({ output, dbType = "postgresql" }: Props) {
  const tab = useUIStore((s) => s.architectTab);
  const setTab = useUIStore((s) => s.setArchitectTab);
  const [copied, setCopied] = useState<"migration" | "rollback" | null>(null);
  const confidence = Math.round(output.confidenceScore * 100);

  const isNoSql = ["mongodb", "redis", "elasticsearch"].includes(dbType);
  const scriptLabel = isNoSql ? "Script" : "SQL";

  const copy = async (which: "migration" | "rollback"): Promise<void> => {
    const code = which === "migration" ? output.migrationSql : output.rollbackSql;
    try {
      const success = await copyToClipboard(code);
      if (success) {
        setCopied(which);
        toast.success(`${which === "migration" ? "Migration" : "Rollback"} ${scriptLabel} copied`);
        setTimeout(() => setCopied((c) => (c === which ? null : c)), 1500);
      } else {
        throw new Error("Copy failed");
      }
    } catch {
      toast.error("Copy failed");
    }
  };

  const currentCode = tab === "migration" ? output.migrationSql : output.rollbackSql;

  const getEditorLanguage = (): "sql" | "json" | "plaintext" => {
    switch (dbType) {
      case "elasticsearch":
        return "json";
      case "mongodb":
      case "redis":
        return "plaintext";
      default:
        return "sql";
    }
  };

  const getFilename = () => {
    const isMigration = tab === "migration";
    switch (dbType) {
      case "mongodb":
        return isMigration ? "migration.js" : "rollback.js";
      case "elasticsearch":
        return isMigration ? "migration.json" : "rollback.json";
      case "redis":
        return isMigration ? "migration.sh" : "rollback.sh";
      default:
        return isMigration ? "migration.sql" : "rollback.sql";
    }
  };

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
          value={currentCode}
          readOnly
          language={getEditorLanguage()}
          height="380px"
          filename={getFilename()}
        />
        {output.affectedTables.length > 0 && (
          <div className="mt-3 text-xs text-[#8b949e]">
            Affected {dbType === "mongodb" ? "Collections" : "Tables"}: {output.affectedTables.join(", ")}
          </div>
        )}
        {output.createdDetails && output.createdDetails.length > 0 && (
          <div className="mt-6 space-y-4 border-t border-white/8 pt-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#8b949e] flex items-center gap-1.5">
              Schema Explanations
            </h4>
            <div className="space-y-4">
              {output.createdDetails.map((table, tIdx) => (
                <div key={tIdx} className="rounded-lg bg-[#0d1117]/60 border border-white/5 p-4 space-y-3">
                  <div>
                    <h5 className="text-sm font-semibold text-[#e6edf3] flex items-center gap-2">
                      <span className="text-xs px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
                        {dbType === "mongodb" ? "Collection" : "Table"}
                      </span>
                      {table.name}
                    </h5>
                    <p className="text-xs text-[#8b949e] mt-1">{table.purpose}</p>
                  </div>
                  {table.columns && table.columns.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-white/5 text-[#8b949e] text-[10px] uppercase font-bold tracking-wider">
                            <th className="py-2 pr-4">{dbType === "mongodb" ? "Field" : "Column"}</th>
                            <th className="py-2 pr-4">Type</th>
                            <th className="py-2">Description</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {table.columns.map((col, cIdx) => (
                            <tr key={cIdx}>
                              <td className="py-2 pr-4 font-mono text-[#e6edf3] font-medium">{col.name}</td>
                              <td className="py-2 pr-4 font-mono text-[#38bdf8]">{col.type}</td>
                              <td className="py-2 text-[#8b949e]">{col.description}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
        <p className="mt-4 text-[11px] text-[#8b949e] border-t border-white/5 pt-3">
          Review carefully, then paste into your {isNoSql ? "database client" : "SQL client"}. Nothing is executed against your
          database from this app.
        </p>
      </div>
    </div>
  );
}
