// src/routes/_dashboard.architect.tsx
// Database Architect AI — one product, many sections. Not a tool directory.
import { createFileRoute, Outlet, useRouterState, Link } from "@tanstack/react-router";
import { Database, Sparkles } from "lucide-react";
import { ARCHITECT_SECTIONS } from "@/lib/architect-sections";
import { useWorkflowRunnerStore } from "@/stores/workflow-runner.store";
import { StepwiseWorkflowRunner } from "@/components/architect/StepwiseWorkflowRunner";

export const Route = createFileRoute("/_dashboard/architect")({
  head: () => ({ meta: [{ title: "Database Architect AI" }] }),
  component: ArchitectLayout,
});

const GROUP_LABEL: Record<string, string> = {
  understand: "Understand",
  decide: "Decide",
  evolve: "Evolve",
};

function ArchitectLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const startWorkflow = useWorkflowRunnerStore((s) => s.startWorkflow);
  const isActive = (to: string, exact?: boolean) =>
    exact ? pathname === to || pathname === `${to}/` : pathname.startsWith(to);
  const current = [...ARCHITECT_SECTIONS].reverse().find((s) => isActive(s.to, s.exact));

  const groups = ["understand", "decide", "evolve"] as const;

  return (
    <div className="flex h-full min-h-0">
      {/* Section rail — sections of one product */}
      <aside className="hidden lg:flex w-56 shrink-0 flex-col border-r border-white/5 bg-white/[0.008] overflow-y-auto">
        <div className="px-4 pt-5 pb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-[#3b82f6] to-[#1d4ed8] flex items-center justify-center shadow-[0_0_18px_rgba(59,130,246,0.4)]">
              <Database className="h-3.5 w-3.5 text-white" />
            </div>
            <div className="leading-tight">
              <div className="font-display text-[13px] font-semibold text-[#e6edf3]">
                Database Architect
              </div>
              <div className="text-[10px] text-[#6e7681]">AI engineering workspace</div>
            </div>
          </div>
        </div>

        <div className="px-3 pb-3 border-b border-white/5">
          <button
            onClick={startWorkflow}
            className="w-full text-xs font-semibold py-2 px-3 rounded-lg bg-gradient-to-r from-[#3b82f6] to-[#2563eb] text-white hover:brightness-110 active:scale-[0.98] transition shadow-[0_0_16px_rgba(59,130,246,0.35)] flex items-center justify-center gap-1.5 border border-white/10"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#bfdbfe] animate-pulse" />
            <span>Run Workflow</span>
          </button>
        </div>

        {groups.map((g) => (
          <div key={g} className="pb-2">
            <div className="px-6 pb-1.5 text-[9.5px] uppercase tracking-[0.16em] font-semibold text-[#4a5560]">
              {GROUP_LABEL[g]}
            </div>
            <nav className="px-2 space-y-0.5">
              {ARCHITECT_SECTIONS.filter((s) => s.group === g).map((s) => {
                const Icon = s.icon;
                const on = current?.to === s.to;
                return (
                  <Link
                    key={s.to}
                    to={s.to}
                    title={s.blurb}
                    className={`flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-[12px] transition ${
                      on
                        ? "bg-white/[0.06] text-[#e6edf3]"
                        : "text-[#8b949e] hover:text-[#e6edf3] hover:bg-white/[0.03]"
                    }`}
                  >
                    <Icon
                      className="h-[14px] w-[14px] shrink-0"
                      style={{ color: on ? s.accent : undefined }}
                    />
                    <span className="truncate font-medium">{s.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        ))}
      </aside>

      <div className="flex-1 min-w-0 flex flex-col min-h-0">
        {/* Mobile / compact section switcher */}
        <div className="lg:hidden px-5 py-2.5 border-b border-white/5 flex gap-1.5 overflow-x-auto shrink-0">
          {ARCHITECT_SECTIONS.map((s) => {
            const on = current?.to === s.to;
            return (
              <Link
                key={s.to}
                to={s.to}
                className={`whitespace-nowrap px-2.5 py-1 rounded-lg text-[11.5px] font-medium transition ${
                  on
                    ? "text-[#e6edf3] bg-[#3b82f6]/15 border border-[#3b82f6]/40"
                    : "text-[#8b949e] border border-transparent hover:bg-white/[0.04]"
                }`}
              >
                {s.label}
              </Link>
            );
          })}
        </div>
        <div className="flex-1 min-h-0 overflow-hidden">
          <Outlet />
        </div>
      </div>

      <StepwiseWorkflowRunner />
    </div>
  );
}
