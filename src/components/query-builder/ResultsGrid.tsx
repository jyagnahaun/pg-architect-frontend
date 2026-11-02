import { useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Loader2, Search, TableProperties } from "lucide-react";
import type { RunResult } from "@/lib/query-builder/api";

interface Props {
  result: RunResult | null;
  loading: boolean;
  error: { message: string; details: string[] } | null;
  sort: { column: string | null; dir: "asc" | "desc" };
  onSort: (column: string) => void;
  search: string;
  onSearch: (s: string) => void;
  onPage: (page: number) => void;
  pageSize: number;
  onPageSize: (n: number) => void;
}

function fmt(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

export function ResultsGrid({ result, loading, error, sort, onSort, search, onSearch, onPage, pageSize, onPageSize }: Props) {
  const [widths, setWidths] = useState<Record<string, number>>({});
  const [searchDraft, setSearchDraft] = useState(search);
  const drag = useRef<{ col: string; x: number; w: number } | null>(null);

  useEffect(() => {
    const t = setTimeout(() => searchDraft !== search && onSearch(searchDraft), 400);
    return () => clearTimeout(t);
  }, [searchDraft, search, onSearch]);

  useEffect(() => {
    const move = (e: MouseEvent) => {
      if (!drag.current) return;
      const d = drag.current;
      setWidths((w) => ({ ...w, [d.col]: Math.max(60, d.w + e.clientX - d.x) }));
    };
    const up = () => (drag.current = null);
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    return () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
  }, []);

  const total = result?.total ?? 0;
  const page = result?.page ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-3 py-1.5 text-xs">
        <div className="relative">
          <Search className="absolute left-2 top-1.5 h-3.5 w-3.5 text-muted-foreground" />
          <input value={searchDraft} onChange={(e) => setSearchDraft(e.target.value)} placeholder="Search results" className="h-6 w-48 rounded-md border border-border bg-background pl-7 pr-2" aria-label="Search results" />
        </div>
        {result && (
          <span className="text-muted-foreground">
            <strong className="text-foreground">{total.toLocaleString()}</strong> row(s) · {result.elapsedMs} ms
          </span>
        )}
        {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />}
        <div className="ml-auto flex items-center gap-2">
          <select className="h-6 rounded-md border border-border bg-background px-1" value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))} aria-label="Rows per page">
            {[25, 50, 100, 250, 500, 1000].map((n) => <option key={n} value={n}>{n} / page</option>)}
          </select>
          <button type="button" disabled={!result || page === 0 || loading} onClick={() => onPage(page - 1)} className="rounded p-1 hover:bg-muted disabled:opacity-40" aria-label="Previous page">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span>Page {page + 1} of {pages}</span>
          <button type="button" disabled={!result || page + 1 >= pages || loading} onClick={() => onPage(page + 1)} className="rounded p-1 hover:bg-muted disabled:opacity-40" aria-label="Next page">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      {result?.warnings?.length ? <div className="border-b border-border bg-muted px-3 py-1 text-xs text-muted-foreground">{result.warnings.join(" · ")}</div> : null}
      <div className="relative flex-1 overflow-auto">
        {error ? (
          <div className="m-3 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            <div className="flex items-center gap-2 font-semibold"><AlertCircle className="h-4 w-4" /> {error.message}</div>
            {error.details.length > 0 && <ul className="mt-1 list-disc pl-6 text-xs">{error.details.map((d, i) => <li key={i}>{d}</li>)}</ul>}
          </div>
        ) : !result ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <TableProperties className="h-6 w-6" />}
            {loading ? "Running query…" : "Click Run Query to see the combined records."}
          </div>
        ) : result.rows.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No rows match this query.</div>
        ) : (
          <table className="border-separate border-spacing-0 text-xs" style={{ tableLayout: "fixed" }}>
            <thead className="sticky top-0 z-10 bg-muted">
              <tr>
                <th className="w-12 border-b border-r border-border px-2 py-1.5 text-right text-muted-foreground">#</th>
                {result.columns.map((c) => (
                  <th key={c} style={{ width: widths[c] ?? 160, minWidth: widths[c] ?? 160, maxWidth: widths[c] ?? 160 }} className="relative border-b border-r border-border px-2 py-1.5 text-left font-semibold">
                    <button type="button" className="flex w-full items-center gap-1 truncate" onClick={() => onSort(c)} title={`Sort by ${c}`}>
                      <span className="truncate">{c}</span>
                      {sort.column === c && (sort.dir === "asc" ? <ArrowUp className="h-3 w-3 shrink-0" /> : <ArrowDown className="h-3 w-3 shrink-0" />)}
                    </button>
                    <span
                      role="separator"
                      aria-label={`Resize ${c}`}
                      className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-primary/40"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        drag.current = { col: c, x: e.clientX, w: widths[c] ?? 160 };
                      }}
                    />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className={loading ? "opacity-60" : ""}>
              {result.rows.map((r, i) => (
                <tr key={i} className="hover:bg-muted/60">
                  <td className="border-b border-r border-border px-2 py-1 text-right text-muted-foreground">{page * pageSize + i + 1}</td>
                  {r.map((v, k) => (
                    <td key={k} className="truncate border-b border-r border-border px-2 py-1 font-mono" style={{ maxWidth: widths[result.columns[k]] ?? 160 }} title={fmt(v)}>
                      {v === null ? <span className="italic text-muted-foreground">null</span> : fmt(v)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
