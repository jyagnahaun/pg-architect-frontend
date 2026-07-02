// src/routes/_dashboard.architect.backend.tsx
import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, Circle, Download, GitBranch, Database, Server, Play } from "lucide-react";
import { getSpecialist } from "@/lib/specialists";
import { useGithubStore } from "@/stores/github.store";
import { useConnectionStore } from "@/stores/connection.store";
import { Link } from "@tanstack/react-router";

export const Route = createFileRoute("/_dashboard/architect/backend")({
  head: () => ({ meta: [{ title: "Backend Architect — SchemaPilot" }] }),
  component: BackendArchitectWorkspace,
});

function BackendArchitectWorkspace() {
  const s = getSpecialist("backend")!;
  const repo = useGithubStore((st) => st.selectedRepo);
  const active = useConnectionStore((st) =>
    st.connections.find((c) => c.id === st.activeConnectionId) ?? null,
  );

  const steps = [
    { key: "repo", label: "Connect repository", done: !!repo, action: "/github", icon: GitBranch },
    { key: "analysis", label: "Repository analysis", done: !!repo, action: "/architect/repository", icon: Server },
    { key: "schema", label: "Database schema", done: !!active, action: "/architect/database", icon: Database },
    { key: "db", label: "Database connection", done: !!active, action: "/connections", icon: Database },
    { key: "verify", label: "Verification", done: false, action: null, icon: CheckCircle2 },
    { key: "gen", label: "Backend generation", done: false, action: null, icon: Play },
    { key: "download", label: "Download backend.zip", done: false, action: null, icon: Download },
  ];

  const readyToGenerate = !!repo && !!active;

  return (
    <div className="h-full overflow-auto">
      <div className="max-w-6xl mx-auto px-8 py-10">
        <header className="flex items-center gap-4 mb-8">
          <div
            className="h-12 w-12 rounded-xl flex items-center justify-center border"
            style={{
              background: `linear-gradient(135deg, ${s.accent}22, transparent)`,
              borderColor: `${s.accent}55`,
              boxShadow: `0 0 32px -8px ${s.glow}`,
            }}
          >
            <Server className="h-6 w-6" style={{ color: s.accent }} />
          </div>
          <div>
            <h1 className="page-title text-2xl">{s.title}</h1>
            <p className="text-xs text-[#8b949e] mt-1">{s.description}</p>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Project status */}
          <section className="lg:col-span-1 rounded-xl border border-white/8 bg-white/[0.015] p-5">
            <div className="text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e] mb-3">
              Project Status
            </div>
            <div className="space-y-2 text-xs">
              <StatusRow label="Repository" value={repo?.full_name ?? "Not connected"} ok={!!repo} />
              <StatusRow label="Database" value={active?.label ?? "Not connected"} ok={!!active} />
              <StatusRow label="Knowledge" value={repo ? "Available" : "Pending analysis"} ok={!!repo} />
            </div>
          </section>

          {/* Generation pipeline */}
          <section className="lg:col-span-2 rounded-xl border border-white/8 bg-white/[0.015] p-5">
            <div className="text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e] mb-4">
              Generation Pipeline
            </div>
            <ol className="space-y-2">
              {steps.map((step, idx) => {
                const Icon = step.icon;
                return (
                  <li
                    key={step.key}
                    className="flex items-center gap-3 rounded-lg border border-white/5 bg-black/20 px-4 py-3"
                  >
                    <div className="text-[10px] font-mono text-[#4a5560] w-4">{idx + 1}</div>
                    {step.done ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    ) : (
                      <Circle className="h-4 w-4 text-[#4a5560] shrink-0" />
                    )}
                    <Icon className="h-3.5 w-3.5 text-[#8b949e] shrink-0" />
                    <span
                      className={`text-xs flex-1 ${step.done ? "text-[#e6edf3]" : "text-[#8b949e]"}`}
                    >
                      {step.label}
                    </span>
                    {!step.done && step.action && (
                      <Link
                        to={step.action}
                        className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded border border-white/10 text-[#8b949e] hover:text-[#e6edf3] hover:border-white/20 transition"
                      >
                        Continue
                      </Link>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        </div>

        {/* Artifacts */}
        <section className="mt-6 rounded-xl border border-white/8 bg-white/[0.015] p-5">
          <div className="text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e] mb-3">
            Artifacts
          </div>
          <p className="text-xs text-[#8b949e]">
            Once generation runs, API routes, models, middleware, auth, RBAC, and validation will
            appear here as downloadable artifacts.
          </p>
        </section>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            disabled={!readyToGenerate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed"
            style={{
              background: readyToGenerate
                ? `linear-gradient(135deg, ${s.accent}, #7c3aed)`
                : "rgba(255,255,255,0.05)",
              color: readyToGenerate ? "#fff" : "#8b949e",
              boxShadow: readyToGenerate ? `0 0 32px -8px ${s.glow}` : undefined,
            }}
          >
            <Play className="h-4 w-4" />
            Generate Backend
          </button>
        </div>
      </div>
    </div>
  );
}

function StatusRow({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-white/5 bg-black/20 px-3 py-2">
      <span className="text-[#8b949e]">{label}</span>
      <span className="flex items-center gap-1.5">
        <span
          className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]" : "bg-[#4a5560]"}`}
        />
        <span className={`font-mono text-[11px] ${ok ? "text-[#e6edf3]" : "text-[#6e7681]"} truncate max-w-[140px]`}>
          {value}
        </span>
      </span>
    </div>
  );
}
