// src/routes/_dashboard.architect.index.tsx
// Landing page — pick an AI Specialist.
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { SPECIALISTS, type Specialist } from "@/lib/specialists";

export const Route = createFileRoute("/_dashboard/architect/")({
  head: () => ({ meta: [{ title: "Architect AI — Specialists" }] }),
  component: ArchitectLanding,
});

function ArchitectLanding() {
  return (
    <div className="h-full overflow-auto">
      <div className="max-w-7xl mx-auto px-8 py-10">
        <header className="mb-10">
          <div className="text-[10px] uppercase tracking-[0.18em] font-semibold text-[#3b82f6] mb-2">
            AI Workspace
          </div>
          <h1 className="page-title text-3xl md:text-4xl">Architect AI</h1>
          <p className="text-sm text-[#8b949e] mt-3 max-w-2xl leading-relaxed">
            Choose an AI specialist to help you design, analyze, optimize, and generate your
            application&apos;s architecture. Each specialist shares your project context but focuses
            on a single job.
          </p>
        </header>

        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {SPECIALISTS.map((s) => (
            <SpecialistCard key={s.id} s={s} />
          ))}
        </div>
      </div>
    </div>
  );
}

function SpecialistCard({ s }: { s: Specialist }) {
  const Icon = s.icon;
  return (
    <Link
      to={s.route}
      className="group relative flex flex-col rounded-xl border border-white/8 bg-white/[0.015] p-6 transition-all duration-300 hover:border-white/15 hover:bg-white/[0.03] hover:-translate-y-0.5"
      style={{
        // subtle accent tint on hover
        boxShadow: undefined,
      }}
    >
      <div
        className="absolute inset-x-0 top-0 h-px opacity-40 group-hover:opacity-100 transition"
        style={{ background: `linear-gradient(90deg, transparent, ${s.accent}, transparent)` }}
      />

      <div className="flex items-start justify-between mb-4">
        <div
          className="h-10 w-10 rounded-lg flex items-center justify-center border transition-all duration-300 group-hover:scale-105"
          style={{
            background: `linear-gradient(135deg, ${s.accent}22, transparent)`,
            borderColor: `${s.accent}55`,
            boxShadow: `0 0 24px -8px ${s.glow}`,
          }}
        >
          <Icon className="h-5 w-5" style={{ color: s.accent }} />
        </div>
        {s.status !== "ready" && (
          <span
            className="text-[9px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full border"
            style={{
              color: s.accent,
              borderColor: `${s.accent}44`,
              background: `${s.accent}0d`,
            }}
          >
            {s.status}
          </span>
        )}
      </div>

      <h2 className="font-display text-[17px] font-semibold text-[#e6edf3] tracking-tight">
        {s.title}
      </h2>
      <p className="text-xs text-[#8b949e] mt-1.5 leading-relaxed">{s.description}</p>

      <ul className="mt-5 grid grid-cols-1 gap-1.5">
        {s.capabilities.slice(0, 6).map((c) => (
          <li key={c} className="text-[11px] text-[#8b949e] flex items-center gap-2">
            <span
              className="h-1 w-1 rounded-full shrink-0"
              style={{ background: s.accent, boxShadow: `0 0 6px ${s.glow}` }}
            />
            {c}
          </li>
        ))}
        {s.capabilities.length > 6 && (
          <li className="text-[10px] text-[#6e7681] pl-3">
            +{s.capabilities.length - 6} more
          </li>
        )}
      </ul>

      <div className="mt-6 pt-4 border-t border-white/5 flex items-center justify-between">
        <span className="text-xs font-medium text-[#e6edf3]">{s.cta}</span>
        <ArrowRight
          className="h-4 w-4 text-[#8b949e] transition-all duration-300 group-hover:translate-x-1"
          style={{ color: undefined }}
        />
      </div>
    </Link>
  );
}
