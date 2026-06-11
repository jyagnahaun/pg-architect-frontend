// src/routes/_dashboard.tsx
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { Sidebar } from "@/components/layout/Sidebar";
import authStore from "../store/authStore";

export const Route = createFileRoute("/_dashboard")({
  beforeLoad: () => {
    // Only check on the client — localStorage is unavailable during SSR
    if (typeof window !== "undefined") {
      const token = authStore.getAuthToken();
      if (!token) {
        throw redirect({ to: "/login" });
      }
    }
  },
  component: DashboardLayout,
});

function DashboardLayout() {
  return (
    <div className="flex min-h-screen bg-[#0a0c10] text-[#e6edf3]">
      <Sidebar />
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
