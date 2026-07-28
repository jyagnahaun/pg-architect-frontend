// src/stores/backend-generation.store.ts
// Backend Architect state: the wizard configuration + the last generated backend.
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { DEFAULT_CONFIG, type BackendConfig } from "@/lib/backend-stacks";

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
  summary: string;
  files: GeneratedFile[];
  endpoints: { method: string; path: string; purpose?: string; auth?: string }[];
  entities: string[];
  notes: string[];
  generatedAt: string;
  config: BackendConfig;
  model?: string;
}

interface BackendGenerationState {
  config: BackendConfig;
  result: BackendGenerationResult | null;
  loading: boolean;
  error: string | null;
  progress: string;
  acceptedRecommendations: boolean;
  setConfig: (patch: Partial<BackendConfig>) => void;
  replaceConfig: (config: BackendConfig) => void;
  toggleOption: (id: string) => void;
  toggleAuthz: (id: string) => void;
  setResult: (r: BackendGenerationResult | null) => void;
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
      result: null,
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
      setResult: (result) => set({ result, error: null }),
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
        result: s.result,
        acceptedRecommendations: s.acceptedRecommendations,
      }),
    },
  ),
);
