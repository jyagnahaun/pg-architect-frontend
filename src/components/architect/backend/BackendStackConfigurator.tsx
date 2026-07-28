// src/components/architect/backend/BackendStackConfigurator.tsx
import React from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Lightbulb,
  Plug,
  Settings2,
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
  EXTRA_OPTIONS,
  optionById,
  ormsFor,
  validationFor,
  type StackOption,
  type BackendConfig,
} from "@/lib/backend-stacks";

export interface BackendStackConfiguratorProps {
  config: BackendConfig;
  knowledge: any | null;
  smartRec: {
    recommendations: Array<{
      key: string;
      label: string;
      value: string;
      confidence: number;
      reason: string;
      pros: string[];
      alternatives: string[];
    }>;
  };
  compatibility: Array<{
    label: string;
    ok: boolean;
    message?: string;
    suggestion?: string;
  }>;
  estimate: {
    entities: string[];
    endpoints: number;
    controllers: number;
    services: number;
    repositories: number;
    dtos: number;
    validationSchemas: number;
    middleware: number;
    tests: number;
    files: number;
    seconds: number;
  };
  setConfig: (patch: Partial<BackendConfig>) => void;
  toggleOption: (optionId: string) => void;
  toggleAuthz: (authzId: string) => void;
  applyRecommendations: () => void;
}

