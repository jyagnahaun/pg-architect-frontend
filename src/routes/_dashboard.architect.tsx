// src/routes/_dashboard.architect.tsx
// Architect AI layout — hosts specialist routes as children.
import { createFileRoute, Outlet, useRouterState, Link } from "@tanstack/react-router";
import { ChevronRight, Sparkles } from "lucide-react";
import { SPECIALISTS } from "@/lib/specialists";

export const Route = createFileRoute("/_dashboard/architect")({
  head: () => ({ meta: [{ title: "Architect AI — SchemaPilot" }] }),
  component: ArchitectLayout,
});

function ArchitectLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isLanding = pathname === "/architect" || pathname === "/architect/";
  const active = SPECIALISTS.find((s) => pathname.startsWith(s.route));

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Breadcrumb */}
      <div className="px-8 pt-5 pb-3 flex items-center gap-2 text-xs text-[#8b949e] border-b border-white/5 shrink-0">
        <Sparkles className="h-3.5 w-3.5 text-[#3b82f6]" />
        <Link to="/architect" className="hover:text-[#e6edf3] transition font-medium">
          Architect AI
        </Link>
        {active && !isLanding && (
          <>
            <ChevronRight className="h-3 w-3 text-[#4a5560]" />
            <span className="text-[#e6edf3] font-medium">{active.title}</span>
          </>
        )}
      </div>
      <div className="flex-1 min-h-0 overflow-hidden">
        <Outlet />
      </div>
    </div>
  );
}
