// src/lib/core/snapshots/diff.ts
// Pure schema diffing. Used by Time Machine, Drift Monitor, Auditor, Root Cause.
import type { DbSchema, DbTable, DbColumn, DbIndex } from "@/types/database.types";

export interface ColumnChange {
  column: string;
  before?: Partial<DbColumn>;
  after?: Partial<DbColumn>;
  kind: "added" | "removed" | "modified";
  fields?: string[];
}

export interface IndexChange {
  index: string;
  kind: "added" | "removed" | "modified";
  before?: DbIndex;
  after?: DbIndex;
}

export interface TableDiff {
  table: string; // "schema.name"
  kind: "added" | "removed" | "modified";
  columns: ColumnChange[];
  indexes: IndexChange[];
  rlsChanged?: { before: boolean; after: boolean };
}

export interface SchemaDiff {
  fromExtractedAt: string;
  toExtractedAt: string;
  tables: TableDiff[];
  summary: { added: number; removed: number; modified: number };
}

function tableKey(t: DbTable): string {
  return `${t.schema}.${t.name}`;
}

function colMap(t: DbTable): Map<string, DbColumn> {
  return new Map(t.columns.map((c) => [c.name, c]));
}

function idxMap(t: DbTable): Map<string, DbIndex> {
  return new Map(t.indexes.map((i) => [i.name, i]));
}

function diffColumn(a: DbColumn, b: DbColumn): string[] {
  const fields: string[] = [];
  if (a.udtName !== b.udtName) fields.push("type");
  if (a.isNullable !== b.isNullable) fields.push("nullable");
  if ((a.defaultValue ?? null) !== (b.defaultValue ?? null)) fields.push("default");
  if (a.isPrimaryKey !== b.isPrimaryKey) fields.push("primaryKey");
  const aFk = a.foreignKeyRef ? `${a.foreignKeyRef.table}.${a.foreignKeyRef.column}` : null;
  const bFk = b.foreignKeyRef ? `${b.foreignKeyRef.table}.${b.foreignKeyRef.column}` : null;
  if (aFk !== bFk) fields.push("foreignKey");
  return fields;
}

function diffIndex(a: DbIndex, b: DbIndex): boolean {
  return (
    a.isUnique !== b.isUnique ||
    a.columns.join(",") !== b.columns.join(",") ||
    a.indexType !== b.indexType ||
    a.isPartial !== b.isPartial ||
    (a.predicate ?? null) !== (b.predicate ?? null)
  );
}

export function diffSchemas(before: DbSchema, after: DbSchema): SchemaDiff {
  const beforeMap = new Map(before.tables.map((t) => [tableKey(t), t]));
  const afterMap = new Map(after.tables.map((t) => [tableKey(t), t]));
  const tables: TableDiff[] = [];
  let added = 0;
  let removed = 0;
  let modified = 0;

  for (const [key, t] of afterMap) {
    if (!beforeMap.has(key)) {
      tables.push({ table: key, kind: "added", columns: [], indexes: [] });
      added++;
      continue;
    }
    const prev = beforeMap.get(key)!;
    const pc = colMap(prev);
    const ac = colMap(t);
    const columnChanges: ColumnChange[] = [];
    for (const [name, col] of ac) {
      if (!pc.has(name)) columnChanges.push({ column: name, kind: "added", after: col });
      else {
        const fields = diffColumn(pc.get(name)!, col);
        if (fields.length) columnChanges.push({ column: name, kind: "modified", before: pc.get(name), after: col, fields });
      }
    }
    for (const [name, col] of pc) {
      if (!ac.has(name)) columnChanges.push({ column: name, kind: "removed", before: col });
    }

    const pi = idxMap(prev);
    const ai = idxMap(t);
    const indexChanges: IndexChange[] = [];
    for (const [name, idx] of ai) {
      if (!pi.has(name)) indexChanges.push({ index: name, kind: "added", after: idx });
      else if (diffIndex(pi.get(name)!, idx)) indexChanges.push({ index: name, kind: "modified", before: pi.get(name), after: idx });
    }
    for (const [name, idx] of pi) {
      if (!ai.has(name)) indexChanges.push({ index: name, kind: "removed", before: idx });
    }

    const rlsChanged = prev.hasRLS !== t.hasRLS ? { before: prev.hasRLS, after: t.hasRLS } : undefined;

    if (columnChanges.length || indexChanges.length || rlsChanged) {
      tables.push({ table: key, kind: "modified", columns: columnChanges, indexes: indexChanges, rlsChanged });
      modified++;
    }
  }
  for (const key of beforeMap.keys()) {
    if (!afterMap.has(key)) {
      tables.push({ table: key, kind: "removed", columns: [], indexes: [] });
      removed++;
    }
  }

  return {
    fromExtractedAt: before.extractedAt,
    toExtractedAt: after.extractedAt,
    tables,
    summary: { added, removed, modified },
  };
}

/** Stable content hash for snapshot dedup. */
export function hashSchema(schema: DbSchema): string {
  const canonical = JSON.stringify({
    tables: schema.tables.map((t) => ({
      k: tableKey(t),
      rls: t.hasRLS,
      cols: t.columns.map((c) => [c.name, c.udtName, c.isNullable, c.defaultValue, c.isPrimaryKey, c.foreignKeyRef]),
      idx: t.indexes.map((i) => [i.name, i.columns, i.isUnique, i.indexType, i.predicate]),
    })),
  });
  // cyrb53 — fast, non-crypto, sufficient for dedup
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < canonical.length; i++) {
    const ch = canonical.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}
