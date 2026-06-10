// src/routes/_dashboard.connections.tsx
import { createFileRoute } from "@tanstack/react-router";
import { ConnectionForm } from "@/components/connections/ConnectionForm";
import { ConnectionCard } from "@/components/connections/ConnectionCard";
import { useConnectionStore } from "@/stores/connection.store";

export const Route = createFileRoute("/_dashboard/connections")({
  head: () => ({
    meta: [
      { title: "Connections — DB Architect" },
      { name: "description", content: "Manage your PostgreSQL database connections." },
    ],
  }),
  component: ConnectionsPage,
});

function ConnectionsPage() {
  const connections = useConnectionStore((s) => s.connections);
  return (
    <div className="p-8 max-w-6xl mx-auto">
      <header className="mb-8">
        <h1 className="text-2xl font-semibold">Connections</h1>
        <p className="text-sm text-[#8b949e] mt-1">
          Add a PostgreSQL connection. Passwords stay in memory only and must be re-entered after
          reload.
        </p>
      </header>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="glass-card p-6">
          <h2 className="text-sm font-semibold mb-4">New connection</h2>
          <ConnectionForm />
        </section>
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">Saved ({connections.length})</h2>
          {connections.length === 0 ? (
            <div className="glass-card p-6 text-sm text-[#8b949e]">No connections yet.</div>
          ) : (
            connections.map((c) => <ConnectionCard key={c.id} connection={c} />)
          )}
        </section>
      </div>
    </div>
  );
}
