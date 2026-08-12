// src/routes/_dashboard.architect.improvements.tsx
// Database Improvement Center — every recommendation, grouped by category.
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useArchitectAnalysis } from "@/hooks/useArchitectAnalysis";
import { RecommendationCard } from "@/components/architect/RecommendationCard";
import { useRecommendationStore } from "@/stores/recommendation.store";
import {
  CATEGORY_META,
  type ImprovementCategory,
  type RecommendationStatus,
} from "@/lib/core/architect/types";
import { cn } from "@/lib/cn";

export const Route = createFileRoute("/_dashboard/architect/improvements")({
  head: () => ({
    meta: [
      { title: "Improvement Center — Database Architect AI" },
      {
        name: "description",
        content:
          "Review, approve and generate migrations for every schema, performance, security and scalability improvement.",
      },
    ],
  }),
  component: ImprovementCenter,
});

const CATEGORIES = Object.keys(CATEGORY_META) as ImprovementCategory[];
const FILTERS: { id: RecommendationStatus | "all"; label: string }[] = [
  { id: "new", label: "Open" },
  { id: "approved", label: "Approved" },
  { id: "applied", label: "Applied" },
  { id: "dismissed", label: "Dismissed" },
  { id: "all", label: "All" },
];

function ImprovementCenter() {
  const { analysis } = useArchitectAnalysis();
  const status = useRecommendationStore((s) => s.status);
  const [category, setCategory] = useState<ImprovementCategory | "all">("all");
  const [filter, setFilter] = useState<RecommendationStatus | "all">("new");

  const visible = useMemo(
    () =>
      analysis.recommendations.filter((r) => {
        const st = status[r.id] ?? "new";
        if (filter !== "all" && st !== filter) return false;
        if (category !== "all" && r.category !== category) return false;
        return true;
      }),
    [analysis.recommendations, status, filter, category],
  );

  const countFor = (c: ImprovementCategory) =>
    analysis.recommendations.filter(
      (r) => r.category === c && (status[r.id] ?? "new") === "new",
    ).length;

  return (
    <div className="h-full overflow-auto">
      <div className="max-w-6xl mx-auto px-8 py-8 space-y-6">
        <header>
          <div className="text-[10px] uppercase tracking-[0.18em] font-semibold text-[#3b82f6] mb-2">
            Central Recommendation Hub
          </div>
          <h1 className="page-title text-3xl">AI Recommendation & Improvement Center</h1>
          <p className="text-sm text-[#8b949e] mt-3 max-w-2xl leading-relaxed">
            The single central place for all database issues: performance bottlenecks, security risks, schema drift, and missing indexes. Review → approve → generate zero-downtime SQL migrations or backend API routes.
          </p>
        </header>

        <div className="flex flex-wrap gap-2">
          <Chip active={category === "all"} onClick={() => setCategory("all")} label="All categories" />
          {CATEGORIES.map((c) => (
            <Chip
              key={c}
              active={category === c}
              onClick={() => setCategory(c)}
              label={CATEGORY_META[c].label}
              accent={CATEGORY_META[c].accent}
              count={countFor(c)}
            />
          ))}
        </div>

        {category !== "all" && (
          <p className="text-xs text-[#6e7681] -mt-2">{CATEGORY_META[category].blurb}</p>
        )}

        <div className="flex flex-wrap gap-2 border-t border-white/[0.05] pt-4">
          {FILTERS.map((f) => (
            <Chip key={f.id} active={filter === f.id} onClick={() => setFilter(f.id)} label={f.label} />
          ))}
        </div>

        {visible.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.08] bg-white/[0.01] p-10 text-center text-sm text-[#8b949e]">
            Nothing here. Try another category or status filter.
          </div>
        ) : (
          <div className="space-y-2.5">
            {visible.map((r) => (
              <RecommendationCard key={r.id} r={r} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Chip({
  label,
  active,
  onClick,
  accent = "#3b82f6",
  count,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  accent?: string;
  count?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "text-[11.5px] font-medium px-3 py-1.5 rounded-lg border transition",
        active
          ? "text-[#e6edf3]"
          : "border-white/[0.07] text-[#8b949e] hover:text-[#e6edf3] hover:bg-white/[0.03]",
      )}
      style={active ? { borderColor: `${accent}66`, background: `${accent}1a` } : undefined}
    >
      {label}
      {typeof count === "number" && count > 0 && (
        <span className="ml-1.5 text-[10px] text-[#6e7681]">{count}</span>
      )}
    </button>
  );
}
