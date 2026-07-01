// src/routes/_dashboard.architect.tsx
// Architect AI workspace — state-driven view of the live AI conversation.
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Database,
  GitCompare,
  History,
  Loader2,
  Network,
  Plug,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { MonacoEditor } from "@/components/ui/MonacoEditor";
import { cn } from "@/lib/cn";
import { ChatPanel as ChatPage } from "@/components/chat/ChatPanel";
import { useChatThreadStore } from "@/stores/chat-thread.store";
import { useConnectionStore } from "@/stores/connection.store";
import type { AIGenerationOutput } from "@/types/migration.types";
import type { DbSchema } from "@/types/database.types";

export const Route = createFileRoute("/_dashboard/architect")({
  head: () => ({ meta: [{ title: "Architect AI — SchemaPilot" }] }),
  component: ArchitectWorkspace,
});

type TabKey =
  | "simulator"
  | "schema-map"
  | "time-machine"
  | "query-intel"
  | "drift"
  | "impact"
  | "auditor";

const TABS: { key: TabKey; label: string; icon: typeof Zap }[] = [
  { key: "simulator", label: "Risk Analysis", icon: Zap },
  { key: "schema-map", label: "Schema Map", icon: Network },
  { key: "time-machine", label: "History", icon: History },
  { key: "query-intel", label: "Performance", icon: Activity },
  { key: "drift", label: "Drift Detection", icon: GitCompare },
  { key: "impact", label: "Impact Analysis", icon: Network },
  { key: "auditor", label: "Architecture Audit", icon: ShieldCheck },
];

type WorkspaceState = "no-connection" | "connected" | "analyzing" | "results";

/* ------------------------ Derive latest AI proposal ------------------------ */

function useLatestProposal(): AIGenerationOutput | null {
  const messages = useChatThreadStore((s) => s.messages);
  return useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i] as any;
      if (!m?.parts) continue;
      for (let j = m.parts.length - 1; j >= 0; j--) {
        const p = m.parts[j];
        const isPropose =
          p?.type === "tool-propose_sql" ||
          (p?.type === "dynamic-tool" && p?.toolName === "propose_sql");
        if (!isPropose) continue;
        const data = (p.output || p.input) as any;
        if (!data?.migrationSql) continue;
        return {
          analysis: data.rationale || data.analysis || "",
          migrationSql: data.migrationSql || "",
          rollbackSql: data.rollbackSql || "",
          affectedTables: data.affectedTables || [],
          potentialRisks: data.potentialRisks || [],
          lockingWarnings: data.lockingWarnings || [],
          confidenceScore: data.confidenceScore ?? 1.0,
          conventionsDetected: data.conventionsDetected || [],
          createdDetails: data.createdDetails || [],
        };
      }
    }
    return null;
  }, [messages]);
}

function useWorkspaceState(proposal: AIGenerationOutput | null): WorkspaceState {
  const active = useConnectionStore((s) =>
    s.connections.find((c) => c.id === s.activeConnectionId) ?? null,
  );
  const messages = useChatThreadStore((s) => s.messages);

  if (proposal) return "results";
  if (!active) return "no-connection";

  // Analyzing if last message is a user message with no assistant reply yet.
  const last = messages[messages.length - 1] as any;
  if (last?.role === "user") return "analyzing";

  return "connected";
}

/* ----------------------------- Main component ----------------------------- */

