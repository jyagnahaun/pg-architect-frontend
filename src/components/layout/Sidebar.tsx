// src/components/layout/Sidebar.tsx
import { Link, useRouterState } from "@tanstack/react-router";
import { Database, Table2, Sparkles, Activity, History, Settings } from "lucide-react";
import { cn } from "@/lib/cn";
import { useConnectionStore } from "@/stores/connection.store";

const NAV = [
  { to: "/connections", label: "Connections", icon: Database },
  { to: "/schema", label: "Schema", icon: Table2 },
  { to: "/architect", label: "Architect AI", icon: Sparkles },
  { to: "/analyzer", label: "Query Analyzer", icon: Activity },
  { to: "/history", label: "History", icon: History },
] as const;

export function Sidebar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const active = useConnectionStore((s) =>
    s.connections.find((c) => c.id === s.activeConnectionId) ?? null,
  );
  return (
    <aside className="w-64 shrink-0 border-r border-white/8 bg-[#0d1117] flex flex-col">
      <div className="px-5 py-5 border-b border-white/8">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-md bg-gradient-to-br from-[#3b82f6] to-[#2563eb] flex items-center justify-center">
            <Database className="h-4 w-4 text-white" />
          </div>
          <div>
            <div className="text-sm font-semibold">DB Architect</div>
            <div className="text-[11px] text-[#8b949e]">PostgreSQL AI</div>
          </div>
        </div>
      </div>
      <nav className="flex-1 px-2 py-4 space-y-1">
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
      <div className="border-t border-white/8 p-4">
        <div className="text-[11px] uppercase tracking-wide text-[#8b949e] mb-2">
          Active Connection
        </div>
        {active ? (
          <div className="text-xs">
            <div className="font-medium truncate">{active.label}</div>
            <div className="text-[#8b949e] truncate">{active.database}</div>
          </div>
        ) : (
          <div className="text-xs text-[#8b949e]">None selected</div>
        )}
        <Link
          to="/connections"
          className="mt-3 flex items-center gap-2 text-xs text-[#8b949e] hover:text-[#e6edf3]"
        >
          <Settings className="h-3 w-3" /> Manage
        </Link>
      </div>
    </aside>
  );
}
