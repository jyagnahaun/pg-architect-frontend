// Pure SQL compiler: QueryDefinition + catalog metadata -> parameterized SELECT.
// Every identifier is checked against metadata and quoted; every value is a $n param.
import {
  ALIAS_RE,
  typeFamily,
  type Aggregate,
  type CatalogMeta,
  type ColumnMeta,
  type Criteria,
  type FilterCondition,
  type FilterGroup,
  type QueryDefinition,
  type TableMeta,
  type TenantRule,
} from "./definition";

export class QueryValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(issues.join("; "));
    this.name = "QueryValidationError";
  }
}

export const MAX_PAGE_SIZE = 1000;
export const MAX_EXPORT_ROWS = 50_000;

export function quoteIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

function escapeLike(v: string): string {
  return v.replace(/[\\%_]/g, (m) => `\\${m}`);
}

export interface CompiledQuery {
  /** Inner SELECT (with ORDER BY), parameterized. */
  sql: string;
  params: unknown[];
  /** Human-readable SQL with literals inlined — display only, never executed. */
  displaySql: string;
  /** Output column names, in order (shown fields only). */
  columns: string[];
  warnings: string[];
}

interface Ctx {
  params: unknown[];
  tables: Map<string, TableMeta>;
  issues: string[];
  warnings: string[];
}

function param(ctx: Ctx, v: unknown): string {
  ctx.params.push(v);
  return `$${ctx.params.length}`;
}

function resolveColumn(ctx: Ctx, alias: string, column: string): ColumnMeta | null {
  const t = ctx.tables.get(alias);
  if (!t) {
    ctx.issues.push(`Unknown table alias "${alias}"`);
    return null;
  }
  const c = t.columns.find((x) => x.name === column);
  if (!c) {
    ctx.issues.push(`Column "${column}" does not exist on ${t.schema}.${t.name}`);
    return null;
  }
  return c;
}

function colRef(alias: string, column: string): string {
  return `${quoteIdent(alias)}.${quoteIdent(column)}`;
}

function aggExpr(agg: Aggregate | null | undefined, ref: string, col: ColumnMeta, ctx: Ctx): string {
  switch (agg) {
    case "count":
      return `count(${ref})`;
    case "count_distinct":
      return `count(DISTINCT ${ref})`;
    case "sum":
    case "avg":
      if (typeFamily(col.dataType) !== "number") ctx.issues.push(`${agg.toUpperCase()} needs a numeric column (${col.name})`);
      return `${agg}(${ref})`;
    case "min":
    case "max":
      return `${agg}(${ref})`;
    default:
      return ref;
  }
}

function coerce(v: unknown, col: ColumnMeta): unknown {
  if (v === undefined || v === null) return null;
  const fam = typeFamily(col.dataType);
  if (fam === "number" && typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v))) return Number(v);
  if (fam === "bool" && typeof v === "string") return v === "true";
  return v;
}

function criteriaSql(ctx: Ctx, expr: string, c: Criteria, col: ColumnMeta, isAgg: boolean): string | null {
  const needVal = (x: unknown, label = "value") => {
    if (x === undefined || x === null || (typeof x === "string" && x.trim() === "")) {
      ctx.warnings.push(`Filter on ${col.name} needs a ${label}`);
      return false;
    }
    return true;
  };
  const castVal = (x: unknown) => (isAgg ? (typeof x === "string" && !Number.isNaN(Number(x)) ? Number(x) : x) : coerce(x, col));
  const text = `${expr}::text`;
  switch (c.op) {
    case "is_null":
      return `${expr} IS NULL`;
    case "not_null":
      return `${expr} IS NOT NULL`;
    case "eq":
    case "neq":
    case "gt":
    case "gte":
    case "lt":
    case "lte": {
      if (!needVal(c.value)) return null;
      const sym = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" }[c.op];
      return `${expr} ${sym} ${param(ctx, castVal(c.value))}`;
    }
    case "contains":
    case "not_contains":
    case "starts_with":
    case "ends_with": {
      if (!needVal(c.value)) return null;
      const s = escapeLike(String(c.value));
      const pat = c.op === "starts_with" ? `${s}%` : c.op === "ends_with" ? `%${s}` : `%${s}%`;
      const not = c.op === "not_contains" ? "NOT " : "";
      return `${text} ${not}ILIKE ${param(ctx, pat)}`;
    }
    case "between": {
      if (!needVal(c.value, "start value") || !needVal(c.value2, "end value")) return null;
      return `${expr} BETWEEN ${param(ctx, castVal(c.value))} AND ${param(ctx, castVal(c.value2))}`;
    }
    case "in":
    case "not_in": {
      const vals = (c.values ?? []).filter((x) => x !== undefined && x !== null && String(x).trim() !== "");
      if (vals.length === 0) {
        ctx.warnings.push(`List filter on ${col.name} needs at least one value`);
        return null;
      }
      const arr = vals.map((x) => String(castVal(x)));
      // Compare as text so heterogeneous types bind safely to a text[] param.
      return c.op === "in" ? `${text} = ANY(${param(ctx, arr)}::text[])` : `NOT (${text} = ANY(${param(ctx, arr)}::text[]))`;
    }
    default:
      ctx.issues.push(`Unsupported operator`);
      return null;
  }
}

