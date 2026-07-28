// src/components/architect/backend/BackendScopeTargetSelector.tsx
import React from "react";
import {
  Boxes,
  Cloud,
  Database,
  FolderTree,
  GaugeCircle,
  Layers,
  Network,
  Server,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  API_STYLES,
  ARCHITECTURES,
  AUTHZ_MODELS,
  AUTH_STRATEGIES,
  BACKEND_DATABASES,
  BACKEND_FRAMEWORKS,
  BACKEND_ORMS,
  VALIDATION_LIBS,
  optionById,
  type BackendConfig,
} from "@/lib/backend-stacks";
import {
  GENERATION_SCOPE,
  GENERATION_TARGETS,
  SCOPE_GROUPS,
  targetById,
} from "@/lib/backend-intel";
import { getSpecialist } from "@/lib/specialists";

export interface BackendScopeTargetSelectorProps {
  config: BackendConfig;
  scope: Record<string, boolean>;
  target: string;
  smartRec: {
    recommendations: Array<{
      key: string;
      value: string;
    }>;
  };
  endpointCount: number;
  entities: string[];
  apiModules: Array<{
    module: string;
    endpoints: Array<{ method: string; path: string; purpose: string }>;
  }>;
  structure: Array<{ path: string; depth: number; note?: string }>;
  outputEstimate: {
    files: number;
    seconds: number;
    lines: Array<{ label: string; value: string | number }>;
  };
  setTarget: (targetId: string) => void;
  toggleScope: (scopeId: string) => void;
  setScopeAll: (ids: string[], val: boolean) => void;
}

