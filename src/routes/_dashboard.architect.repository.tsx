// src/routes/_dashboard.architect.repository.tsx
// Repository Analyst — runs once, stores shared Project Knowledge for every other specialist.
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  FolderSearch,
  Sparkles,
  Loader2,
  RefreshCw,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Database as DatabaseIcon,
  Layers,
  Network,
  ShieldCheck,
  Workflow,
  ListTree,
} from "lucide-react";
import { useGithubStore } from "@/stores/github.store";
import { useProjectKnowledgeStore } from "@/stores/project-knowledge.store";
import { useAiSettingsStore } from "@/stores/ai-settings.store";
import { authedFetch } from "@/lib/api";
import { getSpecialist } from "@/lib/specialists";

export const Route = createFileRoute("/_dashboard/architect/repository")({
  head: () => ({ meta: [{ title: "Repository Analyst — SchemaPilot" }] }),
  component: RepositoryAnalystPage,
});

function RepositoryAnalystPage() {
  const s = getSpecialist("repository")!;
  const Icon = s.icon;
  const scan = useGithubStore((g) => g.scan);
  const selectedRepo = useGithubStore((g) => g.selectedRepo);
  const { knowledge, loading, error, setKnowledge, setLoading, setError, clear } =
    useProjectKnowledgeStore();
  const { provider, model, apiKey } = useAiSettingsStore();
  const [progressStep, setProgressStep] = useState<string>("");

  const canAnalyze = !!scan && scan.files.length > 0 && !!selectedRepo;

  const runAnalysis = async () => {
    if (!canAnalyze || !scan || !selectedRepo) return;
    setLoading(true);
    setError(null);
    setProgressStep("Preparing files…");
    try {
      setProgressStep(`Analyzing ${scan.files.length} files with ${model}…`);
      const res = await authedFetch("/api/architect/analyze-repo", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-ai-provider": provider,
          "x-ai-model": model,
          "x-ai-api-key": apiKey || "",
        },
        body: JSON.stringify({
          repoFullName: selectedRepo.full_name,
          branch: scan.branch,
          topLevel: scan.topLevel,
          files: scan.files.map((f) => ({ path: f.path, content: f.content, kind: f.kind })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Analysis failed");
      setKnowledge({ ...data.knowledge, analyzedBy: model });
      setProgressStep("");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full overflow-auto">
      <div className="max-w-6xl mx-auto px-8 py-10">
        {/* Header */}
        <div className="flex items-start justify-between gap-6 mb-8">
          <div className="flex items-center gap-4">
            <div
              className="h-12 w-12 rounded-xl flex items-center justify-center border"
              style={{
                background: `linear-gradient(135deg, ${s.accent}22, transparent)`,
                borderColor: `${s.accent}55`,
                boxShadow: `0 0 32px -8px ${s.glow}`,
              }}
            >
              <Icon className="h-6 w-6" style={{ color: s.accent }} />
            </div>
            <div>
              <h1 className="page-title text-2xl">{s.title}</h1>
              <p className="text-xs text-[#8b949e] mt-1 max-w-xl">
                Runs once — every other specialist reads the same shared knowledge from cache.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {knowledge && (
              <button
                onClick={clear}
                className="text-xs px-3 py-1.5 rounded-md border border-white/10 text-[#8b949e] hover:text-[#e6edf3] hover:border-white/20 transition flex items-center gap-1.5"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear
              </button>
            )}
            <button
              onClick={runAnalysis}
              disabled={!canAnalyze || loading}
              className="text-xs px-3.5 py-1.5 rounded-md border font-medium transition flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
              style={{
                background: `linear-gradient(135deg, ${s.accent}30, ${s.accent}10)`,
                borderColor: `${s.accent}66`,
                color: "#e6edf3",
                boxShadow: `0 0 20px -6px ${s.glow}`,
              }}
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : knowledge ? (
                <RefreshCw className="h-3.5 w-3.5" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {loading ? "Analyzing…" : knowledge ? "Re-analyze" : "Analyze Repository"}
            </button>
          </div>
        </div>

        {/* Prereq / source */}
        {!canAnalyze && (
          <div className="rounded-xl border border-white/10 bg-white/[0.015] p-6 mb-6 flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-sm">
              <div className="text-[#e6edf3] font-medium mb-1">Connect a repository first</div>
              <p className="text-xs text-[#8b949e] mb-3">
                Repository Analyst needs a scanned repository. Import one from GitHub, then return here to run the analysis once.
              </p>
              <Link
                to="/github"
                className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-white/10 text-[#e6edf3] hover:bg-white/5 transition"
              >
                Go to GitHub Import
              </Link>
            </div>
          </div>
        )}

        {canAnalyze && (
          <div className="rounded-xl border border-white/8 bg-white/[0.015] p-4 mb-6 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-[#c9d1d9]">
              <FolderSearch className="h-4 w-4 text-[#8b949e]" />
              <span className="font-medium">{selectedRepo!.full_name}</span>
              <span className="text-[#6e7681]">·</span>
              <span className="text-[#8b949e]">{scan!.branch}</span>
              <span className="text-[#6e7681]">·</span>
              <span className="text-[#8b949e]">{scan!.files.length} files</span>
            </div>
            {knowledge?.analyzedAt && (
              <span className="text-[10px] text-[#6e7681]">
                Last analyzed {new Date(knowledge.analyzedAt).toLocaleString()}
              </span>
            )}
          </div>
        )}

        {/* Progress / error */}
        {loading && progressStep && (
          <div className="rounded-lg border border-blue-500/30 bg-blue-500/5 p-3 mb-4 text-xs text-[#c9d1d9] flex items-center gap-2">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-400" />
            {progressStep}
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/5 p-3 mb-4 text-xs text-red-300 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-medium mb-0.5">Analysis failed</div>
              <div className="text-red-300/80">{error}</div>
            </div>
          </div>
        )}

        {/* Empty state */}
        {!knowledge && !loading && (
          <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.01] p-10 text-center">
            <Sparkles className="h-6 w-6 mx-auto mb-3" style={{ color: s.accent }} />
            <div className="text-sm font-semibold text-[#e6edf3] mb-1">No shared knowledge yet</div>
            <p className="text-xs text-[#8b949e] max-w-md mx-auto">
              Click <span className="text-[#e6edf3] font-medium">Analyze Repository</span> to
              extract entities, relationships, forms, APIs, enums, auth, and workflows once. All
              other specialists — Database, Backend, Migration, Query, Docs, Security — will read
              from this cache instead of re-scanning.
            </p>
          </div>
        )}

        {/* Knowledge view */}
        {knowledge && (
          <div className="space-y-5">
            <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-3 flex items-center gap-2 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              Shared Project Knowledge is cached and available to every specialist.
            </div>

            {knowledge.summary && (
              <Section title="Summary" icon={ListTree}>
                <p className="text-sm text-[#c9d1d9] leading-relaxed">{knowledge.summary}</p>
              </Section>
            )}

            <Section title="Tech Stack" icon={Layers}>
              <StackGrid label="Language" values={[knowledge.techStack?.language].filter(Boolean) as string[]} />
              <StackGrid label="Frameworks" values={knowledge.techStack?.frameworks ?? []} />
              <StackGrid label="Databases" values={knowledge.techStack?.databases ?? []} />
              <StackGrid label="Libraries" values={(knowledge.techStack?.libraries ?? []).slice(0, 20)} />
            </Section>

            <Section title={`Entities (${knowledge.entities.length})`} icon={DatabaseIcon}>
              {knowledge.entities.length === 0 ? (
                <Empty text="No entities detected." />
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {knowledge.entities.map((e) => (
                    <div key={e.name} className="rounded-md border border-white/8 bg-white/[0.015] p-3">
                      <div className="text-xs font-semibold text-[#e6edf3]">{e.name}</div>
                      {e.description && (
                        <div className="text-[11px] text-[#8b949e] mt-0.5">{e.description}</div>
                      )}
                      {!!e.fields?.length && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {e.fields.slice(0, 12).map((f) => (
                            <span
                              key={f.name}
                              className="text-[10px] px-1.5 py-0.5 rounded border border-white/10 text-[#c9d1d9] bg-white/[0.02]"
                            >
                              {f.name}
                              {f.type ? <span className="text-[#6e7681]">:{f.type}</span> : null}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Section>

            <Section title={`Relationships (${knowledge.relationships.length})`} icon={Network}>
              {knowledge.relationships.length === 0 ? (
                <Empty text="No relationships detected." />
              ) : (
                <ul className="text-xs text-[#c9d1d9] space-y-1">
                  {knowledge.relationships.map((r, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <span className="text-[#e6edf3] font-medium">{r.from}</span>
                      <span className="text-[10px] text-[#6e7681] uppercase tracking-wider">{r.kind}</span>
                      <span className="text-[#e6edf3] font-medium">{r.to}</span>
                      {r.via && <span className="text-[10px] text-[#6e7681]">via {r.via}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            <div className="grid gap-4 lg:grid-cols-2">
              <Section title={`APIs (${knowledge.apis.length})`} icon={Workflow}>
                {knowledge.apis.length === 0 ? (
                  <Empty text="No APIs detected." />
                ) : (
                  <ul className="space-y-1 text-xs text-[#c9d1d9]">
                    {knowledge.apis.slice(0, 40).map((a, i) => (
                      <li key={i}>
                        <span className="text-[#3b82f6] font-mono">{a.method || "GET"}</span>{" "}
                        <span className="font-mono">{a.path}</span>
                        {a.purpose && <span className="text-[#8b949e]"> — {a.purpose}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </Section>

              <Section title="Auth & RBAC" icon={ShieldCheck}>
                <KV k="Strategy" v={knowledge.auth?.strategy || "—"} />
                <KV k="Providers" v={(knowledge.auth?.providers ?? []).join(", ") || "—"} />
                <KV k="Roles" v={(knowledge.auth?.roles ?? []).join(", ") || "—"} />
                <KV k="Permissions" v={(knowledge.auth?.permissions ?? []).slice(0, 12).join(", ") || "—"} />
              </Section>
            </div>

            {!!knowledge.enums.length && (
              <Section title={`Enums (${knowledge.enums.length})`} icon={ListTree}>
                <div className="flex flex-wrap gap-2">
                  {knowledge.enums.map((e) => (
                    <div key={e.name} className="rounded-md border border-white/10 bg-white/[0.02] px-2 py-1 text-[11px]">
                      <span className="text-[#e6edf3] font-medium">{e.name}</span>
                      <span className="text-[#8b949e]"> [{e.values.join(" | ")}]</span>
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {!!knowledge.workflows.length && (
              <Section title={`Workflows (${knowledge.workflows.length})`} icon={Workflow}>
                <ul className="text-xs text-[#c9d1d9] space-y-2">
                  {knowledge.workflows.map((w, i) => (
                    <li key={i}>
                      <div className="text-[#e6edf3] font-medium">{w.name}</div>
                      <ol className="pl-4 list-decimal text-[#8b949e] space-y-0.5 mt-0.5">
                        {w.steps.map((step, j) => (
                          <li key={j}>{step}</li>
                        ))}
                      </ol>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            <div className="pt-2 text-[10px] text-[#6e7681]">
              Available to specialists via{" "}
              <code className="text-[#8b949e]">useProjectKnowledgeStore()</code>. Import{" "}
              <code className="text-[#8b949e]">knowledgeToPromptContext()</code> to inject into any
              AI system prompt.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-white/8 bg-white/[0.015] p-5">
      <div className="flex items-center gap-2 mb-3">
        <Icon className="h-3.5 w-3.5 text-[#8b949e]" />
        <div className="text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e]">
          {title}
        </div>
      </div>
      {children}
    </section>
  );
}

function StackGrid({ label, values }: { label: string; values: string[] }) {
  if (!values.length) return null;
  return (
    <div className="mb-2 last:mb-0">
      <div className="text-[10px] uppercase tracking-wider text-[#6e7681] mb-1">{label}</div>
      <div className="flex flex-wrap gap-1">
        {values.map((v) => (
          <span
            key={v}
            className="text-[11px] px-1.5 py-0.5 rounded border border-white/10 bg-white/[0.02] text-[#c9d1d9]"
          >
            {v}
          </span>
        ))}
      </div>
    </div>
  );
}

function KV({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline gap-2 text-xs py-0.5">
      <span className="text-[#6e7681] w-24 shrink-0">{k}</span>
      <span className="text-[#c9d1d9]">{v}</span>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="text-xs text-[#6e7681] italic">{text}</div>;
}