function groupSql(ctx: Ctx, g: FilterGroup, wantAgg: boolean, depth = 0): string | null {
  if (depth > 8) {
    ctx.issues.push("Filter groups are nested too deeply");
    return null;
  }
  const parts: string[] = [];
  for (const item of g.items) {
    if (item.kind === "group") {
      const s = groupSql(ctx, item, wantAgg, depth + 1);
      if (s) parts.push(`(${s})`);
    } else {
      const isAgg = !!item.aggregate && item.aggregate !== "group";
      if (isAgg !== wantAgg) continue;
      const s = conditionSql(ctx, item);
      if (s) parts.push(s);
    }
  }
  if (parts.length === 0) return null;
  return parts.join(` ${g.op === "OR" ? "OR" : "AND"} `);
}

function conditionSql(ctx: Ctx, c: FilterCondition): string | null {
  const col = resolveColumn(ctx, c.alias, c.column);
  if (!col) return null;
  const isAgg = !!c.aggregate && c.aggregate !== "group";
  const expr = isAgg ? aggExpr(c.aggregate, colRef(c.alias, c.column), col, ctx) : colRef(c.alias, c.column);
  return criteriaSql(ctx, expr, c, col, isAgg);
}

function buildFrom(ctx: Ctx, def: QueryDefinition): string {
  const t0 = def.tables[0];
  const fromParts = [`FROM ${quoteIdent(t0.schema)}.${quoteIdent(t0.name)} AS ${quoteIdent(t0.alias)}`];
  const joined = new Set([t0.alias]);
  const usedJoins = new Set<string>();

  for (const j of def.joins) {
    if (!ctx.tables.has(j.leftAlias) || !ctx.tables.has(j.rightAlias)) ctx.issues.push(`Join references a table that is not on the canvas`);
    if (j.leftAlias === j.rightAlias) ctx.issues.push(`A table cannot be joined to itself through the same alias (${j.leftAlias}); add it again with another alias`);
    if (j.type !== "CROSS" && j.conditions.length === 0) ctx.issues.push(`Join ${j.leftAlias} ↔ ${j.rightAlias} has no conditions`);
    for (const cond of j.conditions) {
      const a = resolveColumn(ctx, j.leftAlias, cond.leftColumn);
      const b = resolveColumn(ctx, j.rightAlias, cond.rightColumn);
      if (a && b && typeFamily(a.dataType) !== typeFamily(b.dataType)) {
        ctx.issues.push(`Join ${j.leftAlias}.${a.name} (${a.dataType}) and ${j.rightAlias}.${b.name} (${b.dataType}) have incompatible types`);
      }
    }
  }
  if (ctx.issues.length) return fromParts[0];

  let progressed = true;
  while (joined.size < def.tables.length && progressed) {
    progressed = false;
    for (const t of def.tables) {
      if (joined.has(t.alias)) continue;
      const links = def.joins.filter(
        (j) => !usedJoins.has(j.id) &&
          ((j.leftAlias === t.alias && joined.has(j.rightAlias)) || (j.rightAlias === t.alias && joined.has(j.leftAlias))),
      );
      if (links.length === 0) continue;
      const primary = links[0];
      const tableSql = `${quoteIdent(t.schema)}.${quoteIdent(t.name)} AS ${quoteIdent(t.alias)}`;
      if (primary.type === "CROSS") {
        fromParts.push(`CROSS JOIN ${tableSql}`);
        usedJoins.add(primary.id);
      } else {
        // The new table is the "right" side of the emitted JOIN; flip LEFT/RIGHT when needed.
        let type = primary.type as string;
        if (primary.leftAlias === t.alias) type = type === "LEFT" ? "RIGHT" : type === "RIGHT" ? "LEFT" : type;
        const conds: string[] = [];
        for (const j of links) {
          if (j.type === "CROSS") continue;
          usedJoins.add(j.id);
          for (const c of j.conditions) conds.push(`${colRef(j.leftAlias, c.leftColumn)} = ${colRef(j.rightAlias, c.rightColumn)}`);
        }
        const kw = type === "FULL" ? "FULL OUTER JOIN" : `${type} JOIN`;
        fromParts.push(`${kw} ${tableSql}\n    ON ${conds.join("\n   AND ")}`);
      }
      joined.add(t.alias);
      progressed = true;
    }
  }
  const missing = def.tables.filter((t) => !joined.has(t.alias)).map((t) => t.alias);
  if (missing.length) {
    ctx.issues.push(
      `Table(s) ${missing.join(", ")} are not connected. Link them with a join, or choose CROSS JOIN explicitly to combine every row.`,
    );
  }
  // Joins between two already-joined tables (cycles) become extra predicates.
  const extra: string[] = [];
  for (const j of def.joins) {
    if (usedJoins.has(j.id) || j.type === "CROSS") continue;
    for (const c of j.conditions) extra.push(`${colRef(j.leftAlias, c.leftColumn)} = ${colRef(j.rightAlias, c.rightColumn)}`);
  }
  (ctx as Ctx & { cyclePreds?: string[] }).cyclePreds = extra;
  return fromParts.join("\n");
}

