import { create } from "zustand";

export type AiProvider = "gemini" | "openai" | "anthropic" | "deepseek" | "groq" | "mistral" | "openrouter";

const DEFAULT_MODELS: Record<AiProvider, string> = {
  gemini: "gemini-2.5-flash",
  openai: "gpt-4.1",
  anthropic: "claude-opus-4-5",
  deepseek: "deepseek-chat",
  groq: "llama-3.3-70b-versatile",
  mistral: "mistral-large-latest",
  openrouter: "anthropic/claude-opus-4-5",
};

interface AiSettingsState {
  provider: AiProvider;
  model: string;
  apiKey: string;
  setSettings: (provider: AiProvider, model: string, apiKey: string) => void;
  clear: () => void;
}

export const useAiSettingsStore = create<AiSettingsState>((set) => {
  // Safe SSR checks
  const isBrowser = typeof window !== "undefined";
  const savedProvider = (isBrowser ? sessionStorage.getItem("dba_ai_provider") as AiProvider : null) || "gemini";
  const savedModel = (isBrowser ? sessionStorage.getItem("dba_ai_model") : null) || DEFAULT_MODELS[savedProvider] || "gemini-2.5-flash";
  const savedKey = (isBrowser ? sessionStorage.getItem("dba_ai_key") : null) || "";

  return {
    provider: savedProvider,
    model: savedModel,
    apiKey: savedKey,
    setSettings: (provider, model, apiKey) => {
      if (isBrowser) {
        sessionStorage.setItem("dba_ai_provider", provider);
        sessionStorage.setItem("dba_ai_model", model);
        sessionStorage.setItem("dba_ai_key", apiKey);
      }
      set({ provider, model, apiKey });
    },
    clear: () => {
      if (isBrowser) {
        sessionStorage.removeItem("dba_ai_provider");
        sessionStorage.removeItem("dba_ai_model");
        sessionStorage.removeItem("dba_ai_key");
      }
      set({ provider: "gemini", model: "gemini-2.5-flash", apiKey: "" });
    },
  };
});
