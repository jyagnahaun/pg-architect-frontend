import { createFileRoute, Link } from "@tanstack/react-router";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Copy, Download, FilePlus2, FolderOpen, Loader2, Maximize, PanelLeftClose, PanelLeftOpen, Play, RotateCcw, Save, Shield,
} from "lucide-react";
import { Group, Panel, Separator } from "react-resizable-panels";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { useConnectionStore } from "@/stores/connection.store";
import { useQueryBuilder } from "@/stores/query-builder.store";
import { buildConnectionString } from "@/lib/connection-string";
import { ApiError, downloadBlob, exportXlsx, qbApi, toCsv, type RunResult, type SavedQuery } from "@/lib/query-builder/api";
import type { CatalogMeta, TableMeta } from "@/lib/query-builder/definition";
import { ExplorerSidebar } from "@/components/query-builder/ExplorerSidebar";
import { QueryCanvas } from "@/components/query-builder/QueryCanvas";
import { DesignGrid } from "@/components/query-builder/DesignGrid";
import { FilterBuilder } from "@/components/query-builder/FilterBuilder";
import { ResultsGrid } from "@/components/query-builder/ResultsGrid";
import { OpenQueryDialog, SaveQueryDialog } from "@/components/query-builder/SavedQueriesDialog";
import { ConnectionSelector } from "@/components/query-builder/ConnectionSelector";

const MonacoEditor = lazy(async () => ({ default: (await import("@/components/ui/MonacoEditor")).MonacoEditor }));

export const Route = createFileRoute("/_dashboard/query-builder")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Visual Query Builder — SchemaPilot" },
      { name: "description", content: "Drag PostgreSQL tables onto a canvas, join columns visually, filter and view combined results without writing SQL." },
      { property: "og:title", content: "Visual Query Builder — SchemaPilot" },
      { property: "og:description", content: "Access-style drag-and-drop query designer for PostgreSQL." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: QueryBuilderPage,
});

type Tab = "design" | "filters" | "results" | "sql";
const sepCls = "bg-border data-[resize-handle-state=hover]:bg-primary data-[resize-handle-state=drag]:bg-primary";

