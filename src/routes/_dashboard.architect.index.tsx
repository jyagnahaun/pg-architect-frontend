// src/routes/_dashboard.architect.index.tsx
// Database Architect AI — Overview. One product, one continuous workflow.
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  Database,
  FolderSearch,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useArchitectAnalysis } from "@/hooks/useArchitectAnalysis";
import { ScoreBar, ScoreRing } from "@/components/architect/ScoreRing";
import { RecommendationCard } from "@/components/architect/RecommendationCard";
import { useRecommendationStore } from "@/stores/recommendation.store";
import { ARCHITECT_WORKFLOW } from "@/lib/architect-sections";
import { useWorkflowRunnerStore } from "@/stores/workflow-runner.store";
import { StepwiseWorkflowRunner } from "@/components/architect/StepwiseWorkflowRunner";

export const Route = createFileRoute("/_dashboard/architect/")({
  head: () => ({
    meta: [
      { title: "Database Architect AI — Health & Workflow" },
      {
        name: "description",
        content:
          "One AI database architect: analyze your repository and schema, correlate them, and evolve your database through migrations, docs and backend updates.",
      },
      { property: "og:title", content: "Database Architect AI — Health & Workflow" },
      {
        property: "og:description",
        content:
          "Understand, improve and evolve your production database with one AI architect workflow.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Overview,
});

function Overview() {
  const { analysis, hasDatabase, hasRepository, connectionLabel } = useArchitectAnalysis();
  const status = useRecommendationStore((s) => s.status);
  const startWorkflow = useWorkflowRunnerStore((s) => s.startWorkflow);
  const { health, recommendations, correlation, stats } = analysis;

  const open = recommendations.filter((r) => (status[r.id] ?? "new") === "new");
  const top = open.slice(0, 5);
  const critical = open.filter((r) => r.severity === "critical").length;

  const stepDone = (n: number) => {
    if (n === 1) return hasRepository;
    if (n === 2) return hasDatabase;
    if (n === 3 || n === 4) return hasDatabase || hasRepository;
    if (n >= 5) return open.length > 0 && n === 5;
    return false;
  };

  return (
    <div className="h-full overflow-auto">
      <div className="max-w-7xl mx-auto px-8 py-8 space-y-8">
        {/* Prerequisites & Setup Readiness Banner */}
        {(!hasDatabase || !hasRepository) && (
          <div className="rounded-xl border border-[#f59e0b]/30 bg-[#f59e0b]/10 p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-[#f59e0b] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-[#fef3c7]">
                  Setup Prerequisites for Full AI Intelligence
                </h2>
                <p className="text-xs text-[#fcd34d]/80 mt-0.5">
                  SchemaPilot correlates repository code with live database schema. Complete these 2 quick steps for max accuracy:
                </p>
                <div className="flex flex-wrap items-center gap-4 mt-2 text-xs">
                  <span className="flex items-center gap-1.5 font-medium">
                    {hasDatabase ? (
                      <CheckCircle2 className="h-4 w-4 text-[#22c55e]" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-[#ef4444]" />
                    )}
                    <span className={hasDatabase ? "text-[#22c55e]" : "text-[#ef4444]"}>
                      1. Database Connection {hasDatabase ? `(${connectionLabel})` : "Missing"}
                    </span>
                  </span>

                  <span className="flex items-center gap-1.5 font-medium">
                    {hasRepository ? (
                      <CheckCircle2 className="h-4 w-4 text-[#22c55e]" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-[#ef4444]" />
                    )}
                    <span className={hasRepository ? "text-[#22c55e]" : "text-[#ef4444]"}>
                      2. Repository Codebase Scan {hasRepository ? "Loaded" : "Missing"}
                    </span>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!hasDatabase && (
                <Link
                  to="/connections"
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#3b82f6] text-white hover:bg-[#2563eb] transition flex items-center gap-1"
                >
                  Connect DB <ArrowRight className="h-3 w-3" />
                </Link>
              )}
              {!hasRepository && (
                <Link
                  to="/architect/repository"
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#f59e0b] text-black hover:bg-[#d97706] transition flex items-center gap-1"
                >
                  Scan Codebase <ArrowRight className="h-3 w-3" />
                </Link>
              )}
            </div>
          </div>
        )}

        {/* The single premium product card */}
        <section className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-br from-[#0b1220] via-[#070b13] to-black p-7">
          <div className="absolute -top-24 -right-16 h-64 w-64 rounded-full bg-[#3b82f6]/15 blur-3xl pointer-events-none" />
          <div className="relative flex flex-col lg:flex-row gap-8">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-[#3b82f6] to-[#1d4ed8] flex items-center justify-center shadow-[0_0_28px_rgba(59,130,246,0.45)]">
                  <Database className="h-5 w-5 text-white" />
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-[0.18em] font-semibold text-[#3b82f6]">
                    One intelligent workspace
                  </div>
                  <h1 className="page-title text-2xl md:text-3xl">Database Architect AI</h1>
                </div>
              </div>
              <p className="text-sm text-[#8b949e] mt-4 max-w-2xl leading-relaxed">
                Repository understanding, live schema analysis and business logic are correlated into
                one ranked plan for your database — then carried through migration, documentation and
                backend updates. Every capability serves a single question:{" "}
                <span className="text-[#c9d1d9]">how can we make this database better?</span>
              </p>

              <div className="mt-6 grid gap-2 sm:grid-cols-2">
                {ARCHITECT_WORKFLOW.map((s) => (
                  <Link
                    key={s.n}
                    to={s.to}
                    className="group flex items-start gap-3 rounded-lg border border-white/[0.05] bg-white/[0.015] px-3 py-2 hover:border-white/15 hover:bg-white/[0.035] transition"
                  >
                    <span
                      className={`mt-0.5 h-5 w-5 shrink-0 rounded-md text-[10px] font-semibold flex items-center justify-center ${
                        stepDone(s.n)
                          ? "bg-[#22c55e]/15 text-[#22c55e] border border-[#22c55e]/40"
                          : "bg-white/[0.05] text-[#6e7681] border border-white/10"
                      }`}
                    >
                      {s.n}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[12.5px] font-medium text-[#e6edf3]">
                        {s.label}
                      </span>
                      <span className="block text-[11px] text-[#6e7681] leading-snug">
                        {s.detail}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  to="/architect/database"
                  className="text-[12.5px] font-semibold px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#60a5fa] via-[#3b82f6] to-[#2563eb] text-white hover:brightness-110 active:scale-[0.98] transition shadow-[0_0_28px_rgba(96,165,250,0.4)] flex items-center gap-2 border border-white/20"
                >
                  <Boxes className="h-4 w-4 text-white" />
                  <span>Open Schema Designer Workspace</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <button
                  onClick={startWorkflow}
                  className="text-[12px] font-medium px-4 py-2.5 rounded-xl border border-white/15 text-[#e6edf3] bg-white/[0.03] hover:bg-white/[0.08] transition flex items-center gap-2"
                >
                  <Sparkles className="h-4 w-4 text-[#bfdbfe] animate-pulse" />
                  <span>Run Step-by-Step Inspection</span>
                </button>
              </div>
            </div>

            <div className="lg:w-64 shrink-0 space-y-3">
              <ContextTile
                icon={Database}
                accent="#3b82f6"
                title={hasDatabase ? `Database: ${connectionLabel}` : "No database analyzed"}
                body={
                  hasDatabase
                    ? `${stats.tables} tables · ${stats.columns} columns · ${stats.indexes} indexes · ${stats.relationships} FKs`
                    : "Connect a database and sync its schema to start scoring."
                }
                to={hasDatabase ? "/architect/analysis" : "/connections"}
                cta={hasDatabase ? "Open database analysis" : "Connect a database"}
              />
              <ContextTile
                icon={FolderSearch}
                accent="#f59e0b"
                title={hasRepository ? "Repository knowledge loaded" : "No repository analyzed"}
                body={
                  hasRepository
                    ? `${correlation.matched.length} matched · ${correlation.entitiesWithoutTables.length} entities without tables · ${correlation.tablesWithoutEntities.length} unused tables`
                    : "Repository analysis exists to make database recommendations sharper."
                }
                to="/architect/repository"
                cta={hasRepository ? "Re-analyze repository" : "Analyze a repository"}
              />
            </div>
          </div>
        </section>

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
              All recommendations <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {top.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.01] p-10 text-center">
              <Sparkles className="h-5 w-5 mx-auto mb-3 text-[#3b82f6]" />
              <div className="text-sm font-semibold text-[#e6edf3] mb-1">
                {hasDatabase ? "No open recommendations" : "Nothing to analyze yet"}
              </div>
              <p className="text-xs text-[#8b949e] max-w-md mx-auto">
                {hasDatabase
                  ? "Every detected improvement has been approved, applied or dismissed."
                  : "Connect a database and analyze a repository — the correlation engine does the rest."}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {top.map((r) => (
                <RecommendationCard key={r.id} r={r} />
              ))}
            </div>
          )}
        </section>
      </div>

      <StepwiseWorkflowRunner />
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
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-4">
      <div className="flex items-center gap-2 mb-1.5">
        <Icon className="h-4 w-4" style={{ color: accent }} />
        <span className="text-[12.5px] font-medium text-[#e6edf3] truncate">{title}</span>
      </div>
      <p className="text-[11.5px] text-[#8b949e] leading-relaxed">{body}</p>
      <Link
        to={to}
        className="mt-2.5 inline-flex items-center gap-1 text-[11.5px] font-medium hover:opacity-80 transition"
        style={{ color: accent }}
      >
        {cta} <ArrowRight className="h-3 w-3" />
      </Link>
    </div>
  );
}
