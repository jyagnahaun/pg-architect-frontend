// src/components/connections/ConnectionForm.tsx
import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { useConnectionStore, type ConnectionEntry } from "@/stores/connection.store";
import type { ApiResponse } from "@/types/api.types";
import { DB_ENGINES, DB_ENGINE_CATEGORIES, getEngine, type DbEngineId } from "@/lib/db-engines";
import { authedFetch } from "@/lib/api";

interface TestData {
  pgVersion: string;
}

const DB_TYPES = [
  { id: "postgresql", label: "PostgreSQL", defaultPort: 5432 },
  { id: "mysql", label: "MySQL", defaultPort: 3306 },
  { id: "mssql", label: "Microsoft SQL Server", defaultPort: 1433 },
  { id: "mongodb", label: "MongoDB", defaultPort: 27017 },
  { id: "redis", label: "Redis", defaultPort: 6379 },
  { id: "oracle", label: "Oracle Database", defaultPort: 1521 },
  { id: "sqlite", label: "SQLite", defaultPort: 0 },
  { id: "elasticsearch", label: "Elasticsearch", defaultPort: 9200 },
  { id: "cassandra", label: "Apache Cassandra", defaultPort: 9042 },
  { id: "snowflake", label: "Snowflake", defaultPort: 443 },
  { id: "mariadb", label: "MariaDB", defaultPort: 3306 },
] as const;

const initial: Omit<ConnectionEntry, "id"> = {
  label: "Local PostgreSQL",
  dbType: "postgresql",
  host: "localhost",
  port: 5432,
  database: "pg_architect",
  username: "postgres",
  password: "Welcome123!",
  sslMode: "disable",
  poolSize: 5,
  pgVersion: null,
  lastSyncedAt: null,
  
  instanceName: "",
  encrypt: false,
  mongoUri: "",
  mongoUseUri: false,
  authSource: "",
  replicaSet: "",
  redisDbNumber: 0,
  redisTls: false,
  oracleSidOrService: "service",
  oracleSidOrServiceName: "",
  apiKey: "",
  elasticIndex: "",
  cassandraKeyspace: "",
  cassandraDatacenter: "",
  snowflakeAccount: "",
  snowflakeSchema: "",
  snowflakeWarehouse: "",
  snowflakeRole: "",
};

interface ConnectionFormProps {
  onSuccess?: () => void;
}

