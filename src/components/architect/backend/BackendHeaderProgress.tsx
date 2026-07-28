// src/components/architect/backend/BackendHeaderProgress.tsx
import React from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Circle,
  Radar,
  Server,
} from "lucide-react";
import { getSpecialist } from "@/lib/specialists";

export interface PipelineStep {
  key: string;
  label: string;
  done: boolean;
  action: string | null;
}

export interface RequirementGroup {
  id: string;
  title: string;
  count?: number;
  headline?: string;
  reason?: string;
  items: Array<{ label: string; detail?: string }>;
}

export interface BackendHeaderProgressProps {
  repo: { full_name: string } | null;
  activeDb: { label?: string; engine?: string; dbType?: string } | null;
  knowledge: any | null;
  schema: any | null;
  requirements: RequirementGroup[];
  steps: PipelineStep[];
  entities: string[];
}

export const BackendHeaderProgress: React.FC<BackendHeaderProgressProps> = ({
  repo,
  activeDb,
  knowledge,
  schema,
  requirements,
  steps,
  entities,
}) => {
  const s = getSpecialist("backend")!;

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex items-center gap-4">
        <div
          className="h-12 w-12 rounded-xl flex items-center justify-center border"
          style={{
            background: `linear-gradient(135deg, ${s.accent}22, transparent)`,
            borderColor: `${s.accent}55`,
            boxShadow: `0 0 32px -8px ${s.glow}`,
          }}
        >
          <Server className="h-6 w-6" style={{ color: s.accent }} />
        </div>
        <div>
          <h1 className="page-title text-2xl">{s.title}</h1>
          <p className="text-xs text-[#8b949e] mt-1">
            Understands your frontend, then generates a production-ready backend on the stack you choose.
          </p>
        </div>
      </header>

      {/* 1 — AI Backend Requirements Discovery */}
      <section className="rounded-xl border border-white/8 bg-white/[0.015] p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e]">
            <Radar className="h-3.5 w-3.5 text-[#a78bfa]" />
            AI Backend Requirements Discovery
          </div>
          <span className="text-[10px] font-mono text-[#4a5560]">
            {requirements.length} requirement groups detected
          </span>
        </div>

        {requirements.length === 0 ? (
          <div className="rounded-lg border border-dashed border-white/10 bg-black/20 px-4 py-6 text-center">
            <p className="text-[11.5px] text-[#8b949e]">
              Nothing discovered yet. Run Repository Analysis so the architect can infer authentication,
              roles, modules, entities, APIs, integrations and infrastructure needs from your code.
            </p>
            <Link
              to="/architect/repository"
              className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#a78bfa] hover:text-white"
            >
              Run Repository Analysis <ChevronRight className="h-3 w-3" />
            </Link>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {requirements.map((g) => (
              <div key={g.id} className="rounded-lg border border-white/5 bg-black/20 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] uppercase tracking-wider text-[#6e7681]">{g.title}</span>
                  {typeof g.count === "number" && (
                    <span className="text-[10px] font-mono text-[#6e7681]">{g.count}</span>
                  )}
                </div>
                {g.headline && (
                  <div className="mt-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    {g.headline}
                  </div>
                )}
                {g.reason && (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#8b949e]">{g.reason}</p>
                )}
                {g.items.length > 0 && (
                  <ul className="mt-2 space-y-0.5 max-h-[132px] overflow-auto pr-1">
                    {g.items.slice(0, 24).map((it, i) => (
                      <li key={`${it.label}-${i}`} className="flex items-start gap-1.5 text-[11px] text-[#c9d1d9]">
                        <span
                          className="mt-1.5 h-1 w-1 rounded-full shrink-0"
                          style={{ background: s.accent }}
                        />
                        <span className="truncate" title={it.detail || it.label}>
                          {it.label}
                        </span>
                      </li>
                    ))}
                    {g.items.length > 24 && (
                      <li className="text-[10.5px] text-[#4a5560] pl-2.5">
                        +{g.items.length - 24} more
                      </li>
                    )}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Context & Pipeline Section */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-white/8 bg-white/[0.015] p-4 space-y-3">
          <div className="text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e]">
            Project Context
          </div>
          <div className="space-y-2 text-xs">
            <StatusRow label="Repository" value={repo?.full_name ?? "Not connected"} ok={!!repo} />
            <StatusRow
              label="Knowledge"
              value={knowledge ? `${knowledge.entities?.length ?? 0} entities` : "Not analyzed"}
              ok={!!knowledge}
            />
            <StatusRow label="Database" value={activeDb?.label ?? "Not connected"} ok={!!activeDb} />
            <StatusRow
              label="Schema"
              value={schema ? `${schema.tables?.length ?? 0} tables` : "Not loaded"}
              ok={!!schema}
            />
          </div>
        </div>

        <div className="rounded-xl border border-white/8 bg-white/[0.015] p-4 space-y-2.5">
          <div className="text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e]">
            Detected Requirements
          </div>
          <div className="space-y-2 text-xs text-[#8b949e]">
            <Detected label="Business entities" items={entities} />
            <Detected label="APIs" items={(knowledge?.apis ?? []).map((a: any) => `${a.method ?? ""} ${a.path ?? ""}`.trim())} />
            <Detected label="Forms" items={(knowledge?.forms ?? []).map((f: any) => f.name)} />
            <Detected label="Roles" items={knowledge?.auth?.roles ?? []} />
          </div>
          {!knowledge && (
            <Link
              to="/architect/repository"
              className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#a78bfa] hover:text-white"
            >
              Run Repository Analysis <ChevronRight className="h-3 w-3" />
            </Link>
          )}
        </div>

        <div className="rounded-xl border border-white/8 bg-white/[0.015] p-4 space-y-2.5">
          <div className="text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e]">
            Generation Pipeline
          </div>
          <ol className="space-y-1.5">
            {steps.map((step, idx) => (
              <li
                key={step.key}
                className="flex items-center gap-2.5 rounded-lg border border-white/5 bg-black/20 px-3 py-1.5"
              >
                <span className="text-[10px] font-mono text-[#4a5560] w-3">{idx + 1}</span>
                {step.done ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <Circle className="h-3.5 w-3.5 text-[#4a5560] shrink-0" />
                )}
                <span className={`text-[11.5px] flex-1 ${step.done ? "text-[#e6edf3]" : "text-[#8b949e]"}`}>
                  {step.label}
                </span>
                {!step.done && step.action && (
                  <Link
                    to={step.action}
                    className="text-[9.5px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded border border-white/10 text-[#8b949e] hover:text-[#e6edf3]"
                  >
                    Go
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
};

function StatusRow({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-white/5 bg-black/20 px-3 py-2">
      <span className="text-[#8b949e]">{label}</span>
      <span className="flex items-center gap-1.5">
        <span
          className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]" : "bg-[#4a5560]"}`}
        />
        <span className={`font-mono text-[11px] ${ok ? "text-[#e6edf3]" : "text-[#6e7681]"} truncate max-w-[140px]`}>
          {value}
        </span>
      </span>
    </div>
  );
}

function Detected({ label, items }: { label: string; items: string[] }) {
  const clean = items.filter(Boolean);
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] uppercase tracking-wider text-[#6e7681]">{label}</span>
        <span className="text-[10px] font-mono text-[#8b949e]">{clean.length}</span>
      </div>
      <div className="mt-1 text-[11px] text-[#8b949e] truncate">
        {clean.length ? clean.slice(0, 6).join(", ") + (clean.length > 6 ? "…" : "") : "—"}
      </div>
    </div>
  );
}
