// src/components/layout/Sidebar.tsx
import { Link, useRouterState } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Database, Table2, History, GitBranch, Brain, Server, Workflow, Check, Plus, ChevronUp, GitCompareArrows } from "lucide-react";
import { useConnectionStore } from "@/stores/connection.store";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const NAV = [
  { to: "/connections", label: "Connections", icon: Database },
  { to: "/architect", label: "Database Architect AI", icon: Brain },
  { to: "/backend", label: "Backend Generation", icon: Server },
  { to: "/schema", label: "Schema", icon: Table2 },
  { to: "/query-builder", label: "Query Builder", icon: Workflow },
  { to: "/database-compare", label: "Database Comparison", icon: GitCompareArrows },
  { to: "/github", label: "GitHub Import", icon: GitBranch },
  { to: "/history", label: "History", icon: History },
] as const;

export function Sidebar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const connections = useConnectionStore((s) => s.connections);
  const activeConnectionId = useConnectionStore((s) => s.activeConnectionId);
  const setActive = useConnectionStore((s) => s.setActive);
  const active = connections.find((c) => c.id === activeConnectionId) ?? null;

  const [isCollapsed, setIsCollapsed] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("sidebar_collapsed") === "true";
    }
    return false;
  });

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("sidebar_collapsed", String(next));
      return next;
    });
  };

  return (
    <aside className={`shrink-0 bg-black flex flex-col justify-between border-r border-white/5 transition-all duration-300 ${isCollapsed ? "w-16" : "w-60"}`}>
      <div className="flex flex-col">
        {/* Branding header: toggles collapsed state */}
        <div className="px-4 pt-5 pb-3">
          <button
            type="button"
            onClick={toggleCollapse}
            className={`flex items-center gap-2.5 hover:opacity-85 transition px-2 focus:outline-none w-full text-left ${isCollapsed ? "justify-center px-0" : ""}`}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-[#3b82f6] to-[#1d4ed8] flex items-center justify-center shadow-[0_0_18px_rgba(59,130,246,0.45)] shrink-0">
              <Database className="h-3.5 w-3.5 text-white" />
            </div>
            {!isCollapsed && (
              <span className="font-display text-sm font-semibold tracking-tight text-[#e6edf3] animate-in fade-in duration-200">
                Schema<span className="italic font-normal text-[#93c5fd]">Pilot</span>
              </span>
            )}
          </button>
        </div>

        {!isCollapsed && (
          <div className="px-4 pt-2 pb-1.5 animate-in fade-in duration-200">
            <div className="text-[10px] uppercase font-semibold tracking-[0.14em] text-[#6e7681] px-2">
              Workspace
            </div>
          </div>
        )}

        <nav className="px-2 space-y-1">
          {NAV.map((item) => {
            const Icon = item.icon;
            const isActive =
              "exact" in item && item.exact
                ? pathname === item.to || pathname === `${item.to}/`
                : pathname.startsWith(item.to);

            return (
              <Link
                key={item.to}
                to={item.to}
                className={`bolt-nav-item ${isCollapsed ? "justify-center px-0 h-10 w-10 mx-auto" : ""}`}
                data-active={isActive ? "true" : "false"}
                title={isCollapsed ? item.label : undefined}
              >
                <Icon className="h-[15px] w-[15px] opacity-80 shrink-0" />
                {!isCollapsed && (
                  <span className="font-medium animate-in fade-in duration-200">{item.label}</span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Active Connection card */}
      <div className="p-3 flex justify-center">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            {isCollapsed ? (
              <button
                type="button"
                className="relative h-10 w-10 rounded-xl border border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.06] flex items-center justify-center text-[#8b949e] hover:text-[#e6edf3] transition cursor-pointer"
                title={active ? `Active Database: ${active.label} (${active.database})` : "Select database connection"}
              >
                <Database className="h-4.5 w-4.5" />
                {active && (
                  <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]" />
                )}
              </button>
            ) : (
              <button
                type="button"
                className="w-full text-left rounded-xl border border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.06] hover:border-white/10 p-3 animate-in fade-in duration-200 transition cursor-pointer group"
              >
                <div className="flex items-center justify-between text-[10px] uppercase font-semibold tracking-[0.14em] text-[#6e7681] mb-2">
                  <span>Active Database</span>
                  <ChevronUp className="h-3 w-3 text-[#6e7681] group-hover:text-[#e6edf3] transition" />
                </div>
                {active ? (
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)] shrink-0" />
                      <div className="font-display text-[13px] font-semibold text-[#e6edf3] truncate">
                        {active.label}
                      </div>
                    </div>
                    <div className="text-[#6e7681] truncate font-mono text-[10px] pl-3">
                      {active.database}
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-[#6e7681] italic">Select database...</div>
                )}
              </button>
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align={isCollapsed ? "start" : "center"} className="w-60 mb-2">
            <DropdownMenuLabel className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              <span>Switch Database</span>
              <span className="text-[10px] font-mono lowercase text-muted-foreground">({connections.length})</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {connections.length === 0 ? (
              <div className="p-3 text-center text-xs text-muted-foreground">No connections configured</div>
            ) : (
              <div className="max-h-56 overflow-y-auto">
                {connections.map((c) => {
                  const isSelected = c.id === activeConnectionId;
                  return (
                    <DropdownMenuItem
                      key={c.id}
                      onClick={() => setActive(c.id)}
                      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs cursor-pointer ${
                        isSelected ? "bg-primary/10 text-primary font-medium" : ""
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold">{c.label}</div>
                        <div className="text-[10px] font-mono text-muted-foreground truncate">{c.database}</div>
                      </div>
                      {isSelected && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                    </DropdownMenuItem>
                  );
                })}
              </div>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/connections" className="flex items-center gap-1.5 text-xs text-primary font-medium cursor-pointer">
                <Plus className="h-3.5 w-3.5" />
                Manage Connections...
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </aside>
  );
}
