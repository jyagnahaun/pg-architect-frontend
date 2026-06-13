// src/lib/ai-provider.server.ts
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";

export function getAiModel(request: Request) {
  const provider = request.headers.get("x-ai-provider") || "";
  const modelId = request.headers.get("x-ai-model") || "";
  const apiKey = request.headers.get("x-ai-api-key") || "";

  // If no custom settings headers are passed, fall back to environment variables.
  if (!provider && !modelId && !apiKey) {
    const lovableKey = process.env.LOVABLE_API_KEY;
    if (lovableKey) {
      const gateway = createLovableAiGatewayProvider(lovableKey);
      return gateway("google/gemini-3-flash-preview");
    }

    // Fall back to environment keys if available
    const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    if (geminiKey) {
      const google = createGoogleGenerativeAI({ apiKey: geminiKey });
      return google("gemini-2.5-flash");
    }

    const openaiKey = process.env.OPENAI_API_KEY;
    if (openaiKey) {
      const openai = createOpenAI({ apiKey: openaiKey });
      return openai("gpt-4o-mini");
    }

    throw new Error("No AI Provider or API Key configured. Please visit settings to configure AI.");
  }

  // Resolve custom provider configured by user
  if (provider === "gemini") {
    const key = apiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    if (!key) throw new Error("Google Gemini API Key is missing. Please configure it in Settings.");
    const google = createGoogleGenerativeAI({ apiKey: key });
    return google(modelId || "gemini-2.5-flash");
  }

  if (provider === "openai") {
    const key = apiKey || process.env.OPENAI_API_KEY;
    if (!key) throw new Error("OpenAI API Key is missing. Please configure it in Settings.");
    const openai = createOpenAI({ apiKey: key });
    return openai(modelId || "gpt-4o-mini");
  }

  if (provider === "anthropic") {
    const key = apiKey || process.env.ANTHROPIC_API_KEY;
    if (!key) throw new Error("Anthropic API Key is missing. Please configure it in Settings.");
    const anthropic = createAnthropic({ apiKey: key });
    return anthropic(modelId || "claude-3-5-sonnet-latest");
  }

  if (provider === "deepseek") {
    const key = apiKey || process.env.DEEPSEEK_API_KEY;
    if (!key) throw new Error("DeepSeek API Key is missing. Please configure it in Settings.");
    const deepseek = createOpenAI({
      baseURL: "https://api.deepseek.com/v1",
      apiKey: key,
    });
    return deepseek(modelId || "deepseek-chat");
  }

  if (provider === "groq") {
    const key = apiKey || process.env.GROQ_API_KEY;
    if (!key) throw new Error("Groq API Key is missing. Please configure it in Settings.");
    const groq = createOpenAI({
      baseURL: "https://api.groq.com/openai/v1",
      apiKey: key,
    });
    return groq(modelId || "llama-3.3-70b-versatile");
  }

  if (provider === "mistral") {
    const key = apiKey || process.env.MISTRAL_API_KEY;
    if (!key) throw new Error("Mistral API Key is missing. Please configure it in Settings.");
    const mistral = createOpenAI({
      baseURL: "https://api.mistral.ai/v1",
      apiKey: key,
    });
    return mistral(modelId || "codestral-latest");
  }

  if (provider === "openrouter") {
    const key = apiKey || process.env.OPENROUTER_API_KEY;
    if (!key) throw new Error("OpenRouter API Key is missing. Please configure it in Settings.");
    const openrouter = createOpenAI({
      baseURL: "https://openrouter.ai/api/v1",
      apiKey: key,
      headers: {
        "HTTP-Referer": "http://localhost:8080/",
        "X-Title": "SchemaPilot",
      },
    });
    return openrouter(modelId || "google/gemini-2.5-flash");
  }

  throw new Error(`Unsupported AI provider: ${provider}`);
}
