// src/components/architect/SpecialistPlaceholder.tsx
// Reusable placeholder used by scaffolded specialist workspaces.
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Sparkles, Brain } from "lucide-react";
import type { Specialist } from "@/lib/specialists";
import { useProjectKnowledgeStore } from "@/stores/project-knowledge.store";


export function SpecialistPlaceholder({
  s,
  sections,
}: {
  s: Specialist;
  sections?: { title: string; body: string }[];
}) {
  const Icon = s.icon;
  const knowledge = useProjectKnowledgeStore((k) => k.knowledge);
  return (
    <div className="h-full overflow-auto">
      <div className="max-w-5xl mx-auto px-8 py-10">
        {knowledge && (
          <div className="mb-6 rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-3 flex items-center gap-2 text-xs text-emerald-300">
            <Brain className="h-4 w-4" />
            <span>
              Shared Project Knowledge is loaded ({knowledge.entities.length} entities,{" "}
              {knowledge.relationships.length} relationships) — every section reads from this cache.
            </span>
          </div>
        )}

        <div className="flex items-center gap-4 mb-8">
          <div
            className="h-12 w-12 rounded-xl flex items-center justify-center border"
            style={{
              background: `linear-gradient(135deg, ${s.accent}22, transparent)`,
              borderColor: `${s.accent}55`,
              boxShadow: `0 0 32px -8px ${s.glow}`,
            }}
          >
            <Icon className="h-6 w-6" style={{ color: s.accent }} />
          </div>
          <div>
            <h1 className="page-title text-2xl">{s.title}</h1>
            <p className="text-xs text-[#8b949e] mt-1">{s.description}</p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-8">
          {s.capabilities.map((c) => (
            <div
              key={c}
              className="rounded-lg border border-white/8 bg-white/[0.015] p-4 text-xs text-[#c9d1d9] flex items-center gap-2"
            >
              <span
                className="h-1.5 w-1.5 rounded-full shrink-0"
                style={{ background: s.accent, boxShadow: `0 0 6px ${s.glow}` }}
              />
              {c}
            </div>
          ))}
        </div>

        {sections?.map((sec) => (
          <section key={sec.title} className="rounded-xl border border-white/8 bg-white/[0.015] p-6 mb-4">
            <div className="text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e] mb-2">
              {sec.title}
            </div>
            <p className="text-sm text-[#c9d1d9] leading-relaxed">{sec.body}</p>
          </section>
        ))}

        <div className="mt-8 rounded-xl border border-dashed border-white/10 bg-white/[0.01] p-8 text-center">
          <Sparkles className="h-5 w-5 mx-auto mb-3" style={{ color: s.accent }} />
          <div className="text-sm font-semibold text-[#e6edf3] mb-1">
            This section is coming online
          </div>
          <p className="text-xs text-[#8b949e] max-w-md mx-auto">
            The {s.title} section shares your project context (repository, database, knowledge graph) with
            every other section of Database Architect AI. Full workflow ships next — meanwhile the Database Architect is
            production ready.
          </p>
          <Link
            to="/architect"
            className="inline-flex items-center gap-1.5 mt-5 text-xs font-medium text-[#8b949e] hover:text-[#e6edf3] transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to specialists
          </Link>
        </div>
      </div>
    </div>
  );
}
