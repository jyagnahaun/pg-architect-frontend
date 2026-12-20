// src/routes/_dashboard.tsx
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { useEffect } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import authStore from "../store/authStore";
import { useConnectionStore } from "@/stores/connection.store";
import { useAiSettingsStore } from "@/stores/ai-settings.store";
import { useChatThreadStore } from "@/stores/chat-thread.store";
import { useGithubStore } from "@/stores/github.store";
import { useMigrationsStore } from "@/stores/migrations.store";

export const Route = createFileRoute("/_dashboard")({
  beforeLoad: () => {
    // Only check on the client — localStorage is unavailable during SSR
    if (typeof window !== "undefined") {
      const token = authStore.getAuthToken();
      if (!token || authStore.isTokenExpired(token)) {
        if (token) {
          try {
            localStorage.removeItem("accessToken");
          } catch {
            // ignore storage errors
          }
        }
        throw redirect({ to: "/login" });
      }
    }
  },
  component: DashboardLayout,
});

function DashboardLayout() {
  const initConnections = useConnectionStore((s) => s.initialize);
  const initSettings = useAiSettingsStore((s) => s.initialize);
  const initChat = useChatThreadStore((s) => s.initialize);
  const initGithub = useGithubStore((s) => s.initialize);
  const initMigrations = useMigrationsStore((s) => s.initialize);

  useEffect(() => {
    // Load all state from PostgreSQL database on mount
    void initConnections();
    void initSettings();
    void initChat();
    void initGithub();
    void initMigrations();
  }, [initConnections, initSettings, initChat, initGithub, initMigrations]);

  return (
    <div className="flex h-screen bg-[#0a0c10] text-[#e6edf3] overflow-hidden">
      {/* Left Sidebar */}
      <Sidebar />

      {/* Right Content Area */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        {/* Top Header */}
        <Header />

        {/* Main Body */}
        <main className="flex-1 overflow-auto dashboard-stage">
          <Outlet />
        </main>

        {/* Bottom Footer */}
        <Footer />
      </div>
    </div>
  );
}

