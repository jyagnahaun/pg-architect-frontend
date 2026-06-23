// src/components/layout/Sidebar.tsx
import { Link, useRouterState } from "@tanstack/react-router";
import { Database, Table2, History, Settings, GitBranch, Sparkles } from "lucide-react";
import { useConnectionStore } from "@/stores/connection.store";

const NAV = [
  { to: "/connections", label: "Connections", icon: Database },
  { to: "/schema", label: "Schema", icon: Table2 },
  { to: "/architect", label: "Architect AI", icon: Sparkles },
  { to: "/chat", label: "Chat", icon: Sparkles },
  { to: "/github", label: "GitHub Import", icon: GitBranch },
  { to: "/history", label: "History", icon: History },
  { to: "/settings", label: "AI Configuration", icon: Settings },
] as const;

export function Sidebar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const active = useConnectionStore((s) =>
    s.connections.find((c) => c.id === s.activeConnectionId) ?? null,
  );

  return (
    <aside className="w-60 shrink-0 bg-black flex flex-col justify-between">
      <div className="flex flex-col">
        <div className="px-4 pt-5 pb-3">
          <div className="text-[10px] uppercase font-semibold tracking-[0.14em] text-[#6e7681] px-2">
            Workspace
          </div>
        </div>
        <nav className="px-2 space-y-0.5">
          {NAV.map((item) => {
            const Icon = item.icon;
            const isActive = pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className="bolt-nav-item"
                data-active={isActive ? "true" : "false"}
              >
                <Icon className="h-[15px] w-[15px] opacity-80" />
                <span className="font-medium">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Active Connection card */}
      <div className="p-3">
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
          <div className="text-[10px] uppercase font-semibold tracking-[0.14em] text-[#6e7681] mb-2">
            Active Database
          </div>
          {active ? (
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]" />
                <div className="font-display text-[13px] font-semibold text-[#e6edf3] truncate">
                  {active.label}
                </div>
              </div>
              <div className="text-[#6e7681] truncate font-mono text-[10px] pl-3">
                {active.database}
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#6e7681] italic">No connection</div>
          )}
        </div>
      </div>
    </aside>
  );
}
