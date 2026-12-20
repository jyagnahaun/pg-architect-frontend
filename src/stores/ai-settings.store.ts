import { create } from "zustand";

export type AiProvider = "openrouter" | "gemini" | "openai" | "anthropic" | "deepseek" | "groq" | "mistral";

export const AI_PROVIDERS: Array<{ id: AiProvider; label: string }> = [
  { id: "openrouter", label: "OpenRouter" },
  { id: "gemini", label: "Google Gemini" },
  { id: "openai", label: "OpenAI" },
  { id: "anthropic", label: "Anthropic" },
  { id: "deepseek", label: "DeepSeek" },
  { id: "groq", label: "Groq" },
  { id: "mistral", label: "Mistral" },
];

export const OPENROUTER_MODELS = [
  { id: "openrouter/free", label: "Auto Free Router (Free)", tier: "free" },
  { id: "openai/gpt-oss-120b:free", label: "GPT OSS 120B (Free)", tier: "free" },
  { id: "google/gemma-4-31b-it:free", label: "Gemma 4 31B (Free)", tier: "free" },
  { id: "qwen/qwen3-coder:free", label: "Qwen 3 Coder (Free)", tier: "free" },
  { id: "poolside/laguna-m.1:free", label: "Laguna M.1 (Free)", tier: "free" },
  { id: "nvidia/nemotron-3-super-120b-a12b:free", label: "Nemotron 3 Super (Free)", tier: "free" },
  { id: "nvidia/nemotron-3-ultra-550b-a55b:free", label: "Nemotron 3 Ultra (Free)", tier: "free" },
  { id: "owl/alpha:free", label: "Owl Alpha (Free)", tier: "free" },
  { id: "tencent/hy3-preview", label: "Tencent Hy3 Preview (Free)", tier: "free" },
  { id: "inclusionai/ling-2.6-1t", label: "Ling 2.6 1T (Free)", tier: "free" },
  { id: "inclusionai/ling-2.6-flash", label: "Ling 2.6 Flash (Free)", tier: "free" },
  { id: "nvidia/nemotron-3-nano-30b-a3b:free", label: "Nemotron 3 Nano 30B (Free)", tier: "free" },
  { id: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free", label: "Nemotron 3 Nano Omni (Free)", tier: "free" },
  { id: "nvidia/nemotron-nano-9b-v2:free", label: "Nemotron Nano 9B V2 (Free)", tier: "free" },
  // Paid / Premium
  { id: "google/gemini-2.5-flash", label: "Gemini 2.5 Flash", tier: "paid" },
  { id: "google/gemini-2.5-flash-lite", label: "Gemini 2.5 Flash Lite", tier: "paid" },
  { id: "deepseek/deepseek-r1", label: "DeepSeek R1", tier: "paid" },
  { id: "google/gemini-2.5-pro", label: "Gemini 2.5 Pro", tier: "paid" },
  { id: "anthropic/claude-3.5-sonnet", label: "Claude 3.5 Sonnet", tier: "paid" },
  { id: "openai/gpt-4o", label: "GPT-4o", tier: "paid" },
] as const;

const MODEL_KEY = "dba_ai_model";
const PROVIDER_KEY = "dba_ai_provider";

function isProvider(value: string | null): value is AiProvider {
  return !!value && AI_PROVIDERS.some((p) => p.id === value);
}

function readStored(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore storage errors
  }
}

function defaultModelFor(provider: AiProvider): string {
  return provider === "openrouter" ? "openrouter/free" : "";
}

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

export const useAiSettingsStore = create<AiSettingsState>((set) => {
  const savedProviderRaw = readStored(PROVIDER_KEY);
  const savedProvider: AiProvider = isProvider(savedProviderRaw) ? savedProviderRaw : "openrouter";
  const savedModelRaw = readStored(MODEL_KEY);
  const savedModel =
    savedProvider === "openrouter"
      ? OPENROUTER_MODELS.some((m) => m.id === savedModelRaw)
        ? savedModelRaw!
        : "openrouter/free"
      : savedModelRaw || defaultModelFor(savedProvider);

  return {
    provider: savedProvider,
    model: savedModel,
    apiKey: "",
    baseUrl: "",
    initialize: async () => {
      // Settings are loaded synchronously from localStorage on store creation.
    },
    setSettings: async (provider, model, apiKey, baseUrl = "") => {
      const nextProvider = isProvider(provider) ? provider : "openrouter";
      const nextModel = model || defaultModelFor(nextProvider);
      writeStored(PROVIDER_KEY, nextProvider);
      writeStored(MODEL_KEY, nextModel);
      // API keys stay in memory only and are never persisted in browser storage.
      set({ provider: nextProvider, model: nextModel, apiKey: apiKey || "", baseUrl });
    },
    setModel: (model) => {
      writeStored(MODEL_KEY, model);
      set({ model });
    },
    clear: () => {
      if (typeof window !== "undefined") {
        try {
          localStorage.removeItem(PROVIDER_KEY);
          localStorage.removeItem(MODEL_KEY);
          sessionStorage.removeItem("dba_ai_key");
          sessionStorage.removeItem("dba_ai_base_url");
        } catch {
          // ignore
        }
      }
      set({ provider: "openrouter", model: "openrouter/free", apiKey: "", baseUrl: "" });
    },
  };
});
