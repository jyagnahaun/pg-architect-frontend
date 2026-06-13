// src/components/layout/Sidebar.tsx
import { useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Database, Table2, Sparkles, History, Settings, GitBranch, MessageSquare } from "lucide-react";
import { cn } from "@/lib/cn";
import { useConnectionStore } from "@/stores/connection.store";
import { useAuth } from "@/hooks/useAuth";

const NAV = [
  { to: "/connections", label: "Connections", icon: Database },
  { to: "/schema", label: "Schema", icon: Table2 },
  { to: "/architect", label: "Architect AI", icon: Sparkles },
  { to: "/chat", label: "Chat", icon: MessageSquare },
  { to: "/github", label: "GitHub Import", icon: GitBranch },
  { to: "/history", label: "History", icon: History },
  { to: "/settings", label: "AI Configuration", icon: Settings },
] as const;

export function Sidebar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [profileOpen, setProfileOpen] = useState(false);
  const active = useConnectionStore((s) =>
    s.connections.find((c) => c.id === s.activeConnectionId) ?? null,
  );
  
  const { profile, signOut } = useAuth();

  const handleLogout = async () => {
    setProfileOpen(false);
    await signOut();
  };

  return (
    <aside className="w-64 shrink-0 border-r border-white/8 bg-[#0d1117] flex flex-col">
      <div className="px-5 py-5 border-b border-white/8">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-md bg-gradient-to-br from-[#3b82f6] to-[#2563eb] flex items-center justify-center">
            <Database className="h-4 w-4 text-white" />
          </div>
          <div>
            <div className="text-sm font-semibold">SchemaPilot</div>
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
        <div className="relative inline-block mt-3">
  <button
    onClick={() => setProfileOpen((v) => !v)}
    className="flex items-center gap-2 text-xs text-[#8b949e] hover:text-[#e6edf3] transition cursor-pointer"
    suppressHydrationWarning
  >
    <Settings className="h-3 w-3" />
    Manage Profile
  </button>

  {profileOpen && profile && (
    <>
      {/* Click outside */}
      <div
        className="fixed inset-0 z-40"
        onClick={() => setProfileOpen(false)}
      />

      {/* Dropdown */}
      <div
        className="absolute left-full bottom-0 ml-5 w-56 rounded-xl border border-white/10 bg-[#161b22] shadow-2xl overflow-hidden z-50 animate-in fade-in slide-in-from-left-2 duration-150"
      >
        <div className="px-4 py-3 border-b border-white/5">
          <div className="text-sm font-medium text-[#e6edf3] truncate">
            {profile.full_name || "Developer"}
          </div>

          <div className="text-xs text-[#8b949e] truncate mt-0.5">
            {profile.email}
          </div>
        </div>

        <button
          type="button"
          className="w-full text-left px-4 py-2.5 text-sm text-[#e6edf3] hover:bg-white/5 transition cursor-pointer"
          suppressHydrationWarning
        >
          My Profile
        </button>

        <button
          type="button"
          className="w-full text-left px-4 py-2.5 text-sm text-[#e6edf3] hover:bg-white/5 transition cursor-pointer"
          suppressHydrationWarning
        >
          Account Settings
        </button>

        <button
          type="button"
          className="w-full text-left px-4 py-2.5 text-sm text-[#e6edf3] hover:bg-white/5 transition cursor-pointer"
          suppressHydrationWarning
        >
          Change Password
        </button>

        <button
          type="button"
          className="w-full text-left px-4 py-2.5 text-sm text-[#e6edf3] hover:bg-white/5 transition cursor-pointer"
          suppressHydrationWarning
        >
          Preferences
        </button>

        <div className="border-t border-white/5" />

        <button
          type="button"
          onClick={handleLogout}
          className="w-full text-left px-4 py-2.5 text-sm text-[#ef4444] hover:bg-[#ef4444]/10 transition cursor-pointer"
          suppressHydrationWarning
        >
          Logout
        </button>
      </div>
    </>
  )}
</div>
      </div>
    </aside>
  );
}
