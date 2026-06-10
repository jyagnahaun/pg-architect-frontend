// src/lib/relevant-tables.ts
import type { DbSchema, DbTable } from "@/types/database.types";

const STOP_WORDS = new Set([
  "the","a","an","and","or","of","to","in","for","on","with","add","create","drop",
  "alter","table","column","index","make","new","please","want","need","i","my","our",
  "should","would","could","is","are","be","that","this","these","those","at","from",
  "do","does","did","will","can","schema","database","db","field","row","rows","data",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9_]+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

function tableScore(table: DbTable, tokens: Set<string>): number {
  let score = 0;
  const name = table.name.toLowerCase();
  for (const t of tokens) {
    if (name === t) score += 10;
    else if (name.includes(t) || t.includes(name)) score += 5;
  }
  for (const col of table.columns) {
    const cn = col.name.toLowerCase();
    for (const t of tokens) {
      if (cn === t) score += 2;
      else if (cn.includes(t)) score += 1;
    }
  }
  return score;
}

export function selectRelevantTables(
  schema: DbSchema,
  prompt: string,
  limit = 10,
): DbTable[] {
  const tokens = new Set(tokenize(prompt));
  if (tokens.size === 0) return schema.tables.slice(0, limit);

  const scored = schema.tables.map((t) => ({ table: t, score: tableScore(t, tokens) }));
  scored.sort((a, b) => b.score - a.score);

  const top = scored.filter((s) => s.score > 0).slice(0, limit);
  const chosen = new Map<string, DbTable>();
  for (const s of top) chosen.set(`${s.table.schema}.${s.table.name}`, s.table);

  // Pull in FK neighbors of chosen tables
  for (const t of Array.from(chosen.values())) {
    for (const col of t.columns) {
      if (!col.foreignKeyRef) continue;
      const ref = schema.tables.find((x) => x.name === col.foreignKeyRef?.table);
      if (ref) chosen.set(`${ref.schema}.${ref.name}`, ref);
      if (chosen.size >= limit + 5) break;
    }
  }

  const result = Array.from(chosen.values());
  if (result.length === 0) return schema.tables.slice(0, limit);
  return result.slice(0, limit + 5);
}

export function compactTableSnapshot(table: DbTable) {
  return {
    schema: table.schema,
    name: table.name,
    hasRLS: table.hasRLS,
    columns: table.columns.map((c) => ({
      name: c.name,
      type: c.udtName,
      nullable: c.isNullable,
      default: c.defaultValue,
      pk: c.isPrimaryKey,
      fk: c.foreignKeyRef
        ? `${c.foreignKeyRef.table}.${c.foreignKeyRef.column}`
        : null,
    })),
    indexes: table.indexes.map((i) => ({
      name: i.name,
      columns: i.columns,
      unique: i.isUnique,
    })),
  };
}
