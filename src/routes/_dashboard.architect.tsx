// src/routes/_dashboard.architect.tsx
// Architect AI workspace — full SchemaPilot command center.
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  Database,
  GitCompare,
  History,
  Lock,
  Network,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
  Zap,
} from "lucide-react";
import { MonacoEditor } from "@/components/ui/MonacoEditor";
import { cn } from "@/lib/cn";
import { ChatPage } from "./_dashboard.chat";

export const Route = createFileRoute("/_dashboard/architect")({
  head: () => ({ meta: [{ title: "Architect AI — SchemaPilot" }] }),
  component: ArchitectWorkspace,
});

const DEFAULT_SQL = `-- Generated migration · review before applying
ALTER TABLE users
ADD COLUMN full_name TEXT;

CREATE INDEX CONCURRENTLY idx_users_full_name
ON users(full_name);
`;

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

function ArchitectWorkspace() {
  const [sql, setSql] = useState(DEFAULT_SQL);
  const [tab, setTab] = useState<TabKey>("simulator");
  const [chatOpen, setChatOpen] = useState(true);

  return (
    <div className="flex h-full min-h-0 w-full">
      {/* Left: chat-driven migration assistant */}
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

      {/* Right: Workspace */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <div className="px-8 pt-6 pb-3 flex items-center justify-between gap-3">
          <div>
            <h1 className="page-title text-2xl md:text-3xl">Architect Workspace</h1>
            <p className="text-xs text-[#8b949e] mt-1">
              Insights generated from your latest migration — risk, history, performance, drift, impact, and architecture.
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
          {/* SQL editor — only when chat is hidden (chat already shows it) */}
          {!chatOpen && (
            <section className="glass-card p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Sparkles className="h-4 w-4 text-[#3b82f6]" />
                  Generated Migration
                </div>
                <div className="text-[10px] text-[#6e7681] uppercase tracking-wider font-semibold">
                  proposed · awaiting approval
                </div>
              </div>
              <MonacoEditor
                value={sql}
                onChange={setSql}
                language="sql"
                height="200px"
                filename="2025_rename_customer_name.sql"
              />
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

          {/* Tab content + architecture graph */}
          <div className="grid grid-cols-1 2xl:grid-cols-[1fr_320px] gap-4">
            <div>{renderTab(tab)}</div>
            <ArchitectureGraph />
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------- TAB CONTENT -------------------------------- */

function renderTab(tab: TabKey) {
  switch (tab) {
    case "simulator":
      return <SimulatorTab />;
    case "time-machine":
      return <TimeMachineTab />;
    case "query-intel":
      return <QueryIntelTab />;
    case "drift":
      return <DriftTab />;
    case "impact":
      return <ImpactTab />;
    case "auditor":
      return <AuditorTab />;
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

function SimulatorTab() {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
      <StatCard label="Risk Score" value="Low · 18/100" tone="good" icon={ShieldCheck} hint="No destructive ops detected" />
      <StatCard label="Estimated Runtime" value="~420ms" icon={Clock} hint="Concurrent index build" />
      <StatCard label="Lock Analysis" value="ShareLock" tone="warn" icon={Lock} hint="Brief metadata lock on users" />
      <StatCard label="Rollback" value="Available" tone="good" icon={CheckCircle2} hint="Auto-generated DROP COLUMN" />
      <StatCard label="Rows Affected" value="1,284,902" icon={Database} hint="Backfill not required" />
      <StatCard label="Confidence" value="96%" tone="good" icon={Sparkles} hint="High signal from repo + schema" />
    </div>
  );
}

function TimeMachineTab() {
  const events = [
    { v: "v42", when: "2 hrs ago", what: "ADD COLUMN users.full_name", who: "ai-architect" },
    { v: "v41", when: "Yesterday", what: "CREATE TABLE invoices", who: "alice@acme.dev" },
    { v: "v40", when: "3 days ago", what: "DROP COLUMN users.middle_name", who: "ai-architect" },
    { v: "v39", when: "Last week", what: "ADD INDEX orders(customer_id)", who: "bob@acme.dev" },
  ];
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="Snapshots" value="42" icon={History} />
        <StatCard label="Tables Added (30d)" value="+7" tone="good" icon={Database} />
        <StatCard label="Columns Removed (30d)" value="-3" tone="warn" icon={X} />
      </div>
      <div className="glass-card p-4">
        <div className="text-xs font-semibold text-[#e6edf3] mb-3">Schema Timeline</div>
        <ol className="relative border-l border-white/10 ml-2 space-y-3">
          {events.map((e) => (
            <li key={e.v} className="pl-4 relative">
              <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-[#3b82f6] shadow-[0_0_8px_rgba(59,130,246,0.7)]" />
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-[#8b949e]">{e.v}</span>
                <span className="text-[10px] text-[#6e7681]">{e.when}</span>
              </div>
              <div className="text-sm text-[#e6edf3] font-mono mt-0.5">{e.what}</div>
              <div className="text-[10px] text-[#8b949e]">by {e.who}</div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function QueryIntelTab() {
  const queries = [
    { q: "SELECT * FROM orders WHERE customer_id = $1", t: "1.8s", calls: "12.4k" },
    { q: "SELECT * FROM users WHERE LOWER(email) = $1", t: "920ms", calls: "8.1k" },
    { q: "SELECT … FROM invoices JOIN line_items …", t: "640ms", calls: "3.2k" },
  ];
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="Slow Queries" value="14" tone="warn" icon={Activity} />
        <StatCard label="Missing Indexes" value="6" tone="bad" icon={Database} />
        <StatCard label="p95 Latency Δ" value="-32%" tone="good" hint="After suggested indexes" icon={TrendingUp} />
      </div>
      <div className="glass-card p-4">
        <div className="text-xs font-semibold text-[#e6edf3] mb-3">Top Slow Queries</div>
        <div className="space-y-2">
          {queries.map((q, i) => (
            <div key={i} className="rounded-md border border-white/8 bg-[#0d1117]/60 p-3">
              <div className="font-mono text-[11px] text-[#c9d1d9] truncate">{q.q}</div>
              <div className="mt-1 flex gap-3 text-[10px] text-[#8b949e]">
                <span>avg <span className="text-amber-400">{q.t}</span></span>
                <span>calls {q.calls}</span>
                <span className="text-emerald-400">→ suggest BTREE index</span>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="glass-card p-4">
        <div className="text-xs font-semibold text-[#e6edf3] mb-2">Execution Plan</div>
        <pre className="text-[11px] font-mono text-[#8b949e] overflow-x-auto">{`Seq Scan on orders  (cost=0.00..18452.00 rows=12 width=84)
  Filter: (customer_id = $1)
  Rows Removed by Filter: 998123
→ Recommend: CREATE INDEX CONCURRENTLY ON orders(customer_id)`}</pre>
      </div>
    </div>
  );
}

function DriftTab() {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="Drift Score" value="Moderate" tone="warn" icon={GitCompare} />
        <StatCard label="Missing Tables" value="2" tone="bad" />
        <StatCard label="Untracked Changes" value="5" tone="warn" />
      </div>
      <div className="glass-card p-4">
        <div className="text-xs font-semibold mb-3 text-[#e6edf3]">GitHub ⇄ Production</div>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-md border border-white/8 p-3 bg-[#0d1117]/50">
            <div className="text-[10px] uppercase text-[#6e7681] mb-2">In Git, missing in Prod</div>
            <ul className="space-y-1 font-mono text-[#c9d1d9]">
              <li>+ table audit_events</li>
              <li>+ table feature_flags</li>
              <li>+ users.deleted_at column</li>
            </ul>
          </div>
          <div className="rounded-md border border-amber-500/30 p-3 bg-amber-500/5">
            <div className="text-[10px] uppercase text-amber-300 mb-2">In Prod, untracked in Git</div>
            <ul className="space-y-1 font-mono text-[#c9d1d9]">
              <li>~ orders.legacy_id (hotfix)</li>
              <li>~ idx_users_tmp</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

function ImpactTab() {
  const items = [
    { kind: "API", path: "POST /api/users", surface: "routes/users.ts:42" },
    { kind: "ORM", path: "UserModel.fullName", surface: "models/User.ts:18" },
    { kind: "Service", path: "BillingService.sendInvoice", surface: "services/billing.ts:91" },
    { kind: "SQL", path: "raw query in reports.ts", surface: "jobs/reports.ts:204" },
  ];
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="References Found" value="27" icon={Search} />
        <StatCard label="Critical Paths" value="4" tone="warn" />
        <StatCard label="Safe to Rename" value="Yes*" tone="good" hint="*after PR is merged" />
      </div>
      <div className="glass-card p-4">
        <div className="text-xs font-semibold mb-3 text-[#e6edf3]">Dependency Map</div>
        <div className="space-y-2">
          {items.map((it) => (
            <div key={it.surface} className="flex items-center justify-between rounded-md border border-white/8 bg-[#0d1117]/60 px-3 py-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 border border-blue-500/30 text-blue-300 font-semibold">
                  {it.kind}
                </span>
                <span className="font-mono text-[#e6edf3]">{it.path}</span>
              </div>
              <span className="font-mono text-[10px] text-[#8b949e]">{it.surface}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function AuditorTab() {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="Architecture Score" value="82 / 100" tone="good" icon={ShieldCheck} />
        <StatCard label="Security Findings" value="3" tone="warn" icon={AlertTriangle} />
        <StatCard label="Naming Violations" value="11" tone="warn" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="glass-card p-4">
          <div className="text-xs font-semibold mb-2 text-[#e6edf3]">Security</div>
          <ul className="space-y-1 text-xs text-[#c9d1d9] list-disc pl-4">
            <li>users.email lacks unique constraint</li>
            <li>RLS disabled on payments</li>
            <li>service_role used in 2 client calls</li>
          </ul>
        </div>
        <div className="glass-card p-4">
          <div className="text-xs font-semibold mb-2 text-[#e6edf3]">Recommendations</div>
          <ul className="space-y-1 text-xs text-[#c9d1d9] list-disc pl-4">
            <li>Add idx_orders_customer_id</li>
            <li>Convert created_at → timestamptz</li>
            <li>Adopt snake_case for new columns</li>
            <li>Backfill audit columns on legacy tables</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ ARCH GRAPH MOCK ------------------------------ */

function ArchitectureGraph() {
  return (
    <div className="glass-card p-4 sticky top-0 h-fit">
      <div className="flex items-center justify-between mb-3">
        <div className="text-xs font-semibold text-[#e6edf3] flex items-center gap-1.5">
          <Network className="h-3.5 w-3.5 text-[#3b82f6]" /> Architecture Graph
        </div>
        <span className="text-[10px] text-[#6e7681]">live</span>
      </div>
      <svg viewBox="0 0 320 340" className="w-full h-[340px]">
        <defs>
          <linearGradient id="edge" x1="0" x2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#93c5fd" stopOpacity="0.2" />
          </linearGradient>
        </defs>
        {/* edges */}
        {[
          ["160,40", "80,140"],
          ["160,40", "240,140"],
          ["80,140", "60,260"],
          ["80,140", "160,220"],
          ["240,140", "260,260"],
          ["240,140", "160,220"],
        ].map(([a, b], i) => {
          const [x1, y1] = a.split(",").map(Number);
          const [x2, y2] = b.split(",").map(Number);
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="url(#edge)"
              strokeWidth="1.2"
            />
          );
        })}
        {[
          { x: 160, y: 40, label: "users", kind: "table" },
          { x: 80, y: 140, label: "orders", kind: "table" },
          { x: 240, y: 140, label: "invoices", kind: "table" },
          { x: 60, y: 260, label: "BillingSvc", kind: "service" },
          { x: 160, y: 220, label: "API: /users", kind: "api" },
          { x: 260, y: 260, label: "ReportsJob", kind: "service" },
        ].map((n) => (
          <g key={n.label}>
            <rect
              x={n.x - 48}
              y={n.y - 14}
              width="96"
              height="28"
              rx="8"
              fill={n.kind === "table" ? "#0d1117" : "#161b22"}
              stroke={n.kind === "table" ? "#3b82f6" : n.kind === "api" ? "#22c55e" : "#f59e0b"}
              strokeOpacity="0.7"
            />
            <text
              x={n.x}
              y={n.y + 4}
              textAnchor="middle"
              fontSize="11"
              fontFamily="ui-monospace, monospace"
              fill="#e6edf3"
            >
              {n.label}
            </text>
          </g>
        ))}
      </svg>
      <div className="mt-2 flex items-center gap-3 text-[10px] text-[#8b949e]">
        <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-[#3b82f6] inline-block" /> Table</span>
        <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-emerald-500 inline-block" /> API</span>
        <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-amber-500 inline-block" /> Service</span>
      </div>
    </div>
  );
}

/* ----------------------------- FLOATING AI CHAT ----------------------------- */

function FloatingChat({ onClose }: { onClose: () => void }) {
  const steps = [
    "Dependency analysis completed",
    "Impact references detected (27)",
    "Migration generated",
    "Rollback generated",
    "Ready for approval",
  ];
  return (
    <div className="fixed right-6 bottom-6 w-[340px] z-40 bolt-composer p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#e6edf3]">
          <Bot className="h-4 w-4 text-[#3b82f6]" /> AI Architect
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-[#8b949e] hover:text-[#e6edf3]"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="rounded-lg border border-white/8 bg-black/30 p-3">
        <div className="text-[10px] uppercase tracking-wider text-[#6e7681] mb-1">You</div>
        <div className="text-xs text-[#e6edf3]">Rename <span className="font-mono">customer_name</span> to <span className="font-mono">full_name</span></div>
      </div>

      <div className="rounded-lg border border-blue-500/30 bg-blue-500/5 p-3 space-y-1.5">
        <div className="text-[10px] uppercase tracking-wider text-blue-300 mb-1">SchemaPilot</div>
        {steps.map((s) => (
          <div key={s} className="flex items-center gap-2 text-xs text-[#c9d1d9]">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            <span>{s}</span>
          </div>
        ))}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          className="flex-1 btn-primary rounded-md px-3 py-1.5 text-xs font-medium"
        >
          Open PR
        </button>
        <button
          type="button"
          className="px-3 py-1.5 rounded-md text-xs border border-white/10 text-[#8b949e] hover:text-[#e6edf3]"
        >
          Refine
        </button>
      </div>
    </div>
  );
}
