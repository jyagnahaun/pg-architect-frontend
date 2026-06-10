// src/routes/_dashboard.analyzer.tsx
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Play } from "lucide-react";
import { useConnectionStore } from "@/stores/connection.store";
import { buildConnectionString } from "@/lib/pg-pool";
import { MonacoEditor } from "@/components/ui/MonacoEditor";
import { ExplainPlanTree } from "@/components/analyzer/ExplainPlanTree";
import type { ApiResponse } from "@/types/api.types";

export const Route = createFileRoute("/_dashboard/analyzer")({
  head: () => ({ meta: [{ title: "Query Analyzer — DB Architect" }] }),
  component: AnalyzerPage,
});

interface ExplainData {
  plan: unknown;
}

function AnalyzerPage() {
  const active = useConnectionStore((s) =>
    s.connections.find((c) => c.id === s.activeConnectionId) ?? null,
  );
  const [sql, setSql] = useState("SELECT * FROM information_schema.tables LIMIT 10;");
  const [plan, setPlan] = useState<unknown>(null);
  const [running, setRunning] = useState(false);

  const run = async (): Promise<void> => {
    if (!active) {
      toast.error("Select a connection");
      return;
    }
    if (!active.password) {
      toast.error("Re-enter password on Connections page");
      return;
    }
    setRunning(true);
    try {
      const connectionString = buildConnectionString({
        host: active.host,
        port: active.port,
        database: active.database,
        username: active.username,
        password: active.password,
        sslMode: active.sslMode,
      });
      const res = await fetch("/api/query/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectionString, sql }),
      });
      const json = (await res.json()) as ApiResponse<ExplainData>;
      if (!json.success) {
        toast.error(json.error, { description: json.details?.join("\n") });
        return;
      }
      setPlan(json.data.plan);
    } catch (err) {
      toast.error("Explain failed", {
        description: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Query Analyzer</h1>
        <p className="text-sm text-[#8b949e] mt-1">
          Run EXPLAIN (ANALYZE, BUFFERS) inside a rolled-back transaction. Safe for DML.
        </p>
      </header>
      <MonacoEditor value={sql} onChange={setSql} language="sql" height="220px" onRun={run} />
      <div className="flex justify-end">
        <button
          type="button"
          onClick={run}
          disabled={running}
          className="btn-primary rounded-md px-4 py-2 text-sm flex items-center gap-2 disabled:opacity-60"
        >
          {running ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
          Explain
        </button>
      </div>
      {plan ? <ExplainPlanTree plan={plan} /> : null}
    </div>
  );
}
