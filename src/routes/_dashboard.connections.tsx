// src/routes/_dashboard.connections.tsx
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, X, Database, Layers, Sparkles, Zap, Code2, Link2 } from "lucide-react";
import { ConnectionForm } from "@/components/connections/ConnectionForm";
import { ConnectionCard } from "@/components/connections/ConnectionCard";
import { UnifiedConnectionSection } from "@/components/connections/UnifiedConnectionSection";
import { useConnectionStore } from "@/stores/connection.store";

export const Route = createFileRoute("/_dashboard/connections")({
  head: () => ({
    meta: [
      { title: "Connections — SchemaPilot" },
      { name: "description", content: "Manage database connections and link frontend code for unified backend generation." },
    ],
  }),
  component: ConnectionsPage,
});

type TabType = "database" | "single-context";

function ConnectionsPage() {
  const connections = useConnectionStore((s) => s.connections);
  const activeConnectionId = useConnectionStore((s) => s.activeConnectionId);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>("database");

  const sortedConnections = [...connections].sort((a, b) => {
    if (a.id === activeConnectionId) return -1;
    if (b.id === activeConnectionId) return 1;
    return a.label.localeCompare(b.label);
  });

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row gap-8 items-start">
        {/* Left Side Navigation Sidebar Tabs */}
        <div className="w-full md:w-64 shrink-0 space-y-3">
          <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider px-1 flex items-center gap-1.5">
            <Link2 className="h-3.5 w-3.5 text-primary" />
            Connection Modes
          </div>

          <div className="bg-card border border-border rounded-xl p-1.5 space-y-1.5 shadow-md">
            {/* Tab 1: Database Connections */}
            <button
              type="button"
              onClick={() => setActiveTab("database")}
              className={`w-full text-left p-3 rounded-lg flex items-start gap-3 transition cursor-pointer ${
                activeTab === "database"
                  ? "bg-primary/15 border-l-2 border-primary text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              }`}
            >
              <Database className={`h-4 w-4 shrink-0 mt-0.5 ${activeTab === "database" ? "text-primary" : ""}`} />
              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold flex items-center justify-between">
                  Database Connections
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-muted border border-border/50 text-muted-foreground font-normal">
                    {connections.length}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
                  Database profiles & schema sync
                </p>
              </div>
            </button>

            {/* Tab 2: Single-Context Connection */}
            <button
              type="button"
              onClick={() => setActiveTab("single-context")}
              className={`w-full text-left p-3 rounded-lg flex items-start gap-3 transition cursor-pointer ${
                activeTab === "single-context"
                  ? "bg-violet-500/15 border-l-2 border-violet-500 text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              }`}
            >
              <Layers className={`h-4 w-4 shrink-0 mt-0.5 ${activeTab === "single-context" ? "text-violet-500 dark:text-violet-400" : ""}`} />
              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold flex items-center justify-between gap-1">
                  Single-Context
                  <span className="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase bg-violet-500/10 dark:bg-violet-500/20 text-violet-600 dark:text-violet-300 border border-violet-500/30">
                    Backend Gen
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
                  Database + Frontend Code as Single Unit
                </p>
              </div>
            </button>
          </div>

          {/* Side Info Box */}
          <div className="p-3.5 rounded-xl border border-primary/20 bg-primary/5 text-xs text-muted-foreground space-y-1.5">
            <div className="font-semibold text-foreground flex items-center gap-1.5 text-[11px]">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              Single-Context Power
            </div>
            <p className="text-[11px] leading-relaxed">
              Linking your <strong className="text-foreground">Database Schema</strong> and <strong className="text-foreground">Frontend Code</strong> allows AI Backend Architect to automatically craft matching controllers and API endpoints in 1 click.
            </p>
          </div>
        </div>

        {/* Right Main Content Panel */}
        <div className="flex-1 min-w-0 w-full space-y-6">
          {/* Tab 1 Content: Database Connections */}
          {activeTab === "database" && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="flex items-center justify-between gap-4 flex-wrap pb-4 border-b border-border">
                <div>
                  <h1 className="text-xl font-bold text-foreground font-display flex items-center gap-2">
                    <Database className="h-5 w-5 text-primary" />
                    Database Connections
                  </h1>
                  <p className="text-xs text-muted-foreground mt-1">
                    Connect and synchronize PostgreSQL, MySQL, SQLite databases to use the schema map and AI migration generator.
                  </p>
                </div>
                <button
                  suppressHydrationWarning
                  type="button"
                  onClick={() => setIsModalOpen(true)}
                  className="btn-primary rounded-lg px-4 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <Plus className="h-4 w-4" /> Add Connection
                </button>
              </div>

              {sortedConnections.length === 0 ? (
                <div className="glass-card p-12 text-center flex flex-col items-center gap-4 max-w-md mx-auto mt-8 border border-border">
                  <div className="h-12 w-12 rounded-full bg-muted border border-border flex items-center justify-center">
                    <Database className="h-6 w-6 text-muted-foreground" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">No Connections Found</h3>
                    <p className="text-xs text-muted-foreground mt-1.5 max-w-xs leading-relaxed">
                      Add your first database connection credentials to sync metadata and configure database schemas.
                    </p>
                  </div>
                  <button
                    suppressHydrationWarning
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
            </div>
          )}

          {/* Tab 2 Content: Single-Context Connection */}
          {activeTab === "single-context" && (
            <div className="animate-in fade-in duration-200">
              <UnifiedConnectionSection />
            </div>
          )}
        </div>
      </div>

      {/* Modal Dialog Overlay for Adding Connection */}
      {isModalOpen && (
        <div
          suppressHydrationWarning
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/75 backdrop-blur-sm p-4 animate-in fade-in duration-200"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            suppressHydrationWarning
            className="w-full max-w-lg bg-card border border-border rounded-xl shadow-2xl p-6 relative flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-border mb-4 shrink-0">
              <div className="flex items-center gap-2">
                <Database className="h-4.5 w-4.5 text-primary animate-pulse" />
                <h3 className="text-sm font-semibold text-foreground">Add Database Connection</h3>
              </div>
              <button
                suppressHydrationWarning
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted transition cursor-pointer"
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