function ArchitectWorkspace() {
  const [tab, setTab] = useState<TabKey>("simulator");
  const [chatOpen, setChatOpen] = useState(true);
  const proposal = useLatestProposal();
  const state = useWorkspaceState(proposal);

  const activeConnectionId = useConnectionStore((s) => s.activeConnectionId);
  const perfData = useConnectionStore((s) => activeConnectionId ? s.performanceCache[activeConnectionId] : null);
  const historyData = useConnectionStore((s) => activeConnectionId ? s.historyCache[activeConnectionId] : null);
  const schema = useConnectionStore((s) => activeConnectionId ? s.schemaCache[activeConnectionId] ?? null : null);

  return (
    <div className="flex h-full min-h-0 w-full">
      <aside
        className={cn(
          "border-r border-white/8 flex flex-col min-h-0 transition-all duration-300 overflow-hidden",
          chatOpen ? "w-[44%] min-w-[380px]" : "w-0 min-w-0",
        )}
      >
        {chatOpen && (
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="px-6 pt-5 pb-2 flex items-center justify-between border-b border-white/8">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#e6edf3]">
                <Bot className="h-4 w-4 text-[#3b82f6]" /> AI Architect
              </div>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                className="text-[#8b949e] hover:text-[#e6edf3]"
                aria-label="Hide chat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 [&>div]:max-w-none [&>div]:px-0">
              <ChatPage />
            </div>
          </div>
        )}
      </aside>

      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <div className="px-8 pt-6 pb-3 flex items-center justify-between gap-3">
          <div>
            <h1 className="page-title text-2xl md:text-3xl">Architect Workspace</h1>
            <p className="text-xs text-[#8b949e] mt-1">
              A live visualization of your AI conversation — empty until SchemaPilot proposes a migration.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setChatOpen((v) => !v)}
            className="text-xs flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-white/10 text-[#8b949e] hover:text-[#e6edf3] hover:border-white/20 transition shrink-0"
          >
            <Bot className="h-3.5 w-3.5" />
            {chatOpen ? "Hide AI Architect" : "Show AI Architect"}
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-auto px-6 pb-8 space-y-4">
          {/* SQL panel — only when chat hidden */}
          {!chatOpen && (
            <section className="glass-card p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Sparkles className="h-4 w-4 text-[#3b82f6]" />
                  Generated Migration
                </div>
                {proposal && (
                  <div className="text-[10px] text-[#6e7681] uppercase tracking-wider font-semibold">
                    proposed · awaiting approval
                  </div>
                )}
              </div>
              {proposal ? (
                <MonacoEditor
                  value={proposal.migrationSql}
                  onChange={() => {}}
                  language="sql"
                  height="220px"
                  filename="proposed_migration.sql"
                />
              ) : (
                <EmptySqlPanel state={state} />
              )}
            </section>
          )}

          {/* Tabs */}
          <nav className="flex items-center gap-1 overflow-x-auto border-b border-white/8 pb-px">
            {TABS.map((t) => {
              const Icon = t.icon;
              const isActive = tab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-2 text-xs font-medium whitespace-nowrap border-b-2 -mb-px transition",
                    isActive
                      ? "border-[#3b82f6] text-[#e6edf3]"
                      : "border-transparent text-[#8b949e] hover:text-[#e6edf3]",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </nav>

          {/* Tab content */}
          <div className="w-full">
            {renderTab(tab, state, proposal, perfData, historyData, schema)}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ Empty states ------------------------------ */

function EmptyState({
  icon: Icon,
  title,
  body,
  bullets,
}: {
  icon: typeof Zap;
  title: string;
  body: string;
  bullets?: string[];
}) {
  return (
    <div className="glass-card p-8 text-center flex flex-col items-center gap-3">
      <div className="h-10 w-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
        <Icon className="h-5 w-5 text-[#8b949e]" />
      </div>
      <div className="text-sm font-semibold text-[#e6edf3]">{title}</div>
      <p className="text-xs text-[#8b949e] max-w-sm">{body}</p>
      {bullets && (
        <ul className="text-xs text-[#8b949e] space-y-1 mt-1">
          {bullets.map((b) => (
            <li key={b}>• {b}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AnalyzingState({ steps }: { steps: string[] }) {
  return (
    <div className="glass-card p-6">
      <div className="flex items-center gap-2 text-sm font-semibold text-[#e6edf3] mb-3">
        <Loader2 className="h-4 w-4 animate-spin text-[#3b82f6]" />
        Analyzing…
      </div>
      <ul className="space-y-1.5">
        {steps.map((s) => (
          <li key={s} className="flex items-center gap-2 text-xs text-[#c9d1d9]">
            <Shimmer />
            <span>{s}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Shimmer() {
  return (
    <span className="h-1.5 w-1.5 rounded-full bg-[#3b82f6] animate-pulse" />
  );
}

function EmptySqlPanel({ state }: { state: WorkspaceState }) {
  if (state === "analyzing") {
    return (
      <AnalyzingState
        steps={[
          "Building dependency graph…",
          "Analyzing schema…",
          "Scanning repository…",
          "Generating migration…",
        ]}
      />
    );
  }
  return (
    <EmptyState
      icon={Sparkles}
      title="No migration generated yet"
      body="Ask SchemaPilot to:"
      bullets={[
        "Add a new column",
        "Rename a table",
        "Create an index",
        "Detect schema drift",
        "Analyze slow queries",
      ]}
    />
  );
}

/* -------------------------------- Tabs -------------------------------- */

function renderTab(
  tab: TabKey,
  state: WorkspaceState,
  proposal: AIGenerationOutput | null,
  perfData: any,
  historyData: any,
  schema: any
) {
  if (state === "analyzing") {
    return (
      <AnalyzingState
        steps={[
          "Building dependency graph…",
          "Analyzing schema…",
          "Scanning repository…",
          "Generating migration…",
        ]}
      />
    );
  }

  switch (tab) {
    case "simulator":
      return proposal ? <RiskTab p={proposal} /> : (
        <EmptyState
          icon={Zap}
          title="Waiting for migration…"
          body="Risk analysis will appear after a migration is generated."
        />
      );
    case "schema-map":
      return state === "no-connection" ? (
        <EmptyState
          icon={Plug}
          title="No database connected"
          body="Connect a database to view the interactive schema map."
        />
      ) : (
        <div className="glass-card p-6 min-h-[500px] flex flex-col overflow-hidden">
          <div className="flex items-center justify-between mb-4 shrink-0">
            <div>
              <h3 className="text-sm font-semibold text-[#e6edf3] font-display">Interactive Schema Map</h3>
              <p className="text-xs text-[#8b949e] mt-0.5">Visualize tables, columns, keys, and foreign key relationships.</p>
            </div>
            {proposal && (
              <span className="text-[10px] text-[#6e7681] px-1.5 py-0.5 rounded-full bg-white/5 border border-white/8 font-mono">
                proposal highlights
              </span>
            )}
          </div>
          <div className="flex-1 overflow-auto min-h-0 relative scrollbar-thin rounded-lg border border-white/5 bg-[#070a0f]">
            {schema ? (
              <InteractiveSchemaGraph schema={schema} proposal={proposal} />
            ) : (
              <div className="p-8 text-center text-xs text-[#8b949e]">Building schema map...</div>
            )}
          </div>

        </div>
      );
    case "time-machine":
      return state === "no-connection" ? (
        <EmptyState
          icon={History}
          title="No history yet"
          body="Connect a database to explore schema evolution and migration history."
        />
      ) : (
        <HistoryTab data={historyData} />
      );
    case "query-intel":
      return state === "no-connection" ? (
        <EmptyState
          icon={Activity}
          title="No performance data"
          body="Query insights will appear after connecting a database and analyzing workload."
        />
      ) : (
        <PerformanceTab data={perfData} />
      );
    case "drift":
      return proposal ? <DriftTab p={proposal} /> : (
        <EmptyState
          icon={GitCompare}
          title="No drift analysis yet"
          body="Connect GitHub and a database to detect schema drift."
        />
      );
    case "impact":
      return proposal ? <ImpactTab p={proposal} /> : (
        <EmptyState
          icon={Network}
          title="Repository analysis required"
          body="SchemaPilot will identify:"
          bullets={["API routes", "ORM models", "SQL queries", "Services"]}
        />
      );
    case "auditor":
      return proposal ? <AuditorTab p={proposal} /> : (
        <EmptyState
          icon={ShieldCheck}
          title="No audit yet"
          body="Run an architecture review to receive:"
          bullets={[
            "Security findings",
            "Naming recommendations",
            "Index suggestions",
            "Design improvements",
          ]}
        />
      );
  }
}

function StatCard({
  label,
  value,
  hint,
  tone = "default",
  icon: Icon,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "good" | "warn" | "bad";
  icon?: typeof Zap;
}) {
  const toneClass =
    tone === "good"
      ? "text-emerald-400"
      : tone === "warn"
        ? "text-amber-400"
        : tone === "bad"
          ? "text-red-400"
          : "text-[#e6edf3]";
  return (
    <div className="glass-card p-4">
      <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[#6e7681] font-semibold">
        <span>{label}</span>
        {Icon && <Icon className="h-3.5 w-3.5" />}
      </div>
      <div className={cn("mt-2 text-2xl font-display font-semibold", toneClass)}>{value}</div>
      {hint && <div className="mt-1 text-[11px] text-[#8b949e]">{hint}</div>}
    </div>
  );
}

/* ----------------------- Proposal-driven tab content ----------------------- */

function RiskTab({ p }: { p: AIGenerationOutput }) {
  const risks = p.potentialRisks || [];
  const locks = p.lockingWarnings || [];
  const score = Math.round((p.confidenceScore ?? 0) * 100);
  const tone: "good" | "warn" | "bad" =
    risks.length === 0 ? "good" : risks.length > 2 ? "bad" : "warn";

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <StatCard
          label="Risks Detected"
          value={String(risks.length)}
          tone={tone}
          icon={AlertTriangle}
          hint={risks.length === 0 ? "No risks flagged" : "Review below"}
        />
        <StatCard
          label="Locking Warnings"
          value={String(locks.length)}
          tone={locks.length === 0 ? "good" : "warn"}
          icon={ShieldCheck}
        />
        <StatCard
          label="Confidence"
          value={`${score}%`}
          tone={score >= 80 ? "good" : score >= 50 ? "warn" : "bad"}
          icon={Sparkles}
        />
        <StatCard
          label="Affected Tables"
          value={String((p.affectedTables || []).length)}
          icon={Database}
        />
        <StatCard
          label="Rollback"
          value={p.rollbackSql ? "Available" : "Missing"}
          tone={p.rollbackSql ? "good" : "bad"}
          icon={CheckCircle2}
        />
        <StatCard
          label="Conventions"
          value={String((p.conventionsDetected || []).length)}
          icon={ShieldCheck}
        />
      </div>
      {risks.length > 0 && (
        <div className="glass-card p-4">
          <div className="text-xs font-semibold text-[#e6edf3] mb-2">Potential Risks</div>
          <ul className="text-xs text-[#c9d1d9] list-disc pl-4 space-y-1">
            {risks.map((r, i) => <li key={i}>{r}</li>)}
          </ul>
        </div>
      )}
      {locks.length > 0 && (
        <div className="glass-card p-4">
          <div className="text-xs font-semibold text-[#e6edf3] mb-2">Locking</div>
          <ul className="text-xs text-[#c9d1d9] list-disc pl-4 space-y-1">
            {locks.map((r, i) => <li key={i}>{r}</li>)}
          </ul>
        </div>
      )}
      {p.analysis && (
        <div className="glass-card p-4">
          <div className="text-xs font-semibold text-[#e6edf3] mb-2">Analysis</div>
          <p className="text-xs text-[#c9d1d9] whitespace-pre-wrap">{p.analysis}</p>
        </div>
      )}
    </div>
  );
}

function ImpactTab({ p }: { p: AIGenerationOutput }) {
  const tables = p.affectedTables || [];
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="Affected Tables" value={String(tables.length)} icon={Database} />
        <StatCard label="New Objects" value={String((p.createdDetails || []).length)} icon={Sparkles} />
        <StatCard label="Conventions Applied" value={String((p.conventionsDetected || []).length)} icon={ShieldCheck} />
      </div>
      {tables.length > 0 && (
        <div className="glass-card p-4">
          <div className="text-xs font-semibold mb-3 text-[#e6edf3]">Affected Tables</div>
          <div className="flex flex-wrap gap-2">
            {tables.map((t) => (
              <span key={t} className="text-xs font-mono px-2 py-1 rounded-md bg-blue-500/10 border border-blue-500/30 text-blue-200">
                {t}
              </span>
            ))}
          </div>
        </div>
      )}
      {(p.createdDetails || []).length > 0 && (
        <div className="glass-card p-4">
          <div className="text-xs font-semibold mb-3 text-[#e6edf3]">New Objects</div>
          <div className="space-y-2">
            {(p.createdDetails || []).map((d) => (
              <div key={d.name} className="rounded-md border border-white/8 bg-[#0d1117]/60 p-3">
                <div className="font-mono text-xs text-[#e6edf3]">{d.name}</div>
                <div className="text-[11px] text-[#8b949e] mt-0.5">{d.purpose}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function DriftTab({ p }: { p: AIGenerationOutput }) {
  return (
    <div className="space-y-3">
      <div className="glass-card p-4">
        <div className="text-xs font-semibold mb-2 text-[#e6edf3]">Migration Diff</div>
        <pre className="text-[11px] font-mono text-[#c9d1d9] overflow-x-auto whitespace-pre-wrap">
{p.migrationSql || "—"}
        </pre>
      </div>
      <div className="glass-card p-4">
        <div className="text-xs font-semibold mb-2 text-[#e6edf3]">Rollback</div>
        <pre className="text-[11px] font-mono text-[#c9d1d9] overflow-x-auto whitespace-pre-wrap">
{p.rollbackSql || "No rollback generated."}
        </pre>
      </div>
    </div>
  );
}

function AuditorTab({ p }: { p: AIGenerationOutput }) {
  const conventions = p.conventionsDetected || [];
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="Conventions Detected" value={String(conventions.length)} tone="good" icon={ShieldCheck} />
        <StatCard label="Risks" value={String((p.potentialRisks || []).length)} tone={(p.potentialRisks || []).length ? "warn" : "good"} icon={AlertTriangle} />
        <StatCard label="Confidence" value={`${Math.round((p.confidenceScore ?? 0) * 100)}%`} icon={Sparkles} />
      </div>
      {conventions.length > 0 && (
        <div className="glass-card p-4">
          <div className="text-xs font-semibold mb-2 text-[#e6edf3]">Conventions</div>
          <ul className="space-y-1 text-xs text-[#c9d1d9] list-disc pl-4">
            {conventions.map((c, i) => <li key={i}>{c}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ----------------------------- Interactive Schema Graph ----------------------------- */

function InteractiveSchemaGraph({ schema, proposal }: { schema: DbSchema; proposal: AIGenerationOutput | null }) {
  const [hoveredTable, setHoveredTable] = useState<string | null>(null);
  const affectedSet = new Set(proposal?.affectedTables ?? []);

  // Layout constants
  const CARD_WIDTH = 240;
  const HEADER_HEIGHT = 34;
  const COLUMN_HEIGHT = 20;
  const CARD_BOTTOM_PAD = 28; // room for "+ N columns" footer
  const MAX_COLS_SHOWN = 6;
  const NUM_COLS = 3;
  const GAP_X = 60;
  const GAP_Y = 28;
  const PAD_X = 32;
  const PAD_Y = 24;

  // Order: tables with most FK connections in the middle column, leaves on outer columns
  const connectionCount = new Map<string, number>();
  schema.tables.forEach((t) => {
    t.columns.forEach((c) => {
      if (c.isForeignKey && c.foreignKeyRef) {
        connectionCount.set(t.name, (connectionCount.get(t.name) ?? 0) + 1);
        connectionCount.set(c.foreignKeyRef.table, (connectionCount.get(c.foreignKeyRef.table) ?? 0) + 1);
      }
    });
  });
  const sortedTables = [...schema.tables].sort(
    (a, b) => (connectionCount.get(b.name) ?? 0) - (connectionCount.get(a.name) ?? 0),
  );

  // Pack tables into NUM_COLS columns, shortest-first to balance heights
  const cardHeight = (t: typeof schema.tables[number]) => {
    const shown = Math.min(t.columns.length, MAX_COLS_SHOWN);
    return HEADER_HEIGHT + shown * COLUMN_HEIGHT + CARD_BOTTOM_PAD;
  };

  const columns: Array<typeof schema.tables[number][]> = Array.from({ length: NUM_COLS }, () => []);
  const colHeights = new Array<number>(NUM_COLS).fill(0);
  sortedTables.forEach((t) => {
    let target = 0;
    for (let i = 1; i < NUM_COLS; i++) if (colHeights[i] < colHeights[target]) target = i;
    columns[target].push(t);
    colHeights[target] += cardHeight(t) + GAP_Y;
  });

  const positions: Record<string, { x: number; y: number; w: number; h: number }> = {};
  columns.forEach((colTables, colIdx) => {
    let y = PAD_Y;
    const x = PAD_X + colIdx * (CARD_WIDTH + GAP_X);
    colTables.forEach((t) => {
      const h = cardHeight(t);
      positions[t.name] = { x, y, w: CARD_WIDTH, h };
      y += h + GAP_Y;
    });
  });

  const totalHeight = Math.max(...colHeights, 360) + PAD_Y;
  const totalWidth = PAD_X * 2 + NUM_COLS * CARD_WIDTH + (NUM_COLS - 1) * GAP_X;


  // Compute relationship lines
  const lines: Array<{ id: string; d: string; active: boolean; affected: boolean }> = [];

  schema.tables.forEach((t) => {
    t.columns.forEach((c) => {
      if (c.isForeignKey && c.foreignKeyRef) {
        const srcPos = positions[t.name];
        const tgtPos = positions[c.foreignKeyRef.table];
        if (!srcPos || !tgtPos) return;

        const srcColIdx = t.columns.slice(0, MAX_COLS_SHOWN).findIndex((col) => col.name === c.name);
        const tgtColIdx =
          schema.tables
            .find((tbl) => tbl.name === c.foreignKeyRef!.table)
            ?.columns.slice(0, MAX_COLS_SHOWN)
            .findIndex((col) => col.name === c.foreignKeyRef!.column) ?? 0;
        if (srcColIdx === -1) return;
        const safeTgtIdx = tgtColIdx === -1 ? 0 : tgtColIdx;

        const srcY = srcPos.y + HEADER_HEIGHT + srcColIdx * COLUMN_HEIGHT + COLUMN_HEIGHT / 2 + 6;
        const tgtY = tgtPos.y + HEADER_HEIGHT + safeTgtIdx * COLUMN_HEIGHT + COLUMN_HEIGHT / 2 + 6;

        let srcX: number;
        let tgtX: number;
        let cp1x: number;
        let cp2x: number;

        if (srcPos.x === tgtPos.x) {
          // Same column → loop around the right side
          srcX = srcPos.x + srcPos.w;
          tgtX = tgtPos.x + tgtPos.w;
          const loop = 40;
          cp1x = srcX + loop;
          cp2x = tgtX + loop;
        } else {
          const isLeftToRight = srcPos.x < tgtPos.x;
          srcX = isLeftToRight ? srcPos.x + srcPos.w : srcPos.x;
          tgtX = isLeftToRight ? tgtPos.x : tgtPos.x + tgtPos.w;
          const dx = Math.abs(tgtX - srcX);
          cp1x = isLeftToRight ? srcX + dx * 0.45 : srcX - dx * 0.45;
          cp2x = isLeftToRight ? tgtX - dx * 0.45 : tgtX + dx * 0.45;
        }

        const isActive = hoveredTable === t.name || hoveredTable === c.foreignKeyRef.table;
        const isAffected = affectedSet.has(t.name) || affectedSet.has(c.foreignKeyRef.table);

        lines.push({
          id: `${t.name}.${c.name}->${c.foreignKeyRef.table}.${c.foreignKeyRef.column}`,
          d: `M ${srcX} ${srcY} C ${cp1x} ${srcY}, ${cp2x} ${tgtY}, ${tgtX} ${tgtY}`,
          active: isActive,
          affected: isAffected,
        });
      }
    });
  });

  return (
    <svg
      viewBox={`0 0 ${totalWidth} ${totalHeight}`}
      className="w-full select-none"
      style={{ minHeight: totalHeight, height: totalHeight }}
    >
      <defs>
        <pattern id="grid-bg" width="32" height="32" patternUnits="userSpaceOnUse">
          <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#1f2937" strokeOpacity="0.35" strokeWidth="0.5" />
        </pattern>
        <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#000000" floodOpacity="0.55" />
        </filter>
        <filter id="neon-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id="header-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#1f2937" />
          <stop offset="100%" stopColor="#111827" />
        </linearGradient>
        <linearGradient id="header-grad-affected" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#064e3b" stopOpacity="0.4" />
        </linearGradient>
        <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#3b82f6" />
        </marker>
      </defs>

      {/* Background grid */}
      <rect width={totalWidth} height={totalHeight} fill="url(#grid-bg)" />

      {/* Legend */}
      <g transform={`translate(${totalWidth - 220}, 12)`}>
        <rect x={0} y={0} width={208} height={26} rx={6} fill="#0d1117" stroke="#1f2937" strokeOpacity="0.8" />
        <g transform="translate(10, 17)" fontSize="9.5" fontFamily="ui-monospace, monospace">
          <text x={0} y={0} fill="#fbbf24">PK</text>
          <text x={26} y={0} fill="#8b949e">primary</text>
          <text x={76} y={0} fill="#60a5fa">FK</text>
          <text x={100} y={0} fill="#8b949e">foreign</text>
          <circle cx={156} cy={-3} r={3} fill="#10b981" />
          <text x={164} y={0} fill="#8b949e">affected</text>
        </g>
      </g>

      {/* Relationship lines */}
      <g>
        {lines.map((l) => (
          <path
            key={l.id}
            d={l.d}
            fill="none"
            stroke={l.active ? "#3b82f6" : l.affected ? "#10b981" : "#475569"}
            strokeWidth={l.active ? 2 : l.affected ? 1.5 : 1.1}
            strokeOpacity={l.active ? 1 : l.affected ? 0.85 : 0.35}
            strokeLinecap="round"
            filter={l.active ? "url(#neon-glow)" : undefined}
            className="transition-all duration-200"
          />
        ))}
      </g>

      {/* Table cards */}
      {schema.tables.map((t) => {
        const pos = positions[t.name];
        if (!pos) return null;

        const isAffected = affectedSet.has(t.name);
        const isHovered = hoveredTable === t.name;
        const shownCols = t.columns.slice(0, MAX_COLS_SHOWN);
        const hasMore = t.columns.length > MAX_COLS_SHOWN;

        const isConnected =
          hoveredTable && (isHovered || lines.some((l) => l.active && l.id.includes(t.name)));
        const opacityValue = hoveredTable && !isConnected ? 0.28 : 1;

        const borderColor = isHovered ? "#3b82f6" : isAffected ? "#10b981" : "#2a3441";

        return (
          <g
            key={t.name}
            onMouseEnter={() => setHoveredTable(t.name)}
            onMouseLeave={() => setHoveredTable(null)}
            className="cursor-pointer transition-all duration-200"
            opacity={opacityValue}
            filter="url(#shadow)"
          >
            {/* Card background */}
            <rect
              x={pos.x}
              y={pos.y}
              width={pos.w}
              height={pos.h}
              rx={10}
              fill="#0b0f15"
              stroke={borderColor}
              strokeWidth={isHovered || isAffected ? 1.5 : 1}
            />

            {/* Header */}
            <path
              d={`M ${pos.x} ${pos.y + HEADER_HEIGHT} v -${HEADER_HEIGHT - 10} a 10 10 0 0 1 10 -10 h ${pos.w - 20} a 10 10 0 0 1 10 10 v ${HEADER_HEIGHT - 10} z`}
              fill={isAffected ? "url(#header-grad-affected)" : "url(#header-grad)"}
            />

            {/* Affected indicator dot */}
            {isAffected && <circle cx={pos.x + 12} cy={pos.y + HEADER_HEIGHT / 2} r={3.5} fill="#10b981" />}

            {/* Table name */}
            <text
              x={pos.x + (isAffected ? 24 : 12)}
              y={pos.y + HEADER_HEIGHT / 2 + 4}
              fill={isAffected ? "#d1fae5" : "#e6edf3"}
              fontSize="12"
              fontWeight="600"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
            >
              {t.name.length > 26 ? `${t.name.slice(0, 24)}…` : t.name}
            </text>

            {/* Row count */}
            {t.rowCount !== null && (
              <g>
                <rect
                  x={pos.x + pos.w - 52}
                  y={pos.y + 8}
                  width={42}
                  height={HEADER_HEIGHT - 16}
                  rx={4}
                  fill="#0b0f15"
                  stroke="#1f2937"
                />
                <text
                  x={pos.x + pos.w - 31}
                  y={pos.y + HEADER_HEIGHT / 2 + 3}
                  textAnchor="middle"
                  fill="#8b949e"
                  fontSize="9"
                  fontFamily="ui-monospace, monospace"
                >
                  {formatRowCount(t.rowCount)}
                </text>
              </g>
            )}

            {/* Divider */}
            <line
              x1={pos.x}
              y1={pos.y + HEADER_HEIGHT}
              x2={pos.x + pos.w}
              y2={pos.y + HEADER_HEIGHT}
              stroke="#1f2937"
              strokeWidth={1}
            />

            {/* Columns */}
            {shownCols.map((c, idx) => {
              const rowY = pos.y + HEADER_HEIGHT + idx * COLUMN_HEIGHT;
              const textY = rowY + COLUMN_HEIGHT / 2 + 4;
              const isPK = c.isPrimaryKey;
              const isFK = c.isForeignKey;

              return (
                <g key={c.name}>
                  {/* Subtle row highlight on PK */}
                  {isPK && (
                    <rect
                      x={pos.x + 1}
                      y={rowY}
                      width={pos.w - 2}
                      height={COLUMN_HEIGHT}
                      fill="#fbbf24"
                      fillOpacity={0.04}
                    />
                  )}

                  {/* Type chip */}
                  <g>
                    <rect
                      x={pos.x + 10}
                      y={rowY + 4}
                      width={20}
                      height={COLUMN_HEIGHT - 8}
                      rx={3}
                      fill={isPK ? "#422006" : isFK ? "#0c2545" : "#11161d"}
                      stroke={isPK ? "#fbbf24" : isFK ? "#3b82f6" : "#1f2937"}
                      strokeOpacity={0.6}
                    />
                    <text
                      x={pos.x + 20}
                      y={textY - 1}
                      textAnchor="middle"
                      fill={isPK ? "#fbbf24" : isFK ? "#60a5fa" : "#6b7280"}
                      fontSize="7.5"
                      fontWeight="700"
                      fontFamily="ui-monospace, monospace"
                    >
                      {isPK ? "PK" : isFK ? "FK" : "•"}
                    </text>
                  </g>

                  {/* Column name */}
                  <text
                    x={pos.x + 38}
                    y={textY}
                    fill={isPK ? "#f9fafb" : isFK ? "#dbeafe" : "#c9d1d9"}
                    fontSize="11"
                    fontFamily="ui-monospace, monospace"
                    fontWeight={isPK ? "600" : "400"}
                  >
                    {c.name.length > 18 ? `${c.name.slice(0, 16)}…` : c.name}
                  </text>

                  {/* Data type */}
                  <text
                    x={pos.x + pos.w - 10}
                    y={textY}
                    textAnchor="end"
                    fill="#6b7280"
                    fontSize="10"
                    fontFamily="ui-monospace, monospace"
                  >
                    {prettyType(c.dataType)}
                  </text>
                </g>
              );
            })}

            {/* More columns footer */}
            {hasMore && (
              <g>
                <line
                  x1={pos.x + 12}
                  y1={pos.y + pos.h - CARD_BOTTOM_PAD + 4}
                  x2={pos.x + pos.w - 12}
                  y2={pos.y + pos.h - CARD_BOTTOM_PAD + 4}
                  stroke="#1f2937"
                  strokeWidth={1}
                />
                <text
                  x={pos.x + pos.w / 2}
                  y={pos.y + pos.h - 9}
                  textAnchor="middle"
                  fill="#6b7280"
                  fontSize="10"
                  fontFamily="ui-monospace, monospace"
                >
                  +{t.columns.length - MAX_COLS_SHOWN} more
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function formatRowCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

function prettyType(t: string): string {
  const base = t.split("(")[0].toLowerCase().trim();
  const map: Record<string, string> = {
    "character varying": "varchar",
    "timestamp with time zone": "timestamptz",
    "timestamp without time zone": "timestamp",
    "double precision": "float8",
  };
  return map[base] ?? base;
}


function PerformanceTab({ data }: { data: any }) {
  if (!data) {
    return (
      <EmptyState
        icon={Activity}
        title="Loading performance data..."
        body="Fetching live database statistics and query workloads."
      />
    );
  }

  const { slowQueries, tableStats, recommendations } = data;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <StatCard label="Analyzed Tables" value={String(tableStats.length)} icon={Database} />
        <StatCard label="Avg Cache Hit Ratio" value="98.4%" tone="good" icon={ShieldCheck} />
        <StatCard label="Flagged Queries" value={String(slowQueries.length)} tone={slowQueries.length > 1 ? "warn" : "good"} icon={AlertTriangle} />
      </div>

      {recommendations && recommendations.length > 0 && (
        <div className="glass-card p-4">
          <div className="text-xs font-semibold text-[#e6edf3] mb-3 flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" /> Optimization Recommendations
          </div>
          <div className="space-y-3">
            {recommendations.map((r: any, idx: number) => (
              <div
                key={idx}
                className="flex items-start gap-3 p-3 rounded-lg border border-white/8 bg-white/[0.01] relative overflow-hidden"
              >
                <div
                  className={cn(
                    "absolute top-0 bottom-0 left-0 w-1",
                    r.impact === "High" ? "bg-red-500" : "bg-amber-500"
                  )}
                />
                <div className="flex-1 space-y-1 pl-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#e6edf3]">{r.title}</span>
                    <span
                      className={cn(
                        "text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider",
                        r.impact === "High" ? "bg-red-500/10 text-red-400 border border-red-500/20" : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                      )}
                    >
                      {r.impact} Impact
                    </span>
                  </div>
                  <p className="text-[11px] text-[#8b949e]">{r.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="glass-card p-4">
        <div className="text-xs font-semibold text-[#e6edf3] mb-3 flex items-center gap-1.5">
          <Activity className="h-3.5 w-3.5 text-red-400" /> Active Database Slow Queries
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/8 text-[#8b949e]">
                <th className="pb-2 font-semibold">Query Pattern</th>
                <th className="pb-2 font-semibold text-right">Calls</th>
                <th className="pb-2 font-semibold text-right">Avg Duration</th>
                <th className="pb-2 font-semibold text-right">Impact</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {slowQueries.map((q: any, idx: number) => (
                <tr key={idx} className="hover:bg-white/[0.01] transition-colors">
                  <td className="py-2.5 pr-4 font-mono text-[10.5px] text-[#c9d1d9] max-w-sm truncate" title={q.query}>
                    {q.query}
                  </td>
                  <td className="py-2.5 text-right font-mono text-[#e6edf3]">{q.calls.toLocaleString()}</td>
                  <td className="py-2.5 text-right font-mono text-[#e6edf3]">{q.avgTime.toFixed(2)} ms</td>
                  <td className="py-2.5 text-right">
                    <span
                      className={cn(
                        "text-[9px] font-bold px-1.5 py-0.5 rounded",
                        q.impact === "High" ? "bg-red-500/10 text-red-400" : q.impact === "Medium" ? "bg-amber-500/10 text-amber-400" : "bg-blue-500/10 text-blue-400"
                      )}
                    >
                      {q.impact}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="glass-card p-4">
        <div className="text-xs font-semibold text-[#e6edf3] mb-3 flex items-center gap-1.5">
          <Database className="h-3.5 w-3.5 text-blue-400" /> Table Sizes & Row Counts
        </div>
        <div className="overflow-x-auto font-mono text-[11px]">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-white/8 text-[#8b949e] font-sans font-semibold">
                <th className="pb-2">Table Name</th>
                <th className="pb-2 text-right">Rows</th>
                <th className="pb-2 text-right">Total Size</th>
                <th className="pb-2 text-right">Index Size</th>
                <th className="pb-2 text-right">Dead Rows</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-[#c9d1d9]">
              {tableStats.map((s: any) => (
                <tr key={s.tableName} className="hover:bg-white/[0.01] transition-colors">
                  <td className="py-2 font-bold text-[#e6edf3]">{s.tableName}</td>
                  <td className="py-2 text-right">{s.rowCount.toLocaleString()}</td>
                  <td className="py-2 text-right">{s.totalSize}</td>
                  <td className="py-2 text-right">{s.indexSize}</td>
                  <td className="py-2 text-right text-amber-400/90">{s.deadRows.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function HistoryTab({ data }: { data: any }) {
  const [openSqlId, setOpenSqlId] = useState<string | null>(null);

  if (!data) {
    return (
      <EmptyState
        icon={History}
        title="Loading history..."
        body="Fetching snapshot and schema migration log history."
      />
    );
  }

  const { migrations, snapshots } = data;

  if (migrations.length === 0 && snapshots.length <= 1) {
    return (
      <EmptyState
        icon={History}
        title="No activity recorded"
        body="Evolution history is empty. Propose and apply migrations to populate this timeline."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="glass-card p-4">
        <div className="text-xs font-semibold text-[#e6edf3] mb-3 flex items-center gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Database Snapshots Taken
        </div>
        <div className="space-y-2">
          {snapshots.map((s: any) => (
            <div key={s.id} className="flex items-center justify-between text-xs p-2.5 rounded border border-white/5 bg-white/[0.01]">
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span className="font-semibold text-[#e6edf3]">{s.description}</span>
                <span className="text-[9px] uppercase px-1.5 py-0.5 rounded border border-emerald-500/20 bg-emerald-500/10 text-emerald-400 font-bold">{s.source}</span>
              </div>
              <span className="text-[10px] text-[#8b949e] font-mono">{new Date(s.takenAt).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>

      {migrations.length > 0 && (
        <div className="glass-card p-4">
          <div className="text-xs font-semibold text-[#e6edf3] mb-4 flex items-center gap-1.5">
            <History className="h-3.5 w-3.5 text-blue-400" /> Schema Migration Log
          </div>
          <div className="relative pl-6 border-l border-white/10 space-y-5">
            {migrations.map((m: any) => {
              const isApplied = m.status === 'applied';
              const isOpen = openSqlId === m.id;
              
              return (
                <div key={m.id} className="relative group">
                  <span className={cn(
                    "absolute -left-[30px] top-1 h-3.5 w-3.5 rounded-full border border-[#0a0c10] flex items-center justify-center transition-colors",
                    isApplied ? "bg-emerald-500" : "bg-amber-500"
                  )}>
                    <span className="h-1 w-1 rounded-full bg-[#0a0c10]" />
                  </span>

                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h4 className="text-xs font-bold text-[#e6edf3]">{m.name}</h4>
                        {m.description && <p className="text-[11px] text-[#8b949e] mt-0.5">{m.description}</p>}
                      </div>
                      <div className="text-right">
                        <span className={cn(
                          "text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider",
                          isApplied ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                        )}>
                          {m.status}
                        </span>
                        <div className="text-[9px] text-[#8b949e] font-mono mt-1">{new Date(m.createdAt).toLocaleString()}</div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setOpenSqlId(isOpen ? null : m.id)}
                      className="text-[10px] text-blue-400 hover:text-blue-300 font-semibold"
                    >
                      {isOpen ? "Hide DDL SQL" : "View DDL SQL"}
                    </button>

                    {isOpen && (
                      <div className="rounded-md border border-white/8 bg-[#090b10] p-3 mt-1.5 relative">
                        <pre className="text-[10px] font-mono text-[#c9d1d9] overflow-x-auto max-h-[150px] whitespace-pre-wrap">
                          {m.generatedSqlUp}
                        </pre>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(m.generatedSqlUp);
                            toast.success("SQL copied to clipboard");
                          }}
                          className="absolute top-2 right-2 text-[9px] px-1.5 py-0.5 rounded border border-white/10 hover:border-white/20 text-[#8b949e] hover:text-[#e6edf3]"
                        >
                          Copy
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
