// src/lib/schema-extractor.ts
import pg from "pg";
import { createPgClient } from "./pg-pool.server";
import type {
  DbColumn,
  DbConstraint,
  DbIndex,
  DbPolicy,
  DbSchema,
  DbTable,
  DbTrigger,
  DbView,
} from "@/types/database.types";

interface RawTableRow {
  table_schema: string;
  table_name: string;
  has_rls: boolean;
  row_count_estimate: string | number | null;
}

interface RawColumnRow {
  table_schema: string;
  table_name: string;
  column_name: string;
  ordinal_position: number;
  data_type: string;
  udt_name: string;
  is_nullable: string;
  column_default: string | null;
}

interface RawKeyRow {
  table_schema: string;
  table_name: string;
  column_name: string;
  constraint_type: string;
  constraint_name: string;
  foreign_table: string | null;
  foreign_column: string | null;
  definition: string | null;
}

interface RawIndexRow {
  schemaname: string;
  tablename: string;
  indexname: string;
  indexdef: string;
  indisunique: boolean;
  indisprimary: boolean;
  idx_scan: string | number | null;
  index_type: string;
  predicate: string | null;
  columns: string[] | string | null;
}

interface RawPolicyRow {
  schemaname: string;
  tablename: string;
  polname: string;
  polcmd: string;
  polroles: string[] | null;
  qual: string | null;
  with_check: string | null;
}

interface RawTriggerRow {
  trigger_schema: string;
  event_object_table: string;
  trigger_name: string;
  action_timing: string;
  event_manipulation: string;
  action_statement: string;
}

interface RawViewRow {
  schemaname: string;
  viewname: string;
  definition: string;
  is_materialized: boolean;
}

function logWarn(operation: string, err: unknown): void {
  const msg = err instanceof Error ? err.message : String(err);
  console.warn(`[schema-extractor] ${operation} failed: ${msg}`);
}

async function safeQuery<R extends pg.QueryResultRow>(
  client: pg.Client,
  operation: string,
  sql: string,
): Promise<R[]> {
  try {
    const result = await client.query<R>(sql);
    return result.rows;
  } catch (err) {
    logWarn(operation, err);
    return [];
  }
}

const TABLES_SQL = `
  SELECT
    t.table_schema,
    t.table_name,
    c.relrowsecurity AS has_rls,
    c.reltuples::bigint AS row_count_estimate
  FROM information_schema.tables t
  JOIN pg_class c ON c.relname = t.table_name
  JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = t.table_schema
  WHERE t.table_schema NOT IN ('pg_catalog','information_schema')
    AND t.table_schema NOT LIKE 'pg_%'
    AND t.table_type = 'BASE TABLE'
  ORDER BY t.table_schema, t.table_name;
`;

const COLUMNS_SQL = `
  SELECT
    c.table_schema,
    c.table_name,
    c.column_name,
    c.ordinal_position,
    c.data_type,
    c.udt_name,
    c.is_nullable,
    c.column_default
  FROM information_schema.columns c
  WHERE c.table_schema NOT IN ('pg_catalog','information_schema')
    AND c.table_schema NOT LIKE 'pg_%'
  ORDER BY c.table_schema, c.table_name, c.ordinal_position;
`;

const KEYS_SQL = `
  SELECT
    tc.table_schema,
    tc.table_name,
    kcu.column_name,
    tc.constraint_type,
    tc.constraint_name,
    ccu.table_name  AS foreign_table,
    ccu.column_name AS foreign_column,
    pg_get_constraintdef(pgc.oid) AS definition
  FROM information_schema.table_constraints tc
  JOIN information_schema.key_column_usage kcu
    ON tc.constraint_name = kcu.constraint_name
   AND tc.table_schema    = kcu.table_schema
  LEFT JOIN information_schema.constraint_column_usage ccu
    ON ccu.constraint_name = tc.constraint_name
   AND ccu.table_schema    = tc.table_schema
   AND tc.constraint_type  = 'FOREIGN KEY'
  LEFT JOIN pg_constraint pgc ON pgc.conname = tc.constraint_name
  WHERE tc.table_schema NOT IN ('pg_catalog','information_schema')
    AND tc.constraint_type IN ('PRIMARY KEY','FOREIGN KEY','UNIQUE','CHECK')
  ORDER BY tc.table_schema, tc.table_name;
`;

