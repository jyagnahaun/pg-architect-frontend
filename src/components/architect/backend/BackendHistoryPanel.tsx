// src/components/architect/backend/BackendHistoryPanel.tsx
import React from "react";
import { Download, History, Trash2 } from "lucide-react";
import { BACKEND_DATABASES, BACKEND_FRAMEWORKS, optionById } from "@/lib/backend-stacks";
import type { BackendGenerationResult } from "@/stores/backend-generation.store";

export interface BackendHistoryPanelProps {
  history: BackendGenerationResult[];
  onRestore: (id: string) => void;
  onRemove: (id: string) => void;
  onZipOf: (files: any[], name: string, gen?: BackendGenerationResult) => Promise<void>;
}

export const BackendHistoryPanel: React.FC<BackendHistoryPanelProps> = ({
  history,
  onRestore,
  onRemove,
  onZipOf,
}) => {
  if (history.length === 0) return null;

  return (
    <section className="rounded-xl border border-white/8 bg-white/[0.015] p-5">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e]">
          <History className="h-3.5 w-3.5 text-[#8b949e]" />
          Generation History
        </div>
        <span className="text-[10px] font-mono text-[#4a5560]">{history.length} runs</span>
      </div>

      <div className="rounded-lg border border-white/5 bg-black/20 divide-y divide-white/5">
        {history.map((h) => (
          <div key={h.id ?? h.generatedAt} className="flex items-center gap-3 px-3 py-2.5">
            <span
              className="h-1.5 w-1.5 rounded-full shrink-0"
              style={{ background: h.files.length ? "#10b981" : "#ef4444" }}
            />
            <div className="min-w-0 flex-1">
              <div className="text-[11.5px] text-[#e6edf3] truncate">
                {optionById(BACKEND_FRAMEWORKS, h.config.framework)?.label ?? h.config.framework} ·{" "}
                {optionById(BACKEND_DATABASES, h.config.database)?.label ?? h.config.database} ·{" "}
                {h.files.length} files
              </div>
              <div className="text-[10px] font-mono text-[#6e7681]">
                {new Date(h.generatedAt).toLocaleString()} ·{" "}
                {h.files.length ? "success" : "failed"}
                {h.quality ? ` · quality ${h.quality.overall}/100` : ""}
              </div>
            </div>
            <button
              type="button"
              onClick={() => h.id && onRestore(h.id)}
              className="shrink-0 text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded border border-white/10 text-[#8b949e] hover:text-white"
            >
              Restore
            </button>
            <button
              type="button"
              onClick={() => onZipOf(h.files, "backend.zip", h)}
              title="Download this generation"
              className="shrink-0 text-[#6e7681] hover:text-white transition"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => h.id && onRemove(h.id)}
              title="Remove from history"
              className="shrink-0 text-[#6e7681] hover:text-red-400 transition"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
};
