// src/routes/_dashboard.architect.index.tsx
// Database Architect — Command Center.
// One question: "What should I improve in my database next?"
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Database,
  FolderSearch,
  Layers,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wrench,
} from "lucide-react";
import { useArchitectAnalysis } from "@/hooks/useArchitectAnalysis";
import { ScoreBar, ScoreRing } from "@/components/architect/ScoreRing";
import { RecommendationCard } from "@/components/architect/RecommendationCard";
import { SPECIALISTS } from "@/lib/specialists";
import { useRecommendationStore } from "@/stores/recommendation.store";

export const Route = createFileRoute("/_dashboard/architect/")({
  head: () => ({
    meta: [
      { title: "Database Health — Database Architect AI" },
      {
        name: "description",
        content:
          "See your overall database health score, top problems and the highest impact schema improvements.",
      },
    ],
  }),
  component: CommandCenter,
});

function CommandCenter() {
  const { analysis, hasDatabase, hasRepository, connectionLabel } = useArchitectAnalysis();
  const status = useRecommendationStore((s) => s.status);
  const { health, recommendations, correlation, stats } = analysis;

  const open = recommendations.filter((r) => (status[r.id] ?? "new") === "new");
  const top = open.slice(0, 5);
  const critical = open.filter((r) => r.severity === "critical").length;

  return (
    <div className="h-full overflow-auto">
      <div className="max-w-7xl mx-auto px-8 py-8 space-y-8">
        <header>
          <div className="text-[10px] uppercase tracking-[0.18em] font-semibold text-[#3b82f6] mb-2">
            Database Architect AI
          </div>
          <h1 className="page-title text-3xl md:text-4xl">Database Health</h1>
          <p className="text-sm text-[#8b949e] mt-3 max-w-2xl leading-relaxed">
            Your repository, your schema and your business logic — correlated into one ranked list of
            database improvements.
          </p>
        </header>

        {/* Context strip */}
        <div className="grid gap-3 sm:grid-cols-2">
          <ContextTile
            icon={Database}
            accent="#3b82f6"
            title={hasDatabase ? `Database: ${connectionLabel}` : "No database analyzed"}
            body={
              hasDatabase
                ? `${stats.tables} tables · ${stats.columns} columns · ${stats.indexes} indexes · ${stats.relationships} foreign keys`
                : "Connect a database and sync its schema to start scoring."
            }
            to="/connections"
            cta={hasDatabase ? "Manage connections" : "Connect a database"}
          />
          <ContextTile
            icon={FolderSearch}
            accent="#f59e0b"
            title={hasRepository ? "Repository knowledge loaded" : "No repository analyzed"}
            body={
              hasRepository
                ? `${correlation.matched.length} entities matched · ${correlation.entitiesWithoutTables.length} without tables · ${correlation.tablesWithoutEntities.length} unused tables`
                : "Repository analysis exists only to make database recommendations sharper."
            }
            to="/architect/repository"
            cta={hasRepository ? "Re-analyze repository" : "Analyze a repository"}
          />
        </div>

        {/* Health */}
        <section className="rounded-2xl border border-white/[0.07] bg-white/[0.012] p-6">
          <div className="flex flex-col lg:flex-row gap-8">
            <div className="flex items-center gap-8 lg:pr-8 lg:border-r border-white/[0.06]">
              <ScoreRing score={health.overall} size={140} label="overall" />
              <div className="space-y-4">
                <Metric label="Critical issues" value={String(critical)} accent="#ef4444" />
                <Metric label="Open recommendations" value={String(open.length)} accent="#3b82f6" />
                <Metric
                  label="Migration readiness"
                  value={`${health.migrationReadiness}%`}
                  accent="#10b981"
                />
                <Metric
                  label="Technical debt"
                  value={`~${health.technicalDebtHours} h`}
                  accent="#f59e0b"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 flex-1">
              {health.scores.map((s) => (
                <ScoreBar key={s.key} label={s.label} score={s.score} why={s.why} />
              ))}
            </div>
          </div>
        </section>

        {/* Top problems */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#3b82f6]" />
              <h2 className="font-display text-lg font-semibold text-[#e6edf3]">
                Highest impact improvements
              </h2>
            </div>
            <Link
              to="/architect/improvements"
              className="text-xs text-[#8b949e] hover:text-[#e6edf3] flex items-center gap-1 transition"
            >
              Improvement Center <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {top.length === 0 ? (
            <EmptyState hasDatabase={hasDatabase} />
          ) : (
            <div className="space-y-2.5">
              {top.map((r) => (
                <RecommendationCard key={r.id} r={r} />
              ))}
            </div>
          )}
        </section>

        {/* Supporting capabilities */}
        <section>
          <div className="flex items-center gap-2 mb-1.5">
            <Sparkles className="h-4 w-4 text-[#8b5cf6]" />
            <h2 className="font-display text-lg font-semibold text-[#e6edf3]">
              Supporting capabilities
            </h2>
          </div>
          <p className="text-xs text-[#6e7681] mb-4">
            Each one exists to serve the database: context in, safer schema out.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {SPECIALISTS.map((s) => {
              const Icon = s.icon;
              return (
                <Link
                  key={s.id}
                  to={s.route}
                  className="group rounded-xl border border-white/[0.06] bg-white/[0.015] p-4 hover:border-white/15 hover:bg-white/[0.03] transition"
                >
                  <div className="flex items-center gap-2.5 mb-2">
                    <Icon className="h-4 w-4" style={{ color: s.accent }} />
                    <span className="text-[13px] font-medium text-[#e6edf3]">{s.title}</span>
                  </div>
                  <p className="text-[11.5px] text-[#8b949e] leading-relaxed line-clamp-2">
                    {s.description}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

function Metric({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-[0.14em] text-[#6e7681]">{label}</div>
      <div className="font-display text-xl font-semibold" style={{ color: accent }}>
        {value}
      </div>
    </div>
  );
}

function ContextTile({
  icon: Icon,
  accent,
  title,
  body,
  to,
  cta,
}: {
  icon: typeof Database;
  accent: string;
  title: string;
  body: string;
  to: string;
  cta: string;
}) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-4 flex items-start gap-3">
      <div
        className="h-9 w-9 rounded-lg flex items-center justify-center shrink-0 border"
        style={{ background: `${accent}18`, borderColor: `${accent}44` }}
      >
        <Icon className="h-4 w-4" style={{ color: accent }} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-medium text-[#e6edf3] truncate">{title}</div>
        <p className="text-[11.5px] text-[#8b949e] mt-1 leading-relaxed">{body}</p>
        <Link
          to={to}
          className="text-[11.5px] font-medium mt-2 inline-flex items-center gap-1 transition hover:opacity-80"
          style={{ color: accent }}
        >
          {cta} <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );
}

function EmptyState({ hasDatabase }: { hasDatabase: boolean }) {
  return (
    <div className="rounded-xl border border-dashed border-white/[0.08] bg-white/[0.01] p-10 text-center">
      {hasDatabase ? (
        <>
          <ShieldCheck className="h-6 w-6 text-[#22c55e] mx-auto mb-3" />
          <p className="text-sm text-[#e6edf3]">No open recommendations. This schema looks healthy.</p>
        </>
      ) : (
        <>
          <Layers className="h-6 w-6 text-[#8b949e] mx-auto mb-3" />
          <p className="text-sm text-[#e6edf3]">Connect and sync a database to get recommendations.</p>
          <p className="text-xs text-[#6e7681] mt-1.5">
            Add a repository afterwards and the architect will correlate both.
          </p>
          <Link
            to="/connections"
            className="inline-flex items-center gap-1.5 mt-4 text-xs font-medium px-3 py-2 rounded-lg border border-[#3b82f6]/40 text-[#93c5fd] bg-[#3b82f6]/10 hover:bg-[#3b82f6]/20 transition"
          >
            <Wrench className="h-3.5 w-3.5" /> Connect a database
          </Link>
        </>
      )}
    </div>
  );
}