function inlineParams(sql: string, params: unknown[]): string {
  return sql.replace(/\$(\d+)/g, (_, n) => {
    const v = params[Number(n) - 1];
    if (v === null || v === undefined) return "NULL";
    if (typeof v === "number" || typeof v === "boolean") return String(v);
    if (Array.isArray(v)) return `ARRAY[${v.map((x) => `'${String(x).replace(/'/g, "''")}'`).join(", ")}]`;
    return `'${String(v).replace(/'/g, "''")}'`;
  });
}

export function defaultOutputName(f: { column: string; aggregate?: Aggregate | null }): string {
  return f.aggregate && f.aggregate !== "group" ? `${f.aggregate}_${f.column}` : f.column;
}

export function compileQuery(def: QueryDefinition, meta: CatalogMeta, tenant?: TenantRule): CompiledQuery {
  const ctx: Ctx = { params: [], tables: new Map(), issues: [], warnings: [] };
  const warnings: string[] = ctx.warnings;

  if (def.tables.length === 0) throw new QueryValidationError(["Add at least one table to the canvas"]);
  for (const t of def.tables) {
    if (!ALIAS_RE.test(t.alias)) ctx.issues.push(`Invalid alias "${t.alias}"`);
    if (ctx.tables.has(t.alias)) ctx.issues.push(`Alias "${t.alias}" is used twice`);
    const m = meta.tables.find((x) => x.schema === t.schema && x.name === t.name);
    if (!m) ctx.issues.push(`Table ${t.schema}.${t.name} is not available to this connection`);
    else ctx.tables.set(t.alias, m);
  }
  if (ctx.issues.length) throw new QueryValidationError(ctx.issues);

  const from = buildFrom(ctx, def);
  const cyclePreds = (ctx as Ctx & { cyclePreds?: string[] }).cyclePreds ?? [];

  const shown = def.fields.filter((f) => f.show);
  if (shown.length === 0) ctx.issues.push("Select at least one column to show");
  const hasAgg = def.fields.some((f) => f.aggregate && f.aggregate !== "group");

  const selectList: string[] = [];
  const columns: string[] = [];
  const used = new Set<string>();
  const groupBy: string[] = [];
  const orderBy: string[] = [];
  const whereParts: string[] = [...cyclePreds];
  const havingParts: string[] = [];
  const critAnd: string[] = [];
  const critOr: string[] = [];
  const havingAnd: string[] = [];
  const havingOr: string[] = [];

  for (const f of def.fields) {
    const col = resolveColumn(ctx, f.alias, f.column);
    if (!col) continue;
    const ref = colRef(f.alias, f.column);
    const isAgg = !!f.aggregate && f.aggregate !== "group";
    const expr = aggExpr(f.aggregate, ref, col, ctx);
    if (hasAgg && !isAgg && (f.show || f.sort)) groupBy.push(ref);
    if (f.show) {
      let name = (f.outputName?.trim() || defaultOutputName(f)).slice(0, 63);
      const base = name;
      let i = 2;
      while (used.has(name.toLowerCase())) name = `${base}_${i++}`;
      used.add(name.toLowerCase());
      columns.push(name);
      selectList.push(expr === ref && name === f.column ? ref : `${expr} AS ${quoteIdent(name)}`);
    }
    if (f.sort) orderBy.push(`${expr} ${f.sort === "desc" ? "DESC" : "ASC"}`);
    if (f.criteria) {
      const s = criteriaSql(ctx, expr, f.criteria, col, isAgg);
      if (s) (isAgg ? havingAnd : critAnd).push(s);
    }
    if (f.orCriteria) {
      const s = criteriaSql(ctx, expr, f.orCriteria, col, isAgg);
      if (s) (isAgg ? havingOr : critOr).push(s);
    }
  }

  const combine = (a: string[], b: string[]) => {
    const A = a.length ? a.join(" AND ") : null;
    const B = b.length ? b.join(" AND ") : null;
    if (A && B) return `((${A}) OR (${B}))`;
    return A ?? B;
  };
  const gridWhere = combine(critAnd, critOr);
  if (gridWhere) whereParts.push(gridWhere);
  const gridHaving = combine(havingAnd, havingOr);
  if (gridHaving) havingParts.push(gridHaving);

  const w = groupSql(ctx, def.where, false);
  if (w) whereParts.push(def.where.items.length > 1 ? `(${w})` : w);
  const h = groupSql(ctx, def.where, true);
  if (h) {
    if (!hasAgg) ctx.issues.push("Aggregate filters need at least one aggregated column");
    havingParts.push(`(${h})`);
  }

  if (tenant) {
    let applied = 0;
    for (const t of def.tables) {
      const m = ctx.tables.get(t.alias)!;
      const c = m.columns.find((x) => x.name === tenant.column);
      if (c) {
        whereParts.push(`${colRef(t.alias, c.name)}::text = ${param(ctx, tenant.value)}`);
        applied++;
      }
    }
    if (applied === 0) warnings.push(`No table on the canvas has the tenant column "${tenant.column}"`);
  }

  if (ctx.issues.length) throw new QueryValidationError(Array.from(new Set(ctx.issues)));

  let sql = `SELECT${def.distinct ? " DISTINCT" : ""}\n    ${selectList.join(",\n    ")}\n${from}`;
  if (whereParts.length) sql += `\nWHERE ${whereParts.join("\n  AND ")}`;
  if (groupBy.length) sql += `\nGROUP BY ${Array.from(new Set(groupBy)).join(", ")}`;
  if (havingParts.length) sql += `\nHAVING ${havingParts.join(" AND ")}`;
  if (orderBy.length) sql += `\nORDER BY ${orderBy.join(", ")}`;

  return { sql, params: ctx.params, displaySql: `${inlineParams(sql, ctx.params)};`, columns, warnings };
}

