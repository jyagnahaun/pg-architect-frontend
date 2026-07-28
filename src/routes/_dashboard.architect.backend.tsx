// src/routes/_dashboard.architect.backend.tsx
// Backend Architect — analyze the frontend repo, configure the target stack,
// generate a production-ready backend, browse and download the artifacts.
import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertCircle,
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ChevronRight,
  Circle,
  Cloud,
  Database,
  Download,
  FileCode2,
  FileText,

  FolderTree,
  GaugeCircle,
  GitBranch,
  History,
  Layers,
  Loader2,
  Lightbulb,
  Network,
  Play,
  Plug,
  Radar,
  Server,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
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
  BACKEND_ORMS,
  EXTRA_OPTIONS,
  VALIDATION_LIBS,
  configToPrompt,
  estimateGeneration,
  optionById,
  ormsFor,
  recommendStack,
  validationFor,
  type StackOption,
} from "@/lib/backend-stacks";
import {
  ARTIFACT_GROUPS,
  GENERATION_SCOPE,
  GENERATION_TARGETS,
  SCOPE_GROUPS,
  buildQualityReport,
  checkCompatibility,
  countApiSurface,
  discoverRequirements,
  estimateOutput,
  inferApiSurface,
  projectStructure,
  recommendArchitecture,
  scopeToPrompt,
  targetById,
} from "@/lib/backend-intel";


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
    scope,
    target,
    result,
    history,
    loading,
    error,
    progress,
    acceptedRecommendations,
    setConfig,
    replaceConfig,
    toggleOption,
    toggleAuthz,
    toggleScope,
    setScopeAll,
    setTarget,
    setResult,
    restoreGeneration,
    removeGeneration,
    setLoading,
    setError,
    setProgress,
    setAccepted,
  } = useBackendGenerationStore();

  const [openFile, setOpenFile] = useState<GeneratedFile | null>(null);
  const [category, setCategory] = useState<string>("all");
  const [compareId, setCompareId] = useState<string | null>(null);

  const recSet = useMemo(
    () => recommendStack(knowledge, active?.engine ?? active?.dbType ?? null),
    [knowledge, active],
  );

  const smartRec = useMemo(
    () => recommendArchitecture(knowledge, active?.engine ?? active?.dbType ?? null),
    [knowledge, active],
  );

  const entities = useMemo(() => {
    const fromKnowledge = (knowledge?.entities ?? []).map((e) => e.name);
    if (fromKnowledge.length) return fromKnowledge;
    return (schema?.tables ?? []).map((t: any) => t.name);
  }, [knowledge, schema]);

  const requirements = useMemo(() => discoverRequirements(knowledge, entities), [knowledge, entities]);

  const apiModules = useMemo(
    () => inferApiSurface(entities, knowledge, config.apiStyle),
    [entities, knowledge, config.apiStyle],
  );
  const endpointCount = useMemo(() => countApiSurface(apiModules), [apiModules]);

  const structure = useMemo(() => projectStructure(config, scope, target), [config, scope, target]);
  const compatibility = useMemo(() => checkCompatibility(config), [config]);
  const compatIssues = compatibility.filter((c) => !c.ok);

  const outputEstimate = useMemo(
    () => estimateOutput(entities, config, scope, endpointCount),
    [entities, config, scope, endpointCount],
  );

  const estimate = useMemo(() => estimateGeneration(entities, config), [entities, config]);

  const ormChoices = useMemo(
    () => ormsFor(config.framework, config.database),
    [config.framework, config.database],
  );
  const validationChoices = useMemo(() => validationFor(config.framework), [config.framework]);

  const readyToGenerate = !!knowledge || !!schema;

  const quality = useMemo(() => {
    if (!result) return null;
    return result.quality ?? buildQualityReport(result.files, result.config, result.scope ?? scope);
  }, [result, scope]);

  const compareTo = useMemo(
    () => history.find((h) => h.id === compareId) ?? null,
    [history, compareId],
  );

  // Keep the file preview consistent when the active generation changes.
  useEffect(() => {
    setOpenFile(null);
    setCategory("all");
  }, [result?.id]);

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
      const tgt = targetById(target);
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
          extraInstructions: [
            `Generation target: ${tgt.label}. ${tgt.instructions}`,
            scopeToPrompt(scope),
            `Expected API surface (${endpointCount} endpoints) grouped by module:`,
            apiModules
              .slice(0, 25)
              .map(
                (m) =>
                  `${m.module}: ${m.endpoints.map((e) => `${e.method} ${e.path}`).join(", ")}`,
              )
              .join("\n"),
          ]
            .join("\n\n")
            .slice(0, 4000),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || `Generation failed (${res.status})`);
      }
      const files = data.result.files ?? [];
      setResult({
        ...data.result,
        id:
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : String(Date.now()),
        generatedAt: new Date().toISOString(),
        config,
        scope,
        target,
        model,
        quality: buildQualityReport(files, config, scope),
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

  const zipOf = async (files: GeneratedFile[], name: string, gen = result) => {
    const { default: JSZip } = await import("jszip");
    const zip = new JSZip();
    for (const f of files) zip.file(f.path, f.content);
    if (gen) {
      zip.file(
        "GENERATION.md",
        `# Generated Backend\n\n${gen.summary}\n\n## Stack\n\n${configToPrompt(gen.config)}\n\n## Notes\n\n${gen.notes.map((n) => `- ${n}`).join("\n")}\n`,
      );
    }
    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadZip = async () => {
    if (!result) return;
    await zipOf(result.files, "backend.zip");
  };

  const categories = useMemo(() => {
    if (!result) return [];
    const map = new Map<string, number>();
    for (const f of result.files) map.set(f.category, (map.get(f.category) ?? 0) + 1);
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [result]);

  /** Files grouped into the high-level artifact groups (Backend, Security, …). */
  const artifactGroups = useMemo(() => {
    if (!result) return [];
    return ARTIFACT_GROUPS.map((g) => ({
      title: g.title,
      files: result.files.filter((f) => g.categories.includes(f.category)),
      categories: g.categories.filter((c) => result.files.some((f) => f.category === c)),
    })).filter((g) => g.files.length > 0);
  }, [result]);

  const visibleFiles = useMemo(() => {
    if (!result) return [];
    if (category === "all") return result.files;
    if (category.startsWith("group:")) {
      const g = artifactGroups.find((x) => x.title === category.slice(6));
      return g?.files ?? [];
    }
    return result.files.filter((f) => f.category === category);
  }, [result, category, artifactGroups]);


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

        {/* 1 — AI Backend Requirements Discovery */}
        <Panel
          title="AI Backend Requirements Discovery"
          icon={<Radar className="h-3.5 w-3.5 text-[#a78bfa]" />}
          action={
            <span className="text-[10px] font-mono text-[#4a5560]">
              {requirements.length} requirement groups detected
            </span>
          }
        >
          {requirements.length === 0 ? (
            <div className="rounded-lg border border-dashed border-white/10 bg-black/20 px-4 py-6 text-center">
              <p className="text-[11.5px] text-[#8b949e]">
                Nothing discovered yet. Run Repository Analysis so the architect can infer authentication,
                roles, modules, entities, APIs, integrations and infrastructure needs from your code.
              </p>
              <Link
                to="/architect/repository"
                className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#a78bfa] hover:text-white"
              >
                Run Repository Analysis <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {requirements.map((g) => (
                <div key={g.id} className="rounded-lg border border-white/5 bg-black/20 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase tracking-wider text-[#6e7681]">{g.title}</span>
                    {typeof g.count === "number" && (
                      <span className="text-[10px] font-mono text-[#6e7681]">{g.count}</span>
                    )}
                  </div>
                  {g.headline && (
                    <div className="mt-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      {g.headline}
                    </div>
                  )}
                  {g.reason && (
                    <p className="mt-1.5 text-[11px] leading-relaxed text-[#8b949e]">{g.reason}</p>
                  )}
                  {g.items.length > 0 && (
                    <ul className="mt-2 space-y-0.5 max-h-[132px] overflow-auto pr-1">
                      {g.items.slice(0, 24).map((it, i) => (
                        <li key={`${it.label}-${i}`} className="flex items-start gap-1.5 text-[11px] text-[#c9d1d9]">
                          <span
                            className="mt-1.5 h-1 w-1 rounded-full shrink-0"
                            style={{ background: s.accent }}
                          />
                          <span className="truncate" title={it.detail || it.label}>
                            {it.label}
                          </span>
                        </li>
                      ))}
                      {g.items.length > 24 && (
                        <li className="text-[10.5px] text-[#4a5560] pl-2.5">
                          +{g.items.length - 24} more
                        </li>
                      )}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </Panel>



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
            {/* 2 — AI Architecture Recommendation */}
            <Panel
              title="AI Architecture Recommendation"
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

            {/* 10 — Technology Compatibility Check */}
            <Panel
              title="Technology Compatibility Check"
              icon={<Plug className="h-3.5 w-3.5 text-[#22d3ee]" />}
              action={
                <span
                  className={`text-[10px] font-semibold uppercase tracking-wider ${
                    compatIssues.length ? "text-amber-300" : "text-emerald-300"
                  }`}
                >
                  {compatIssues.length ? `${compatIssues.length} warning${compatIssues.length === 1 ? "" : "s"}` : "Compatible"}
                </span>
              }
            >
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
          </section>
        </div>

        {/* 13 — Generation target registry (future-ready) */}
        <Panel
          title="Generation Target"
          icon={<Boxes className="h-3.5 w-3.5 text-[#a78bfa]" />}
          action={<span className="text-[10px] font-mono text-[#4a5560]">pluggable generators</span>}
        >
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
        </Panel>

        {/* 3 — Generation Scope */}
        <Panel
          title="Generation Scope"
          icon={<Layers className="h-3.5 w-3.5 text-[#60a5fa]" />}
          action={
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
          }
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SCOPE_GROUPS.map((g) => (
              <div key={g}>
                <FieldLabel>{g}</FieldLabel>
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
        </Panel>

        {/* 4 — Backend Architecture Preview */}
        <Panel title="Backend Architecture Preview" icon={<Network className="h-3.5 w-3.5 text-[#22d3ee]" />}>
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
                value={config.authz.map((a) => optionById(AUTHZ_MODELS, a)?.label ?? a).join(", ") || "None"}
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
        </Panel>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* 5 — API Discovery Preview */}
          <Panel
            title="API Discovery Preview"
            icon={<Cloud className="h-3.5 w-3.5 text-[#60a5fa]" />}
            action={<span className="text-[10px] font-mono text-[#4a5560]">{endpointCount} endpoints</span>}
          >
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
          </Panel>

          {/* 6 — Project Structure Preview */}
          <Panel title="Project Structure Preview" icon={<FolderTree className="h-3.5 w-3.5 text-[#eab308]" />}>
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
          </Panel>
        </div>

        {/* 9 — Estimated Generation Summary */}
        <Panel
          title="Estimated Generation Summary"
          icon={<GaugeCircle className="h-3.5 w-3.5 text-[#10b981]" />}
          action={
            <span className="text-[10px] font-mono text-[#4a5560]">
              ~{outputEstimate.files} files · ~{outputEstimate.seconds}s
            </span>
          }
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
            {outputEstimate.lines.map((l) => (
              <Stat key={l.label} label={l.label} value={l.value} />
            ))}
            <Stat label="Estimated Files" value={outputEstimate.files} />
            <Stat label="Estimated Time" value={`~${outputEstimate.seconds}s`} />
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


        {/* 8 — AI Quality Report */}
        {result && quality && (
          <Panel
            title="AI Quality Report"
            icon={<GaugeCircle className="h-3.5 w-3.5 text-emerald-400" />}
            action={
              <span className="text-[11px] font-semibold" style={{ color: scoreColor(quality.overall) }}>
                Overall {quality.overall}/100
              </span>
            }
          >
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {quality.scores.map((q) => (
                <div key={q.label} className="rounded-lg border border-white/5 bg-black/20 px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#c9d1d9]">{q.label}</span>
                    <span className="text-[12px] font-semibold" style={{ color: scoreColor(q.score) }}>
                      {q.score}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1 rounded-full bg-white/8 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${q.score}%`, background: scoreColor(q.score) }}
                    />
                  </div>
                  <p className="mt-1.5 text-[10.5px] leading-relaxed text-[#8b949e]">{q.note}</p>
                </div>
              ))}
            </div>
            {quality.recommendations.length > 0 && (
              <div className="mt-3">
                <FieldLabel>Recommended improvements</FieldLabel>
                <ul className="space-y-1">
                  {quality.recommendations.map((g: string) => (
                    <li key={g} className="flex items-start gap-1.5 text-[11px] text-[#c9a15a]">
                      <AlertTriangle className="h-3 w-3 mt-px shrink-0" />
                      {g}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Panel>
        )}

        {/* 11 — Professional Implementation Summary */}
        {result && (
          <Panel title="Implementation Summary" icon={<FileText className="h-3.5 w-3.5 text-[#60a5fa]" />}>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 mb-3">
              <Stat label="Files generated" value={result.files.length} />
              <Stat label="Entities" value={result.entities.length} />
              <Stat label="Endpoints" value={result.endpoints.length} />
              <Stat label="Framework" value={optionById(BACKEND_FRAMEWORKS, result.config.framework)?.label ?? result.config.framework} />
              <Stat label="Database" value={optionById(BACKEND_DATABASES, result.config.database)?.label ?? result.config.database} />
              <Stat label="Architecture" value={optionById(ARCHITECTURES, result.config.architecture)?.label ?? result.config.architecture} />
            </div>
            <p className="text-[12px] leading-relaxed text-[#c9d1d9]">{result.summary}</p>
            {result.notes.length > 0 && (
              <ul className="mt-3 space-y-1 text-[11.5px] text-[#8b949e] list-disc pl-4">
                {result.notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            )}
          </Panel>
        )}

        {/* 7 — Generated Artifacts, grouped */}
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

            {/* Group summary with per-group download */}
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 mb-4">
              {artifactGroups.map((g) => (
                <div key={g.title} className="rounded-lg border border-white/5 bg-black/20 px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setCategory(`group:${g.title}`)}
                      className={`text-[11.5px] font-semibold text-left hover:text-white transition ${
                        category === `group:${g.title}` ? "text-[#c4b5fd]" : "text-[#e6edf3]"
                      }`}
                    >
                      {g.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => zipOf(g.files, `${g.title.toLowerCase().replace(/\s+/g, "-")}.zip`)}
                      title={`Download ${g.title} artifacts`}
                      className="shrink-0 text-[#6e7681] hover:text-white transition"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-1 text-[10.5px] font-mono text-[#6e7681]">
                    {g.files.length} files · {g.categories.join(", ")}
                  </div>
                </div>
              ))}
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
          </section>
        )}

        {/* 12 — Generation History */}
        {history.length > 0 && (
          <Panel
            title="Generation History"
            icon={<History className="h-3.5 w-3.5 text-[#8b949e]" />}
            action={<span className="text-[10px] font-mono text-[#4a5560]">{history.length} runs</span>}
          >
            <div className="rounded-lg border border-white/5 bg-black/20 divide-y divide-white/5">
              {history.map((h) => (
                <div key={h.id ?? h.generatedAt} className="flex items-center gap-3 px-3 py-2.5">
                  <span
                    className="h-1.5 w-1.5 rounded-full shrink-0"
                    style={{ background: h.files.length ? "#10b981" : "#ef4444" }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11.5px] text-[#e6edf3] truncate">
                      {optionById(BACKEND_FRAMEWORKS, h.config.framework)?.label ?? h.config.framework} ·{" "}
                      {optionById(BACKEND_DATABASES, h.config.database)?.label ?? h.config.database} ·{" "}
                      {h.files.length} files
                    </div>
                    <div className="text-[10px] font-mono text-[#6e7681]">
                      {new Date(h.generatedAt).toLocaleString()} ·{" "}
                      {h.files.length ? "success" : "failed"}
                      {h.quality ? ` · quality ${h.quality.overall}/100` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (h.id) restoreGeneration(h.id);
                      setOpenFile(null);
                      setCategory("all");
                    }}
                    className="shrink-0 text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded border border-white/10 text-[#8b949e] hover:text-white"
                  >
                    Restore
                  </button>
                  <button
                    type="button"
                    onClick={() => zipOf(h.files, "backend.zip", h)}
                    title="Download this generation"
                    className="shrink-0 text-[#6e7681] hover:text-white transition"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => h.id && removeGeneration(h.id)}
                    title="Remove from history"
                    className="shrink-0 text-[#6e7681] hover:text-red-400 transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}

            </div>
          </Panel>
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

/** Score → traffic-light colour used by the quality report. */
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
