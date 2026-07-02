// src/routes/_dashboard.connections.tsx
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, X, Database } from "lucide-react";
import { ConnectionForm } from "@/components/connections/ConnectionForm";
import { ConnectionCard } from "@/components/connections/ConnectionCard";
import { useConnectionStore } from "@/stores/connection.store";

export const Route = createFileRoute("/_dashboard/connections")({
  head: () => ({
    meta: [
      { title: "Connections — SchemaPilot" },
      { name: "description", content: "Manage your database connections, inspect models, generate documentation, and trigger migrations." },
    ],
  }),
  component: ConnectionsPage,
});

function ConnectionsPage() {
  const connections = useConnectionStore((s) => s.connections);
  const activeConnectionId = useConnectionStore((s) => s.activeConnectionId);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const sortedConnections = [...connections].sort((a, b) => {
    if (a.id === activeConnectionId) return -1;
    if (b.id === activeConnectionId) return 1;
    return a.label.localeCompare(b.label);
  });

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      {/* Header section */}
      <div className="flex items-center justify-between gap-4 flex-wrap pb-4 border-b border-border/50">
        <div>
          <h1 className="text-xl font-bold text-foreground font-display flex items-center gap-2">
            <Database className="h-5 w-5 text-primary" />
            Database Connections
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Connect and synchronize PostgreSQL, MySQL, SQLite databases to use the schema map and AI migration generator.
          </p>
        </div>
        <button suppressHydrationWarning
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="btn-primary rounded-lg px-4 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Add Connection
        </button>
      </div>

      {/* Main Grid Content */}
      {sortedConnections.length === 0 ? (
        <div className="glass-card p-12 text-center flex flex-col items-center gap-4 max-w-md mx-auto mt-8">
          <div className="h-12 w-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
            <Database className="h-6 w-6 text-muted-foreground" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">No Connections Found</h3>
            <p className="text-xs text-muted-foreground mt-1.5 max-w-xs leading-relaxed">
              Add your first database connection credentials to sync metadata and configure database schemas.
            </p>
          </div>
          <button suppressHydrationWarning
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="btn-primary rounded-lg px-4 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer mt-2"
          >
            <Plus className="h-4 w-4" /> Get Started
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sortedConnections.map((c) => (
            <ConnectionCard key={c.id} connection={c} />
          ))}
        </div>
      )}

      {/* Modal Dialog Overlay */}
      {isModalOpen && (
        <div suppressHydrationWarning
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200"
          onClick={() => setIsModalOpen(false)}
        >
          <div suppressHydrationWarning
            className="w-full max-w-lg bg-[#0d1117] border border-white/10 rounded-xl shadow-2xl p-6 relative flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/5 mb-4 shrink-0">
              <div className="flex items-center gap-2">
                <Database className="h-4.5 w-4.5 text-primary animate-pulse" />
                <h3 className="text-sm font-semibold text-[#e6edf3]">Add Database Connection</h3>
              </div>
              <button suppressHydrationWarning
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-[#8b949e] hover:text-[#e6edf3] p-1 rounded hover:bg-white/5 transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto pr-1">
              <ConnectionForm onSuccess={() => setIsModalOpen(false)} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
