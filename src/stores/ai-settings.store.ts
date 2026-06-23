import { create } from "zustand";
import apiClient from "@/types/apiClient";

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
  baseUrl: string;
  initialize: () => Promise<void>;
  setSettings: (provider: AiProvider, model: string, apiKey: string, baseUrl?: string) => Promise<void>;
  clear: () => void;
}

export const useAiSettingsStore = create<AiSettingsState>((set) => {
  // Safe SSR checks
  const isBrowser = typeof window !== "undefined";
  const savedProvider = (isBrowser ? sessionStorage.getItem("dba_ai_provider") as AiProvider : null) || "gemini";
  const savedModel = (isBrowser ? sessionStorage.getItem("dba_ai_model") : null) || DEFAULT_MODELS[savedProvider] || "gemini-2.5-flash";
  const savedKey = (isBrowser ? sessionStorage.getItem("dba_ai_key") : null) || "";
  const savedBaseUrl = (isBrowser ? sessionStorage.getItem("dba_ai_base_url") : null) || "";

  return {
    provider: savedProvider,
    model: savedModel,
    apiKey: savedKey,
    baseUrl: savedBaseUrl,
    initialize: async () => {
      try {
        const res = await apiClient.get("/settings");
        if (res.data?.success) {
          const { provider, model, apiKey, baseUrl } = res.data.data;
          if (isBrowser) {
            sessionStorage.setItem("dba_ai_provider", provider);
            sessionStorage.setItem("dba_ai_model", model);
            sessionStorage.setItem("dba_ai_key", apiKey || "");
            sessionStorage.setItem("dba_ai_base_url", baseUrl || "");
          }
          set({ provider, model, apiKey: apiKey || "", baseUrl: baseUrl || "" });
        }
      } catch (err) {
        console.error("Failed to load AI settings from backend:", err);
      }
    },
    setSettings: async (provider, model, apiKey, baseUrl = "") => {
      if (isBrowser) {
        sessionStorage.setItem("dba_ai_provider", provider);
        sessionStorage.setItem("dba_ai_model", model);
        sessionStorage.setItem("dba_ai_key", apiKey);
        sessionStorage.setItem("dba_ai_base_url", baseUrl);
      }
      set({ provider, model, apiKey, baseUrl });

      try {
        await apiClient.post("/settings", { provider, model, apiKey, baseUrl });
      } catch (err) {
        console.error("Failed to save AI settings to backend:", err);
      }
    },
    clear: () => {
      if (isBrowser) {
        sessionStorage.removeItem("dba_ai_provider");
        sessionStorage.removeItem("dba_ai_model");
        sessionStorage.removeItem("dba_ai_key");
        sessionStorage.removeItem("dba_ai_base_url");
      }
      set({ provider: "gemini", model: "gemini-2.5-flash", apiKey: "", baseUrl: "" });
    },
  };
});