export const BackendStackConfigurator: React.FC<BackendStackConfiguratorProps> = ({
  config,
  knowledge,
  smartRec,
  compatibility,
  estimate,
  setConfig,
  toggleOption,
  toggleAuthz,
  applyRecommendations,
}) => {
  const compatIssues = compatibility.filter((c) => !c.ok);
  const ormChoices = ormsFor(config.framework, config.database);
  const validationChoices = validationFor(config.framework);

  return (
    <div className="space-y-4">
      {/* AI Architecture Recommendation */}
      <section className="rounded-xl border border-white/8 bg-white/[0.015] p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e]">
            <Lightbulb className="h-3.5 w-3.5 text-amber-300" />
            AI Architecture Recommendation
          </div>
          <button
            type="button"
            onClick={applyRecommendations}
            className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded border border-white/10 text-[#c4b5fd] hover:border-white/25 hover:text-white transition"
          >
            Use recommendation
          </button>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {smartRec.recommendations.map((r) => (
            <div key={r.key} className="rounded-lg border border-white/5 bg-black/20 px-3 py-2.5">
              <div className="flex items-start justify-between gap-3">
                <span className="text-[10px] uppercase tracking-wider text-[#6e7681]">{r.label}</span>
                <ConfidenceBadge value={r.confidence} />
              </div>
              <div className="mt-0.5 text-[12.5px] font-semibold text-[#e6edf3]">{r.value}</div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-[#8b949e]">{r.reason}</p>
              {r.pros.length > 0 && (
                <ul className="mt-2 space-y-0.5">
                  {r.pros.map((p) => (
                    <li key={p} className="flex items-start gap-1.5 text-[10.5px] text-[#9fb3c8]">
                      <CheckCircle2 className="h-3 w-3 mt-px shrink-0 text-emerald-400/80" />
                      {p}
                    </li>
                  ))}
                </ul>
              )}
              {r.alternatives.length > 0 && (
                <div className="mt-2 text-[10.5px] text-[#6e7681]">
                  Alternatives: <span className="text-[#8b949e]">{r.alternatives.join(", ")}</span>
                </div>
              )}
            </div>
          ))}
        </div>
        {!knowledge && (
          <p className="mt-3 flex items-start gap-1.5 text-[11px] text-amber-300/80">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-px" />
            These are generic defaults. Run Repository Analysis so recommendations reflect your actual code.
          </p>
        )}
      </section>

      {/* Backend Configuration Selectors */}
      <section className="rounded-xl border border-white/8 bg-white/[0.015] p-5">
        <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e] mb-3">
          <Settings2 className="h-3.5 w-3.5 text-[#8b949e]" />
          Backend Configuration
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            label="Framework"
            value={config.framework}
            options={BACKEND_FRAMEWORKS}
            onChange={(v) => {
              const orms = ormsFor(v, config.database);
              const vals = validationFor(v);
              setConfig({
                framework: v,
                orm: orms.some((o) => o.id === config.orm) ? config.orm : (orms[0]?.id ?? "none"),
                validation: vals.some((o) => o.id === config.validation)
                  ? config.validation
                  : (vals[0]?.id ?? "zod"),
              });
            }}
          />
          <Select
            label="Database"
            value={config.database}
            options={BACKEND_DATABASES}
            onChange={(v) => {
              const orms = ormsFor(config.framework, v);
              setConfig({
                database: v,
                orm: orms.some((o) => o.id === config.orm) ? config.orm : (orms[0]?.id ?? "none"),
              });
            }}
          />
          <Select label="ORM / data layer" value={config.orm} options={ormChoices} onChange={(v) => setConfig({ orm: v })} />
          <Select label="API style" value={config.apiStyle} options={API_STYLES} onChange={(v) => setConfig({ apiStyle: v })} />
          <Select label="Authentication" value={config.auth} options={AUTH_STRATEGIES} onChange={(v) => setConfig({ auth: v })} />
          <Select label="Validation" value={config.validation} options={validationChoices} onChange={(v) => setConfig({ validation: v })} />
          <Select label="Architecture" value={config.architecture} options={ARCHITECTURES} onChange={(v) => setConfig({ architecture: v })} />
        </div>

        <div className="mt-4">
          <FieldLabel>
            <ShieldCheck className="h-3 w-3 inline mr-1 -mt-px" />
            Authorization
          </FieldLabel>
          <div className="flex flex-wrap gap-1.5">
            {AUTHZ_MODELS.map((a) => (
              <Chip key={a.id} on={config.authz.includes(a.id)} onClick={() => toggleAuthz(a.id)}>
                {a.label}
              </Chip>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <FieldLabel>Additional features</FieldLabel>
          <div className="flex flex-wrap gap-1.5">
            {EXTRA_OPTIONS.map((o) => (
              <Chip key={o.id} on={!!config.options[o.id]} onClick={() => toggleOption(o.id)}>
                {o.label}
              </Chip>
            ))}
          </div>
        </div>
      </section>

      {/* Technology Compatibility Check */}
      <section className="rounded-xl border border-white/8 bg-white/[0.015] p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e]">
            <Plug className="h-3.5 w-3.5 text-[#22d3ee]" />
            Technology Compatibility Check
          </div>
          <span
            className={`text-[10px] font-semibold uppercase tracking-wider ${
              compatIssues.length ? "text-amber-300" : "text-emerald-300"
            }`}
          >
            {compatIssues.length ? `${compatIssues.length} warning${compatIssues.length === 1 ? "" : "s"}` : "Compatible"}
          </span>
        </div>

        <div className="grid gap-1.5 sm:grid-cols-2">
          {compatibility.map((c, i) => (
            <div
              key={`${c.label}-${i}`}
              className={`rounded-lg border px-3 py-2 ${
                c.ok ? "border-white/5 bg-black/20" : "border-amber-500/30 bg-amber-500/[0.07]"
              }`}
            >
              <div className="flex items-start gap-1.5">
                {c.ok ? (
                  <CheckCircle2 className="h-3.5 w-3.5 mt-px shrink-0 text-emerald-400" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 mt-px shrink-0 text-amber-400" />
                )}
                <span className="text-[11.5px] text-[#e6edf3]">{c.label}</span>
              </div>
              {!c.ok && c.message && (
                <p className="mt-1 text-[10.5px] leading-relaxed text-[#c9a15a]">{c.message}</p>
              )}
              {!c.ok && c.suggestion && (
                <p className="mt-1 text-[10.5px] leading-relaxed text-[#8b949e]">
                  Recommended: {c.suggestion}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Generation Preview */}
      <section className="rounded-xl border border-white/8 bg-white/[0.015] p-5">
        <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e] mb-3">
          <Sparkles className="h-3.5 w-3.5 text-[#a78bfa]" />
          Generation Preview
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <Stat label="Entities" value={estimate.entities.length} />
          <Stat label="Endpoints" value={estimate.endpoints} />
          <Stat label="Controllers" value={estimate.controllers} />
          <Stat label="Services" value={estimate.services} />
          <Stat label="Repositories" value={estimate.repositories} />
          <Stat label="DTOs" value={estimate.dtos} />
          <Stat label="Validation schemas" value={estimate.validationSchemas} />
          <Stat label="Middleware" value={estimate.middleware} />
          <Stat label="Tests" value={estimate.tests} />
          <Stat label="Files (est.)" value={estimate.files} />
          <Stat label="Time (est.)" value={`~${estimate.seconds}s`} />
          <Stat label="Architecture" value={optionById(ARCHITECTURES, config.architecture)?.label ?? "—"} />
        </div>
      </section>
    </div>
  );
};

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <div className="text-[10px] uppercase tracking-wider text-[#6e7681] mb-1.5">{children}</div>;
}

function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: StackOption[];
  onChange: (v: string) => void;
}) {
  const groups = [...new Set(options.map((o) => o.group))];
  const selected = options.find((o) => o.id === value);
  return (
    <label className="block">
      <FieldLabel>{label}</FieldLabel>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-white/10 bg-black/30 px-2.5 py-2 text-[12px] text-[#e6edf3] outline-none focus:border-[#7c3aed]/60"
      >
        {groups.map((g) => (
          <optgroup key={g} label={g}>
            {options
              .filter((o) => o.group === g)
              .map((o) => (
                <option key={o.id} value={o.id} className="bg-[#0a0c10]">
                  {o.label}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
      {selected?.blurb && <p className="mt-1 text-[10.5px] text-[#6e7681]">{selected.blurb}</p>}
    </label>
  );
}

function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition ${
        on
          ? "border-[#7c3aed]/50 bg-[#7c3aed]/15 text-[#e6edf3]"
          : "border-white/10 text-[#8b949e] hover:text-[#e6edf3] hover:border-white/20"
      }`}
    >
      {children}
    </button>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border border-white/5 bg-black/20 px-3 py-2">
      <div className="text-[9.5px] uppercase tracking-wider text-[#6e7681]">{label}</div>
      <div className="text-[13px] font-semibold text-[#e6edf3] mt-0.5 truncate">{value}</div>
    </div>
  );
}

function scoreColor(n: number): string {
  if (n >= 85) return "#10b981";
  if (n >= 70) return "#22d3ee";
  if (n >= 50) return "#eab308";
  return "#ef4444";
}

function ConfidenceBadge({ value }: { value: number }) {
  const color = scoreColor(value);
  return (
    <span
      className="shrink-0 rounded px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider"
      style={{ color, background: `${color}1f`, border: `1px solid ${color}44` }}
    >
      {value}% confident
    </span>
  );
}
