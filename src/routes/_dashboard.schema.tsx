// src/routes/_dashboard.schema.tsx
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2, RefreshCw } from "lucide-react";
import { useConnectionStore } from "@/stores/connection.store";
import { SchemaTree } from "@/components/schema/SchemaTree";
import { TableDetail } from "@/components/schema/TableDetail";
import { ConventionBadge } from "@/components/schema/ConventionBadge";
import { buildConnectionString } from "@/lib/connection-string";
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
      const res = await fetch("/api/connections/schema", {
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
          <div className="min-w-0">
            <div className="text-xs uppercase text-[#8b949e]">Database</div>
            <div className="text-sm font-medium truncate">{active.label}</div>
          </div>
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
          <TableDetail table={selected} />
        ) : (
          <div className="text-sm text-[#8b949e]">
            {schema ? "Select a table to inspect." : "Sync the schema to begin."}
          </div>
        )}
      </div>
    </div>
  );
}
