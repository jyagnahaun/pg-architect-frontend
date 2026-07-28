// src/stores/backend-generation.store.ts
// Backend Architect state: the wizard configuration + the last generated backend.
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { DEFAULT_CONFIG, type BackendConfig } from "@/lib/backend-stacks";
import { DEFAULT_SCOPE, type QualityReport } from "@/lib/backend-intel";


export type ArtifactCategory =
  | "controllers"
  | "routes"
  | "services"
  | "repositories"
  | "models"
  | "dtos"
  | "validation"
  | "auth"
  | "rbac"
  | "middleware"
  | "database"
  | "migrations"
  | "seed"
  | "config"
  | "utils"
  | "tests"
  | "docs"
  | "infra"
  | "other";

export interface GeneratedFile {
  path: string;
  content: string;
  category: ArtifactCategory;
  description?: string;
}

export interface BackendGenerationResult {
  id?: string;
  summary: string;
  files: GeneratedFile[];
  endpoints: { method: string; path: string; purpose?: string; auth?: string }[];
  entities: string[];
  notes: string[];
  generatedAt: string;
  config: BackendConfig;
  model?: string;
  scope?: Record<string, boolean>;
  target?: string;
  quality?: QualityReport;
}

interface BackendGenerationState {
  config: BackendConfig;
  scope: Record<string, boolean>;
  target: string;
  result: BackendGenerationResult | null;
  history: BackendGenerationResult[];
  loading: boolean;
  error: string | null;
  progress: string;
  acceptedRecommendations: boolean;
  setConfig: (patch: Partial<BackendConfig>) => void;
  replaceConfig: (config: BackendConfig) => void;
  toggleOption: (id: string) => void;
  toggleAuthz: (id: string) => void;
  toggleScope: (id: string) => void;
  setScopeAll: (ids: string[], on: boolean) => void;
  setTarget: (t: string) => void;
  setResult: (r: BackendGenerationResult | null) => void;
  restoreGeneration: (id: string) => void;
  removeGeneration: (id: string) => void;
  setLoading: (b: boolean) => void;
  setError: (e: string | null) => void;
  setProgress: (p: string) => void;
  setAccepted: (b: boolean) => void;
  reset: () => void;
}

export const useBackendGenerationStore = create<BackendGenerationState>()(
  persist(
    (set, get) => ({
      config: DEFAULT_CONFIG,
      scope: { ...DEFAULT_SCOPE },
      target: "monolith",
      result: null,
      history: [],
      loading: false,
      error: null,
      progress: "",
      acceptedRecommendations: false,
      setConfig: (patch) => set({ config: { ...get().config, ...patch } }),
      replaceConfig: (config) => set({ config }),
      toggleOption: (id) =>
        set({
          config: {
            ...get().config,
            options: { ...get().config.options, [id]: !get().config.options[id] },
          },
        }),
      toggleAuthz: (id) => {
        const cur = get().config.authz;
        set({
          config: {
            ...get().config,
            authz: cur.includes(id) ? cur.filter((a) => a !== id) : [...cur, id],
          },
        });
      },
      toggleScope: (id) => set({ scope: { ...get().scope, [id]: !get().scope[id] } }),
      setScopeAll: (ids, on) => {
        const next = { ...get().scope };
        for (const id of ids) next[id] = on;
        set({ scope: next });
      },
      setTarget: (target) => set({ target }),
      setResult: (result) =>
        set({
          result,
          error: null,
          history: result
            ? [result, ...get().history.filter((h) => h.id !== result.id)].slice(0, 20)
            : get().history,
        }),
      restoreGeneration: (id) => {
        const found = get().history.find((h) => h.id === id);
        if (found) set({ result: found, config: found.config, scope: found.scope ?? get().scope });
      },
      removeGeneration: (id) => set({ history: get().history.filter((h) => h.id !== id) }),
      setLoading: (loading) => set({ loading }),
      setError: (error) => set({ error }),
      setProgress: (progress) => set({ progress }),
      setAccepted: (acceptedRecommendations) => set({ acceptedRecommendations }),
      reset: () => set({ result: null, error: null, progress: "", loading: false }),
    }),
    {
      name: "schemapilot-backend-generation",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        config: s.config,
        scope: s.scope,
        target: s.target,
        result: s.result,
        history: s.history,
        acceptedRecommendations: s.acceptedRecommendations,
      }),
    },
  ),
);

