// src/routes/_dashboard.schema.tsx
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2, RefreshCw, Trash2 } from "lucide-react";
import { useConnectionStore } from "@/stores/connection.store";
import { SchemaTree } from "@/components/schema/SchemaTree";
import { TableDetail } from "@/components/schema/TableDetail";
import { ConventionBadge } from "@/components/schema/ConventionBadge";
import { buildConnectionString } from "@/lib/connection-string";
import { authedFetch } from "@/lib/api";
import { detectConventions } from "@/lib/convention-detector";
import type { DbSchema, DbTable } from "@/types/database.types";
import type { ApiResponse } from "@/types/api.types";

export const Route = createFileRoute("/_dashboard/schema")({
  head: () => ({ meta: [{ title: "Schema — SchemaPilot" }] }),
  component: SchemaPage,
});

function SchemaPage() {
  const active = useConnectionStore((s) =>
    s.connections.find((c) => c.id === s.activeConnectionId) ?? null,
  );
  const schema = useConnectionStore((s) =>
    active ? s.schemaCache[active.id] ?? null : null,
  );
  const upsertSchema = useConnectionStore((s) => s.upsertSchema);
  const [syncing, setSyncing] = useState(false);
  const [selected, setSelected] = useState<DbTable | null>(null);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);

  const sync = async (): Promise<void> => {
    if (!active) return;
    const isSqlite = active.dbType === "sqlite";
    if (!isSqlite && !active.password) {
      toast.error("Password required. Re-enter on Connections page.");
      return;
    }
    setSyncing(true);
    try {
      const connectionString = isSqlite
        ? active.database
        : buildConnectionString({
            host: active.host,
            port: active.port,
            database: active.database,
            username: active.username,
            password: active.password,
            sslMode: active.sslMode,
          });
      const res = await authedFetch("/api/connections/schema", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connectionString,
          dbType: active.dbType ?? "postgresql",
          databaseName: active.database,
        }),
      });
      const json = (await res.json()) as ApiResponse<DbSchema>;
      if (!json.success) {
        toast.error(json.error, { description: json.details?.join("\n") });
        return;
      }
      upsertSchema(active.id, json.data);
      
      // Fetch performance and history details immediately
      const store = useConnectionStore.getState();
      void store.fetchPerformance(active.id);
      void store.fetchHistory(active.id);

      toast.success(`Synced ${json.data.tables.length} tables`);
    } catch (err) {
      toast.error("Sync failed", {
        description: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setSyncing(false);
    }
  };

  if (!active) {
    return <div className="p-8 text-sm text-[#8b949e]">Select a connection first.</div>;
  }

  const profile = schema ? detectConventions(schema) : null;

  return (
    <div className="flex h-screen">
      <div className="w-72 border-r border-white/8 bg-[#0d1117] flex flex-col">
        <div className="p-4 border-b border-white/8 flex items-center justify-between">
          <div className="min-w-0 mr-2">
            <div className="text-xs uppercase text-[#8b949e]">Database</div>
            <div className="text-sm font-medium truncate">{active.label}</div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {schema && (
              <button
                type="button"
                onClick={() => setShowConfirmDelete(true)}
                className="rounded-md bg-[#161b22] border border-white/8 hover:border-red-500/30 text-[#8b949e] hover:text-red-400 p-1 text-xs hover:bg-red-500/10 transition"
                title="Remove synced schema"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={sync}
              disabled={syncing}
              className="rounded-md bg-[#161b22] border border-white/8 px-2 py-1 text-xs flex items-center gap-1 hover:bg-[#1f2937] disabled:opacity-60"
            >
              {syncing ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
              Sync
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-auto">
          {schema ? (
            <SchemaTree schema={schema} selected={selected} onSelect={setSelected} />
          ) : (
            <div className="p-4 text-xs text-[#8b949e]">No schema yet — hit Sync.</div>
          )}
        </div>
      </div>
      <div className="flex-1 overflow-auto p-6 space-y-6">
        {profile && <ConventionBadge profile={profile} />}
        {selected ? (
          <TableDetail table={selected} allTables={schema?.tables} />
        ) : (
          <div className="text-sm text-[#8b949e]">
            {schema ? "Select a table to inspect." : "Sync the schema to begin."}
          </div>
        )}
      </div>

      {/* Custom Confirmation Dialog */}
      {showConfirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          {/* Backdrop */}
          <div 
            className="absolute inset-0 bg-black/70 backdrop-blur-sm" 
            onClick={() => setShowConfirmDelete(false)}
          />
          
          {/* Dialog Container */}
          <div className="relative w-full max-w-sm transform overflow-hidden rounded-xl border border-white/10 bg-[#161b22] p-5 text-left align-middle shadow-2xl transition-all animate-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-lg bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 shrink-0">
                <Trash2 className="h-4 w-4" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-[#e6edf3]">Remove Synced Schema?</h3>
                <p className="text-[11px] text-[#8b949e] leading-relaxed">
                  This will clear the cached schema details for <strong>{active.label}</strong>. You will need to Sync again to inspect tables.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setShowConfirmDelete(false)}
                className="rounded-lg px-3 py-1.5 text-xs text-[#8b949e] hover:text-[#e6edf3] hover:bg-white/5 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  useConnectionStore.getState().removeSchema(active.id);
                  setSelected(null);
                  setShowConfirmDelete(false);
                  toast.success("Synced schema removed");
                }}
                className="rounded-lg bg-red-600 hover:bg-red-500 text-white px-3.5 py-1.5 text-xs font-semibold shadow-md transition"
              >
                Remove Schema
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
