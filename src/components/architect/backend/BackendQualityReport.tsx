// src/components/architect/backend/BackendQualityReport.tsx
import React from "react";
import { AlertTriangle, FileText, GaugeCircle } from "lucide-react";
import { ARCHITECTURES, BACKEND_DATABASES, BACKEND_FRAMEWORKS, optionById } from "@/lib/backend-stacks";
import type { QualityReport } from "@/lib/backend-intel";
import type { BackendGenerationResult } from "@/stores/backend-generation.store";

export interface BackendQualityReportProps {
  result: BackendGenerationResult;
  quality: QualityReport;
}

export const BackendQualityReport: React.FC<BackendQualityReportProps> = ({ result, quality }) => {
  return (
    <div className="space-y-4">
      {/* 8 — AI Quality Report */}
      <section className="rounded-xl border border-white/8 bg-white/[0.015] p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e]">
            <GaugeCircle className="h-3.5 w-3.5 text-emerald-400" />
            AI Quality Report
          </div>
          <span className="text-[11px] font-semibold" style={{ color: scoreColor(quality.overall) }}>
            Overall {quality.overall}/100
          </span>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {quality.scores.map((q: { label: string; score: number; note: string }) => (
            <div key={q.label} className="rounded-lg border border-white/5 bg-black/20 px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#c9d1d9]">{q.label}</span>
                <span className="text-[12px] font-semibold" style={{ color: scoreColor(q.score) }}>
                  {q.score}
                </span>
              </div>
              <div className="mt-1.5 h-1 rounded-full bg-white/8 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${q.score}%`, background: scoreColor(q.score) }}
                />
              </div>
              <p className="mt-1.5 text-[10.5px] leading-relaxed text-[#8b949e]">{q.note}</p>
            </div>
          ))}
        </div>

        {quality.recommendations.length > 0 && (
          <div className="mt-3">
            <div className="text-[10px] uppercase tracking-wider text-[#6e7681] mb-1.5">
              Recommended improvements
            </div>
            <ul className="space-y-1">
              {quality.recommendations.map((g: string) => (
                <li key={g} className="flex items-start gap-1.5 text-[11px] text-[#c9a15a]">
                  <AlertTriangle className="h-3 w-3 mt-px shrink-0" />
                  {g}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Implementation Summary */}
      <section className="rounded-xl border border-white/8 bg-white/[0.015] p-5">
        <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e] mb-3">
          <FileText className="h-3.5 w-3.5 text-[#60a5fa]" />
          Implementation Summary
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 mb-3">
          <Stat label="Files generated" value={result.files.length} />
          <Stat label="Entities" value={result.entities.length} />
          <Stat label="Endpoints" value={result.endpoints.length} />
          <Stat label="Framework" value={optionById(BACKEND_FRAMEWORKS, result.config.framework)?.label ?? result.config.framework} />
          <Stat label="Database" value={optionById(BACKEND_DATABASES, result.config.database)?.label ?? result.config.database} />
          <Stat label="Architecture" value={optionById(ARCHITECTURES, result.config.architecture)?.label ?? result.config.architecture} />
        </div>
        <p className="text-[12px] leading-relaxed text-[#c9d1d9]">{result.summary}</p>
        {result.notes.length > 0 && (
          <ul className="mt-3 space-y-1 text-[11.5px] text-[#8b949e] list-disc pl-4">
            {result.notes.map((n: string, i: number) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border border-white/5 bg-black/20 px-3 py-2">
      <div className="text-[9.5px] uppercase tracking-wider text-[#6e7681]">{label}</div>
      <div className="text-[13px] font-semibold text-[#e6edf3] mt-0.5 truncate">{value}</div>
    </div>
  );
}

function scoreColor(n: number): string {
  if (n >= 85) return "#10b981";
  if (n >= 70) return "#22d3ee";
  if (n >= 50) return "#eab308";
  return "#ef4444";
}
