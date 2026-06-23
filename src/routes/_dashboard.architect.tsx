// src/routes/_dashboard.architect.tsx
// Architect AI workspace — state-driven view of the live AI conversation.
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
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
import { ChatPage } from "./_dashboard.chat";
import { useChatThreadStore } from "@/stores/chat-thread.store";
import { useConnectionStore } from "@/stores/connection.store";
import type { AIGenerationOutput } from "@/types/migration.types";

export const Route = createFileRoute("/_dashboard/architect")({
  head: () => ({ meta: [{ title: "Architect AI — SchemaPilot" }] }),
  component: ArchitectWorkspace,
});

type TabKey =
  | "simulator"
  | "time-machine"
  | "query-intel"
  | "drift"
  | "impact"
  | "auditor";

const TABS: { key: TabKey; label: string; icon: typeof Zap }[] = [
  { key: "simulator", label: "Risk Analysis", icon: Zap },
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

          {/* Tab + graph */}
          <div className="grid grid-cols-1 2xl:grid-cols-[1fr_320px] gap-4">
            <div>{renderTab(tab, state, proposal)}</div>
            <ArchitectureGraph proposal={proposal} state={state} />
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

function renderTab(tab: TabKey, state: WorkspaceState, proposal: AIGenerationOutput | null) {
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
    case "time-machine":
      return state === "no-connection" ? (
        <EmptyState
          icon={History}
          title="No history yet"
          body="Connect a database to explore schema evolution and migration history."
        />
      ) : (
        <EmptyState
          icon={History}
          title="No snapshots yet"
          body="History will populate as SchemaPilot captures schema snapshots over time."
        />
      );
    case "query-intel":
      return (
        <EmptyState
          icon={Activity}
          title="No performance data"
          body="Query insights will appear after connecting a database and analyzing workload."
        />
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

/* ----------------------------- Architecture Graph ----------------------------- */

function ArchitectureGraph({
  proposal,
  state,
}: {
  proposal: AIGenerationOutput | null;
  state: WorkspaceState;
}) {
  const tables = proposal?.affectedTables ?? [];

  return (
    <div className="glass-card p-4 sticky top-0 h-fit">
      <div className="flex items-center justify-between mb-3">
        <div className="text-xs font-semibold text-[#e6edf3] flex items-center gap-1.5">
          <Network className="h-3.5 w-3.5 text-[#3b82f6]" /> Architecture Graph
        </div>
        <span className="text-[10px] text-[#6e7681]">
          {proposal ? "live" : state === "analyzing" ? "building…" : "idle"}
        </span>
      </div>

      {tables.length > 0 ? (
        <LiveGraph tables={tables} />
      ) : (
        <PlaceholderGraph state={state} />
      )}
    </div>
  );
}

function PlaceholderGraph({ state }: { state: WorkspaceState }) {
  const message =
    state === "no-connection"
      ? "Connect a database to generate a live architecture graph."
      : state === "analyzing"
        ? "Building dependency graph…"
        : "Ask SchemaPilot a question to generate a graph.";
  const Icon = state === "no-connection" ? Plug : state === "analyzing" ? Loader2 : Sparkles;

  return (
    <div className="space-y-3">
      <svg viewBox="0 0 320 280" className="w-full h-[220px] opacity-60">
        <defs>
          <linearGradient id="edge-empty" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.15" />
          </linearGradient>
        </defs>
        <line x1="160" y1="50" x2="160" y2="130" stroke="url(#edge-empty)" strokeWidth="1.2" strokeDasharray="3 3" />
        <line x1="160" y1="160" x2="160" y2="220" stroke="url(#edge-empty)" strokeWidth="1.2" strokeDasharray="3 3" />
        {[
          { y: 40, label: "Repository" },
          { y: 140, label: "Database" },
          { y: 240, label: "Analysis" },
        ].map((n) => (
          <g key={n.label}>
            <rect x={112} y={n.y - 14} width="96" height="28" rx="8" fill="#0d1117" stroke="#3b82f6" strokeOpacity="0.35" strokeDasharray="3 3" />
            <text x={160} y={n.y + 4} textAnchor="middle" fontSize="11" fontFamily="ui-monospace, monospace" fill="#8b949e">
              {n.label}
            </text>
          </g>
        ))}
      </svg>
      <div className="flex items-start gap-2 text-[11px] text-[#8b949e] border-t border-white/5 pt-2">
        <Icon className={cn("h-3.5 w-3.5 shrink-0 mt-0.5", state === "analyzing" && "animate-spin")} />
        <span>{message}</span>
      </div>
    </div>
  );
}

function LiveGraph({ tables }: { tables: string[] }) {
  // Lay tables out around a center "migration" node.
  const center = { x: 160, y: 170 };
  const radius = 110;
  const nodes = tables.slice(0, 8).map((t, i, arr) => {
    const angle = (i / arr.length) * Math.PI * 2 - Math.PI / 2;
    return {
      label: t,
      x: center.x + Math.cos(angle) * radius,
      y: center.y + Math.sin(angle) * radius,
    };
  });

  return (
    <svg viewBox="0 0 320 340" className="w-full h-[340px]">
      <defs>
        <linearGradient id="edge-live" x1="0" x2="1">
          <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#93c5fd" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      {nodes.map((n) => (
        <line
          key={`e-${n.label}`}
          x1={center.x}
          y1={center.y}
          x2={n.x}
          y2={n.y}
          stroke="url(#edge-live)"
          strokeWidth="1.2"
        />
      ))}
      <g>
        <rect x={center.x - 56} y={center.y - 16} width="112" height="32" rx="10" fill="#0d1117" stroke="#3b82f6" />
        <text x={center.x} y={center.y + 4} textAnchor="middle" fontSize="11" fontFamily="ui-monospace, monospace" fill="#e6edf3">
          migration
        </text>
      </g>
      {nodes.map((n) => (
        <g key={n.label}>
          <rect
            x={n.x - 48}
            y={n.y - 14}
            width="96"
            height="28"
            rx="8"
            fill="#0d1117"
            stroke="#3b82f6"
            strokeOpacity="0.7"
          />
          <text x={n.x} y={n.y + 4} textAnchor="middle" fontSize="11" fontFamily="ui-monospace, monospace" fill="#e6edf3">
            {n.label.length > 12 ? `${n.label.slice(0, 11)}…` : n.label}
          </text>
        </g>
      ))}
    </svg>
  );
}
