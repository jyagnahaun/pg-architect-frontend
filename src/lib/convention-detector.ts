// src/lib/convention-detector.ts
import type { DbSchema, DbTable } from "@/types/database.types";

export interface SchemaProfile {
  pkStrategy: "uuid" | "bigserial" | "serial" | "mixed" | "none";
  pkDefault: string | null;
  timestamps: { createdAt: boolean; updatedAt: boolean; defaultNow: boolean };
  softDelete: boolean;
  naming: "snake_case" | "camelCase" | "mixed";
  fkStyle: "table_id" | "tableId" | "mixed";
  rlsAdoptionPct: number;
  pluralization: "plural" | "singular" | "mixed";
  sampleTimestampDefault: string | null;
  totalTables: number;
}

function detectPk(table: DbTable): {
  strategy: "uuid" | "bigserial" | "serial" | "none";
  default: string | null;
} {
  const pk = table.columns.find((c) => c.isPrimaryKey);
  if (!pk) return { strategy: "none", default: null };
  const def = pk.defaultValue ?? "";
  if (pk.udtName === "uuid") return { strategy: "uuid", default: def || null };
  if (def.includes("nextval") && pk.dataType.includes("bigint"))
    return { strategy: "bigserial", default: def };
  if (def.includes("nextval")) return { strategy: "serial", default: def };
  return { strategy: pk.udtName === "uuid" ? "uuid" : "none", default: def || null };
}

function isSnakeCase(name: string): boolean {
  return /^[a-z0-9_]+$/.test(name) && !/[A-Z]/.test(name);
}

function isCamelCase(name: string): boolean {
  return /^[a-z][a-zA-Z0-9]*$/.test(name) && /[A-Z]/.test(name);
}

export function detectConventions(schema: DbSchema): SchemaProfile {
  const tables = schema.tables;
  const total = tables.length;

  // PK strategy
  const pkStrategies = new Set<string>();
  let sampleDefault: string | null = null;
  for (const t of tables) {
    const pk = detectPk(t);
    if (pk.strategy !== "none") {
      pkStrategies.add(pk.strategy);
      if (!sampleDefault && pk.default) sampleDefault = pk.default;
    }
  }
  const pkStrategy: SchemaProfile["pkStrategy"] =
    pkStrategies.size === 0
      ? "none"
      : pkStrategies.size > 1
        ? "mixed"
        : (Array.from(pkStrategies)[0] as "uuid" | "bigserial" | "serial");

  // Timestamps
  let createdAtCount = 0;
  let updatedAtCount = 0;
  let timestampDefaultNowCount = 0;
  let timestampSamples = 0;
  let sampleTimestampDefault: string | null = null;
  for (const t of tables) {
    const created = t.columns.find((c) => c.name === "created_at" || c.name === "createdAt");
    const updated = t.columns.find((c) => c.name === "updated_at" || c.name === "updatedAt");
    if (created) {
      createdAtCount++;
      timestampSamples++;
      if (created.defaultValue && /now\(\)|current_timestamp/i.test(created.defaultValue)) {
        timestampDefaultNowCount++;
        if (!sampleTimestampDefault) sampleTimestampDefault = created.defaultValue;
      }
    }
    if (updated) updatedAtCount++;
  }

  // Soft delete
  const softDeleteCount = tables.filter((t) =>
    t.columns.some((c) => c.name === "deleted_at" || c.name === "deletedAt"),
  ).length;

  // Naming
  let snake = 0;
  let camel = 0;
  for (const t of tables) {
    if (isSnakeCase(t.name)) snake++;
    else if (isCamelCase(t.name)) camel++;
    for (const c of t.columns) {
      if (isSnakeCase(c.name)) snake++;
      else if (isCamelCase(c.name)) camel++;
    }
  }
  const naming: SchemaProfile["naming"] =
    snake === 0 && camel === 0
      ? "snake_case"
      : snake > 0 && camel === 0
        ? "snake_case"
        : camel > 0 && snake === 0
          ? "camelCase"
          : snake > camel * 4
            ? "snake_case"
            : camel > snake * 4
              ? "camelCase"
              : "mixed";

  // FK style
  let fkSnake = 0;
  let fkCamel = 0;
  for (const t of tables) {
    for (const c of t.columns) {
      if (!c.isForeignKey) continue;
      if (/_id$/.test(c.name)) fkSnake++;
      else if (/Id$/.test(c.name)) fkCamel++;
    }
  }
  const fkStyle: SchemaProfile["fkStyle"] =
    fkSnake === 0 && fkCamel === 0
      ? naming === "camelCase"
        ? "tableId"
        : "table_id"
      : fkSnake > 0 && fkCamel === 0
        ? "table_id"
        : fkCamel > 0 && fkSnake === 0
          ? "tableId"
          : "mixed";

  // RLS
  const rlsCount = tables.filter((t) => t.hasRLS).length;
  const rlsPct = total === 0 ? 0 : Math.round((rlsCount / total) * 100);

  // Pluralization
  let plural = 0;
  let singular = 0;
  for (const t of tables) {
    if (/(s|ies)$/.test(t.name)) plural++;
    else singular++;
  }
  const pluralization: SchemaProfile["pluralization"] =
    plural > singular * 3 ? "plural" : singular > plural * 3 ? "singular" : "mixed";

  return {
    pkStrategy,
    pkDefault: sampleDefault,
    timestamps: {
      createdAt: total > 0 && createdAtCount / total > 0.5,
      updatedAt: total > 0 && updatedAtCount / total > 0.5,
      defaultNow: timestampSamples > 0 && timestampDefaultNowCount / timestampSamples > 0.5,
    },
    softDelete: total > 0 && softDeleteCount / total > 0.3,
    naming,
    fkStyle,
    rlsAdoptionPct: rlsPct,
    pluralization,
    sampleTimestampDefault,
    totalTables: total,
  };
}
