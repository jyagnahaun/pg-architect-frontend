// src/routes/_dashboard.settings.tsx
import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Eye, EyeOff, Save, ShieldCheck } from "lucide-react";
import { useAiSettingsStore, type AiProvider } from "@/stores/ai-settings.store";

export const Route = createFileRoute("/_dashboard/settings")({
  head: () => ({
    meta: [
      { title: "AI Settings — SchemaPilot" },
      { name: "description", content: "Configure the AI provider and API keys for your session." },
    ],
  }),
  component: SettingsPage,
});

type ModelEntry = { id: string; label: string };

const MODELS: Record<AiProvider, ModelEntry[]> = {
  gemini: [
    { id: "gemini-2.5-flash",        label: "Gemini 2.5 Flash (Latest)" },
    { id: "gemini-2.5-pro",          label: "Gemini 2.5 Pro (Latest)" },
    { id: "gemini-2.0-flash",        label: "Gemini 2.0 Flash" },
    { id: "gemini-2.0-flash-lite",   label: "Gemini 2.0 Flash Lite" },
    { id: "gemini-1.5-pro",          label: "Gemini 1.5 Pro" },
    { id: "gemini-1.5-flash",        label: "Gemini 1.5 Flash" },
  ],
  openai: [
    { id: "gpt-4.1",                 label: "GPT-4.1 (Latest)" },
    { id: "gpt-4.1-mini",            label: "GPT-4.1 Mini" },
    { id: "gpt-4.1-nano",            label: "GPT-4.1 Nano" },
    { id: "gpt-4o",                  label: "GPT-4o" },
    { id: "gpt-4o-mini",             label: "GPT-4o Mini" },
    { id: "o3",                      label: "o3 (Reasoning)" },
    { id: "o4-mini",                 label: "o4 Mini (Reasoning)" },
  ],
  anthropic: [
    { id: "claude-opus-4-5",         label: "Claude Opus 4.5 (Latest)" },
    { id: "claude-sonnet-4-5",       label: "Claude Sonnet 4.5" },
    { id: "claude-haiku-3-5",        label: "Claude Haiku 3.5" },
    { id: "claude-3-5-sonnet-latest",label: "Claude 3.5 Sonnet" },
    { id: "claude-3-5-haiku-latest", label: "Claude 3.5 Haiku" },
    { id: "claude-3-opus-latest",    label: "Claude 3 Opus" },
  ],
  deepseek: [
    { id: "deepseek-chat",           label: "DeepSeek V3 (Latest)" },
    { id: "deepseek-reasoner",       label: "DeepSeek R1 (Reasoning)" },
  ],
  groq: [
    { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B Versatile (Latest)" },
    { id: "llama-3.1-8b-instant",    label: "Llama 3.1 8B Instant" },
    { id: "deepseek-r1-distill-llama-70b", label: "DeepSeek R1 Distill 70B" },
    { id: "mixtral-8x7b-32768",      label: "Mixtral 8x7B 32K" },
    { id: "gemma2-9b-it",            label: "Gemma2 9B" },
  ],
  mistral: [
    { id: "mistral-large-latest",    label: "Mistral Large (Latest)" },
    { id: "mistral-small-latest",    label: "Mistral Small (Latest)" },
    { id: "codestral-latest",        label: "Codestral (Code Specialist)" },
    { id: "devstral-small-latest",   label: "Devstral Small (Agentic Code)" },
    { id: "open-mistral-nemo",       label: "Mistral Nemo 12B" },
  ],
  openrouter: [
    { id: "anthropic/claude-opus-4-5",                 label: "Claude Opus 4.5 (via OR)" },
    { id: "anthropic/claude-sonnet-4-5",               label: "Claude Sonnet 4.5 (via OR)" },
    { id: "openai/gpt-4.1",                            label: "GPT-4.1 (via OR)" },
    { id: "google/gemini-2.5-pro",                     label: "Gemini 2.5 Pro (via OR)" },
    { id: "google/gemini-2.5-flash",                   label: "Gemini 2.5 Flash (via OR)" },
    { id: "deepseek/deepseek-chat-v3-0324",            label: "DeepSeek V3 (via OR)" },
    { id: "deepseek/deepseek-r1",                      label: "DeepSeek R1 (via OR)" },
    { id: "meta-llama/llama-3.3-70b-instruct",         label: "Llama 3.3 70B (via OR)" },
    { id: "mistralai/codestral-latest",                label: "Codestral (via OR)" },
  ],
};

const PROVIDER_NAMES: Record<AiProvider, string> = {
  gemini: "Google Gemini",
  openai: "OpenAI",
  anthropic: "Anthropic Claude",
  deepseek: "DeepSeek",
  groq: "Groq",
  mistral: "Mistral AI",
  openrouter: "OpenRouter",
};

const PLACEHOLDERS: Record<AiProvider, string> = {
  gemini: "AIzaSy...",
  openai: "sk-proj-...",
  anthropic: "sk-ant-...",
  deepseek: "sk-...",
  groq: "gsk_...",
  mistral: "...",
  openrouter: "sk-or-...",
};

function SettingsPage() {
  const store = useAiSettingsStore();
  const [provider, setProvider] = useState<AiProvider>(store.provider);
  const [model, setModel] = useState<string>(store.model);
  const [apiKey, setApiKey] = useState<string>(store.apiKey);
  const [showKey, setShowKey] = useState(false);

  // Sync state if store gets loaded asynchronously or clears
  useEffect(() => {
    setProvider(store.provider);
    setModel(store.model);
    setApiKey(store.apiKey);
  }, [store.provider, store.model, store.apiKey]);

  // Adjust model if provider changes
  const handleProviderChange = (newProvider: AiProvider) => {
    setProvider(newProvider);
    setModel(MODELS[newProvider][0].id);
  };

  const handleSave = () => {
    store.setSettings(provider, model, apiKey);
    toast.success("AI configuration saved for this session");
  };

  const inputCls =
    "w-full rounded-md bg-[#0a0c10] border border-white/8 px-3 py-2 text-sm focus:outline-none focus:border-[#3b82f6] transition text-[#e6edf3]";

  return (
    <div className="p-8 max-w-2xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">AI Configuration</h1>
        <p className="text-sm text-[#8b949e] mt-1">
          Customize the artificial intelligence pilot used to analyze schema conventions and design zero-downtime migrations.
        </p>
      </header>

      <section className="glass-card p-6 space-y-6">
        <div className="flex items-start gap-3 bg-[#38bdf8]/10 border border-[#38bdf8]/20 rounded-md p-3 text-xs text-[#38bdf8] leading-relaxed">
          <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Session-Only Storage:</span> Your API keys are stored in{" "}
            <code>sessionStorage</code> only. They remain strictly in browser tab memory, are never sent to external servers
            except during your requests, and are fully cleared upon log out.
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#8b949e] mb-1.5">AI Provider</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {(["gemini", "openai", "anthropic", "deepseek", "groq", "mistral", "openrouter"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handleProviderChange(p)}
                  className={`flex flex-col items-center justify-center p-4 rounded-md border text-sm font-medium transition ${
                    provider === p
                      ? "bg-[#161b22] border-[#3b82f6] text-[#e6edf3]"
                      : "bg-[#0d1117] border-white/8 text-[#8b949e] hover:border-white/20 hover:text-[#e6edf3]"
                  }`}
                >
                  <span>{PROVIDER_NAMES[p]}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#8b949e] mb-1.5">Model</label>
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className={inputCls}
            >
              {MODELS[provider].map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="block text-xs font-semibold text-[#8b949e]">API Key</label>
              {apiKey && (
                <button
                  type="button"
                  onClick={() => setApiKey("")}
                  className="text-[10px] text-red-400 hover:underline"
                >
                  Clear Key
                </button>
              )}
            </div>
            <div className="relative">
              <input
                type={showKey ? "text" : "password"}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={PLACEHOLDERS[provider]}
                className={`${inputCls} pr-10`}
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-3 top-2.5 text-[#8b949e] hover:text-[#e6edf3] transition"
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-[10px] text-[#8b949e] mt-1">
              If left blank, the application will fallback to the default keys configured on the backend server.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="w-full btn-primary rounded-md py-2 text-sm font-medium flex items-center justify-center gap-2 hover:bg-[#2563eb] transition"
        >
          <Save className="h-4 w-4" />
          Save Configurations
        </button>
      </section>
    </div>
  );
}