const INDEXES_SQL = `
  SELECT
    n.nspname AS schemaname,
    t.relname AS tablename,
    ic.relname AS indexname,
    pg_get_indexdef(i.indexrelid) AS indexdef,
    i.indisunique,
    i.indisprimary,
    COALESCE(s.idx_scan, 0) AS idx_scan,
    am.amname AS index_type,
    pg_get_expr(i.indpred, i.indrelid) AS predicate,
    ARRAY(
      SELECT a.attname
      FROM unnest(i.indkey) WITH ORDINALITY AS k(attnum, ord)
      JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = k.attnum
      ORDER BY k.ord
    ) AS columns
  FROM pg_index i
  JOIN pg_class ic ON ic.oid = i.indexrelid
  JOIN pg_class t  ON t.oid  = i.indrelid
  JOIN pg_namespace n ON n.oid = t.relnamespace
  JOIN pg_am am ON am.oid = ic.relam
  LEFT JOIN pg_stat_user_indexes s ON s.indexrelid = i.indexrelid
  WHERE n.nspname NOT IN ('pg_catalog','information_schema')
  ORDER BY n.nspname, t.relname, ic.relname;
`;

const POLICIES_SQL = `
  SELECT
    n.nspname AS schemaname,
    c.relname AS tablename,
    p.polname,
    CASE p.polcmd
      WHEN 'r' THEN 'SELECT'
      WHEN 'a' THEN 'INSERT'
      WHEN 'w' THEN 'UPDATE'
      WHEN 'd' THEN 'DELETE'
      WHEN '*' THEN 'ALL'
      ELSE 'ALL'
    END AS polcmd,
    ARRAY(
      SELECT rolname FROM pg_roles WHERE oid = ANY(p.polroles)
    ) AS polroles,
    pg_get_expr(p.polqual, p.polrelid) AS qual,
    pg_get_expr(p.polwithcheck, p.polrelid) AS with_check
  FROM pg_policy p
  JOIN pg_class c ON c.oid = p.polrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname NOT IN ('pg_catalog','information_schema');
`;

const TRIGGERS_SQL = `
  SELECT
    trigger_schema,
    event_object_table,
    trigger_name,
    action_timing,
    event_manipulation,
    action_statement
  FROM information_schema.triggers
  WHERE trigger_schema NOT IN ('pg_catalog','information_schema');
`;

const VIEWS_SQL = `
  SELECT schemaname, viewname, definition, false AS is_materialized
  FROM pg_views
  WHERE schemaname NOT IN ('pg_catalog','information_schema')
  UNION ALL
  SELECT schemaname, matviewname AS viewname, definition, true AS is_materialized
  FROM pg_matviews
  WHERE schemaname NOT IN ('pg_catalog','information_schema');
`;

