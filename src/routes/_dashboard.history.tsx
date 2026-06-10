// src/routes/_dashboard.history.tsx
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_dashboard/history")({
  head: () => ({ meta: [{ title: "History — DB Architect" }] }),
  component: HistoryPage,
});

function HistoryPage() {
  return (
    <div className="p-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-semibold">History</h1>
      <p className="text-sm text-[#8b949e] mt-1">
        Migration history is kept in-memory for this session.
      </p>
      <div className="glass-card p-6 mt-6 text-sm text-[#8b949e]">No migrations yet.</div>
    </div>
  );
}
