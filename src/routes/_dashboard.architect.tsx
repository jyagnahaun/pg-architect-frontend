// src/routes/_dashboard.architect.tsx
// Architect AI layout — hosts specialist routes as children.
import { createFileRoute, Outlet, useRouterState, Link } from "@tanstack/react-router";
import { ChevronRight, Sparkles } from "lucide-react";
import { SPECIALISTS } from "@/lib/specialists";

export const Route = createFileRoute("/_dashboard/architect")({
  head: () => ({ meta: [{ title: "Database Architect AI" }] }),
  component: ArchitectLayout,
});

const CORE_TABS = [
  { to: "/architect", label: "Health" },
  { to: "/architect/insights", label: "AI Insights" },
  { to: "/architect/improvements", label: "Improvements" },
] as const;

function ArchitectLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isLanding = pathname === "/architect" || pathname === "/architect/";
  const active = SPECIALISTS.find((s) => pathname.startsWith(s.route));

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Breadcrumb + core navigation */}
      <div className="px-8 pt-5 pb-3 flex items-center gap-3 text-xs text-[#8b949e] border-b border-white/5 shrink-0 flex-wrap">
        <div className="flex items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 text-[#3b82f6]" />
          <Link to="/architect" className="hover:text-[#e6edf3] transition font-medium">
            Database Architect AI
          </Link>
          {active && !isLanding && (
            <>
              <ChevronRight className="h-3 w-3 text-[#4a5560]" />
              <span className="text-[#e6edf3] font-medium">{active.title}</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-1 ml-auto">
          {CORE_TABS.map((t) => {
            const isActive = t.to === "/architect" ? isLanding : pathname.startsWith(t.to);
            return (
              <Link
                key={t.to}
                to={t.to}
                className={`px-2.5 py-1 rounded-lg text-[11.5px] font-medium transition ${
                  isActive
                    ? "text-[#e6edf3] bg-[#3b82f6]/15 border border-[#3b82f6]/40"
                    : "text-[#8b949e] hover:text-[#e6edf3] hover:bg-white/[0.04] border border-transparent"
                }`}
              >
                {t.label}
              </Link>
            );
          })}
        </div>
      </div>
      <div className="flex-1 min-h-0 overflow-hidden">
        <Outlet />
      </div>
    </div>
  );
}
