// Shared, client-safe model for visual queries. The server re-validates every
// identifier against live catalog metadata before anything is executed.
import { z } from "zod";

export const ALIAS_RE = /^[a-z_][a-z0-9_]{0,30}$/;

export const JOIN_TYPES = ["INNER", "LEFT", "RIGHT", "FULL", "CROSS"] as const;
export type JoinType = (typeof JOIN_TYPES)[number];

export const OPERATORS = [
  "eq", "neq", "contains", "not_contains", "starts_with", "ends_with",
  "gt", "gte", "lt", "lte", "between", "in", "not_in", "is_null", "not_null",
] as const;
export type Operator = (typeof OPERATORS)[number];

export const OPERATOR_LABELS: Record<Operator, string> = {
  eq: "equals", neq: "not equals", contains: "contains", not_contains: "does not contain",
  starts_with: "starts with", ends_with: "ends with", gt: ">", gte: "≥", lt: "<", lte: "≤",
  between: "between", in: "in list", not_in: "not in list", is_null: "is empty", not_null: "is not empty",
};

export const AGGREGATES = ["group", "count", "count_distinct", "sum", "avg", "min", "max"] as const;
export type Aggregate = (typeof AGGREGATES)[number];

const ident = z.string().min(1).max(63);
const alias = z.string().regex(ALIAS_RE, "Alias must be lowercase letters, digits or _ (max 31)");
const scalar = z.union([z.string().max(1000), z.number(), z.boolean()]);

export const CriteriaSchema = z.object({
  op: z.enum(OPERATORS),
  value: scalar.optional(),
  value2: scalar.optional(),
  values: z.array(scalar).max(500).optional(),
});
export type Criteria = z.infer<typeof CriteriaSchema>;

export const ConditionSchema = CriteriaSchema.extend({
  kind: z.literal("cond"),
  id: z.string().max(64),
  alias,
  column: ident,
  aggregate: z.enum(AGGREGATES).nullable().optional(),
});
export type FilterCondition = z.infer<typeof ConditionSchema>;

export interface FilterGroup {
  kind: "group";
  id: string;
  op: "AND" | "OR";
  items: Array<FilterCondition | FilterGroup>;
}

export const FilterGroupSchema: z.ZodType<FilterGroup> = z.lazy(() =>
  z.object({
    kind: z.literal("group"),
    id: z.string().max(64),
    op: z.enum(["AND", "OR"]),
    items: z.array(z.union([ConditionSchema, FilterGroupSchema])).max(100),
  }),
);

export const QueryDefinitionSchema = z.object({
  version: z.literal(1),
  tables: z
    .array(
      z.object({
        alias,
        schema: ident,
        name: ident,
        position: z.object({ x: z.number(), y: z.number() }),
      }),
    )
    .max(30),
  joins: z
    .array(
      z.object({
        id: z.string().max(64),
        leftAlias: alias,
        rightAlias: alias,
        type: z.enum(JOIN_TYPES),
        conditions: z.array(z.object({ leftColumn: ident, rightColumn: ident })).max(10),
      }),
    )
    .max(60),
  fields: z
    .array(
      z.object({
        id: z.string().max(64),
        alias,
        column: ident,
        outputName: z.string().max(63).optional(),
        show: z.boolean(),
        sort: z.enum(["asc", "desc"]).nullable().optional(),
        aggregate: z.enum(AGGREGATES).nullable().optional(),
        criteria: CriteriaSchema.nullable().optional(),
        orCriteria: CriteriaSchema.nullable().optional(),
      }),
    )
    .max(200),
  where: FilterGroupSchema,
  distinct: z.boolean().optional(),
  pageSize: z.number().int().min(1).max(1000),
});
export type QueryDefinition = z.infer<typeof QueryDefinitionSchema>;
export type QueryTable = QueryDefinition["tables"][number];
export type QueryJoin = QueryDefinition["joins"][number];
export type QueryField = QueryDefinition["fields"][number];

export const TenantSchema = z
  .object({ column: ident, value: z.string().min(1).max(200) })
  .nullable()
  .optional();
export type TenantRule = z.infer<typeof TenantSchema>;

export function emptyDefinition(): QueryDefinition {
  return {
    version: 1,
    tables: [],
    joins: [],
    fields: [],
    where: { kind: "group", id: "root", op: "AND", items: [] },
    pageSize: 100,
  };
}

// ---- Catalog metadata (returned by /api/query-builder/metadata) ----
export interface ColumnMeta {
  name: string;
  dataType: string;
  nullable: boolean;
  isPk: boolean;
  fk: { schema: string; table: string; column: string } | null;
}
export interface TableMeta {
  schema: string;
  name: string;
  kind: "table" | "view";
  columns: ColumnMeta[];
}
export interface CatalogMeta {
  tables: TableMeta[];
}

export type TypeFamily = "number" | "text" | "date" | "bool" | "other";
export function typeFamily(dataType: string): TypeFamily {
  const t = dataType.toLowerCase();
  if (/int|numeric|decimal|real|double|serial|money|float/.test(t)) return "number";
  if (/timestamp|date|time|interval/.test(t)) return "date";
  if (/bool/.test(t)) return "bool";
  if (/char|text|uuid|citext|name|enum|user-defined/.test(t)) return "text";
  return "other";
}