function extractFunctionName(actionStatement: string): string {
  const m = actionStatement.match(/EXECUTE (?:PROCEDURE|FUNCTION)\s+([^\s(]+)/i);
  return m ? m[1] : actionStatement;
}

function parsePgArray(val: unknown): string[] {
  if (Array.isArray(val)) {
    return val.map(String);
  }
  if (typeof val === "string") {
    let str = val.trim();
    if (str.startsWith("{") && str.endsWith("}")) {
      str = str.slice(1, -1);
      if (!str) return [];
      const result: string[] = [];
      let current = "";
      let inQuotes = false;
      for (let i = 0; i < str.length; i++) {
        const char = str[i];
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === "," && !inQuotes) {
          result.push(current.trim().replace(/^"|"$/g, ""));
          current = "";
        } else {
          current += char;
        }
      }
      if (current || str.endsWith(",")) {
        result.push(current.trim().replace(/^"|"$/g, ""));
      }
      return result;
    }
    return str.split(",").map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

function normalizeTriggerTiming(timing: string): "BEFORE" | "AFTER" | "INSTEAD OF" {
  const t = timing.toUpperCase();
  if (t === "BEFORE" || t === "AFTER" || t === "INSTEAD OF") return t;
  return "AFTER";
}

function normalizePolicyCommand(
  cmd: string,
): "SELECT" | "INSERT" | "UPDATE" | "DELETE" | "ALL" {
  const c = cmd.toUpperCase();
  if (c === "SELECT" || c === "INSERT" || c === "UPDATE" || c === "DELETE" || c === "ALL")
    return c;
  return "ALL";
}

function normalizeConstraintType(
  t: string,
): "PRIMARY KEY" | "FOREIGN KEY" | "UNIQUE" | "CHECK" {
  const v = t.toUpperCase();
  if (v === "PRIMARY KEY" || v === "FOREIGN KEY" || v === "UNIQUE" || v === "CHECK") return v;
  return "CHECK";
}

export async function extractSchema(connectionString: string): Promise<DbSchema> {
  const client = await createPgClient({ connectionString, statementTimeoutMs: 20000 });

  try {
    let pgVersion = "unknown";
    let databaseName = "unknown";

    try {
      const verRes = await client.query<{ version: string }>("SELECT version() AS version");
      pgVersion = verRes.rows[0]?.version ?? "unknown";
    } catch (err) {
      logWarn("version", err);
    }

    try {
      const dbRes = await client.query<{ current_database: string }>(
        "SELECT current_database()",
      );
      databaseName = dbRes.rows[0]?.current_database ?? "unknown";
    } catch (err) {
      logWarn("current_database", err);
    }

    const tablesRows = await safeQuery<RawTableRow>(client, "tables", TABLES_SQL);
    const columnsRows = await safeQuery<RawColumnRow>(client, "columns", COLUMNS_SQL);
    const keysRows = await safeQuery<RawKeyRow>(client, "keys", KEYS_SQL);
    const indexesRows = await safeQuery<RawIndexRow>(client, "indexes", INDEXES_SQL);
    const policiesRows = await safeQuery<RawPolicyRow>(client, "policies", POLICIES_SQL);
    const triggersRows = await safeQuery<RawTriggerRow>(client, "triggers", TRIGGERS_SQL);
    const viewsRows = await safeQuery<RawViewRow>(client, "views", VIEWS_SQL);

    const tableKey = (schema: string, name: string): string => `${schema}.${name}`;

    const tableMap = new Map<string, DbTable>();
    for (const row of tablesRows) {
      const key = tableKey(row.table_schema, row.table_name);
      const rowCount =
        row.row_count_estimate === null
          ? null
          : typeof row.row_count_estimate === "string"
            ? Number.parseInt(row.row_count_estimate, 10)
            : row.row_count_estimate;
      tableMap.set(key, {
        schema: row.table_schema,
        name: row.table_name,
        rowCount: Number.isFinite(rowCount) ? rowCount : null,
        hasRLS: Boolean(row.has_rls),
        columns: [],
        indexes: [],
        constraints: [],
        policies: [],
        triggers: [],
      });
    }

    const pkColumns = new Set<string>();
    const fkRefs = new Map<string, { table: string; column: string }>();
    for (const k of keysRows) {
      const sig = `${k.table_schema}.${k.table_name}.${k.column_name}`;
      if (k.constraint_type === "PRIMARY KEY") pkColumns.add(sig);
      if (k.constraint_type === "FOREIGN KEY" && k.foreign_table && k.foreign_column) {
        fkRefs.set(sig, { table: k.foreign_table, column: k.foreign_column });
      }
    }

    for (const c of columnsRows) {
      const key = tableKey(c.table_schema, c.table_name);
      const table = tableMap.get(key);
      if (!table) continue;
      const sig = `${c.table_schema}.${c.table_name}.${c.column_name}`;
      const fk = fkRefs.get(sig) ?? null;
      const col: DbColumn = {
        name: c.column_name,
        ordinalPosition: c.ordinal_position,
        dataType: c.data_type,
        udtName: c.udt_name,
        isNullable: c.is_nullable === "YES",
        defaultValue: c.column_default,
        isPrimaryKey: pkColumns.has(sig),
        isForeignKey: fk !== null,
        foreignKeyRef: fk,
      };
      table.columns.push(col);
    }

    const constraintMap = new Map<string, DbConstraint>();
    for (const k of keysRows) {
      const tKey = tableKey(k.table_schema, k.table_name);
      const cKey = `${tKey}::${k.constraint_name}`;
      const existing = constraintMap.get(cKey);
      if (existing) {
        if (!existing.columns.includes(k.column_name)) existing.columns.push(k.column_name);
      } else {
        constraintMap.set(cKey, {
          name: k.constraint_name,
          type: normalizeConstraintType(k.constraint_type),
          columns: [k.column_name],
          definition: k.definition ?? "",
        });
      }
    }
    for (const [cKey, constraint] of constraintMap.entries()) {
      const tKey = cKey.split("::")[0];
      const table = tableMap.get(tKey);
      if (table) table.constraints.push(constraint);
    }

    for (const idx of indexesRows) {
      const tKey = tableKey(idx.schemaname, idx.tablename);
      const table = tableMap.get(tKey);
      if (!table) continue;
      const scans =
        idx.idx_scan === null
          ? 0
          : typeof idx.idx_scan === "string"
            ? Number.parseInt(idx.idx_scan, 10)
            : idx.idx_scan;
      const dbIndex: DbIndex = {
        name: idx.indexname,
        columns: parsePgArray(idx.columns),
        isUnique: Boolean(idx.indisunique),
        isPrimary: Boolean(idx.indisprimary),
        indexType: idx.index_type ?? "btree",
        isPartial: Boolean(idx.predicate),
        predicate: idx.predicate,
        scansCount: Number.isFinite(scans) ? scans : 0,
      };
      table.indexes.push(dbIndex);
    }

    for (const p of policiesRows) {
      const tKey = tableKey(p.schemaname, p.tablename);
      const table = tableMap.get(tKey);
      if (!table) continue;
      const policy: DbPolicy = {
        name: p.polname,
        command: normalizePolicyCommand(p.polcmd),
        roles: p.polroles ?? [],
        usingExpression: p.qual,
        withCheckExpression: p.with_check,
      };
      table.policies.push(policy);
    }

    for (const t of triggersRows) {
      const tKey = tableKey(t.trigger_schema, t.event_object_table);
      const table = tableMap.get(tKey);
      if (!table) continue;
      const trigger: DbTrigger = {
        name: t.trigger_name,
        timing: normalizeTriggerTiming(t.action_timing),
        event: t.event_manipulation,
        functionName: extractFunctionName(t.action_statement),
      };
      if (!table.triggers.some((x) => x.name === trigger.name)) {
        table.triggers.push(trigger);
      }
    }

    const views: DbView[] = [];
    const matViews: DbView[] = [];
    for (const v of viewsRows) {
      const entry: DbView = {
        schema: v.schemaname,
        name: v.viewname,
        definition: v.definition,
        isMaterialized: Boolean(v.is_materialized),
      };
      if (entry.isMaterialized) matViews.push(entry);
      else views.push(entry);
    }

    const tables = Array.from(tableMap.values()).sort((a, b) => {
      if (a.schema === b.schema) return a.name.localeCompare(b.name);
      return a.schema.localeCompare(b.schema);
    });

    return {
      extractedAt: new Date().toISOString(),
      pgVersion,
      databaseName,
      tables,
      views,
      materializedViews: matViews,
    };
  } finally {
    try {
      await client.end();
    } catch {
      // ignore
    }
  }
}
