// src/lib/ai-provider.server.ts
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";

type ProviderId =
  | "openrouter"
  | "gemini"
  | "openai"
  | "anthropic"
  | "deepseek"
  | "groq"
  | "mistral";

interface ProviderConfig {
  envKey: string;
  defaultModel: string;
  baseURL?: string;
  label: string;
}

const PROVIDERS: Record<ProviderId, ProviderConfig> = {
  openrouter: {
    envKey: "OPENROUTER_API_KEY",
    defaultModel: "openrouter/free",
    baseURL: "https://openrouter.ai/api/v1",
    label: "OpenRouter",
  },
  gemini: {
    envKey: "GEMINI_API_KEY",
    defaultModel: "gemini-2.5-flash",
    label: "Google Gemini",
  },
  openai: {
    envKey: "OPENAI_API_KEY",
    defaultModel: "gpt-4o-mini",
    label: "OpenAI",
  },
  anthropic: {
    envKey: "ANTHROPIC_API_KEY",
    defaultModel: "claude-3-5-sonnet-latest",
    label: "Anthropic",
  },
  deepseek: {
    envKey: "DEEPSEEK_API_KEY",
    defaultModel: "deepseek-chat",
    baseURL: "https://api.deepseek.com/v1",
    label: "DeepSeek",
  },
  groq: {
    envKey: "GROQ_API_KEY",
    defaultModel: "llama-3.3-70b-versatile",
    baseURL: "https://api.groq.com/openai/v1",
    label: "Groq",
  },
  mistral: {
    envKey: "MISTRAL_API_KEY",
    defaultModel: "codestral-latest",
    baseURL: "https://api.mistral.ai/v1",
    label: "Mistral",
  },
};

function normalizeProvider(raw: string): ProviderId {
  const p = raw.trim().toLowerCase();
  if (p === "google" || p === "google-gemini" || p === "googlegenerativeai") return "gemini";
  if (p in PROVIDERS) return p as ProviderId;
  return "openrouter";
}

function readEnvKey(provider: ProviderId): string {
  const key = PROVIDERS[provider].envKey;
  if (provider === "gemini") {
    return process.env[key] || process.env.GOOGLE_GENERATIVE_AI_API_KEY || "";
  }
  return process.env[key] || "";
}

export function getAiModel(request: Request) {
  const provider = normalizeProvider(request.headers.get("x-ai-provider") || "openrouter");
  const modelId = (request.headers.get("x-ai-model") || "").trim();
  const headerKey = (request.headers.get("x-ai-api-key") || "").trim();
  const cfg = PROVIDERS[provider];
  const apiKey = headerKey || readEnvKey(provider);

  if (!apiKey) {
    // Optional hosted fallback when no provider key is configured at all.
    if (provider === "openrouter" && process.env.LOVABLE_API_KEY) {
      const gateway = createLovableAiGatewayProvider(process.env.LOVABLE_API_KEY);
      return gateway("google/gemini-3-flash-preview");
    }
    throw new Error(
      `${cfg.label} API key is missing. Set ${cfg.envKey} on the server or configure it in Settings.`,
    );
  }

  const model = modelId || cfg.defaultModel;

  if (provider === "gemini") {
    const google = createGoogleGenerativeAI({ apiKey });
    return google(model);
  }

  if (provider === "anthropic") {
    const anthropic = createAnthropic({ apiKey });
    return anthropic(model);
  }

  if (provider === "openai") {
    const openai = createOpenAI({ apiKey });
    return openai(model);
  }

  // OpenAI-compatible providers (OpenRouter, DeepSeek, Groq, Mistral).
  const openai = createOpenAI({
    baseURL: cfg.baseURL,
    apiKey,
    headers:
      provider === "openrouter"
        ? {
            "HTTP-Referer": process.env.APP_URL || "http://localhost:5173/",
            "X-Title": "SchemaPilot",
          }
        : undefined,
  });
  return openai(model);
}