function QueryBuilderPage() {
  const active = useConnectionStore((s) => s.connections.find((c) => c.id === s.activeConnectionId) ?? null);
  const setActiveConnection = useConnectionStore((s) => s.setActive);

  const connectionString = useMemo(() => {
    if (!active || (active.dbType && active.dbType !== "postgresql") || !active.password) return null;
    return buildConnectionString({ host: active.host, port: active.port, database: active.database, username: active.username, password: active.password, sslMode: active.sslMode });
  }, [active]);

  const { def, revision, tenant, savedId, savedName, savedDescription, dirty } = useQueryBuilder();
  const qb = useQueryBuilder.getState;

  const handleSelectConnection = (id: string) => {
    if (id === active?.id) return;
    if (def.tables.length > 0) {
      if (!confirm("Switching database connection will clear the current canvas. Continue?")) {
        return;
      }
      qb().reset();
      setResult(null);
    }
    setActiveConnection(id);
    toast.info("Database connection switched");
  };

  const [meta, setMeta] = useState<CatalogMeta | null>(null);
  const [metaLoading, setMetaLoading] = useState(false);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [explorerOpen, setExplorerOpen] = useState(true);
  const [tab, setTab] = useState<Tab>("design");
  const [fitSignal, setFitSignal] = useState(0);
  const [sql, setSql] = useState("");
  const [sqlIssues, setSqlIssues] = useState<string[]>([]);
  const [result, setResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<{ message: string; details: string[] } | null>(null);
  const [sort, setSort] = useState<{ column: string | null; dir: "asc" | "desc" }>({ column: null, dir: "asc" });
  const [search, setSearch] = useState("");
  const [autoPreview, setAutoPreview] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("qb_auto_preview");
      if (saved !== null) return saved === "true";
    }
    return true;
  });
  const [saveOpen, setSaveOpen] = useState(false);
  const [openOpen, setOpenOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const runSeq = useRef(0);

  const loadMeta = useCallback(async () => {
    if (!connectionString) return;
    setMetaLoading(true);
    setMetaError(null);
    try {
      setMeta(await qbApi.metadata(connectionString));
    } catch (e) {
      setMetaError(e instanceof Error ? e.message : String(e));
    } finally {
      setMetaLoading(false);
    }
  }, [connectionString]);
  useEffect(() => void loadMeta(), [loadMeta]);

  // Regenerate SQL on every logical change (not table moves).
  useEffect(() => {
    if (!connectionString || def.tables.length === 0) {
      setSql("");
      setSqlIssues([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const r = await qbApi.compile(connectionString, qb().def, qb().tenant);
        setSql(r.sql);
        setSqlIssues(r.warnings);
      } catch (e) {
        setSql("");
        setSqlIssues(e instanceof ApiError && e.details.length ? e.details : [e instanceof Error ? e.message : String(e)]);
      }
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revision, connectionString]);

  const run = useCallback(
    async (opts?: { page?: number; sort?: typeof sort; search?: string; pageSize?: number; switchToResults?: boolean }) => {
      if (!connectionString) return;
      const seq = ++runSeq.current;
      setRunning(true);
      setRunError(null);
      if (opts?.switchToResults !== false) {
        setTab("results");
      }
      const s = opts?.sort ?? sort;
      try {
        const r = await qbApi.run(connectionString, qb().def, qb().tenant, {
          page: opts?.page ?? 0,
          pageSize: opts?.pageSize ?? qb().def.pageSize,
          sortColumn: s.column,
          sortDir: s.dir,
          search: opts?.search ?? search,
        });
        if (seq === runSeq.current) setResult(r);
      } catch (e) {
        if (seq === runSeq.current) {
          if (opts?.switchToResults !== false) {
            setResult(null);
          }
          setRunError({ message: e instanceof Error ? e.message : String(e), details: e instanceof ApiError ? e.details : [] });
        }
      } finally {
        if (seq === runSeq.current) setRunning(false);
      }
    },
    [connectionString, sort, search, qb],
  );

  // Debounced auto-preview on logical changes (tables, joins, fields, filters); ignores pure canvas moves.
  useEffect(() => {
    if (!autoPreview || def.tables.length === 0 || def.fields.length === 0) return;
    const t = setTimeout(() => void run({ page: 0, switchToResults: false }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revision, autoPreview, connectionString]);

  const addFromExplorer = (t: TableMeta) => {
    const n = def.tables.length;
    qb().addTable(t, { x: 40 + (n % 4) * 290, y: 40 + Math.floor(n / 4) * 320 });
  };

  const save = async (name: string, description: string, asNew: boolean) => {
    if (!connectionString) return;
    try {
      const d = qb().def;
      const saved = savedId && !asNew
        ? await qbApi.saved.update(connectionString, savedId, { name, description, definition: d })
        : await qbApi.saved.create(connectionString, { name, description, definition: d, connectionKey: active?.id ?? "" });
      qb().markSaved({ id: saved.id, name: saved.name, description: saved.description });
      toast.success(`Saved "${saved.name}"`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
      throw e;
    }
  };

  const openSaved = (q: SavedQuery, andRun: boolean) => {
    qb().load(q.definition, { id: q.id, name: q.name, description: q.description });
    setResult(null);
    setSort({ column: null, dir: "asc" });
    setSearch("");
    setTimeout(() => setFitSignal((n) => n + 1), 50);
    if (andRun) setTimeout(() => void run({ page: 0, sort: { column: null, dir: "asc" }, search: "" }), 0);
    else setTab("design");
  };

  const doExport = async (kind: "csv" | "xlsx") => {
    if (!connectionString) return;
    setExporting(true);
    try {
      const r = await qbApi.run(connectionString, qb().def, qb().tenant, { mode: "export", page: 0, pageSize: 1000, sortColumn: sort.column, sortDir: sort.dir, search });
      const base = (savedName || "query").replace(/[^\w-]+/g, "_");
      if (kind === "csv") downloadBlob(new Blob([toCsv(r.columns, r.rows)], { type: "text/csv;charset=utf-8" }), `${base}.csv`);
      else await exportXlsx(r.columns, r.rows, `${base}.xlsx`);
      toast.success(`Exported ${r.rows.length.toLocaleString()} row(s)${r.truncated ? " (limit reached)" : ""}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setExporting(false);
    }
  };

  if (!active || !connectionString) {
    return (
      <div className="flex h-full items-center justify-center p-8 bg-background">
        <div className="max-w-md w-full rounded-xl border border-border bg-card p-6 text-center space-y-4 shadow-sm">
          <h1 className="text-lg font-semibold">Visual Query Builder</h1>
          <p className="text-xs text-muted-foreground">
            {!active
              ? "Select an existing database connection below to start visual query design."
              : active.dbType && active.dbType !== "postgresql"
                ? `The visual query builder currently supports PostgreSQL connections (active is ${active.dbType}). Switch to a PostgreSQL connection below:`
                : "A valid connection password is required to browse tables and run queries. Select a connection or update its password on Connections page."}
          </p>
          <div className="text-left pt-1">
            <ConnectionSelector variant="card" onSelect={handleSelectConnection} />
          </div>
          <div className="pt-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/connections">Manage Connections in Settings</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: "design", label: "Design Grid" },
    { id: "filters", label: `Filters${def.where.items.length ? ` (${def.where.items.length})` : ""}` },
    { id: "results", label: `Results${result ? ` (${result.total.toLocaleString()})` : ""}` },
    { id: "sql", label: "SQL" },
  ];

  return (
    <div className="flex h-[calc(100vh-64px)] min-h-[600px] flex-col bg-background text-foreground">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border bg-card px-3 py-2">
        <h1 className="mr-2 text-sm font-semibold">
          Query Builder{savedName && <span className="font-normal text-muted-foreground"> · {savedName}{dirty ? " •" : ""}</span>}
        </h1>
        <ConnectionSelector variant="toolbar" onSelect={handleSelectConnection} className="mr-1" />
        <Button size="sm" variant="ghost" onClick={() => { if (!dirty || confirm("Discard unsaved changes?")) { qb().reset(); setResult(null); } }}>
          <FilePlus2 className="mr-1 h-4 w-4" />New
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setOpenOpen(true)}><FolderOpen className="mr-1 h-4 w-4" />Open</Button>
        <Button size="sm" variant="ghost" onClick={() => setSaveOpen(true)} disabled={def.tables.length === 0}><Save className="mr-1 h-4 w-4" />Save</Button>
        <Button size="sm" onClick={() => void run({ page: 0 })} disabled={running || def.tables.length === 0}>
          {running ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Play className="mr-1 h-4 w-4" />}Run Query
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="ghost" disabled={exporting || def.tables.length === 0}>
              {exporting ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Download className="mr-1 h-4 w-4" />}Export
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onClick={() => void doExport("csv")}>CSV (up to 50,000 rows)</DropdownMenuItem>
            <DropdownMenuItem onClick={() => void doExport("xlsx")}>Excel (up to 50,000 rows)</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button size="sm" variant="ghost" onClick={() => setFitSignal((n) => n + 1)}><Maximize className="mr-1 h-4 w-4" />Fit</Button>
        <Button size="sm" variant="ghost" onClick={() => { if (confirm("Remove all tables from the canvas?")) { qb().load({ ...qb().def, tables: [], joins: [], fields: [], where: { kind: "group", id: "root", op: "AND", items: [] } }, savedId ? { id: savedId, name: savedName, description: savedDescription } : null); setResult(null); } }}>
          <RotateCcw className="mr-1 h-4 w-4" />Reset canvas
        </Button>
        <TenantPopover />
        <label className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoPreview}
            onChange={(e) => {
              const val = e.target.checked;
              setAutoPreview(val);
              if (typeof window !== "undefined") {
                localStorage.setItem("qb_auto_preview", String(val));
              }
            }}
          /> Auto-preview
        </label>
      </div>

      <Group orientation="horizontal" className="flex-1">
        {explorerOpen && (
          <>
            <Panel defaultSize="20%" minSize="12%" maxSize="40%">
              <ExplorerSidebar
                meta={meta}
                loading={metaLoading}
                error={metaError}
                onRefresh={() => void loadMeta()}
                onAdd={addFromExplorer}
                onSelectConnection={handleSelectConnection}
              />
            </Panel>
            <Separator className={`w-px ${sepCls}`} />
          </>
        )}
        <Panel>
          <Group orientation="vertical">
            <Panel defaultSize="58%" minSize="20%">
              <div className="relative h-full">
                <button
                  type="button"
                  onClick={() => setExplorerOpen((o) => !o)}
                  className="absolute left-2 top-2 z-10 rounded-md border border-border bg-card p-1 text-muted-foreground hover:text-foreground"
                  aria-label={explorerOpen ? "Hide explorer" : "Show explorer"}
                >
                  {explorerOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
                </button>
                <QueryCanvas meta={meta} fitSignal={fitSignal} />
              </div>
            </Panel>
            <Separator className={`h-px ${sepCls}`} />
            <Panel defaultSize="42%" minSize="15%">
              <div className="flex h-full flex-col bg-card">
                <div className="flex items-center gap-1 border-b border-border px-2" role="tablist">
                  {tabs.map((t) => (
                    <button
                      key={t.id}
                      role="tab"
                      aria-selected={tab === t.id}
                      onClick={() => setTab(t.id)}
                      className={`border-b-2 px-3 py-2 text-xs font-medium ${tab === t.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
                    >
                      {t.label}
                    </button>
                  ))}
                  {sqlIssues.length > 0 && def.tables.length > 0 && (
                    <span className="ml-auto truncate pr-2 text-xs text-destructive" title={sqlIssues.join("\n")}>⚠ {sqlIssues[0]}</span>
                  )}
                </div>
                <div className="min-h-0 flex-1">
                  {tab === "design" && <DesignGrid meta={meta} />}
                  {tab === "filters" && <FilterBuilder meta={meta} />}
                  {tab === "results" && (
                    <ResultsGrid
                      result={result}
                      loading={running}
                      error={runError}
                      sort={sort}
                      onSort={(c) => {
                        const next = { column: c, dir: sort.column === c && sort.dir === "asc" ? ("desc" as const) : ("asc" as const) };
                        setSort(next);
                        void run({ page: 0, sort: next });
                      }}
                      search={search}
                      onSearch={(s) => { setSearch(s); void run({ page: 0, search: s }); }}
                      onPage={(p) => void run({ page: p })}
                      pageSize={def.pageSize}
                      onPageSize={(n) => { qb().setPageSize(n); void run({ page: 0, pageSize: n }); }}
                    />
                  )}
                  {tab === "sql" && (
                    <div className="flex h-full flex-col">
                      <div className="flex items-center gap-2 border-b border-border px-3 py-1.5 text-xs text-muted-foreground">
                        Read-only — generated from the visual design.
                        <Button size="sm" variant="ghost" className="ml-auto h-6" disabled={!sql} onClick={() => { void navigator.clipboard.writeText(sql); toast.success("SQL copied"); }}>
                          <Copy className="mr-1 h-3.5 w-3.5" />Copy
                        </Button>
                      </div>
                      <div className="min-h-0 flex-1">
                        {sql ? (
                          <Suspense fallback={<pre className="p-3 text-xs">{sql}</pre>}>
                            <MonacoEditor value={sql} readOnly language="sql" height="100%" />
                          </Suspense>
                        ) : (
                          <div className="p-4 text-sm text-muted-foreground">{sqlIssues.length ? sqlIssues.map((s, i) => <div key={i}>• {s}</div>) : "Add tables and columns to generate SQL."}</div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </Panel>
          </Group>
        </Panel>
      </Group>

      <SaveQueryDialog open={saveOpen} onOpenChange={setSaveOpen} initialName={savedName} initialDescription={savedDescription} onSave={save} />
      <OpenQueryDialog open={openOpen} onOpenChange={setOpenOpen} connectionString={connectionString} onOpen={openSaved} />
    </div>
  );
}

function TenantPopover() {
  const tenant = useQueryBuilder((s) => s.tenant);
  const setTenant = useQueryBuilder((s) => s.setTenant);
  const [col, setCol] = useState(tenant?.column ?? "organization_id");
  const [val, setVal] = useState(tenant?.value ?? "");
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="sm" variant={tenant ? "secondary" : "ghost"}>
          <Shield className="mr-1 h-4 w-4" />{tenant ? `Scoped: ${tenant.column}` : "Data scope"}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 space-y-2">
        <p className="text-xs text-muted-foreground">Limit every table that has this column to one value (e.g. your organization), even across joins.</p>
        <Input value={col} onChange={(e) => setCol(e.target.value)} placeholder="Column, e.g. organization_id" aria-label="Scope column" />
        <Input value={val} onChange={(e) => setVal(e.target.value)} placeholder="Value" aria-label="Scope value" />
        <div className="flex justify-end gap-2">
          {tenant && <Button size="sm" variant="ghost" onClick={() => setTenant(null)}>Clear</Button>}
          <Button size="sm" disabled={!col.trim() || !val.trim()} onClick={() => setTenant({ column: col.trim(), value: val.trim() })}>Apply</Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
