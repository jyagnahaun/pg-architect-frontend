// src/routes/_dashboard.architect.backend.tsx
// Backend Architect — analyze the frontend repo, configure the target stack,
// generate a production-ready backend, browse and download the artifacts.
import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Circle,
  Database,
  Download,
  FileCode2,
  GitBranch,
  Loader2,
  Lightbulb,
  Play,
  Server,
  Settings2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { getSpecialist } from "@/lib/specialists";
import { useGithubStore } from "@/stores/github.store";
import { useConnectionStore } from "@/stores/connection.store";
import { useAiSettingsStore } from "@/stores/ai-settings.store";
import {
  useProjectKnowledgeStore,
  knowledgeToPromptContext,
} from "@/stores/project-knowledge.store";
import {
  useBackendGenerationStore,
  type GeneratedFile,
} from "@/stores/backend-generation.store";
import {
  API_STYLES,
  ARCHITECTURES,
  AUTHZ_MODELS,
  AUTH_STRATEGIES,
  BACKEND_DATABASES,
  BACKEND_FRAMEWORKS,
  EXTRA_OPTIONS,
  configToPrompt,
  estimateGeneration,
  optionById,
  ormsFor,
  recommendStack,
  validationFor,
  type StackOption,
} from "@/lib/backend-stacks";

export const Route = createFileRoute("/_dashboard/architect/backend")({
  head: () => ({ meta: [{ title: "Backend Architect — SchemaPilot" }] }),
  component: BackendArchitectWorkspace,
});

const ACCENT = "#7c3aed";

