// src/components/architect/backend/BackendArtifactViewer.tsx
import React, { useMemo, useState } from "react";
import { Download, FileCode2 } from "lucide-react";
import { BACKEND_DATABASES, BACKEND_FRAMEWORKS, optionById } from "@/lib/backend-stacks";
import { ARTIFACT_GROUPS } from "@/lib/backend-intel";
import type { GeneratedFile, BackendGenerationResult } from "@/stores/backend-generation.store";

export interface BackendArtifactViewerProps {
  result: BackendGenerationResult;
  onDownloadFile: (f: GeneratedFile) => void;
  onZipOf: (files: GeneratedFile[], name: string, gen?: BackendGenerationResult | null) => Promise<void>;
  onDownloadZip: () => Promise<void>;
}

export const BackendArtifactViewer: React.FC<BackendArtifactViewerProps> = ({
  result,
  onDownloadFile,
  onZipOf,
  onDownloadZip,
}) => {
  const [openFile, setOpenFile] = useState<GeneratedFile | null>(null);
  const [category, setCategory] = useState<string>("all");

  const categories = useMemo(() => {
    const map = new Map<string, number>();
    for (const f of result.files) map.set(f.category, (map.get(f.category) ?? 0) + 1);
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [result]);

  const artifactGroups = useMemo(() => {
    return ARTIFACT_GROUPS.map((g) => ({
      title: g.title,
      files: result.files.filter((f: GeneratedFile) => g.categories.includes(f.category)),
      categories: g.categories.filter((c) => result.files.some((f: GeneratedFile) => f.category === c)),
    })).filter((g) => g.files.length > 0);
  }, [result]);

  const visibleFiles = useMemo(() => {
    if (category === "all") return result.files;
    if (category.startsWith("group:")) {
      const g = artifactGroups.find((x) => x.title === category.slice(6));
      return g?.files ?? [];
    }
    return result.files.filter((f: GeneratedFile) => f.category === category);
  }, [result, category, artifactGroups]);

  return (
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
          onClick={onDownloadZip}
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
                onClick={() => onZipOf(g.files, `${g.title.toLowerCase().replace(/\s+/g, "-")}.zip`)}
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

      {/* Category filter chips */}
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

      {/* File Tree & Source Code Viewer */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,320px)_1fr]">
        <div className="max-h-[420px] overflow-auto rounded-lg border border-white/5 bg-black/20 divide-y divide-white/5">
          {visibleFiles.map((f: GeneratedFile) => (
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
                  onClick={() => onDownloadFile(openFile)}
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

      {/* API Surface List */}
      {result.endpoints.length > 0 && (
        <div className="mt-5">
          <div className="text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8b949e] mb-2">
            API Surface ({result.endpoints.length})
          </div>
          <div className="max-h-[220px] overflow-auto rounded-lg border border-white/5 bg-black/20 divide-y divide-white/5">
            {result.endpoints.map((e: { method: string; path: string; auth?: string }, i: number) => (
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
  );
};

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