export function ConnectionForm({ onSuccess }: ConnectionFormProps) {
  const [form, setForm] = useState<Omit<ConnectionEntry, "id">>(initial);
  const [testing, setTesting] = useState(false);
  const addConnection = useConnectionStore((s) => s.addConnection);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]): void => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleDbTypeChange = (dbType: (typeof DB_TYPES)[number]["id"]) => {
    const selected = DB_TYPES.find((d) => d.id === dbType);
    if (!selected) return;

    let label = `Local ${selected.label}`;
    let database = "architect_db";
    let username = "admin";

    if (dbType === "postgresql") {
      label = "Local PostgreSQL";
      database = "pg_architect";
      username = "postgres";
    } else if (dbType === "mysql") {
      label = "Local MySQL";
      database = "mysql_architect";
      username = "root";
    } else if (dbType === "mssql") {
      label = "Local SQL Server";
      database = "master";
      username = "sa";
    } else if (dbType === "mongodb") {
      label = "Local MongoDB";
      database = "admin";
      username = "admin";
    } else if (dbType === "redis") {
      label = "Local Redis";
      database = "0";
      username = "default";
    } else if (dbType === "oracle") {
      label = "Local Oracle DB";
      database = "ORCL";
      username = "system";
    } else if (dbType === "sqlite") {
      label = "Local SQLite";
      database = "sqlite.db";
      username = "";
    } else if (dbType === "elasticsearch") {
      label = "Local Elasticsearch";
      database = "elasticsearch";
      username = "elastic";
    } else if (dbType === "cassandra") {
      label = "Local Cassandra";
      database = "system";
      username = "cassandra";
    } else if (dbType === "snowflake") {
      label = "Snowflake Warehouse";
      database = "DEMO_DB";
      username = "admin";
    } else if (dbType === "mariadb") {
      label = "Local MariaDB";
      database = "mariadb_architect";
      username = "root";
    }

    setForm({
      ...initial,
      label,
      dbType,
      host: (dbType === "sqlite" || dbType === "snowflake") ? "" : "localhost",
      port: selected.defaultPort,
      database,
      username,
      password: "",
      sslMode: "disable",
    });
  };

  const handleTestAndSave = async (): Promise<void> => {
    const { dbType } = form;
    
    if (!form.label) {
      toast.error("Label is required");
      return;
    }
    
    if (dbType === "sqlite") {
      if (!form.database) {
        toast.error("File Path is required");
        return;
      }
    } else if (dbType === "snowflake") {
      if (!form.snowflakeAccount || !form.username || !form.password || !form.database || !form.snowflakeSchema || !form.snowflakeWarehouse) {
        toast.error("Account, Username, Password, Database, Schema, and Warehouse are required");
        return;
      }
    } else if (dbType === "mongodb" && form.mongoUseUri) {
      if (!form.mongoUri) {
        toast.error("Connection URI is required");
        return;
      }
    } else {
      if (!form.host || !form.database || (dbType !== "redis" && dbType !== "elasticsearch" && !form.username)) {
        toast.error("Host, Database, and Username are required");
        return;
      }
    }

    setTesting(true);
    try {
      const res = await authedFetch("/api/connections/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = (await res.json()) as ApiResponse<TestData>;
      if (!json.success) {
        toast.error(json.error, { description: json.details?.join("\n") });
        return;
      }
      addConnection({ ...form, pgVersion: json.data.pgVersion });
      toast.success("Connection verified", { description: json.data.pgVersion });
      setForm(initial);
      if (onSuccess) onSuccess();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      toast.error("Test failed", { description: msg });
    } finally {
      setTesting(false);
    }
  };

  const inputCls =
    "w-full rounded-md bg-background border border-border px-3 py-2 text-sm focus:outline-none focus:border-primary transition text-foreground placeholder:text-muted-foreground/60";
  const labelCls = "block text-xs text-muted-foreground mb-1 font-medium";

  const renderFormFields = () => {
    switch (form.dbType) {
      case "sqlite":
        return (
          <div>
            <label className={labelCls}>File Path</label>
            <input suppressHydrationWarning
              className={inputCls}
              value={form.database}
              onChange={(e) => update("database", e.target.value)}
              placeholder="e.g. data/sqlite.db or :memory:"
            />
          </div>
        );

      case "snowflake":
        return (
          <div className="space-y-4">
            <div>
              <label className={labelCls}>Account Identifier</label>
              <input suppressHydrationWarning
                className={inputCls}
                value={form.snowflakeAccount}
                onChange={(e) => update("snowflakeAccount", e.target.value)}
                placeholder="e.g. xy12345.us-east-2.aws"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Username</label>
                <input suppressHydrationWarning
                  className={inputCls}
                  value={form.username}
                  onChange={(e) => update("username", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Password</label>
                <input suppressHydrationWarning
                  type="password"
                  className={inputCls}
                  value={form.password}
                  onChange={(e) => update("password", e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Database</label>
                <input suppressHydrationWarning
                  className={inputCls}
                  value={form.database}
                  onChange={(e) => update("database", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Schema</label>
                <input suppressHydrationWarning
                  className={inputCls}
                  value={form.snowflakeSchema}
                  onChange={(e) => update("snowflakeSchema", e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Warehouse</label>
                <input suppressHydrationWarning
                  className={inputCls}
                  value={form.snowflakeWarehouse}
                  onChange={(e) => update("snowflakeWarehouse", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Role (optional)</label>
                <input suppressHydrationWarning
                  className={inputCls}
                  value={form.snowflakeRole}
                  onChange={(e) => update("snowflakeRole", e.target.value)}
                />
              </div>
            </div>
          </div>
        );

      case "redis":
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className={labelCls}>Host</label>
                <input suppressHydrationWarning
                  className={inputCls}
                  value={form.host}
                  onChange={(e) => update("host", e.target.value)}
                  placeholder="localhost"
                />
              </div>
              <div>
                <label className={labelCls}>Port</label>
                <input suppressHydrationWarning
                  type="number"
                  className={inputCls}
                  value={form.port}
                  onChange={(e) => update("port", Number.parseInt(e.target.value, 10) || 6379)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Password (optional)</label>
                <input suppressHydrationWarning
                  type="password"
                  className={inputCls}
                  value={form.password}
                  onChange={(e) => update("password", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Database Number (optional)</label>
                <input suppressHydrationWarning
                  type="number"
                  className={inputCls}
                  value={form.redisDbNumber ?? 0}
                  onChange={(e) => update("redisDbNumber", Number.parseInt(e.target.value, 10) || 0)}
                />
              </div>
            </div>
            <div className="flex items-center gap-2 py-1">
              <input suppressHydrationWarning
                type="checkbox"
                id="redisTls"
                checked={form.redisTls ?? false}
                onChange={(e) => update("redisTls", e.target.checked)}
                className="rounded border-white/10 bg-[#0a0c10] text-[#3b82f6] focus:ring-0 h-4 w-4"
              />
              <label htmlFor="redisTls" className="text-xs text-[#8b949e] font-medium cursor-pointer">
                Enable TLS (SSL)
              </label>
            </div>
          </div>
        );

      case "mongodb":
        return (
          <div className="space-y-4">
            <div className="flex gap-4 border-b border-white/8 pb-2">
              <button suppressHydrationWarning
                type="button"
                className={`text-xs font-semibold pb-1 border-b-2 transition ${
                  !form.mongoUseUri ? "border-[#3b82f6] text-[#e6edf3]" : "border-transparent text-[#8b949e] hover:text-[#e6edf3]"
                }`}
                onClick={() => update("mongoUseUri", false)}
              >
                Detailed Settings
              </button>
              <button suppressHydrationWarning
                type="button"
                className={`text-xs font-semibold pb-1 border-b-2 transition ${
                  form.mongoUseUri ? "border-[#3b82f6] text-[#e6edf3]" : "border-transparent text-[#8b949e] hover:text-[#e6edf3]"
                }`}
                onClick={() => update("mongoUseUri", true)}
              >
                Connection String (URI)
              </button>
            </div>

            {form.mongoUseUri ? (
              <div>
                <label className={labelCls}>Connection URI</label>
                <input suppressHydrationWarning
                  className={inputCls}
                  value={form.mongoUri}
                  onChange={(e) => update("mongoUri", e.target.value)}
                  placeholder="mongodb://username:password@localhost:27017/database"
                />
              </div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className={labelCls}>Host</label>
                    <input suppressHydrationWarning
                      className={inputCls}
                      value={form.host}
                      onChange={(e) => update("host", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Port</label>
                    <input suppressHydrationWarning
                      type="number"
                      className={inputCls}
                      value={form.port}
                      onChange={(e) => update("port", Number.parseInt(e.target.value, 10) || 27017)}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Database</label>
                  <input suppressHydrationWarning
                    className={inputCls}
                    value={form.database}
                    onChange={(e) => update("database", e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Username</label>
                    <input suppressHydrationWarning
                      className={inputCls}
                      value={form.username}
                      onChange={(e) => update("username", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Password</label>
                    <input suppressHydrationWarning
                      type="password"
                      className={inputCls}
                      value={form.password}
                      onChange={(e) => update("password", e.target.value)}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Auth Source (optional)</label>
                    <input suppressHydrationWarning
                      className={inputCls}
                      value={form.authSource}
                      onChange={(e) => update("authSource", e.target.value)}
                      placeholder="admin"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Replica Set (optional)</label>
                    <input suppressHydrationWarning
                      className={inputCls}
                      value={form.replicaSet}
                      onChange={(e) => update("replicaSet", e.target.value)}
                    />
                  </div>
                </div>
              </>
            )}
          </div>
        );

      case "oracle":
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className={labelCls}>Host</label>
                <input suppressHydrationWarning
                  className={inputCls}
                  value={form.host}
                  onChange={(e) => update("host", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Port</label>
                <input suppressHydrationWarning
                  type="number"
                  className={inputCls}
                  value={form.port}
                  onChange={(e) => update("port", Number.parseInt(e.target.value, 10) || 1521)}
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Identifier Type</label>
                <select suppressHydrationWarning
                  className={inputCls}
                  value={form.oracleSidOrService ?? "service"}
                  onChange={(e) => update("oracleSidOrService", e.target.value as any)}
                >
                  <option value="service" className="bg-[#0d1117]">Service Name</option>
                  <option value="sid" className="bg-[#0d1117]">SID</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className={labelCls}>Service Name / SID</label>
                <input suppressHydrationWarning
                  className={inputCls}
                  value={form.oracleSidOrServiceName}
                  onChange={(e) => update("oracleSidOrServiceName", e.target.value)}
                  placeholder={form.oracleSidOrService === "sid" ? "e.g. ORCL" : "e.g. orcl.local"}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Username</label>
                <input suppressHydrationWarning
                  className={inputCls}
                  value={form.username}
                  onChange={(e) => update("username", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Password</label>
                <input suppressHydrationWarning
                  type="password"
                  className={inputCls}
                  value={form.password}
                  onChange={(e) => update("password", e.target.value)}
                />
              </div>
            </div>
          </div>
        );

      case "elasticsearch":
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className={labelCls}>Host</label>
                <input suppressHydrationWarning
                  className={inputCls}
                  value={form.host}
                  onChange={(e) => update("host", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Port</label>
                <input suppressHydrationWarning
                  type="number"
                  className={inputCls}
                  value={form.port}
                  onChange={(e) => update("port", Number.parseInt(e.target.value, 10) || 9200)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Username (optional)</label>
                <input suppressHydrationWarning
                  className={inputCls}
                  value={form.username}
                  onChange={(e) => update("username", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Password (optional)</label>
                <input suppressHydrationWarning
                  type="password"
                  className={inputCls}
                  value={form.password}
                  onChange={(e) => update("password", e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>API Key (optional)</label>
                <input suppressHydrationWarning
                  type="password"
                  className={inputCls}
                  value={form.apiKey}
                  onChange={(e) => update("apiKey", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Index / Pattern (optional)</label>
                <input suppressHydrationWarning
                  className={inputCls}
                  value={form.elasticIndex}
                  onChange={(e) => update("elasticIndex", e.target.value)}
                  placeholder="logs-*"
                />
              </div>
            </div>
          </div>
        );

      case "cassandra":
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className={labelCls}>Host</label>
                <input suppressHydrationWarning
                  className={inputCls}
                  value={form.host}
                  onChange={(e) => update("host", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Port</label>
                <input suppressHydrationWarning
                  type="number"
                  className={inputCls}
                  value={form.port}
                  onChange={(e) => update("port", Number.parseInt(e.target.value, 10) || 9042)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Keyspace</label>
                <input suppressHydrationWarning
                  className={inputCls}
                  value={form.database}
                  onChange={(e) => update("database", e.target.value)}
                  placeholder="system"
                />
              </div>
              <div>
                <label className={labelCls}>Datacenter</label>
                <input suppressHydrationWarning
                  className={inputCls}
                  value={form.cassandraDatacenter}
                  onChange={(e) => update("cassandraDatacenter", e.target.value)}
                  placeholder="datacenter1"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Username</label>
                <input suppressHydrationWarning
                  className={inputCls}
                  value={form.username}
                  onChange={(e) => update("username", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Password</label>
                <input suppressHydrationWarning
                  type="password"
                  className={inputCls}
                  value={form.password}
                  onChange={(e) => update("password", e.target.value)}
                />
              </div>
            </div>
          </div>
        );

      case "mssql":
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className={labelCls}>Host</label>
                <input suppressHydrationWarning
                  className={inputCls}
                  value={form.host}
                  onChange={(e) => update("host", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Port</label>
                <input suppressHydrationWarning
                  type="number"
                  className={inputCls}
                  value={form.port}
                  onChange={(e) => update("port", Number.parseInt(e.target.value, 10) || 1433)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Database</label>
                <input suppressHydrationWarning
                  className={inputCls}
                  value={form.database}
                  onChange={(e) => update("database", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Instance Name (optional)</label>
                <input suppressHydrationWarning
                  className={inputCls}
                  value={form.instanceName}
                  onChange={(e) => update("instanceName", e.target.value)}
                  placeholder="SQLEXPRESS"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Username</label>
                <input suppressHydrationWarning
                  className={inputCls}
                  value={form.username}
                  onChange={(e) => update("username", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Password</label>
                <input suppressHydrationWarning
                  type="password"
                  className={inputCls}
                  value={form.password}
                  onChange={(e) => update("password", e.target.value)}
                />
              </div>
            </div>
            <div className="flex items-center gap-2 py-1">
              <input suppressHydrationWarning
                type="checkbox"
                id="mssqlEncrypt"
                checked={form.encrypt ?? false}
                onChange={(e) => update("encrypt", e.target.checked)}
                className="rounded border-white/10 bg-[#0a0c10] text-[#3b82f6] focus:ring-0 h-4 w-4"
              />
              <label htmlFor="mssqlEncrypt" className="text-xs text-[#8b949e] font-medium cursor-pointer">
                Enable Encryption (SSL)
              </label>
            </div>
          </div>
        );

      case "postgresql":
      case "mysql":
      case "mariadb":
      default:
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className={labelCls}>Host</label>
                <input suppressHydrationWarning
                  className={inputCls}
                  value={form.host}
                  onChange={(e) => update("host", e.target.value)}
                  placeholder="localhost"
                />
              </div>
              <div>
                <label className={labelCls}>Port</label>
                <input suppressHydrationWarning
                  type="number"
                  className={inputCls}
                  value={form.port}
                  onChange={(e) => update("port", Number.parseInt(e.target.value, 10) || 5432)}
                />
              </div>
            </div>
            <div>
              <label className={labelCls}>Database</label>
              <input suppressHydrationWarning
                className={inputCls}
                value={form.database}
                onChange={(e) => update("database", e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Username</label>
                <input suppressHydrationWarning
                  className={inputCls}
                  value={form.username}
                  onChange={(e) => update("username", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Password</label>
                <input suppressHydrationWarning
                  type="password"
                  className={inputCls}
                  value={form.password}
                  onChange={(e) => update("password", e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className={labelCls}>SSL Mode</label>
              <select suppressHydrationWarning
                className={inputCls}
                value={form.sslMode}
                onChange={(e) =>
                  update("sslMode", e.target.value as ConnectionEntry["sslMode"])
                }
              >
                <option value="require" className="bg-[#0d1117]">require</option>
                <option value="prefer" className="bg-[#0d1117]">prefer</option>
                <option value="disable" className="bg-[#0d1117]">disable</option>
              </select>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs text-[#8b949e] mb-1 font-semibold">Database Type</label>
        <select suppressHydrationWarning
          className={inputCls}
          value={form.dbType}
          onChange={(e) => handleDbTypeChange(e.target.value as any)}
        >
          {DB_TYPES.map((d) => (
            <option key={d.id} value={d.id} className="bg-[#0d1117]">
              {d.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={labelCls}>Label</label>
        <input suppressHydrationWarning
          className={inputCls}
          value={form.label}
          onChange={(e) => update("label", e.target.value)}
          placeholder="e.g. Production Database"
        />
      </div>
      
      {renderFormFields()}

      <button suppressHydrationWarning
        type="button"
        onClick={handleTestAndSave}
        disabled={testing}
        className="w-full btn-primary rounded-md py-2 text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer mt-2"
      >
        {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {testing ? "Testing…" : "Test & Save"}
      </button>
    </div>
  );
}