export interface PageOptions {
  page: number;
  pageSize: number;
  sortColumn?: string | null;
  sortDir?: "asc" | "desc";
  search?: string | null;
}

/** Wraps a compiled query for paging, result-grid sorting and quick search. */
export function buildPagedQueries(c: CompiledQuery, opts: PageOptions, cap = MAX_PAGE_SIZE) {
  const params = [...c.params];
  const p = (v: unknown) => {
    params.push(v);
    return `$${params.length}`;
  };
  const size = Math.max(1, Math.min(cap, Math.floor(opts.pageSize)));
  const page = Math.max(0, Math.floor(opts.page));
  let where = "";
  if (opts.search && opts.search.trim()) {
    const hay = c.columns.map((n) => `q.${quoteIdent(n)}::text`).join(", ");
    where = ` WHERE concat_ws(' ', ${hay}) ILIKE ${p(`%${escapeLike(opts.search.trim())}%`)}`;
  }
  const countSql = `SELECT count(*)::bigint AS total FROM (${c.sql}) q${where}`;
  const countParams = [...params];
  let order = "";
  if (opts.sortColumn) {
    if (!c.columns.includes(opts.sortColumn)) throw new QueryValidationError([`Unknown result column "${opts.sortColumn}"`]);
    order = ` ORDER BY q.${quoteIdent(opts.sortColumn)} ${opts.sortDir === "desc" ? "DESC" : "ASC"} NULLS LAST`;
  }
  const dataSql = `SELECT * FROM (${c.sql}) q${where}${order} LIMIT ${p(size)} OFFSET ${p(page * size)}`;
  return { dataSql, dataParams: params, countSql, countParams };
}
