// src/routes/_dashboard.history.tsx
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Trash2, Copy, Check } from "lucide-react";
import { toast } from "sonner";
import { useMigrationsStore } from "@/stores/migrations.store";
import { copyToClipboard } from "@/lib/utils";
import { MonacoEditor } from "@/components/ui/MonacoEditor";
import { cn } from "@/lib/cn";

export const Route = createFileRoute("/_dashboard/history")({
  head: () => ({ meta: [{ title: "History — SchemaPilot" }] }),
  component: HistoryPage,
});

function HistoryPage() {
  const entries = useMigrationsStore((s) => s.entries);
  const remove = useMigrationsStore((s) => s.remove);
  const clear = useMigrationsStore((s) => s.clear);
  const [selectedId, setSelectedId] = useState<string | null>(entries[0]?.id ?? null);
  const [copied, setCopied] = useState(false);

  const selected = entries.find((e) => e.id === selectedId) ?? entries[0] ?? null;

  const copy = async (): Promise<void> => {
    if (!selected) return;
    try {
      const success = await copyToClipboard(selected.output.migrationSql);
      if (success) {
        setCopied(true);
        toast.success("Migration SQL copied");
        setTimeout(() => setCopied(false), 1500);
      } else {
        throw new Error("Copy failed");
      }
    } catch {
      toast.error("Copy failed");
    }
  };

  if (entries.length === 0) {
    return (
      <div className="p-8 max-w-3xl mx-auto">
        <h1 className="text-2xl font-semibold">History</h1>
        <div className="glass-card p-8 mt-6 text-center">
          <p className="text-sm text-[#8b949e]">No migrations yet.</p>
          <Link
            to="/architect"
            className="inline-block mt-4 btn-primary rounded-md px-4 py-2 text-sm"
          >
            Generate your first migration
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen">
      <div className="w-80 border-r border-white/8 bg-[#0d1117] flex flex-col">
        <div className="p-4 border-b border-white/8 flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold">History</div>
            <div className="text-[11px] text-[#8b949e]">{entries.length} migrations</div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (confirm("Clear all migration history?")) clear();
            }}
            className="text-[11px] text-[#8b949e] hover:text-[#ef4444]"
          >
            Clear
          </button>
        </div>
        <div className="flex-1 overflow-auto">
          {entries.map((e) => {
            const isActive = selected?.id === e.id;
            return (
              <button
                key={e.id}
                type="button"
                onClick={() => setSelectedId(e.id)}
                className={cn(
                  "w-full text-left px-4 py-3 border-b border-white/5 transition",
                  isActive ? "bg-[#161b22]" : "hover:bg-[#161b22]/50",
                )}
              >
                <div className="text-xs text-[#8b949e]">
                  {new Date(e.createdAt).toLocaleString()}
                </div>
                <div className="text-sm mt-0.5 line-clamp-2">{e.prompt}</div>
                <div className="text-[10px] text-[#8b949e] mt-1 truncate">
                  {e.connectionLabel} · {e.output.affectedTables.join(", ") || "—"}
                </div>
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex-1 overflow-auto p-6">
        {selected && (
          <div className="space-y-4 max-w-4xl">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-xs text-[#8b949e]">
                  {new Date(selected.createdAt).toLocaleString()} · {selected.connectionLabel}
                </div>
                <h2 className="text-lg font-semibold mt-1">{selected.prompt}</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={copy}
                  className="flex items-center gap-1.5 btn-primary rounded-md px-3 py-1.5 text-xs"
                >
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copied ? "Copied" : "Copy"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    remove(selected.id);
                    setSelectedId(null);
                  }}
                  className="rounded-md border border-white/8 bg-[#161b22] px-2 py-1.5 text-xs text-[#ef4444] hover:bg-[#1f2937]"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
            <div className="glass-card p-4">
              <h3 className="text-xs uppercase tracking-wide text-[#8b949e] mb-2">Analysis</h3>
              <p className="text-sm whitespace-pre-wrap">{selected.output.analysis}</p>
            </div>
            <MonacoEditor
              value={selected.output.migrationSql}
              readOnly
              language="sql"
              height="320px"
              filename="migration.sql"
            />
            {selected.output.rollbackSql && (
              <>
                <h3 className="text-xs uppercase tracking-wide text-[#8b949e]">Rollback</h3>
                <MonacoEditor
                  value={selected.output.rollbackSql}
                  readOnly
                  language="sql"
                  height="220px"
                  filename="rollback.sql"
                />
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
