// src/stores/project-knowledge.store.ts
// Shared Project Knowledge — the single cached brain that every AI Specialist reads from.
// Repository Analyst runs once, writes here; Database / Backend / Migration / Query /
// Docs / Security specialists all consume the same object without re-scanning.
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export interface KnowledgeEntity {
  name: string;
  description?: string;
  fields?: { name: string; type?: string; note?: string }[];
  source?: string[]; // repo file paths that mention it
}

export interface KnowledgeRelationship {
  from: string;
  to: string;
  kind: "one-to-one" | "one-to-many" | "many-to-many" | "reference";
  via?: string;
}

export interface KnowledgeApi {
  method?: string;
  path: string;
  handler?: string;
  file?: string;
  purpose?: string;
}

export interface KnowledgeForm {
  name: string;
  fields?: string[];
  validation?: string[];
  file?: string;
}

export interface KnowledgeEnum {
  name: string;
  values: string[];
  file?: string;
}

export interface KnowledgeWorkflow {
  name: string;
  steps: string[];
}

export interface KnowledgeAuth {
  strategy?: string;
  providers?: string[];
  roles?: string[];
  permissions?: string[];
  notes?: string;
}

export interface ProjectKnowledge {
  version: 1;
  entities: KnowledgeEntity[];
  modules: { name: string; description?: string; files?: string[] }[];
  relationships: KnowledgeRelationship[];
  apis: KnowledgeApi[];
  forms: KnowledgeForm[];
  enums: KnowledgeEnum[];
  workflows: KnowledgeWorkflow[];
  auth: KnowledgeAuth;
  techStack: { language?: string; frameworks?: string[]; databases?: string[]; libraries?: string[] };
  summary?: string;
  // provenance
  sourceRepo?: string;
  sourceBranch?: string;
  sourceFileCount?: number;
  analyzedAt?: string;
  analyzedBy?: string; // model id
}

interface ProjectKnowledgeState {
  knowledge: ProjectKnowledge | null;
  loading: boolean;
  error: string | null;
  setKnowledge: (k: ProjectKnowledge | null) => void;
  setLoading: (b: boolean) => void;
  setError: (e: string | null) => void;
  clear: () => void;
}

export const useProjectKnowledgeStore = create<ProjectKnowledgeState>()(
  persist(
    (set) => ({
      knowledge: null,
      loading: false,
      error: null,
      setKnowledge: (knowledge) => set({ knowledge, error: null }),
      setLoading: (loading) => set({ loading }),
      setError: (error) => set({ error }),
      clear: () => set({ knowledge: null, error: null, loading: false }),
    }),
    {
      name: "schemapilot-project-knowledge",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ knowledge: s.knowledge }),
    },
  ),
);

/** Compact string form of the knowledge — inject into any specialist's AI system prompt. */
export function knowledgeToPromptContext(k: ProjectKnowledge | null): string {
  if (!k) return "";
  const lines: string[] = [];
  lines.push("=== SHARED PROJECT KNOWLEDGE (from Repository Analyst) ===");
  if (k.summary) lines.push(`Summary: ${k.summary}`);
  if (k.sourceRepo) lines.push(`Source: ${k.sourceRepo}@${k.sourceBranch ?? "?"} (${k.sourceFileCount ?? 0} files, analyzed ${k.analyzedAt ?? "?"})`);
  if (k.techStack) {
    const t = k.techStack;
    lines.push(
      `Tech: lang=${t.language ?? "?"} | frameworks=${(t.frameworks ?? []).join(",")} | dbs=${(t.databases ?? []).join(",")} | libs=${(t.libraries ?? []).slice(0, 12).join(",")}`,
    );
  }
  if (k.entities?.length) {
    lines.push(`Entities (${k.entities.length}):`);
    for (const e of k.entities.slice(0, 40)) {
      const fields = (e.fields ?? []).map((f) => `${f.name}${f.type ? ":" + f.type : ""}`).join(", ");
      lines.push(`  - ${e.name}${fields ? ` { ${fields} }` : ""}`);
    }
  }
  if (k.relationships?.length) {
    lines.push(`Relationships (${k.relationships.length}):`);
    for (const r of k.relationships.slice(0, 60)) {
      lines.push(`  - ${r.from} --${r.kind}${r.via ? `(via ${r.via})` : ""}--> ${r.to}`);
    }
  }
  if (k.enums?.length) {
    lines.push(`Enums: ${k.enums.map((e) => `${e.name}[${e.values.join("|")}]`).join("; ")}`);
  }
  if (k.apis?.length) {
    lines.push(`APIs (${k.apis.length}):`);
    for (const a of k.apis.slice(0, 30)) lines.push(`  - ${a.method ?? "GET"} ${a.path}${a.purpose ? ` — ${a.purpose}` : ""}`);
  }
  if (k.auth) {
    lines.push(`Auth: ${k.auth.strategy ?? "?"} | providers=${(k.auth.providers ?? []).join(",")} | roles=${(k.auth.roles ?? []).join(",")}`);
  }
  if (k.workflows?.length) {
    lines.push(`Workflows: ${k.workflows.map((w) => w.name).join(", ")}`);
  }
  lines.push("=== END SHARED PROJECT KNOWLEDGE ===");
  return lines.join("\n");
}
