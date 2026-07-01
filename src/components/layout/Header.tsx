// src/components/layout/Header.tsx
import { useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Database, LogOut, ChevronDown, Radio, Sparkles, Check, User, Lock, X, Sun, Moon } from "lucide-react";
import { useConnectionStore } from "@/stores/connection.store";
import { useAuth } from "@/hooks/useAuth";
import { useAiSettingsStore, OPENROUTER_MODELS } from "@/stores/ai-settings.store";

const ROUTE_INFO: Record<string, { title: string; description: string }> = {
  "/connections": {
    title: "Connections",
    description: "Manage database profiles and sync schema details.",
  },
  "/schema": {
    title: "Schema Inspector",
    description: "Inspect tables, columns, indexes, constraints, and RLS policies.",
  },
  "/chat": {
    title: "Architect AI Chat",
    description: "Interact with your schema/repo to draft zero-downtime migrations.",
  },
  "/github": {
    title: "GitHub Import",
    description: "Scan repository migrations & ORM models to infer schemas.",
  },
  "/history": {
    title: "Migration History",
    description: "Review and manage previously generated forward/rollback SQL scripts.",
  },
  "/profile": {
    title: "My Profile",
    description: "Manage your account details and security settings.",
  },
};

export function Header() {
  const [profileOpen, setProfileOpen] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  // Light/Dark mode state
  const [isDarkMode, setIsDarkMode] = useState(() => {
    if (typeof window !== "undefined") {
      return document.documentElement.classList.contains("dark");
    }
    return true;
  });

  const toggleThemeMode = () => {
    setIsDarkMode((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.classList.add("dark");
        localStorage.setItem("app_scheme", "dark");
      } else {
        document.documentElement.classList.remove("dark");
        localStorage.setItem("app_scheme", "light");
      }
      return next;
    });
  };

  const active = useConnectionStore((s) =>
    s.connections.find((c) => c.id === s.activeConnectionId) ?? null,
  );
  const { profile, signOut } = useAuth();
  const { model, setModel } = useAiSettingsStore();
  const currentModel = OPENROUTER_MODELS.find((m) => m.id === model) ?? OPENROUTER_MODELS[0];

  const handleLogout = async () => {
    setProfileOpen(false);
    await signOut();
  };


  // Find matching route info
  const activeRoute = Object.entries(ROUTE_INFO).find(([route]) => 
    pathname.startsWith(route)
  )?.[1] ?? {
    title: "Dashboard",
    description: "AI-powered database schema and migration tool.",
  };

  return (
    <header className="h-14 shrink-0 bg-[#0d1117] border-b border-white/5 flex items-center justify-between px-6 z-30">
      {/* Left: Page Details */}
      <div className="flex items-center min-w-0">
        <div className="flex flex-col min-w-0">
          <h2 className="page-title text-[13px] font-semibold leading-tight text-[#e6edf3]">{activeRoute.title}</h2>
          <p className="text-[10px] text-[#6e7681] truncate max-w-[320px] md:max-w-[480px] mt-0.5">
            {activeRoute.description}
          </p>
        </div>
      </div>

      {/* Right: Model Selector, Active DB Status, Theme toggle & Profile */}
      <div className="flex items-center gap-3">
        {/* Light/Dark Toggle */}
        <button
          type="button"
          onClick={toggleThemeMode}
          className="p-1.5 rounded-lg bg-white/4 hover:bg-white/[0.08] border border-white/5 hover:border-accent/40 text-[#8b949e] hover:text-[#e6edf3] transition cursor-pointer"
          title={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
        >
          {isDarkMode ? <Sun className="h-3.5 w-3.5 text-amber-500" /> : <Moon className="h-3.5 w-3.5 text-indigo-400" />}
        </button>

        {/* Model Selector */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setModelOpen((v) => !v)}
            className="flex items-center gap-2 rounded-full bg-white/4 hover:bg-white/[0.07] border border-white/5 hover:border-blue-500/40 px-3 py-1 text-xs text-[#e6edf3] transition"
          >
            <Sparkles className="h-3 w-3 text-blue-400" />
            <span className="max-w-[160px] truncate font-medium">{currentModel.label}</span>
            <ChevronDown className="h-3 w-3 opacity-60" />
          </button>

          {modelOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setModelOpen(false)} />
              <div className="absolute right-0 mt-2 w-72 rounded-xl border border-white/10 bg-[#161b22] shadow-2xl overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="px-4 py-2.5 border-b border-white/5 bg-[#0d1117]/40 text-[10px] uppercase tracking-[0.14em] font-semibold text-[#6e7681]">
                  Free Models
                </div>
                {OPENROUTER_MODELS.filter((m) => m.tier === "free").map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => { setModel(m.id); setModelOpen(false); }}
                    className="w-full flex items-center justify-between px-4 py-2 text-xs text-[#e6edf3] hover:bg-white/5 transition text-left"
                  >
                    <span className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      {m.label}
                    </span>
                    {model === m.id && <Check className="h-3.5 w-3.5 text-blue-400" />}
                  </button>
                ))}
                <div className="px-4 py-2.5 border-y border-white/5 bg-[#0d1117]/40 text-[10px] uppercase tracking-[0.14em] font-semibold text-[#6e7681]">
                  Premium
                </div>
                {OPENROUTER_MODELS.filter((m) => m.tier === "paid").map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => { setModel(m.id); setModelOpen(false); }}
                    className="w-full flex items-center justify-between px-4 py-2 text-xs text-[#e6edf3] hover:bg-white/5 transition text-left"
                  >
                    <span className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                      {m.label}
                    </span>
                    {model === m.id && <Check className="h-3.5 w-3.5 text-blue-400" />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Active Database Status */}
        {active ? (
          <div className="flex items-center gap-2 rounded-full bg-white/4 px-3 py-1 border border-white/5 text-xs">
            <Radio className="h-3 w-3 text-[#22c55e] animate-pulse" />
            <span className="text-[#8b949e]">Active:</span>
            <span className="font-medium text-[#e6edf3] max-w-[120px] truncate">{active.label}</span>
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-full bg-white/4 px-3 py-1 border border-white/5 text-xs text-[#8b949e]">
            <Radio className="h-3 w-3 opacity-30" />
            <span>No Active Connection</span>
          </div>
        )}

        <div className="h-4 w-px bg-white/8" />


        {/* Profile Dropdown */}
        {profile && (
          <div className="relative">
            <button
              onClick={() => setProfileOpen((v) => !v)}
              className="flex items-center gap-2 text-xs text-[#8b949e] hover:text-[#e6edf3] transition focus:outline-none"
            >
              <div className="h-6 w-6 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-[10px] font-bold text-blue-400">
                {profile.full_name?.slice(0, 2).toUpperCase() || "DV"}
              </div>
              <span className="max-w-[100px] truncate font-medium">{profile.full_name || "Developer"}</span>
              <ChevronDown className="h-3 w-3" />
            </button>

            {profileOpen && (
              <>
                {/* Backdrop handler */}
                <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />

                {/* Dropdown Menu */}
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-white/10 bg-[#161b22] shadow-2xl overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="px-4 py-3 border-b border-white/5 bg-[#0d1117]/30">
                    <div className="text-sm font-semibold text-[#e6edf3] truncate">
                      {profile.full_name || "Developer"}
                    </div>
                    <div className="text-[11px] text-[#8b949e] truncate mt-0.5">
                      {profile.email}
                    </div>
                  </div>

                  <Link
                    to="/profile"
                    onClick={() => setProfileOpen(false)}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs text-[#8b949e] hover:text-[#e6edf3] hover:bg-white/5 transition border-b border-white/5 text-left"
                  >
                    <User className="h-3.5 w-3.5" />
                    My Profile
                  </Link>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs text-[#ef4444] hover:bg-[#ef4444]/10 transition text-left"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Logout
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
