// src/components/connections/ConnectionForm.tsx
import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { useConnectionStore, type ConnectionEntry } from "@/stores/connection.store";
import type { ApiResponse } from "@/types/api.types";
import { DB_ENGINES, DB_ENGINE_CATEGORIES, getEngine, type DbEngineId } from "@/lib/db-engines";

interface TestData {
  pgVersion: string;
}

const initial: Omit<ConnectionEntry, "id"> = {
  label: "Local PostgreSQL",
  engine: "postgresql",
  host: "localhost",
  port: 5432,
  database: "pg_architect",
  username: "postgres",
  password: "Welcome123!",
  sslMode: "disable",
  poolSize: 5,
  pgVersion: null,
  lastSyncedAt: null,
};

export function ConnectionForm() {
  const [form, setForm] = useState<Omit<ConnectionEntry, "id">>(initial);
  const [testing, setTesting] = useState(false);
  const addConnection = useConnectionStore((s) => s.addConnection);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]): void => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const engine = getEngine(form.engine);

  const handleTestAndSave = async (): Promise<void> => {
    if (!form.label || !form.host || !form.database || !form.username) {
      toast.error("Fill in all required fields");
      return;
    }
    if (!engine.liveDriver) {
      // No driver in the Worker runtime — save without live verification.
      addConnection({ ...form, pgVersion: null });
      toast.success(`${engine.label} connection saved`, {
        description: "Live connection testing isn't available for this engine yet. Schema will use the AI dialect target.",
      });
      setForm(initial);
      return;
    }
    setTesting(true);
    try {
      const res = await fetch("/api/connections/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          host: form.host,
          port: form.port,
          database: form.database,
          username: form.username,
          password: form.password,
          sslMode: form.sslMode,
        }),
      });
      const json = (await res.json()) as ApiResponse<TestData>;
      if (!json.success) {
        toast.error(json.error, { description: json.details?.join("\n") });
        return;
      }
      addConnection({ ...form, pgVersion: json.data.pgVersion });
      toast.success("Connection verified", { description: json.data.pgVersion });
      setForm(initial);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      toast.error("Test failed", { description: msg });
    } finally {
      setTesting(false);
    }
  };

  const inputCls =
    "w-full rounded-md bg-[#0a0c10] border border-white/8 px-3 py-2 text-sm focus:outline-none focus:border-[#3b82f6] transition";

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs text-[#8b949e] mb-1">Label</label>
        <input
          className={inputCls}
          value={form.label}
          onChange={(e) => update("label", e.target.value)}
          placeholder="Production DB"
        />
      </div>
      <div>
        <label className="block text-xs text-[#8b949e] mb-1">Database Engine</label>
        <select
          className={inputCls}
          value={form.engine}
          onChange={(e) => {
            const id = e.target.value as DbEngineId;
            const next = getEngine(id);
            setForm((prev) => ({
              ...prev,
              engine: id,
              port: next.defaultPort ?? prev.port,
            }));
          }}
        >
          {DB_ENGINE_CATEGORIES.map((cat) => (
            <optgroup key={cat} label={cat}>
              {DB_ENGINES.filter((e) => e.category === cat).map((e) => (
                <option key={e.id} value={e.id}>
                  {e.label}
                  {e.liveDriver ? " — live test" : ""}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        {!engine.liveDriver && (
          <p className="mt-1 text-[11px] text-[#8b949e]">
            Live connection testing isn't wired for {engine.label} yet. The Architect AI will still
            target this dialect when generating schema.
          </p>
        )}
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div className="col-span-2">
          <label className="block text-xs text-[#8b949e] mb-1">Host</label>
          <input
            className={inputCls}
            value={form.host}
            onChange={(e) => update("host", e.target.value)}
            placeholder="db.example.com"
          />
        </div>
        <div>
          <label className="block text-xs text-[#8b949e] mb-1">Port</label>
          <input
            type="number"
            className={inputCls}
            value={form.port}
            onChange={(e) => update("port", Number.parseInt(e.target.value, 10) || 5432)}
          />
        </div>
      </div>
      <div>
        <label className="block text-xs text-[#8b949e] mb-1">Database</label>
        <input
          className={inputCls}
          value={form.database}
          onChange={(e) => update("database", e.target.value)}
          placeholder="postgres"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-[#8b949e] mb-1">Username</label>
          <input
            className={inputCls}
            value={form.username}
            onChange={(e) => update("username", e.target.value)}
          />
        </div>
        <div>
          <label className="block text-xs text-[#8b949e] mb-1">Password</label>
          <input
            type="password"
            className={inputCls}
            value={form.password}
            onChange={(e) => update("password", e.target.value)}
          />
        </div>
      </div>
      <div>
        <label className="block text-xs text-[#8b949e] mb-1">SSL Mode</label>
        <select
          className={inputCls}
          value={form.sslMode}
          onChange={(e) =>
            update("sslMode", e.target.value as ConnectionEntry["sslMode"])
          }
        >
          <option value="require">require</option>
          <option value="prefer">prefer</option>
          <option value="disable">disable</option>
        </select>
      </div>
      <button
        type="button"
        onClick={handleTestAndSave}
        disabled={testing}
        className="w-full btn-primary rounded-md py-2 text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60"
      >
        {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {testing ? "Testing…" : "Test & Save"}
      </button>
    </div>
  );
}
