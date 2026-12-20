// src/routes/_dashboard.backend.tsx
// Backend Architect — independent module for analyzing frontend repos,
// configuring backend stacks, generating production-ready code, and downloading artifacts.
import { useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import JSZip from "jszip";
import { AlertCircle, Loader2, Play } from "lucide-react";

import { getSpecialist } from "@/lib/specialists";
import { useGithubStore } from "@/stores/github.store";
import { useConnectionStore } from "@/stores/connection.store";
import { useAiSettingsStore } from "@/stores/ai-settings.store";
import { authedFetch } from "@/lib/api";
import {
  useProjectKnowledgeStore,
  knowledgeToPromptContext,
} from "@/stores/project-knowledge.store";
import {
  useBackendGenerationStore,
  type GeneratedFile,
  type BackendGenerationResult,
} from "@/stores/backend-generation.store";
import {
  configToPrompt,
  estimateGeneration,
  recommendStack,
} from "@/lib/backend-stacks";
import {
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

import { BackendHeaderProgress } from "@/components/architect/backend/BackendHeaderProgress";
import { BackendStackConfigurator } from "@/components/architect/backend/BackendStackConfigurator";
import { BackendScopeTargetSelector } from "@/components/architect/backend/BackendScopeTargetSelector";
import { BackendArtifactViewer } from "@/components/architect/backend/BackendArtifactViewer";
import { BackendQualityReport } from "@/components/architect/backend/BackendQualityReport";
import { BackendHistoryPanel } from "@/components/architect/backend/BackendHistoryPanel";

export const Route = createFileRoute("/_dashboard/backend")({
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

  const requirements = useMemo(
    () => discoverRequirements(knowledge, entities),
    [knowledge, entities],
  );

  const apiModules = useMemo(
    () => inferApiSurface(entities, knowledge, config.apiStyle),
    [entities, knowledge, config.apiStyle],
  );
  const endpointCount = useMemo(() => countApiSurface(apiModules), [apiModules]);

  const structure = useMemo(
    () => projectStructure(config, scope, target),
    [config, scope, target],
  );
  const compatibility = useMemo(() => checkCompatibility(config), [config]);

  const outputEstimate = useMemo(
    () => estimateOutput(entities, config, scope, endpointCount),
    [entities, config, scope, endpointCount],
  );

  const estimate = useMemo(() => estimateGeneration(entities, config), [entities, config]);

  const readyToGenerate = !!knowledge || !!schema;

  const quality = useMemo(() => {
    if (!result) return null;
    return result.quality ?? buildQualityReport(result.files, result.config, result.scope ?? scope);
  }, [result, scope]);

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
      const res = await authedFetch("/api/architect/generate-backend", {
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

  return (
    <div className="h-full overflow-auto">
      <div className="max-w-6xl mx-auto px-8 py-10 space-y-6">
        {/* Header & Pipeline Step Tracker */}
        <BackendHeaderProgress
          repo={repo}
          activeDb={active}
          knowledge={knowledge}
          schema={schema}
          requirements={requirements}
          steps={steps}
          entities={entities}
        />

        {/* Stack Configuration & Preview */}
        <BackendStackConfigurator
          config={config}
          knowledge={knowledge}
          smartRec={smartRec}
          compatibility={compatibility}
          estimate={estimate}
          setConfig={setConfig}
          toggleOption={toggleOption}
          toggleAuthz={toggleAuthz}
          applyRecommendations={applyRecommendations}
        />

        {/* Scope, Target & Architecture Explorer */}
        <BackendScopeTargetSelector
          config={config}
          scope={scope}
          target={target}
          smartRec={smartRec}
          endpointCount={endpointCount}
          entities={entities}
          apiModules={apiModules}
          structure={structure}
          outputEstimate={outputEstimate}
          setTarget={setTarget}
          toggleScope={toggleScope}
          setScopeAll={setScopeAll}
        />

        {/* Action Controls & Status/Errors */}
        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-[11.5px] text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0 mt-px" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-2">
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

        {/* Quality Report & Summary */}
        {result && quality && <BackendQualityReport result={result} quality={quality} />}

        {/* Generated Artifacts File Explorer */}
        {result && (
          <BackendArtifactViewer
            result={result}
            onDownloadFile={downloadFile}
            onZipOf={zipOf}
            onDownloadZip={downloadZip}
          />
        )}

        {/* Generation History Drawer */}
        <BackendHistoryPanel
          history={history}
          onRestore={restoreGeneration}
          onRemove={removeGeneration}
          onZipOf={zipOf}
        />
      </div>
    </div>
  );
}