function BackendArchitectWorkspace() {
  const s = getSpecialist("backend")!;
  const repo = useGithubStore((st) => st.selectedRepo);
  const active = useConnectionStore((st) =>
    st.connections.find((c) => c.id === st.activeConnectionId) ?? null,
  );
  const schema = useConnectionStore((st) =>
    st.activeConnectionId ? (st.schemaCache[st.activeConnectionId] ?? null) : null,
  );
  const knowledge = useProjectKnowledgeStore((st) => st.knowledge);
  const { provider, model, apiKey } = useAiSettingsStore();

  const {
    config,
    result,
    loading,
    error,
    progress,
    acceptedRecommendations,
    setConfig,
    replaceConfig,
    toggleOption,
    toggleAuthz,
    setResult,
    setLoading,
    setError,
    setProgress,
    setAccepted,
  } = useBackendGenerationStore();

  const [openFile, setOpenFile] = useState<GeneratedFile | null>(null);
  const [category, setCategory] = useState<string>("all");

  const recSet = useMemo(
    () => recommendStack(knowledge, active?.engine ?? active?.dbType ?? null),
    [knowledge, active],
  );

  const entities = useMemo(() => {
    const fromKnowledge = (knowledge?.entities ?? []).map((e) => e.name);
    if (fromKnowledge.length) return fromKnowledge;
    return (schema?.tables ?? []).map((t: any) => t.name);
  }, [knowledge, schema]);

  const estimate = useMemo(() => estimateGeneration(entities, config), [entities, config]);

  const ormChoices = useMemo(
    () => ormsFor(config.framework, config.database),
    [config.framework, config.database],
  );
  const validationChoices = useMemo(() => validationFor(config.framework), [config.framework]);

  const readyToGenerate = !!knowledge || !!schema;

  const steps = [
    { key: "repo", label: "Connect repository", done: !!repo, action: "/github" },
    { key: "analysis", label: "Repository analysis", done: !!knowledge, action: "/architect/repository" },
    { key: "schema", label: "Database schema approved", done: !!schema, action: "/architect/database" },
    { key: "config", label: "Configure backend stack", done: acceptedRecommendations, action: null },
    { key: "gen", label: "Generate backend", done: !!result, action: null },
    { key: "download", label: "Download artifacts", done: !!result, action: null },
  ];

  const schemaContext = useMemo(() => {
    if (!schema?.tables?.length) return "";
    return (schema.tables as any[])
      .slice(0, 60)
      .map((t) => {
        const cols = (t.columns ?? [])
          .map(
            (c: any) =>
              `${c.name} ${c.type}${c.nullable === false ? " NOT NULL" : ""}${
                c.foreignKeyRef?.table ? ` -> ${c.foreignKeyRef.table}.${c.foreignKeyRef.column}` : ""
              }`,
          )
          .join(", ");
        return `- ${t.name}(${cols})`;
      })
      .join("\n");
  }, [schema]);

  const applyRecommendations = () => {
    replaceConfig({ ...recSet.config, options: { ...config.options } });
    setAccepted(true);
  };

  const generate = async () => {
    setLoading(true);
    setError(null);
    setProgress("Assembling project knowledge and schema…");
    try {
      setProgress(`Generating backend with ${model}…`);
      const res = await fetch("/api/architect/generate-backend", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-ai-provider": provider,
          "x-ai-model": model,
          "x-ai-api-key": apiKey || "",
        },
        body: JSON.stringify({
          stack: configToPrompt(config),
          knowledgeContext: knowledgeToPromptContext(knowledge),
          schemaContext,
          entities,
          roles: knowledge?.auth?.roles ?? [],
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || `Generation failed (${res.status})`);
      }
      setResult({
        ...data.result,
        generatedAt: new Date().toISOString(),
        config,
        model,
      });
      setProgress("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed");
      setProgress("");
    } finally {
      setLoading(false);
    }
  };

  const downloadFile = (f: GeneratedFile) => {
    const blob = new Blob([f.content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = f.path.split("/").pop() || "file.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadZip = async () => {
    if (!result) return;
    const { default: JSZip } = await import("jszip");
    const zip = new JSZip();
    for (const f of result.files) zip.file(f.path, f.content);
    zip.file(
      "GENERATION.md",
      `# Generated Backend\n\n${result.summary}\n\n## Stack\n\n${configToPrompt(result.config)}\n\n## Notes\n\n${result.notes.map((n) => `- ${n}`).join("\n")}\n`,
    );
    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "backend.zip";
    a.click();
    URL.revokeObjectURL(url);
  };

  const categories = useMemo(() => {
    if (!result) return [];
    const map = new Map<string, number>();
    for (const f of result.files) map.set(f.category, (map.get(f.category) ?? 0) + 1);
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [result]);

  const visibleFiles = useMemo(() => {
    if (!result) return [];
    return category === "all" ? result.files : result.files.filter((f) => f.category === category);
  }, [result, category]);

  return (
    <div className="h-full overflow-auto">
      <div className="max-w-6xl mx-auto px-8 py-10 space-y-6">
        <header className="flex items-center gap-4">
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
            <p className="text-xs text-[#8b949e] mt-1">
              Understands your frontend, then generates a production-ready backend on the stack you choose.
            </p>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Context */}
          <section className="lg:col-span-1 space-y-4">
            <Panel title="Project Context">
              <div className="space-y-2 text-xs">
                <StatusRow label="Repository" value={repo?.full_name ?? "Not connected"} ok={!!repo} />
                <StatusRow
                  label="Knowledge"
                  value={knowledge ? `${knowledge.entities?.length ?? 0} entities` : "Not analyzed"}
                  ok={!!knowledge}
                />
                <StatusRow label="Database" value={active?.label ?? "Not connected"} ok={!!active} />
                <StatusRow
                  label="Schema"
                  value={schema ? `${schema.tables?.length ?? 0} tables` : "Not loaded"}
                  ok={!!schema}
                />
              </div>
            </Panel>

            <Panel title="Detected Requirements">
              <div className="space-y-2.5 text-xs text-[#8b949e]">
                <Detected label="Business entities" items={entities} />
                <Detected label="APIs" items={(knowledge?.apis ?? []).map((a) => `${a.method ?? ""} ${a.path ?? ""}`.trim())} />
                <Detected label="Forms" items={(knowledge?.forms ?? []).map((f) => f.name)} />
                <Detected label="Roles" items={knowledge?.auth?.roles ?? []} />
                <Detected label="Modules" items={(knowledge?.modules ?? []).map((m) => m.name)} />
                <Detected
                  label="Auth strategy"
                  items={knowledge?.auth?.strategy ? [knowledge.auth.strategy] : []}
                />
              </div>
              {!knowledge && (
                <Link
                  to="/architect/repository"
                  className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#a78bfa] hover:text-white"
                >
                  Run Repository Analysis <ChevronRight className="h-3 w-3" />
                </Link>
              )}
            </Panel>

            <Panel title="Generation Pipeline">
              <ol className="space-y-1.5">
                {steps.map((step, idx) => (
                  <li
                    key={step.key}
                    className="flex items-center gap-2.5 rounded-lg border border-white/5 bg-black/20 px-3 py-2"
                  >
                    <span className="text-[10px] font-mono text-[#4a5560] w-3">{idx + 1}</span>
                    {step.done ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <Circle className="h-3.5 w-3.5 text-[#4a5560] shrink-0" />
                    )}
                    <span className={`text-[11.5px] flex-1 ${step.done ? "text-[#e6edf3]" : "text-[#8b949e]"}`}>
                      {step.label}
                    </span>
                    {!step.done && step.action && (
                      <Link
                        to={step.action}
                        className="text-[9.5px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded border border-white/10 text-[#8b949e] hover:text-[#e6edf3]"
                      >
                        Go
                      </Link>
                    )}
                  </li>
                ))}
              </ol>
            </Panel>
          </section>

          {/* Configuration */}
          <section className="lg:col-span-2 space-y-4">
            {/* Recommendations */}
            <Panel
              title="AI Stack Recommendation"
              icon={<Lightbulb className="h-3.5 w-3.5 text-amber-300" />}
              action={
                <button
                  type="button"
                  onClick={applyRecommendations}
                  className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded border border-white/10 text-[#c4b5fd] hover:border-white/25 hover:text-white transition"
                >
                  Use recommendation
                </button>
              }
            >
              <div className="space-y-2">
                {recSet.recommendations.map((r) => (
                  <div key={r.key + r.valueId} className="rounded-lg border border-white/5 bg-black/20 px-3 py-2">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[10px] uppercase tracking-wider text-[#6e7681]">{r.label}</span>
                      <span className="text-[11.5px] font-semibold text-[#e6edf3]">{r.value}</span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#8b949e]">{r.why}</p>
                  </div>
                ))}
              </div>
              {!knowledge && (
                <p className="mt-3 flex items-start gap-1.5 text-[11px] text-amber-300/80">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-px" />
                  These are generic defaults. Run Repository Analysis so recommendations reflect your actual code.
                </p>
              )}
            </Panel>

            {/* Configuration */}
            <Panel title="Backend Configuration" icon={<Settings2 className="h-3.5 w-3.5 text-[#8b949e]" />}>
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
            </Panel>

            {/* Preview */}
            <Panel title="Generation Preview" icon={<Sparkles className="h-3.5 w-3.5 text-[#a78bfa]" />}>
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
            </Panel>

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-[11.5px] text-red-300">
                <AlertCircle className="h-4 w-4 shrink-0 mt-px" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] text-[#6e7681]">
                {progress || (readyToGenerate ? "Ready to generate." : "Connect a repository or database first.")}
              </span>
              <button
                type="button"
                onClick={generate}
                disabled={!readyToGenerate || loading}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed"
                style={{
                  background:
                    readyToGenerate && !loading
                      ? `linear-gradient(135deg, ${s.accent}, ${ACCENT})`
                      : "rgba(255,255,255,0.05)",
                  color: readyToGenerate && !loading ? "#fff" : "#8b949e",
                  boxShadow: readyToGenerate && !loading ? `0 0 32px -8px ${s.glow}` : undefined,
                }}
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                {loading ? "Generating…" : result ? "Regenerate Backend" : "Generate Backend"}
              </button>
            </div>
          </section>
        </div>

        {/* Artifacts */}
        {result && (
          <section className="rounded-xl border border-white/8 bg-white/[0.015] p-5">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <div className="text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e]">
                  Generated Artifacts
                </div>
                <p className="mt-1.5 text-[12px] text-[#8b949e] max-w-3xl">{result.summary}</p>
                <p className="mt-1 text-[10.5px] text-[#4a5560] font-mono">
                  {result.files.length} files · {optionById(BACKEND_FRAMEWORKS, result.config.framework)?.label} ·{" "}
                  {optionById(BACKEND_DATABASES, result.config.database)?.label} ·{" "}
                  {new Date(result.generatedAt).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={downloadZip}
                className="shrink-0 inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold border border-white/10 text-[#e6edf3] hover:border-white/25 transition"
              >
                <Download className="h-3.5 w-3.5" />
                backend.zip
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 mb-3">
              <Chip on={category === "all"} onClick={() => setCategory("all")}>
                All ({result.files.length})
              </Chip>
              {categories.map(([c, n]) => (
                <Chip key={c} on={category === c} onClick={() => setCategory(c)}>
                  {c} ({n})
                </Chip>
              ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,320px)_1fr]">
              <div className="max-h-[420px] overflow-auto rounded-lg border border-white/5 bg-black/20 divide-y divide-white/5">
                {visibleFiles.map((f) => (
                  <button
                    key={f.path}
                    type="button"
                    onClick={() => setOpenFile(f)}
                    className={`w-full text-left px-3 py-2 flex items-center gap-2 transition ${
                      openFile?.path === f.path ? "bg-white/[0.06]" : "hover:bg-white/[0.03]"
                    }`}
                  >
                    <FileCode2 className="h-3.5 w-3.5 text-[#6e7681] shrink-0" />
                    <span className="text-[11px] font-mono text-[#e6edf3] truncate">{f.path}</span>
                  </button>
                ))}
              </div>

              <div className="rounded-lg border border-white/5 bg-black/30 min-h-[240px] max-h-[420px] overflow-auto">
                {openFile ? (
                  <>
                    <div className="sticky top-0 flex items-center justify-between gap-3 px-3 py-2 border-b border-white/5 bg-[#0a0c10]/90 backdrop-blur">
                      <span className="text-[11px] font-mono text-[#e6edf3] truncate">{openFile.path}</span>
                      <button
                        type="button"
                        onClick={() => downloadFile(openFile)}
                        className="shrink-0 text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded border border-white/10 text-[#8b949e] hover:text-white"
                      >
                        Download
                      </button>
                    </div>
                    <pre className="p-3 text-[11px] leading-relaxed font-mono text-[#c9d1d9] whitespace-pre-wrap break-words">
                      {openFile.content}
                    </pre>
                  </>
                ) : (
                  <div className="h-full flex items-center justify-center text-[11.5px] text-[#6e7681] py-16">
                    Select a file to preview its source.
                  </div>
                )}
              </div>
            </div>

            {result.endpoints.length > 0 && (
              <div className="mt-5">
                <div className="text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e] mb-2">
                  API Surface ({result.endpoints.length})
                </div>
                <div className="max-h-[220px] overflow-auto rounded-lg border border-white/5 bg-black/20 divide-y divide-white/5">
                  {result.endpoints.map((e, i) => (
                    <div key={i} className="flex items-center gap-3 px-3 py-1.5 text-[11px]">
                      <span className="font-mono font-semibold text-[#a78bfa] w-14 shrink-0">{e.method}</span>
                      <span className="font-mono text-[#e6edf3] truncate flex-1">{e.path}</span>
                      {e.auth && <span className="text-[10px] text-[#6e7681] shrink-0">{e.auth}</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {result.notes.length > 0 && (
              <ul className="mt-4 space-y-1 text-[11.5px] text-[#8b949e] list-disc pl-4">
                {result.notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- primitives */

function Panel({
  title,
  icon,
  action,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-white/8 bg-white/[0.015] p-5">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e]">
          {icon}
          {title}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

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

function Detected({ label, items }: { label: string; items: string[] }) {
  const clean = items.filter(Boolean);
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] uppercase tracking-wider text-[#6e7681]">{label}</span>
        <span className="text-[10px] font-mono text-[#8b949e]">{clean.length}</span>
      </div>
      <div className="mt-1 text-[11px] text-[#8b949e] truncate">
        {clean.length ? clean.slice(0, 6).join(", ") + (clean.length > 6 ? "…" : "") : "—"}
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
