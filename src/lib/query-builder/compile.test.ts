import { describe, expect, it } from "vitest";
import { buildPagedQueries, compileQuery, QueryValidationError } from "./compile";
import { emptyDefinition, QueryDefinitionSchema, type CatalogMeta, type FilterCondition, type QueryDefinition } from "./definition";

const meta: CatalogMeta = {
  tables: [
    {
      schema: "public", name: "menu_schedule", kind: "table",
      columns: [
        { name: "id", dataType: "integer", nullable: false, isPk: true, fk: null },
        { name: "item_id", dataType: "integer", nullable: true, isPk: false, fk: { schema: "public", table: "menu_items", column: "id" } },
        { name: "day_number", dataType: "integer", nullable: false, isPk: false, fk: null },
        { name: "course_slot", dataType: "text", nullable: false, isPk: false, fk: null },
        { name: "organization_id", dataType: "uuid", nullable: false, isPk: false, fk: null },
      ],
    },
    {
      schema: "public", name: "menu_items", kind: "table",
      columns: [
        { name: "id", dataType: "integer", nullable: false, isPk: true, fk: null },
        { name: "name", dataType: "text", nullable: false, isPk: false, fk: null },
        { name: "price", dataType: "numeric", nullable: true, isPk: false, fk: null },
        { name: "organization_id", dataType: "uuid", nullable: false, isPk: false, fk: null },
      ],
    },
  ],
};

function exampleDef(): QueryDefinition {
  const d = emptyDefinition();
  d.tables = [
    { alias: "ms", schema: "public", name: "menu_schedule", position: { x: 0, y: 0 } },
    { alias: "mi", schema: "public", name: "menu_items", position: { x: 300, y: 0 } },
  ];
  d.joins = [{ id: "j1", leftAlias: "ms", rightAlias: "mi", type: "LEFT", conditions: [{ leftColumn: "item_id", rightColumn: "id" }] }];
  d.fields = [
    { id: "f1", alias: "ms", column: "day_number", show: true, sort: "asc" },
    { id: "f2", alias: "ms", column: "course_slot", show: true },
    { id: "f3", alias: "mi", column: "name", outputName: "Item Name", show: true },
  ];
  return d;
}

const issues = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    if (e instanceof QueryValidationError) return e.issues.join(" | ");
    throw e;
  }
  return "";
};

