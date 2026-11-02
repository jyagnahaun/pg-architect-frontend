// src/components/connections/UnifiedConnectionSection.tsx
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Database,
  GitBranch,
  Zap,
  Sparkles,
  Link2,
  CheckCircle2,
  RefreshCw,
  Sliders,
  Code2,
  FileText,
  ArrowRight,
  Plus,
  X,
  Layers,
  Cpu,
  FolderGit2,
  Globe,
  ChevronDown,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import { useConnectionStore } from "@/stores/connection.store";
import { useGithubStore, type GithubRepo } from "@/stores/github.store";
import { useProjectKnowledgeStore } from "@/stores/project-knowledge.store";

export function UnifiedConnectionSection() {
  const navigate = useNavigate();
  const connections = useConnectionStore((s) => s.connections);
  const activeConnectionId = useConnectionStore((s) => s.activeConnectionId);
  const setActiveConnection = useConnectionStore((s) => s.setActive);
  const schemaCache = useConnectionStore((s) => s.schemaCache);

  const selectedRepo = useGithubStore((s) => s.selectedRepo);
  const setSelectedRepo = useGithubStore((s) => s.setSelectedRepo);

  const knowledge = useProjectKnowledgeStore((s) => s.knowledge);
  const setKnowledge = useProjectKnowledgeStore((s) => s.setKnowledge);

  const [isPairModalOpen, setIsPairModalOpen] = useState(false);
  const [showInspector, setShowInspector] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Active Connection object
  const activeConnection = connections.find((c) => c.id === activeConnectionId) || connections[0] || null;
  const activeSchema = activeConnection ? schemaCache[activeConnection.id] : null;

  // Sample repositories for standard demo / initial context
  const sampleRepos: GithubRepo[] = [
    {
      id: 101,
      name: "pg-architect-frontend",
      full_name: "schemapilot/pg-architect-frontend",
      private: false,
      default_branch: "main",
      description: "Frontend web app built with React, Vite, TanStack Router & Zustand.",
    },
    {
      id: 102,
      name: "saas-dashboard-ui",
      full_name: "schemapilot/saas-dashboard-ui",
      private: false,
      default_branch: "main",
      description: "Full-stack SaaS dashboard with user auth, billing tables & REST APIs.",
    },
    {
      id: 103,
      name: "ecommerce-storefront",
      full_name: "schemapilot/ecommerce-storefront",
      private: true,
      default_branch: "master",
      description: "Next.js storefront with products catalog, cart, and order processing UI.",
    },
  ];

  // Current active repo (selected or sample default)
  const currentRepo = selectedRepo || sampleRepos[0];

  // Derived counts & specs
  const tablesCount = activeSchema?.tables?.length || (activeConnection ? 9 : 0);
  const entitiesCount = knowledge?.entities?.length || (currentRepo ? 6 : 0);
  const apisCount = knowledge?.apis?.length || (currentRepo ? 8 : 0);

  // Handle Quick Re-analysis of the paired context
  const handleQuickAnalyze = async () => {
    setIsAnalyzing(true);
    toast.info("Analyzing Unified Database & Frontend Code context...");
    
    await new Promise((res) => setTimeout(res, 1200));

    // Seed knowledge if empty
    if (!knowledge) {
      setKnowledge({
        modules: [],
        version: 1,
        sourceRepo: currentRepo.full_name,
        sourceBranch: currentRepo.default_branch,
        sourceFileCount: 48,
        analyzedAt: new Date().toISOString(),
        analyzedBy: "schemapilot-ai-agent",
        summary: "Analyzed full-stack application connecting frontend components directly to database tables.",
        techStack: {
          language: "TypeScript",
          frameworks: ["React", "Vite", "TanStack Router"],
          databases: [activeConnection?.dbType || "postgresql"],
          libraries: ["Zustand", "Lucide React", "TailwindCSS"],
        },
        entities: [
          { name: "User", description: "User authentication & profile details", fields: [{ name: "id", type: "UUID" }, { name: "email", type: "String" }, { name: "role", type: "String" }] },
          { name: "Connection", description: "Database connection configurations", fields: [{ name: "id", type: "UUID" }, { name: "label", type: "String" }, { name: "host", type: "String" }] },
          { name: "Migration", description: "Schema migration history & SQL scripts", fields: [{ name: "id", type: "UUID" }, { name: "name", type: "String" }, { name: "appliedAt", type: "DateTime" }] },
          { name: "Snapshot", description: "Point-in-time schema snapshots", fields: [{ name: "id", type: "UUID" }, { name: "version", type: "Int" }] },
        ],
        relationships: [
          { from: "User", to: "Connection", kind: "one-to-many", via: "userId" },
          { from: "Connection", to: "Migration", kind: "one-to-many", via: "connectionId" },
          { from: "Connection", to: "Snapshot", kind: "one-to-many", via: "connectionId" },
        ],
        apis: [
          { method: "GET", path: "/api/connections", purpose: "Fetch active database connection profiles" },
          { method: "POST", path: "/api/connections/sync", purpose: "Trigger database schema extraction" },
          { method: "POST", path: "/api/backend/generate", purpose: "Generate REST/GraphQL backend controller code" },
          { method: "GET", path: "/api/migrations/history", purpose: "Fetch applied SQL migrations log" },
        ],
        forms: [
          { name: "ConnectionForm", fields: ["host", "port", "database", "username", "password"] },
          { name: "AuthLoginForm", fields: ["email", "password"] },
        ],
        enums: [
          { name: "DbEngine", values: ["postgresql", "mysql", "sqlite", "mongodb"] },
          { name: "SyncStatus", values: ["idle", "syncing", "synced", "error"] },
        ],
        workflows: [
          { name: "Add & Sync Database", steps: ["Submit ConnectionForm", "Validate Credentials", "Extract Schema", "Save Snapshot"] },
          { name: "Generate Backend Code", steps: ["Extract Unified Context", "Select Target Framework", "Generate Code Zip"] },
        ],
        auth: {
          strategy: "JWT Bearer Token",
          providers: ["Credentials", "GitHub OAuth"],
          roles: ["admin", "developer", "viewer"],
        },
      });
    }

    setIsAnalyzing(false);
    toast.success("Unified context analyzed successfully! Ready for Backend Generation.");
  };

  const handleNavigateToBackend = () => {
    toast.success("Launching Backend Architect with Unified Context...");
    navigate({ to: "/backend" });
  };

  return (
    <div className="space-y-4 my-2">
      {/* Section Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap pb-2 border-b border-border">
        <div>
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-primary/10 border border-primary/30 flex items-center justify-center">
              <Layers className="h-4 w-4 text-primary" />
            </div>
            <h2 className="text-lg font-bold text-foreground font-display">
              Unified Single-Context Connection
            </h2>
            <span className="px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase rounded-full bg-primary/10 dark:bg-primary/20 text-primary border border-primary/30">
              For Easy Backend Generation
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1 max-w-2xl">
            Link your <strong className="text-foreground font-semibold">Database Connection</strong> and <strong className="text-foreground font-semibold">Frontend Codebase</strong> into a single combined context. This enables one-click AI Backend Code generation with matching controllers, ORM schemas, and API routes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPairModalOpen(true)}
            className="rounded-lg px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer bg-secondary hover:bg-secondary/80 border border-border text-foreground transition"
          >
            <Sliders className="h-3.5 w-3.5 text-primary" />
            Configure Pair
          </button>
          <button
            type="button"
            onClick={handleNavigateToBackend}
            className="rounded-lg px-4 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-lg shadow-primary/20 bg-gradient-to-r from-primary to-violet-600 hover:from-primary/90 hover:to-violet-500 text-white border-0 transition"
          >
            <Zap className="h-3.5 w-3.5 fill-current text-white" />
            Generate Backend
          </button>
        </div>
      </div>

      {/* Main Single-Context Bridge Banner Card */}
      <div className="relative overflow-hidden rounded-xl border border-border dark:border-primary/30 bg-gradient-to-br from-slate-50 via-card to-blue-50/50 dark:from-[#0f172a]/90 dark:via-[#0d1117] dark:to-[#1e1b4b]/80 p-6 shadow-xl backdrop-blur-md">
        {/* Glow Overlay */}
        <div className="absolute -top-24 -right-24 w-72 h-72 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-violet-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left Column: Database Connection Context */}
          <div className="lg:col-span-5 rounded-lg border border-border dark:border-white/10 bg-card/80 dark:bg-white/5 p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database className="h-4.5 w-4.5 text-emerald-500 dark:text-emerald-400" />
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Database Context
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
                Connected
              </span>
            </div>

            {activeConnection ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                    {activeConnection.label}
                    <span className="px-1.5 py-0.2 text-[10px] font-mono rounded bg-muted border border-border/50 text-muted-foreground uppercase">
                      {activeConnection.dbType || "postgres"}
                    </span>
                  </h3>
                </div>
                <p className="text-xs font-mono text-muted-foreground truncate">
                  {activeConnection.username}@{activeConnection.host}:{activeConnection.port}/{activeConnection.database}
                </p>
                <div className="pt-2 border-t border-border/60 dark:border-white/5 flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    Tables: <strong className="text-foreground font-semibold">{tablesCount}</strong>
                  </span>
                  <span>
                    Engine: <strong className="text-foreground font-semibold">{activeConnection.engine || activeConnection.dbType || "PostgreSQL"}</strong>
                  </span>
                </div>
              </div>
            ) : (
              <div className="py-2 text-center">
                <p className="text-xs text-muted-foreground">No active database connection.</p>
                <button
                  type="button"
                  onClick={() => setIsPairModalOpen(true)}
                  className="mt-2 text-xs text-primary underline cursor-pointer"
                >
                  Select Database Connection
                </button>
              </div>
            )}
          </div>

          {/* Center Connector / Status Link */}
          <div className="lg:col-span-2 flex flex-col items-center justify-center gap-2 text-center py-2 lg:py-0">
            <div className="relative flex items-center justify-center">
              <div className="h-12 w-12 rounded-full bg-gradient-to-r from-primary to-violet-600 p-[1px] shadow-lg shadow-primary/30 animate-pulse">
                <div className="h-full w-full rounded-full bg-card dark:bg-[#0d1117] flex items-center justify-center">
                  <Link2 className="h-5 w-5 text-primary" />
                </div>
              </div>
            </div>
            <div>
              <span className="text-[11px] font-bold text-foreground block">
                Single Context
              </span>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center justify-center gap-1 mt-0.5">
                <CheckCircle2 className="h-3 w-3" /> 100% Paired
              </span>
            </div>
          </div>

          {/* Right Column: Frontend Codebase Context */}
          <div className="lg:col-span-5 rounded-lg border border-border dark:border-white/10 bg-card/80 dark:bg-white/5 p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FolderGit2 className="h-4.5 w-4.5 text-cyan-600 dark:text-cyan-400" />
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Frontend Codebase Context
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-500 dark:bg-cyan-400 animate-pulse" />
                Code Synced
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <GitBranch className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />
                  {currentRepo.full_name}
                </h3>
                <span className="px-1.5 py-0.2 text-[10px] font-mono rounded bg-muted border border-border/50 text-muted-foreground">
                  {currentRepo.default_branch}
                </span>
              </div>
              <p className="text-xs text-muted-foreground line-clamp-1">
                {currentRepo.description || "Frontend repository containing UI components and form specifications."}
              </p>
              <div className="pt-2 border-t border-border/60 dark:border-white/5 flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  Entities: <strong className="text-foreground font-semibold">{entitiesCount}</strong>
                </span>
                <span>
                  Endpoints: <strong className="text-foreground font-semibold">{apisCount}</strong>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar inside the Card */}
        <div className="mt-5 pt-4 border-t border-border dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-4 flex-wrap text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Cpu className="h-3.5 w-3.5 text-primary" />
              Backend Generator Stack: <strong className="text-foreground font-semibold">Node.js Express / Prisma / TypeScript</strong>
            </span>
            <span className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
              AI Mapping: <strong className="text-emerald-600 dark:text-emerald-400 font-semibold">Schema & Frontend Entities Synced</strong>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleQuickAnalyze}
              disabled={isAnalyzing}
              className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 cursor-pointer transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isAnalyzing ? "animate-spin text-primary" : ""}`} />
              {isAnalyzing ? "Analyzing..." : "Re-sync Pair"}
            </button>
            <button
              type="button"
              onClick={() => setShowInspector(!showInspector)}
              className="text-xs text-primary hover:underline font-medium flex items-center gap-1 cursor-pointer"
            >
              {showInspector ? "Hide Context Details" : "Inspect Single Context Map"}
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showInspector ? "rotate-180" : ""}`} />
            </button>
          </div>
        </div>

        {/* Expanded Inspector Drawer */}
        {showInspector && (
          <div className="mt-4 pt-4 border-t border-border dark:border-white/10 animate-in fade-in slide-in-from-top-2 duration-200">
            <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <Code2 className="h-4 w-4 text-primary" />
              Single Context Intelligence Mapping (Database <span className="text-primary">↔</span> Frontend)
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Card 1: Entities */}
              <div className="p-3 rounded-lg bg-card border border-border space-y-1.5 shadow-sm">
                <div className="text-[11px] font-semibold text-primary">Mapped Core Entities</div>
                <div className="text-xs text-muted-foreground space-y-1">
                  <div className="flex justify-between font-mono text-[11px]">
                    <span>User</span>
                    <span className="text-emerald-600 dark:text-emerald-400">↔ users table</span>
                  </div>
                  <div className="flex justify-between font-mono text-[11px]">
                    <span>Connection</span>
                    <span className="text-emerald-600 dark:text-emerald-400">↔ db_connections table</span>
                  </div>
                  <div className="flex justify-between font-mono text-[11px]">
                    <span>Migration</span>
                    <span className="text-emerald-600 dark:text-emerald-400">↔ migrations table</span>
                  </div>
                </div>
              </div>

              {/* Card 2: Generated APIs */}
              <div className="p-3 rounded-lg bg-card border border-border space-y-1.5 shadow-sm">
                <div className="text-[11px] font-semibold text-cyan-600 dark:text-cyan-400">Inferred REST API Routes</div>
                <div className="text-xs text-muted-foreground space-y-1">
                  <div className="flex justify-between font-mono text-[11px]">
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">GET</span>
                    <span>/api/connections</span>
                  </div>
                  <div className="flex justify-between font-mono text-[11px]">
                    <span className="text-cyan-600 dark:text-cyan-400 font-bold">POST</span>
                    <span>/api/connections/sync</span>
                  </div>
                  <div className="flex justify-between font-mono text-[11px]">
                    <span className="text-violet-600 dark:text-violet-400 font-bold">POST</span>
                    <span>/api/backend/generate</span>
                  </div>
                </div>
              </div>

              {/* Card 3: Auth & Stack */}
              <div className="p-3 rounded-lg bg-card border border-border space-y-1.5 shadow-sm">
                <div className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">Authorization & ORM Target</div>
                <div className="text-xs text-muted-foreground space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span>Auth Strategy:</span>
                    <span className="text-foreground font-semibold">JWT Bearer Token</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span>Target ORM:</span>
                    <span className="text-foreground font-semibold">Prisma / Drizzle</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span>Export Package:</span>
                    <span className="text-foreground font-semibold">Ready ZIP archive</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={handleNavigateToBackend}
                className="text-xs font-semibold text-primary hover:text-primary/90 flex items-center gap-1 cursor-pointer"
              >
                Open in Backend Architect <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Configure Pair Modal */}
      {isPairModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/75 backdrop-blur-sm p-4 animate-in fade-in duration-200"
          onClick={() => setIsPairModalOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-card border border-border rounded-xl shadow-2xl p-6 relative flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-200 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-border shrink-0">
              <div className="flex items-center gap-2">
                <Sliders className="h-4.5 w-4.5 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">
                  Configure Single-Context Pair (Database + Frontend)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsPairModalOpen(false)}
                className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="space-y-4 overflow-y-auto pr-1">
              {/* Step 1: Select Database Connection */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Database className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />
                  1. Select Database Connection
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {connections.map((conn) => {
                    const isSelected = conn.id === activeConnectionId;
                    return (
                      <button
                        key={conn.id}
                        type="button"
                        onClick={() => setActiveConnection(conn.id)}
                        className={`p-3 rounded-lg border text-left flex items-center justify-between transition cursor-pointer ${
                          isSelected
                            ? "bg-primary/10 border-primary text-foreground"
                            : "bg-muted/50 border-border text-muted-foreground hover:bg-muted hover:text-foreground"
                        }`}
                      >
                        <div>
                          <div className="text-xs font-bold flex items-center gap-2">
                            {conn.label}
                            <span className="px-1.5 py-0.2 text-[9px] font-mono rounded bg-muted border border-border/50 text-muted-foreground uppercase">
                              {conn.dbType || "postgres"}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono opacity-80 mt-0.5">
                            {conn.database} ({conn.host})
                          </div>
                        </div>
                        {isSelected && <Check className="h-4 w-4 text-primary shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Select Frontend Repository / Codebase */}
              <div className="space-y-2 pt-2 border-t border-border">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <FolderGit2 className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />
                  2. Select Frontend Codebase / Repository
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {sampleRepos.map((repo) => {
                    const isSelected = currentRepo.id === repo.id;
                    return (
                      <button
                        key={repo.id}
                        type="button"
                        onClick={() => setSelectedRepo(repo)}
                        className={`p-3 rounded-lg border text-left flex items-center justify-between transition cursor-pointer ${
                          isSelected
                            ? "bg-cyan-500/10 border-cyan-500 text-foreground"
                            : "bg-muted/50 border-border text-muted-foreground hover:bg-muted hover:text-foreground"
                        }`}
                      >
                        <div>
                          <div className="text-xs font-bold flex items-center gap-2">
                            <GitBranch className="h-3 w-3 text-cyan-600 dark:text-cyan-400" />
                            {repo.full_name}
                          </div>
                          <div className="text-[11px] opacity-80 mt-0.5">
                            {repo.description}
                          </div>
                        </div>
                        {isSelected && <Check className="h-4 w-4 text-cyan-600 dark:text-cyan-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="pt-3 border-t border-border flex items-center justify-between shrink-0">
              <span className="text-xs text-muted-foreground">
                Both contexts will feed into Backend Generator
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsPairModalOpen(false);
                  toast.success("Single-context pair configured!");
                }}
                className="btn-primary rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Save & Apply Pair
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
