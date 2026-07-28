// src/routes/_dashboard.architect.analysis.tsx
// Stage 2 of the Database Architect workflow — full read of the live schema.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { ArrowRight, Database, Table2 } from "lucide-react";
import { useConnectionStore } from "@/stores/connection.store";

export const Route = createFileRoute("/_dashboard/architect/analysis")({
  head: () => ({
    meta: [
      { title: "Database Analysis — Database Architect AI" },
      {
        name: "description",
        content:
          "Full read of your live schema: tables, columns, keys, indexes, views, triggers, policies, constraints and statistics.",
      },
      { property: "og:title", content: "Database Analysis — Database Architect AI" },
      {
        property: "og:description",
        content: "Inspect every table, index, policy and trigger in your connected database.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DatabaseAnalysis,
});

function DatabaseAnalysis() {
  const activeId = useConnectionStore((s) => s.activeConnectionId);
  const schemaCache = useConnectionStore((s) => s.schemaCache);
  const connections = useConnectionStore((s) => s.connections);
  const schema = activeId ? (schemaCache[activeId] ?? null) : null;
  const connection = connections.find((c) => c.id === activeId) ?? null;

  const stats = useMemo(() => {
    const tables = schema?.tables ?? [];
    return {
      tables: tables.length,
      columns: tables.reduce((n, t) => n + (t.columns?.length ?? 0), 0),
      indexes: tables.reduce((n, t) => n + (t.indexes?.length ?? 0), 0),
      foreignKeys: tables.reduce(
        (n, t) => n + (t.columns ?? []).filter((c) => c.isForeignKey).length,
        0,
      ),
      constraints: tables.reduce((n, t) => n + (t.constraints?.length ?? 0), 0),
      triggers: tables.reduce((n, t) => n + (t.triggers?.length ?? 0), 0),
      policies: tables.reduce((n, t) => n + (t.policies?.length ?? 0), 0),
      rlsTables: tables.filter((t) => t.hasRLS).length,
      views: (schema?.views?.length ?? 0) + (schema?.materializedViews?.length ?? 0),
      rows: tables.reduce((n, t) => n + (t.rowCount ?? 0), 0),
    };
  }, [schema]);

  if (!schema) {
    return (
      <div className="h-full overflow-auto">
        <div className="max-w-3xl mx-auto px-8 py-16 text-center">
          <Database className="h-6 w-6 mx-auto mb-4 text-[#3b82f6]" />
          <h1 className="page-title text-2xl mb-2">Database Analysis</h1>
          <p className="text-sm text-[#8b949e] mb-6">
            Connect a database and sync its schema — the architect then reads every table, index,
            constraint, trigger and policy before making recommendations.
          </p>
          <Link
            to="/connections"
            className="inline-flex items-center gap-1.5 text-[12px] font-medium px-3.5 py-2 rounded-lg bg-[#3b82f6] text-white hover:bg-[#2563eb] transition"
          >
            Connect a database <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto">
      <div className="max-w-7xl mx-auto px-8 py-8 space-y-6">
        <header>
          <div className="text-[10px] uppercase tracking-[0.18em] font-semibold text-[#22d3ee] mb-2">
            Workflow step 2
          </div>
          <h1 className="page-title text-2xl md:text-3xl">Database Analysis</h1>
          <p className="text-sm text-[#8b949e] mt-2">
            {connection?.label} · {schema.databaseName} · extracted{" "}
            {new Date(schema.extractedAt).toLocaleString()}
          </p>
        </header>

        <div className="grid gap-3 grid-cols-2 md:grid-cols-5">
          <Stat label="Tables" value={stats.tables} />
          <Stat label="Columns" value={stats.columns} />
          <Stat label="Indexes" value={stats.indexes} />
          <Stat label="Foreign keys" value={stats.foreignKeys} />
          <Stat label="Constraints" value={stats.constraints} />
          <Stat label="Views" value={stats.views} />
          <Stat label="Triggers" value={stats.triggers} />
          <Stat label="Policies" value={stats.policies} />
          <Stat label="RLS tables" value={stats.rlsTables} />
          <Stat label="Est. rows" value={stats.rows} />
        </div>

        <section className="rounded-2xl border border-white/[0.07] bg-white/[0.012] overflow-hidden">
          <div className="px-5 py-3 border-b border-white/[0.06] flex items-center gap-2">
            <Table2 className="h-4 w-4 text-[#22d3ee]" />
            <span className="text-[13px] font-medium text-[#e6edf3]">Tables</span>
          </div>
          <div className="divide-y divide-white/[0.04]">
            {schema.tables.map((t) => (
              <div key={`${t.schema}.${t.name}`} className="px-5 py-3">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-[13px] font-medium text-[#e6edf3] font-mono">
                    {t.schema}.{t.name}
                  </span>
                  {t.hasRLS && (
                    <span className="text-[9px] uppercase tracking-[0.12em] font-semibold text-[#22c55e]">
                      RLS
                    </span>
                  )}
                  <span className="text-[11px] text-[#6e7681] font-mono">
                    {t.columns?.length ?? 0} cols · {t.indexes?.length ?? 0} idx ·{" "}
                    {(t.columns ?? []).filter((c) => c.isForeignKey).length} fk ·{" "}
                    {t.constraints?.length ?? 0} constraints · {t.triggers?.length ?? 0} triggers ·{" "}
                    {t.policies?.length ?? 0} policies
                    {t.rowCount != null ? ` · ~${t.rowCount} rows` : ""}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {(t.columns ?? []).slice(0, 14).map((c) => (
                    <span
                      key={c.name}
                      className="text-[10.5px] font-mono px-1.5 py-0.5 rounded border border-white/[0.06] bg-white/[0.02] text-[#8b949e]"
                    >
                      {c.isPrimaryKey ? "🔑 " : c.isForeignKey ? "↗ " : ""}
                      {c.name}
                      <span className="text-[#4a5560]">:{c.dataType}</span>
                    </span>
                  ))}
                  {(t.columns?.length ?? 0) > 14 && (
                    <span className="text-[10.5px] text-[#4a5560]">
                      +{(t.columns?.length ?? 0) - 14} more
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {(schema.views?.length || schema.materializedViews?.length) && (
          <section className="rounded-2xl border border-white/[0.07] bg-white/[0.012] p-5">
            <div className="text-[13px] font-medium text-[#e6edf3] mb-2">Views</div>
            <div className="flex flex-wrap gap-1.5">
              {[...(schema.views ?? []), ...(schema.materializedViews ?? [])].map((v) => (
                <span
                  key={`${v.schema}.${v.name}`}
                  className="text-[11px] font-mono px-2 py-0.5 rounded border border-white/[0.06] bg-white/[0.02] text-[#8b949e]"
                >
                  {v.schema}.{v.name}
                  {v.isMaterialized ? " (mat)" : ""}
                </span>
              ))}
            </div>
          </section>
        )}

        <Link
          to="/architect/correlation"
          className="inline-flex items-center gap-1.5 text-[12px] font-medium px-3.5 py-2 rounded-lg bg-[#3b82f6] text-white hover:bg-[#2563eb] transition"
        >
          Continue to correlation <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-3.5">
      <div className="text-[10px] uppercase tracking-[0.14em] text-[#6e7681]">{label}</div>
      <div className="font-display text-xl font-semibold text-[#e6edf3]">{value}</div>
    </div>
  );
}
