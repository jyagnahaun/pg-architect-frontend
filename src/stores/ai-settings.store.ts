import { create } from "zustand";

export type AiProvider = "openrouter";

export const OPENROUTER_MODELS = [
  { id: "google/gemini-2.5-flash-lite:free", label: "Gemini 2.5 Flash (Free)", tier: "free" },
  { id: "meta-llama/llama-3.3-70b-instruct:free", label: "Llama 3.3 70B (Free)", tier: "free" },
  { id: "deepseek/deepseek-r1:free", label: "DeepSeek R1 (Free)", tier: "free" },
  { id: "qwen/qwen-2.5-coder-32b-instruct:free", label: "Qwen 2.5 Coder 32B (Free)", tier: "free" },
  { id: "google/gemini-2.5-pro", label: "Gemini 2.5 Pro", tier: "paid" },
  { id: "anthropic/claude-3.5-sonnet", label: "Claude 3.5 Sonnet", tier: "paid" },
  { id: "openai/gpt-4o", label: "GPT-4o", tier: "paid" },
] as const;

const DEFAULT_MODEL = "google/gemini-2.5-flash-lite:free";

interface AiSettingsState {
  provider: AiProvider;
  model: string;
  apiKey: string;
  baseUrl: string;
  initialize: () => Promise<void>;
  setSettings: (provider: AiProvider, model: string, apiKey?: string, baseUrl?: string) => Promise<void>;
  setModel: (model: string) => void;
  clear: () => void;
}

const isBrowser = typeof window !== "undefined";

export const useAiSettingsStore = create<AiSettingsState>((set) => {
  const savedModel = (isBrowser ? sessionStorage.getItem("dba_ai_model") : null) || DEFAULT_MODEL;

  return {
    provider: "openrouter",
    model: savedModel,
    apiKey: "",
    baseUrl: "",
    initialize: async () => {},
    setSettings: async (_provider, model) => {
      if (isBrowser) sessionStorage.setItem("dba_ai_model", model);
      set({ provider: "openrouter", model, apiKey: "", baseUrl: "" });
    },
    setModel: (model) => {
      if (isBrowser) sessionStorage.setItem("dba_ai_model", model);
      set({ model });
    },
    clear: () => {
      if (isBrowser) sessionStorage.removeItem("dba_ai_model");
      set({ provider: "openrouter", model: DEFAULT_MODEL, apiKey: "", baseUrl: "" });
    },
  };
});
