// src/routes/_dashboard.architect.tsx
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Send } from "lucide-react";
import { useConnectionStore } from "@/stores/connection.store";
import { useMigrationsStore } from "@/stores/migrations.store";
import { StepLoader } from "@/components/architect/StepLoader";
import { MigrationReview } from "@/components/architect/MigrationReview";
import { detectConventions } from "@/lib/convention-detector";
import { selectRelevantTables, compactTableSnapshot } from "@/lib/relevant-tables";
import type { AIGenerationOutput } from "@/types/migration.types";
import { useAiSettingsStore } from "@/stores/ai-settings.store";
import { getEngine } from "@/lib/db-engines";

export const Route = createFileRoute("/_dashboard/architect")({
  head: () => ({ meta: [{ title: "Architect AIS — SchemaPilot" }] }),
  component: ArchitectPage,
});

const STEPS = [
  "Detecting schema conventions",
  "Selecting relevant tables",
  "Drafting migration SQL",
  "Reviewing zero-downtime safety",
];

function tryParseJson(text: string): AIGenerationOutput | null {
  const trimmed = text.trim().replace(/^```json\s*/i, "").replace(/```\s*$/i, "");
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const obj = JSON.parse(trimmed.slice(start, end + 1)) as Partial<AIGenerationOutput>;
    if (typeof obj.migrationSql !== "string") return null;
    return {
      analysis: obj.analysis ?? "",
      migrationSql: obj.migrationSql,
      rollbackSql: obj.rollbackSql ?? "",
      affectedTables: obj.affectedTables ?? [],
      potentialRisks: obj.potentialRisks ?? [],
      lockingWarnings: obj.lockingWarnings ?? [],
      confidenceScore: obj.confidenceScore ?? 0,
      conventionsDetected: obj.conventionsDetected ?? [],
      createdDetails: obj.createdDetails ?? [],
    };
  } catch {
    return null;
  }
}

function ArchitectPage() {
  const active = useConnectionStore((s) =>
    s.connections.find((c) => c.id === s.activeConnectionId) ?? null,
  );
  const schema = useConnectionStore((s) =>
    active ? s.schemaCache[active.id] ?? null : null,
  );
  const addMigration = useMigrationsStore((s) => s.add);
  const [prompt, setPrompt] = useState("");
  const [step, setStep] = useState(0);
  const [streaming, setStreaming] = useState(false);
  const [streamText, setStreamText] = useState("");
  const [result, setResult] = useState<AIGenerationOutput | null>(null);

  const generate = async (): Promise<void> => {
    if (!active || !schema) {
      toast.error("Sync a schema first on the Schema page");
      return;
    }
    if (!prompt.trim()) return;
    setStreaming(true);
    setResult(null);
    setStreamText("");
    setStep(0);

    const profile = detectConventions(schema);
    setStep(1);
    const relevant = selectRelevantTables(schema, prompt).map(compactTableSnapshot);
    setStep(2);

    const stepTimer = setInterval(() => {
      setStep((s) => (s < STEPS.length - 1 ? s + 1 : s));
    }, 1800);

    try {
      const { provider: aiProvider, model: aiModel, apiKey: aiKey } = useAiSettingsStore.getState();
      const engine = getEngine(active.engine);
      const baseUrl = import.meta.env.VITE_API_URL || "http://localhost:3002/api";
      const res = await fetch(`${baseUrl}/architect/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          profile,
          relevantTables: relevant,
          totalTables: schema.tables.length,
          dbType: active.dbType ?? "postgresql",
          aiProvider,
          aiModel,
          aiKey,
        }),
      });
      if (!res.ok || !res.body) {
        const errBody = await res.text();
        toast.error("Generation failed", { description: errBody.slice(0, 200) });
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        setStreamText(buf);
      }
      setStep(STEPS.length - 1);
      const parsed = tryParseJson(buf);
      if (parsed) {
        setResult(parsed);
        addMigration({
          connectionId: active.id,
          connectionLabel: active.label,
          prompt,
          output: parsed,
        });
        toast.success("Migration ready");
      } else {
        toast.error("Could not parse AI output as JSON");
      }
    } catch (err) {
      toast.error("Network error", {
        description: err instanceof Error ? err.message : String(err),
      });
    } finally {
      clearInterval(stepTimer);
      setStreaming(false);
    }
  };

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Architect AI</h1>
        <p className="text-sm text-[#8b949e] mt-1">
          Describe a schema change in plain English. The AI follows your detected conventions and
          returns zero-downtime SQL with rollback. Copy the migration and run it yourself.
        </p>
      </header>

      <div className="glass-card p-4">
        <textarea
          className="w-full bg-transparent text-sm focus:outline-none resize-none min-h-[100px]"
          placeholder="e.g. Create a user_emails table linked to users with verified_at timestamp"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          disabled={streaming}
        />
        <div className="flex items-center justify-between mt-2">
          <div className="text-[11px] text-[#8b949e]">
            {schema ? `${schema.tables.length} tables in context` : "No schema synced"}
            {active ? ` · target: ${getEngine(active.engine).label}` : ""}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                const { useChatThreadStore } = await import("@/stores/chat-thread.store");
                useChatThreadStore.getState().setContextSource("schema");
                if (prompt.trim()) useChatThreadStore.getState().setPendingPrompt(prompt);
                window.location.assign("/chat");
              }}
              disabled={streaming}
              className="rounded-md border border-white/10 px-3 py-2 text-sm flex items-center gap-2 hover:bg-white/5 disabled:opacity-60"
            >
              Ask AI in Chat
            </button>
            <button
              type="button"
              onClick={generate}
              disabled={streaming || !prompt.trim()}
              className="btn-primary rounded-md px-4 py-2 text-sm flex items-center gap-2 disabled:opacity-60"
            >
              <Send className="h-3 w-3" /> Generate
            </button>
          </div>
        </div>
      </div>

      {streaming && <StepLoader currentStep={step} steps={STEPS} />}

      {streaming && streamText && !result && (
        <div className="glass-card p-4">
          <div className="text-[11px] uppercase tracking-wide text-[#8b949e] mb-2">
            Streaming…
          </div>
          <pre className="text-[11px] font-mono text-[#8b949e] whitespace-pre-wrap max-h-64 overflow-auto">
            {streamText.slice(-2000)}
          </pre>
        </div>
      )}

      {result && <MigrationReview output={result} dbType={active?.dbType} />}
    </div>
  );
}
