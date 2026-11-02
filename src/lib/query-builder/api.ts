// Browser-side calls for the visual query builder.
import type { CatalogMeta, QueryDefinition, TenantRule } from "./definition";

export interface ApiResult<T> {
  success: boolean;
  data?: T;
  error?: string;
  details?: string[];
}

export interface RunResult {
  columns: string[];
  rows: unknown[][];
  total: number;
  elapsedMs: number;
  page: number;
  pageSize: number;
  sql: string;
  warnings: string[];
  truncated?: boolean;
}

export interface SavedQuery {
  id: string;
  name: string;
  description: string;
  connectionKey: string;
  definition: QueryDefinition;
  createdAt: string;
  updatedAt: string;
}

export class ApiError extends Error {
  constructor(message: string, public details: string[] = []) {
    super(message);
  }
}

async function post<T>(url: string, body: unknown, withAuth = false): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (withAuth) {
    const token = typeof window !== "undefined" ? localStorage.getItem("accessToken") : null;
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
  const json = (await res.json().catch(() => ({ success: false, error: `Request failed (${res.status})` }))) as ApiResult<T>;
  if (!json.success) throw new ApiError(json.error ?? "Request failed", json.details ?? []);
  return json.data as T;
}

export const qbApi = {
  metadata: (connectionString: string) => post<CatalogMeta>("/api/query-builder/metadata", { connectionString }),
  compile: (connectionString: string, definition: QueryDefinition, tenant: TenantRule) =>
    post<{ sql: string; columns: string[]; warnings: string[] }>("/api/query-builder/run", {
      connectionString, definition, tenant, mode: "compile",
    }),
  run: (
    connectionString: string,
    definition: QueryDefinition,
    tenant: TenantRule,
    opts: { page: number; pageSize: number; sortColumn?: string | null; sortDir?: "asc" | "desc"; search?: string | null; mode?: "run" | "export" },
  ) => post<RunResult>("/api/query-builder/run", { connectionString, definition, tenant, mode: opts.mode ?? "run", ...opts }),
  saved: {
    list: (connectionString: string, search = "") => post<SavedQuery[]>("/api/query-builder/saved", { action: "list", connectionString, search }, true),
    create: (connectionString: string, p: { name: string; description: string; connectionKey: string; definition: QueryDefinition }) =>
      post<SavedQuery>("/api/query-builder/saved", { action: "create", connectionString, ...p }, true),
    update: (connectionString: string, id: string, p: { name?: string; description?: string; definition?: QueryDefinition }) =>
      post<SavedQuery>("/api/query-builder/saved", { action: "update", connectionString, id, ...p }, true),
    duplicate: (connectionString: string, id: string) => post<SavedQuery>("/api/query-builder/saved", { action: "duplicate", connectionString, id }, true),
    remove: (connectionString: string, id: string) => post<{ id: string }>("/api/query-builder/saved", { action: "delete", connectionString, id }, true),
  },
};

function cell(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

export function toCsv(columns: string[], rows: unknown[][]): string {
  const esc = (s: string) => (/[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  return [columns.map(esc).join(","), ...rows.map((r) => r.map((v) => esc(cell(v))).join(","))].join("\r\n");
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportXlsx(columns: string[], rows: unknown[][], filename: string) {
  const XLSX = await import("xlsx");
  const ws = XLSX.utils.aoa_to_sheet([columns, ...rows.map((r) => r.map((v) => (v !== null && typeof v === "object" ? JSON.stringify(v) : v)))]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Results");
  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
  downloadBlob(new Blob([out], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), filename);
}