describe("compileQuery", () => {
  it("compiles the menu example to a LEFT JOIN with alias and ordering", () => {
    const c = compileQuery(exampleDef(), meta);
    expect(c.sql).toContain(`FROM "public"."menu_schedule" AS "ms"`);
    expect(c.sql).toContain(`LEFT JOIN "public"."menu_items" AS "mi"\n    ON "ms"."item_id" = "mi"."id"`);
    expect(c.sql).toContain(`"mi"."name" AS "Item Name"`);
    expect(c.sql).toContain(`ORDER BY "ms"."day_number" ASC`);
    expect(c.columns).toEqual(["day_number", "course_slot", "Item Name"]);
  });

  it.each([
    ["INNER", "INNER JOIN"],
    ["RIGHT", "RIGHT JOIN"],
    ["FULL", "FULL OUTER JOIN"],
  ] as const)("emits %s joins", (type, kw) => {
    const d = exampleDef();
    d.joins[0].type = type;
    expect(compileQuery(d, meta).sql).toContain(kw);
  });

  it("flips LEFT to RIGHT when the join is declared from the later table", () => {
    const d = exampleDef();
    d.joins = [{ id: "j1", leftAlias: "mi", rightAlias: "ms", type: "LEFT", conditions: [{ leftColumn: "id", rightColumn: "item_id" }] }];
    expect(compileQuery(d, meta).sql).toContain(`RIGHT JOIN "public"."menu_items"`);
  });

  it("supports multiple join conditions", () => {
    const d = exampleDef();
    d.joins[0].conditions.push({ leftColumn: "organization_id", rightColumn: "organization_id" });
    expect(compileQuery(d, meta).sql).toContain(`AND "ms"."organization_id" = "mi"."organization_id"`);
  });

  it("rejects disconnected tables unless CROSS JOIN is chosen", () => {
    const d = exampleDef();
    d.joins = [];
    expect(issues(() => compileQuery(d, meta))).toMatch(/not connected/);
    d.joins = [{ id: "x", leftAlias: "ms", rightAlias: "mi", type: "CROSS", conditions: [] }];
    expect(compileQuery(d, meta).sql).toContain("CROSS JOIN");
  });

  it("turns cyclic joins into extra predicates", () => {
    const d = exampleDef();
    d.joins.push({ id: "j2", leftAlias: "ms", rightAlias: "mi", type: "INNER", conditions: [{ leftColumn: "organization_id", rightColumn: "organization_id" }] });
    const c = compileQuery(d, meta);
    expect(c.sql).toContain(`"ms"."organization_id" = "mi"."organization_id"`);
  });

  it("supports self joins via distinct aliases", () => {
    const d = exampleDef();
    d.tables.push({ alias: "mi2", schema: "public", name: "menu_items", position: { x: 0, y: 0 } });
    d.joins.push({ id: "j3", leftAlias: "mi", rightAlias: "mi2", type: "INNER", conditions: [{ leftColumn: "id", rightColumn: "id" }] });
    d.fields.push({ id: "f4", alias: "mi2", column: "name", show: true });
    const c = compileQuery(d, meta);
    expect(c.sql).toContain(`AS "mi2"`);
    expect(c.columns).toContain("name");
  });

  it("dedupes duplicate output names", () => {
    const d = exampleDef();
    d.fields = [
      { id: "a", alias: "ms", column: "id", show: true },
      { id: "b", alias: "mi", column: "id", show: true },
    ];
    expect(compileQuery(d, meta).columns).toEqual(["id", "id_2"]);
  });

  it("rejects unknown tables, columns and aliases", () => {
    const d = exampleDef();
    d.tables.push({ alias: "x", schema: "public", name: "secrets", position: { x: 0, y: 0 } });
    expect(issues(() => compileQuery(d, meta))).toMatch(/not available/);
    const d2 = exampleDef();
    d2.fields.push({ id: "z", alias: "ms", column: "password", show: true });
    expect(issues(() => compileQuery(d2, meta))).toMatch(/does not exist/);
  });

  it("schema rejects injection in aliases and unknown operators", () => {
    const d = exampleDef() as unknown as Record<string, unknown>;
    (d.tables as Array<{ alias: string }>)[0].alias = `ms"; DROP TABLE x; --`;
    expect(QueryDefinitionSchema.safeParse(d).success).toBe(false);
    const d2 = exampleDef();
    (d2.where.items as unknown[]).push({ kind: "cond", id: "c", alias: "ms", column: "id", op: "DROP" });
    expect(QueryDefinitionSchema.safeParse(d2).success).toBe(false);
  });

  it("parameterizes values so injection strings never reach the SQL", () => {
    const d = exampleDef();
    d.where.items.push({ kind: "cond", id: "c", alias: "mi", column: "name", op: "eq", value: "x'; DROP TABLE users; --" });
    const c = compileQuery(d, meta);
    expect(c.sql).not.toContain("DROP");
    expect(c.params).toContain("x'; DROP TABLE users; --");
  });

  it.each([
    ["eq", { value: "5" }, `"ms"."day_number" = $1`, 5],
    ["neq", { value: 5 }, `"ms"."day_number" <> $1`, 5],
    ["gt", { value: 1 }, `> $1`, 1],
    ["lte", { value: 1 }, `<= $1`, 1],
    ["is_null", {}, `"ms"."day_number" IS NULL`, undefined],
    ["not_null", {}, `IS NOT NULL`, undefined],
    ["between", { value: 1, value2: 7 }, `BETWEEN $1 AND $2`, 1],
    ["in", { values: [1, 2] }, `::text = ANY($1::text[])`, ["1", "2"]],
    ["not_in", { values: [3] }, `NOT ("ms"."day_number"::text = ANY($1::text[]))`, ["3"]],
  ] as const)("operator %s", (op, extra, frag, firstParam) => {
    const d = exampleDef();
    d.where.items.push({ kind: "cond", id: "c", alias: "ms", column: "day_number", op, ...(extra as object) } as FilterCondition);
    const c = compileQuery(d, meta);
    expect(c.sql).toContain(frag);
    if (firstParam !== undefined) expect(c.params[0]).toEqual(firstParam);
  });

  it.each([
    ["contains", "%ab\\%c%"],
    ["starts_with", "ab\\%c%"],
    ["ends_with", "%ab\\%c"],
  ] as const)("text operator %s escapes LIKE wildcards", (op, pat) => {
    const d = exampleDef();
    d.where.items.push({ kind: "cond", id: "c", alias: "mi", column: "name", op, value: "ab%c" });
    const c = compileQuery(d, meta);
    expect(c.sql).toContain(`"mi"."name"::text ILIKE $1`);
    expect(c.params[0]).toBe(pat);
  });

  it("builds nested AND/OR groups", () => {
    const d = exampleDef();
    d.where = {
      kind: "group", id: "root", op: "AND",
      items: [
        { kind: "group", id: "g", op: "OR", items: [
          { kind: "cond", id: "a", alias: "ms", column: "course_slot", op: "eq", value: "active" },
          { kind: "cond", id: "b", alias: "ms", column: "course_slot", op: "eq", value: "maintenance" },
        ] },
        { kind: "cond", id: "c", alias: "ms", column: "organization_id", op: "eq", value: "org-1" },
      ],
    };
    expect(compileQuery(d, meta).sql).toContain(
      `WHERE (("ms"."course_slot" = $1 OR "ms"."course_slot" = $2) AND "ms"."organization_id" = $3)`,
    );
  });

  it("combines grid Criteria (AND) with the Or row", () => {
    const d = exampleDef();
    d.fields[0].criteria = { op: "eq", value: 1 };
    d.fields[1].criteria = { op: "eq", value: "main" };
    d.fields[0].orCriteria = { op: "eq", value: 2 };
    expect(compileQuery(d, meta).sql).toContain(`WHERE (("ms"."day_number" = $1 AND "ms"."course_slot" = $3) OR ("ms"."day_number" = $2))`);
  });

  it("groups by non-aggregated fields and puts aggregate filters in HAVING", () => {
    const d = exampleDef();
    d.fields = [
      { id: "a", alias: "ms", column: "course_slot", show: true, aggregate: "group" },
      { id: "b", alias: "ms", column: "id", show: true, aggregate: "count" },
      { id: "c", alias: "mi", column: "price", show: true, aggregate: "sum", criteria: { op: "gt", value: "10" } },
    ];
    const c = compileQuery(d, meta);
    expect(c.sql).toContain(`count("ms"."id") AS "count_id"`);
    expect(c.sql).toContain(`GROUP BY "ms"."course_slot"`);
    expect(c.sql).toContain(`HAVING sum("mi"."price") > $1`);
  });

  it("rejects SUM on non-numeric columns", () => {
    const d = exampleDef();
    d.fields = [{ id: "a", alias: "mi", column: "name", show: true, aggregate: "sum" }];
    expect(issues(() => compileQuery(d, meta))).toMatch(/numeric/);
  });

  it("rejects joins with incompatible types", () => {
    const d = exampleDef();
    d.joins[0].conditions = [{ leftColumn: "course_slot", rightColumn: "id" }];
    expect(issues(() => compileQuery(d, meta))).toMatch(/incompatible/);
  });

  it("applies the tenant rule to every table that has the column", () => {
    const c = compileQuery(exampleDef(), meta, { column: "organization_id", value: "org-9" });
    expect(c.sql).toContain(`"ms"."organization_id"::text = $1`);
    expect(c.sql).toContain(`"mi"."organization_id"::text = $2`);
    expect(c.params).toEqual(["org-9", "org-9"]);
  });

  it("pages, sorts by result column and caps page size at 1000", () => {
    const c = compileQuery(exampleDef(), meta);
    const p = buildPagedQueries(c, { page: 2, pageSize: 5000, sortColumn: "Item Name", sortDir: "desc", search: "soup" });
    expect(p.dataSql).toContain(`ORDER BY q."Item Name" DESC`);
    expect(p.dataParams.slice(-2)).toEqual([1000, 2000]);
    expect(p.countSql).toContain("count(*)");
    expect(() => buildPagedQueries(c, { page: 0, pageSize: 10, sortColumn: "nope" })).toThrow(QueryValidationError);
  });
});
