// src/routes/_dashboard.architect.correlation.tsx
// Stage 3 — the heart of the product: repository understanding vs. schema reality.
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Network } from "lucide-react";
import { useArchitectAnalysis } from "@/hooks/useArchitectAnalysis";
import { RecommendationCard } from "@/components/architect/RecommendationCard";
import { CATEGORY_META } from "@/lib/core/architect/types";

export const Route = createFileRoute("/_dashboard/architect/correlation")({
  head: () => ({
    meta: [
      { title: "Correlation Engine — Database Architect AI" },
      {
        name: "description",
        content:
          "Compare repository understanding with database reality: missing tables, dead schema, missing keys, drift and business logic gaps.",
      },
      { property: "og:title", content: "Correlation Engine — Database Architect AI" },
      {
        property: "og:description",
        content: "The core intelligence correlating your codebase with your live schema.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CorrelationEngine,
});

function CorrelationEngine() {
  const { analysis, hasDatabase, hasRepository } = useArchitectAnalysis();
  const { correlation, recommendations } = analysis;
  const correlated = recommendations.filter((r) => r.source === "correlation");

  return (
    <div className="h-full overflow-auto">
      <div className="max-w-7xl mx-auto px-8 py-8 space-y-6">
        <header>
          <div className="text-[10px] uppercase tracking-[0.18em] font-semibold text-[#8b5cf6] mb-2">
            Workflow step 3
          </div>
          <h1 className="page-title text-2xl md:text-3xl">AI Correlation Engine</h1>
          <p className="text-sm text-[#8b949e] mt-2 max-w-2xl leading-relaxed">
            What the code expects, compared to what the database actually contains. Every mismatch
            becomes a ranked database recommendation.
          </p>
        </header>

        {(!hasDatabase || !hasRepository) && (
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-4 text-[12px] text-amber-200/90">
            Correlation is strongest with both inputs.{" "}
            {!hasRepository && (
              <Link to="/architect/repository" className="underline">
                Analyze a repository
              </Link>
            )}
            {!hasRepository && !hasDatabase && " · "}
            {!hasDatabase && (
              <Link to="/connections" className="underline">
                Connect a database
              </Link>
            )}
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-3">
          <Bucket
            title="Entities without tables"
            accent="#f59e0b"
            items={correlation.entitiesWithoutTables}
            empty="Every repository entity has a table."
          />
          <Bucket
            title="Tables not used in code"
            accent="#ef4444"
            items={correlation.tablesWithoutEntities}
            empty="No dead schema detected."
          />
          <Bucket
            title="Matched entities"
            accent="#22c55e"
            items={correlation.matched.map((m) => `${m.entity} → ${m.table}`)}
            empty="Nothing matched yet."
          />
        </div>

        <section>
          <div className="flex items-center gap-2 mb-3">
            <Network className="h-4 w-4 text-[#8b5cf6]" />
            <h2 className="font-display text-lg font-semibold text-[#e6edf3]">
              Correlation findings
            </h2>
            <span className="text-[11px] text-[#6e7681]">{correlated.length} detected</span>
          </div>
          {correlated.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.01] p-10 text-center text-xs text-[#8b949e]">
              No repository ↔ database mismatches detected.
            </div>
          ) : (
            <div className="space-y-2.5">
              {correlated.map((r) => (
                <RecommendationCard key={r.id} r={r} />
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-white/[0.07] bg-white/[0.012] p-5">
          <div className="text-[13px] font-medium text-[#e6edf3] mb-3">Detection coverage</div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(CATEGORY_META).map(([key, meta]) => (
              <div key={key} className="rounded-lg border border-white/[0.05] bg-white/[0.015] p-3">
                <div
                  className="text-[10px] uppercase tracking-[0.12em] font-semibold mb-1"
                  style={{ color: meta.accent }}
                >
                  {meta.label}
                </div>
                <p className="text-[11px] text-[#8b949e] leading-relaxed">{meta.blurb}</p>
              </div>
            ))}
          </div>
        </section>

        <Link
          to="/architect/improvements"
          className="inline-flex items-center gap-1.5 text-[12px] font-medium px-3.5 py-2 rounded-lg bg-[#3b82f6] text-white hover:bg-[#2563eb] transition"
        >
          Continue to recommendations <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}

function Bucket({
  title,
  accent,
  items,
  empty,
}: {
  title: string;
  accent: string;
  items: string[];
  empty: string;
}) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-4">
      <div className="flex items-baseline justify-between mb-2">
        <span className="text-[12.5px] font-medium text-[#e6edf3]">{title}</span>
        <span className="font-display text-[15px] font-semibold" style={{ color: accent }}>
          {items.length}
        </span>
      </div>
      {items.length === 0 ? (
        <p className="text-[11px] text-[#6e7681]">{empty}</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {items.slice(0, 24).map((i) => (
            <span
              key={i}
              className="text-[10.5px] font-mono px-1.5 py-0.5 rounded border border-white/[0.06] bg-white/[0.02] text-[#8b949e]"
            >
              {i}
            </span>
          ))}
          {items.length > 24 && (
            <span className="text-[10.5px] text-[#4a5560]">+{items.length - 24} more</span>
          )}
        </div>
      )}
    </div>
  );
}
