// src/components/layout/Sidebar.tsx
import { Link, useRouterState } from "@tanstack/react-router";
import { Database, Table2, History, Settings, GitBranch, Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";
import { useConnectionStore } from "@/stores/connection.store";

const NAV = [
  { to: "/connections", label: "Connections", icon: Database },
  { to: "/schema", label: "Schema", icon: Table2 },
  { to: "/chat", label: "Architect AI", icon: Sparkles },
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
    <aside className="w-60 shrink-0 border-r border-white/8 bg-[#0d1117] flex flex-col justify-between">
      <div className="flex flex-col">
        {/* Navigation list */}
        <div className="px-5 py-4 border-b border-white/8">
          <div className="text-[10px] uppercase font-bold tracking-wider text-[#8b949e]">Menu</div>
        </div>
        <nav className="px-2 py-4 space-y-1">
          {NAV.map((item) => {
            const Icon = item.icon;
            const isActive = pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition",
                  isActive
                    ? "bg-[#161b22] text-[#e6edf3]"
                    : "text-[#8b949e] hover:bg-[#161b22] hover:text-[#e6edf3]",
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Active Connection panel */}
      <div className="border-t border-white/8 p-4 bg-[#0d1117]">
        <div className="text-[10px] uppercase font-bold tracking-wider text-[#8b949e] mb-2">
          Active Database
        </div>
        {active ? (
          <div className="text-xs rounded bg-[#161b22] p-2.5 border border-white/5 space-y-0.5">
            <div className="font-semibold text-[#e6edf3] truncate">{active.label}</div>
            <div className="text-[#8b949e] truncate font-mono text-[10px]">{active.database}</div>
          </div>
        ) : (
          <div className="text-xs text-[#8b949e] italic">None selected</div>
        )}
      </div>
    </aside>
  );
}
