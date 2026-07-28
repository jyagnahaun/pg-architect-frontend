// src/routes/_dashboard.architect.insights.tsx
// AI Insights — one ranked view of everything the architect knows.
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertOctagon,
  ArrowRight,
  GitCompare,
  Link2Off,
  Table2,
  Trash2,
} from "lucide-react";
import { useArchitectAnalysis } from "@/hooks/useArchitectAnalysis";
import { RecommendationCard } from "@/components/architect/RecommendationCard";
import { useRecommendationStore } from "@/stores/recommendation.store";
import { severityColor } from "@/lib/core/architect/correlate";

export const Route = createFileRoute("/_dashboard/architect/insights")({
  head: () => ({
    meta: [
      { title: "AI Insights — Database Architect AI" },
      {
        name: "description",
        content:
          "Top database problems, architecture drift, repository vs database mismatches and unused schema, ranked by impact.",
      },
    ],
  }),
  component: Insights,
});

function Insights() {
  const { analysis, hasDatabase } = useArchitectAnalysis();
  const status = useRecommendationStore((s) => s.status);
  const open = analysis.recommendations.filter((r) => (status[r.id] ?? "new") === "new");

  const bySeverity = (["critical", "high", "medium", "low", "info"] as const).map((s) => ({
    severity: s,
    count: open.filter((r) => r.severity === s).length,
  }));

  return (
    <div className="h-full overflow-auto">
      <div className="max-w-6xl mx-auto px-8 py-8 space-y-8">
        <header>
          <div className="text-[10px] uppercase tracking-[0.18em] font-semibold text-[#3b82f6] mb-2">
            Database Architect AI
          </div>
          <h1 className="page-title text-3xl">AI Insights</h1>
          <p className="text-sm text-[#8b949e] mt-3 max-w-2xl leading-relaxed">
            Everything the architect found across your repository and your database, ranked by impact.
          </p>
        </header>

        <div className="grid gap-3 grid-cols-2 sm:grid-cols-5">
          {bySeverity.map((s) => (
            <div
              key={s.severity}
              className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-4"
            >
              <div className="font-display text-2xl font-semibold" style={{ color: severityColor(s.severity) }}>
                {s.count}
              </div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#6e7681] mt-0.5">
                {s.severity}
              </div>
            </div>
          ))}
        </div>

        <Panel
          icon={AlertOctagon}
          accent="#ef4444"
          title="Top problems"
          empty={hasDatabase ? "No open problems." : "Connect a database to populate insights."}
        >
          <div className="space-y-2.5">
            {open.slice(0, 8).map((r) => (
              <RecommendationCard key={r.id} r={r} />
            ))}
          </div>
        </Panel>

        <div className="grid gap-4 lg:grid-cols-3">
          <ListPanel
            icon={Link2Off}
            accent="#f59e0b"
            title="Repository vs database mismatches"
            items={analysis.correlation.entitiesWithoutTables.map((e) => `${e} → no table`)}
            empty="Every application entity is persisted."
          />
          <ListPanel
            icon={Trash2}
            accent="#8b5cf6"
            title="Unused tables"
            items={analysis.correlation.tablesWithoutEntities}
            empty="No dead schema detected."
          />
          <ListPanel
            icon={Table2}
            accent="#22c55e"
            title="Matched entities"
            items={analysis.correlation.matched.map((m) => `${m.entity} → ${m.table}`)}
            empty="Run repository analysis to correlate entities."
          />
        </div>

        <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-5 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <GitCompare className="h-4 w-4 text-[#10b981]" />
            <div>
              <div className="text-[13px] font-medium text-[#e6edf3]">
                Ready to evolve the schema?
              </div>
              <p className="text-[11.5px] text-[#8b949e] mt-0.5">
                Approve improvements, then generate migrations with rollback and impact analysis.
              </p>
            </div>
          </div>
          <Link
            to="/architect/improvements"
            className="text-xs font-medium px-3 py-2 rounded-lg border border-[#3b82f6]/40 text-[#93c5fd] bg-[#3b82f6]/10 hover:bg-[#3b82f6]/20 transition inline-flex items-center gap-1.5"
          >
            Open Improvement Center <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

function Panel({
  icon: Icon,
  accent,
  title,
  children,
  empty,
}: {
  icon: typeof AlertOctagon;
  accent: string;
  title: string;
  children: React.ReactNode;
  empty: string;
}) {
  const isEmpty =
    !children || (Array.isArray(children) && children.length === 0);
  return (
    <section>
      <div className="flex items-center gap-2 mb-4">
        <Icon className="h-4 w-4" style={{ color: accent }} />
        <h2 className="font-display text-lg font-semibold text-[#e6edf3]">{title}</h2>
      </div>
      {isEmpty ? <p className="text-sm text-[#8b949e]">{empty}</p> : children}
    </section>
  );
}

function ListPanel({
  icon: Icon,
  accent,
  title,
  items,
  empty,
}: {
  icon: typeof AlertOctagon;
  accent: string;
  title: string;
  items: string[];
  empty: string;
}) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-4">
      <div className="flex items-center gap-2 mb-3">
        <Icon className="h-3.5 w-3.5" style={{ color: accent }} />
        <span className="text-[12.5px] font-medium text-[#e6edf3]">{title}</span>
        <span className="text-[10px] text-[#6e7681] ml-auto">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="text-[11.5px] text-[#6e7681]">{empty}</p>
      ) : (
        <ul className="space-y-1.5 max-h-56 overflow-auto pr-1">
          {items.map((i) => (
            <li key={i} className="text-[11.5px] font-mono text-[#8b949e] truncate">
              {i}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