export const BackendScopeTargetSelector: React.FC<BackendScopeTargetSelectorProps> = ({
  config,
  scope,
  target,
  smartRec,
  endpointCount,
  entities,
  apiModules,
  structure,
  outputEstimate,
  setTarget,
  toggleScope,
  setScopeAll,
}) => {
  const s = getSpecialist("backend")!;

  return (
    <div className="space-y-4">
      {/* Generation Target Registry */}
      <section className="rounded-xl border border-white/8 bg-white/[0.015] p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e]">
            <Boxes className="h-3.5 w-3.5 text-[#a78bfa]" />
            Generation Target
          </div>
          <span className="text-[10px] font-mono text-[#4a5560]">pluggable generators</span>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {GENERATION_TARGETS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTarget(t.id)}
              className={`text-left rounded-lg border px-3 py-2.5 transition ${
                target === t.id
                  ? "border-[#7c3aed]/50 bg-[#7c3aed]/12"
                  : "border-white/8 bg-black/20 hover:border-white/20"
              }`}
            >
              <div className="text-[12px] font-semibold text-[#e6edf3]">{t.label}</div>
              <div className="mt-0.5 text-[10.5px] text-[#8b949e]">{t.blurb}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Generation Scope */}
      <section className="rounded-xl border border-white/8 bg-white/[0.015] p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e]">
            <Layers className="h-3.5 w-3.5 text-[#60a5fa]" />
            Generation Scope
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-mono text-[#4a5560]">
              {GENERATION_SCOPE.filter((x) => scope[x.id]).length}/{GENERATION_SCOPE.length}
            </span>
            <button
              type="button"
              onClick={() => setScopeAll(GENERATION_SCOPE.map((x) => x.id), true)}
              className="text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded border border-white/10 text-[#8b949e] hover:text-white"
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setScopeAll(GENERATION_SCOPE.map((x) => x.id), false)}
              className="text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded border border-white/10 text-[#8b949e] hover:text-white"
            >
              None
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SCOPE_GROUPS.map((g) => (
            <div key={g}>
              <div className="text-[10px] uppercase tracking-wider text-[#6e7681] mb-1.5">{g}</div>
              <div className="space-y-1">
                {GENERATION_SCOPE.filter((x) => x.group === g).map((x) => (
                  <label
                    key={x.id}
                    className="flex items-center gap-2 rounded-lg border border-white/5 bg-black/20 px-2.5 py-1.5 cursor-pointer hover:border-white/15 transition"
                  >
                    <input
                      type="checkbox"
                      checked={!!scope[x.id]}
                      onChange={() => toggleScope(x.id)}
                      className="h-3 w-3 accent-[#7c3aed]"
                    />
                    <span className="text-[11px] text-[#c9d1d9]">{x.label}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[10.5px] text-[#6e7681]">
          Only selected artifacts are generated — unselected kinds are explicitly excluded from the
          generation instructions.
        </p>
      </section>

      {/* Backend Architecture Preview */}
      <section className="rounded-xl border border-white/8 bg-white/[0.015] p-5">
        <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e] mb-3">
          <Network className="h-3.5 w-3.5 text-[#22d3ee]" />
          Backend Architecture Preview
        </div>
        <div className="grid gap-5 lg:grid-cols-[minmax(0,320px)_1fr]">
          <div className="space-y-1.5">
            {[
              { label: "Frontend", icon: Sparkles },
              { label: "API Gateway", icon: Network },
              { label: `Authentication — ${optionById(AUTH_STRATEGIES, config.auth)?.label ?? config.auth}`, icon: ShieldCheck },
              { label: "Controllers", icon: Server },
              { label: "Services", icon: Layers },
              { label: "Repositories", icon: Boxes },
              { label: `Database — ${optionById(BACKEND_DATABASES, config.database)?.label ?? config.database}`, icon: Database },
            ].map((n, i, arr) => {
              const Icon = n.icon;
              return (
                <div key={n.label}>
                  <div className="flex items-center gap-2.5 rounded-lg border border-white/8 bg-black/25 px-3 py-2">
                    <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: s.accent }} />
                    <span className="text-[11.5px] text-[#e6edf3]">{n.label}</span>
                  </div>
                  {i < arr.length - 1 && (
                    <div className="flex justify-center py-0.5 text-[#4a5560] text-[11px] leading-none">↓</div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 content-start">
            <Stat label="Framework" value={optionById(BACKEND_FRAMEWORKS, config.framework)?.label ?? config.framework} />
            <Stat label="ORM" value={optionById(BACKEND_ORMS, config.orm)?.label ?? config.orm} />
            <Stat label="Database" value={optionById(BACKEND_DATABASES, config.database)?.label ?? config.database} />
            <Stat label="Authentication" value={optionById(AUTH_STRATEGIES, config.auth)?.label ?? config.auth} />
            <Stat
              label="Authorization"
              value={config.authz.map((a: string) => optionById(AUTHZ_MODELS, a)?.label ?? a).join(", ") || "None"}
            />
            <Stat label="Architecture" value={optionById(ARCHITECTURES, config.architecture)?.label ?? config.architecture} />
            <Stat label="API Style" value={optionById(API_STYLES, config.apiStyle)?.label ?? config.apiStyle} />
            <Stat label="Validation" value={optionById(VALIDATION_LIBS, config.validation)?.label ?? config.validation} />
            <Stat
              label="Caching"
              value={smartRec.recommendations.find((r) => r.key === "caching")?.value ?? "—"}
            />
            <Stat label="Queue" value={smartRec.recommendations.find((r) => r.key === "queue")?.value ?? "—"} />
            <Stat label="Storage" value={smartRec.recommendations.find((r) => r.key === "storage")?.value ?? "—"} />
            <Stat label="Target" value={targetById(target).label} />
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* API Discovery Preview */}
        <section className="rounded-xl border border-white/8 bg-white/[0.015] p-5">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e]">
              <Cloud className="h-3.5 w-3.5 text-[#60a5fa]" />
              API Discovery Preview
            </div>
            <span className="text-[10px] font-mono text-[#4a5560]">{endpointCount} endpoints</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
            <Stat label="Estimated Endpoints" value={endpointCount} />
            <Stat label="Estimated Controllers" value={scope.controllers ? Math.max(entities.length, 1) : 0} />
            <Stat label="Estimated Services" value={scope.services ? Math.max(entities.length, 1) : 0} />
            <Stat label="Estimated Repositories" value={scope.repositories ? Math.max(entities.length, 1) : 0} />
          </div>
          <div className="max-h-[360px] overflow-auto rounded-lg border border-white/5 bg-black/20 divide-y divide-white/5">
            {apiModules.map((m) => (
              <div key={m.module} className="px-3 py-2">
                <div className="text-[10px] uppercase tracking-wider text-[#6e7681] mb-1">
                  {m.module} <span className="font-mono">({m.endpoints.length})</span>
                </div>
                <div className="space-y-0.5">
                  {m.endpoints.map((e, i) => (
                    <div key={`${e.method}-${e.path}-${i}`} className="flex items-center gap-2 text-[11px]">
                      <span className="font-mono font-semibold text-[#a78bfa] w-16 shrink-0">{e.method}</span>
                      <span className="font-mono text-[#e6edf3] truncate" title={e.purpose}>
                        {e.path}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {apiModules.length === 0 && (
              <div className="px-3 py-6 text-center text-[11.5px] text-[#6e7681]">
                No entities detected yet.
              </div>
            )}
          </div>
        </section>

        {/* Project Structure Preview */}
        <section className="rounded-xl border border-white/8 bg-white/[0.015] p-5">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e] mb-3">
            <FolderTree className="h-3.5 w-3.5 text-[#eab308]" />
            Project Structure Preview
          </div>
          <div className="max-h-[360px] overflow-auto rounded-lg border border-white/5 bg-black/25 p-3 font-mono text-[11px]">
            {structure.map((n) => (
              <div
                key={`${n.path}-${n.depth}`}
                className="flex items-baseline gap-2 py-px"
                style={{ paddingLeft: n.depth * 16 }}
              >
                <span className={n.path.endsWith("/") ? "text-[#e6edf3]" : "text-[#9fb3c8]"}>{n.path}</span>
                {n.note && <span className="text-[10px] text-[#4a5560] truncate">— {n.note}</span>}
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Estimated Generation Summary */}
      <section className="rounded-xl border border-white/8 bg-white/[0.015] p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e]">
            <GaugeCircle className="h-3.5 w-3.5 text-[#10b981]" />
            Estimated Generation Summary
          </div>
          <span className="text-[10px] font-mono text-[#4a5560]">
            ~{outputEstimate.files} files · ~{outputEstimate.seconds}s
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
          {outputEstimate.lines.map((l) => (
            <Stat key={l.label} label={l.label} value={l.value} />
          ))}
          <Stat label="Estimated Files" value={outputEstimate.files} />
          <Stat label="Estimated Time" value={`~${outputEstimate.seconds}s`} />
        </div>
      </section>
    </div>
  );
};

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border border-white/5 bg-black/20 px-3 py-2">
      <div className="text-[9.5px] uppercase tracking-wider text-[#6e7681]">{label}</div>
      <div className="text-[13px] font-semibold text-[#e6edf3] mt-0.5 truncate">{value}</div>
    </div>
  );
}
