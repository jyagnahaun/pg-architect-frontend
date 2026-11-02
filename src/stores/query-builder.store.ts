// Single source of truth for the visual query: canvas tables, joins, grid fields and filters.
import { create } from "zustand";
import {
  emptyDefinition,
  type Aggregate,
  type Criteria,
  type FilterCondition,
  type FilterGroup,
  type JoinType,
  type QueryDefinition,
  type QueryField,
  type QueryJoin,
  type TableMeta,
  type TenantRule,
} from "@/lib/query-builder/definition";

const uid = () => Math.random().toString(36).slice(2, 10);

export function suggestAlias(name: string, taken: Set<string>): string {
  const parts = name.toLowerCase().replace(/[^a-z0-9_]/g, "_").split("_").filter(Boolean);
  let base = parts.length > 1 ? parts.map((p) => p[0]).join("") : (parts[0] ?? "t").slice(0, 3);
  if (!/^[a-z_]/.test(base)) base = `t${base}`;
  base = base.slice(0, 28);
  let a = base;
  let i = 2;
  while (taken.has(a)) a = `${base}${i++}`;
  return a;
}

function mapGroup(g: FilterGroup, fn: (g: FilterGroup) => FilterGroup | null): FilterGroup | null {
  const self = fn(g);
  if (!self) return null;
  return {
    ...self,
    items: self.items
      .map((it) => (it.kind === "group" ? mapGroup(it, fn) : it))
      .filter((x): x is FilterGroup | FilterCondition => x !== null),
  };
}

interface QBState {
  def: QueryDefinition;
  savedId: string | null;
  savedName: string;
  savedDescription: string;
  tenant: TenantRule;
  /** Bumps on any change that affects results (not table movement). */
  revision: number;
  dirty: boolean;

  reset: () => void;
  load: (def: QueryDefinition, saved?: { id: string; name: string; description: string } | null) => void;
  markSaved: (s: { id: string; name: string; description: string }) => void;
  setTenant: (t: TenantRule) => void;
  setDistinct: (v: boolean) => void;
  setPageSize: (n: number) => void;

  addTable: (meta: TableMeta, position: { x: number; y: number }) => string;
  removeTable: (alias: string) => void;
  renameAlias: (from: string, to: string) => void;
  moveTable: (alias: string, position: { x: number; y: number }) => void;

  addJoin: (leftAlias: string, leftColumn: string, rightAlias: string, rightColumn: string, type?: JoinType) => void;
  updateJoin: (id: string, patch: Partial<QueryJoin>) => void;
  removeJoin: (id: string) => void;

  toggleField: (alias: string, column: string) => void;
  addField: (alias: string, column: string, index?: number) => void;
  setAllFields: (alias: string, columns: string[], on: boolean) => void;
  updateField: (id: string, patch: Partial<QueryField>) => void;
  setFieldCriteria: (id: string, which: "criteria" | "orCriteria", c: Criteria | null) => void;
  setAggregate: (id: string, agg: Aggregate | null) => void;
  removeField: (id: string) => void;
  moveField: (from: number, to: number) => void;

  setWhere: (g: FilterGroup) => void;
  addCondition: (groupId: string, c: Omit<FilterCondition, "id" | "kind">) => void;
  addGroup: (groupId: string) => void;
  updateItem: (id: string, patch: Partial<FilterCondition> | Partial<FilterGroup>) => void;
  removeItem: (id: string) => void;
}

const bump = (s: QBState) => ({ revision: s.revision + 1, dirty: true });

export const useQueryBuilder = create<QBState>()((set, get) => ({
  def: emptyDefinition(),
  savedId: null,
  savedName: "",
  savedDescription: "",
  tenant: null,
  revision: 0,
  dirty: false,

  reset: () => set((s) => ({ def: emptyDefinition(), savedId: null, savedName: "", savedDescription: "", revision: s.revision + 1, dirty: false })),
  load: (def, saved) =>
    set((s) => ({ def, savedId: saved?.id ?? null, savedName: saved?.name ?? "", savedDescription: saved?.description ?? "", revision: s.revision + 1, dirty: false })),
  markSaved: (sv) => set({ savedId: sv.id, savedName: sv.name, savedDescription: sv.description, dirty: false }),
  setTenant: (tenant) => set((s) => ({ tenant, ...bump(s) })),
  setDistinct: (v) => set((s) => ({ def: { ...s.def, distinct: v }, ...bump(s) })),
  setPageSize: (n) => set((s) => ({ def: { ...s.def, pageSize: n }, dirty: true })),

  addTable: (meta, position) => {
    const taken = new Set(get().def.tables.map((t) => t.alias));
    const alias = suggestAlias(meta.name, taken);
    set((s) => {
      const tables = [...s.def.tables, { alias, schema: meta.schema, name: meta.name, position }];
      return { def: { ...s.def, tables }, ...bump(s) };
    });
    return alias;
  },
  removeTable: (alias) =>
    set((s) => {
      const strip = (g: FilterGroup): FilterGroup => ({
        ...g,
        items: g.items.filter((i) => i.kind === "group" || i.alias !== alias).map((i) => (i.kind === "group" ? strip(i) : i)),
      });
      return {
        def: {
          ...s.def,
          tables: s.def.tables.filter((t) => t.alias !== alias),
          joins: s.def.joins.filter((j) => j.leftAlias !== alias && j.rightAlias !== alias),
          fields: s.def.fields.filter((f) => f.alias !== alias),
          where: strip(s.def.where),
        },
        ...bump(s),
      };
    }),
  renameAlias: (from, to) =>
    set((s) => {
      if (from === to || s.def.tables.some((t) => t.alias === to)) return s;
      const r = (a: string) => (a === from ? to : a);
      const rg = (g: FilterGroup): FilterGroup => ({ ...g, items: g.items.map((i) => (i.kind === "group" ? rg(i) : { ...i, alias: r(i.alias) })) });
      return {
        def: {
          ...s.def,
          tables: s.def.tables.map((t) => ({ ...t, alias: r(t.alias) })),
          joins: s.def.joins.map((j) => ({ ...j, leftAlias: r(j.leftAlias), rightAlias: r(j.rightAlias) })),
          fields: s.def.fields.map((f) => ({ ...f, alias: r(f.alias) })),
          where: rg(s.def.where),
        },
        ...bump(s),
      };
    }),
  moveTable: (alias, position) =>
    set((s) => ({ def: { ...s.def, tables: s.def.tables.map((t) => (t.alias === alias ? { ...t, position } : t)) }, dirty: true })),

  addJoin: (la, lc, ra, rc, type = "INNER") =>
    set((s) => {
      if (la === ra) return s;
      const existing = s.def.joins.find(
        (j) => (j.leftAlias === la && j.rightAlias === ra) || (j.leftAlias === ra && j.rightAlias === la),
      );
      if (existing) {
        const cond = existing.leftAlias === la ? { leftColumn: lc, rightColumn: rc } : { leftColumn: rc, rightColumn: lc };
        if (existing.conditions.some((c) => c.leftColumn === cond.leftColumn && c.rightColumn === cond.rightColumn)) return s;
        return {
          def: { ...s.def, joins: s.def.joins.map((j) => (j.id === existing.id ? { ...j, type: j.type === "CROSS" ? "INNER" : j.type, conditions: [...j.conditions, cond] } : j)) },
          ...bump(s),
        };
      }
      const join: QueryJoin = { id: uid(), leftAlias: la, rightAlias: ra, type, conditions: type === "CROSS" ? [] : [{ leftColumn: lc, rightColumn: rc }] };
      return { def: { ...s.def, joins: [...s.def.joins, join] }, ...bump(s) };
    }),
  updateJoin: (id, patch) => set((s) => ({ def: { ...s.def, joins: s.def.joins.map((j) => (j.id === id ? { ...j, ...patch } : j)) }, ...bump(s) })),
  removeJoin: (id) => set((s) => ({ def: { ...s.def, joins: s.def.joins.filter((j) => j.id !== id) }, ...bump(s) })),

  toggleField: (alias, column) => {
    const f = get().def.fields.find((x) => x.alias === alias && x.column === column);
    if (f) get().removeField(f.id);
    else get().addField(alias, column);
  },
  addField: (alias, column, index) =>
    set((s) => {
      const fields = [...s.def.fields];
      const nf: QueryField = { id: uid(), alias, column, show: true, sort: null, aggregate: null };
      if (index === undefined) fields.push(nf);
      else fields.splice(index, 0, nf);
      return { def: { ...s.def, fields }, ...bump(s) };
    }),
  setAllFields: (alias, columns, on) =>
    set((s) => {
      let fields = s.def.fields;
      if (on) {
        const have = new Set(fields.filter((f) => f.alias === alias).map((f) => f.column));
        fields = [...fields, ...columns.filter((c) => !have.has(c)).map((c) => ({ id: uid(), alias, column: c, show: true, sort: null, aggregate: null }))];
      } else fields = fields.filter((f) => f.alias !== alias);
      return { def: { ...s.def, fields }, ...bump(s) };
    }),
  updateField: (id, patch) => set((s) => ({ def: { ...s.def, fields: s.def.fields.map((f) => (f.id === id ? { ...f, ...patch } : f)) }, ...bump(s) })),
  setFieldCriteria: (id, which, c) => get().updateField(id, { [which]: c } as Partial<QueryField>),
  setAggregate: (id, agg) => {
    const s = get();
    const anyAgg = agg !== null;
    // Turning on "Totals" for one field marks the rest as Group By (Access behaviour).
    set({
      def: {
        ...s.def,
        fields: s.def.fields.map((f) => (f.id === id ? { ...f, aggregate: agg } : anyAgg && !f.aggregate ? { ...f, aggregate: "group" } : f)),
      },
      ...bump(s),
    });
  },
  removeField: (id) => set((s) => ({ def: { ...s.def, fields: s.def.fields.filter((f) => f.id !== id) }, ...bump(s) })),
  moveField: (from, to) =>
    set((s) => {
      const fields = [...s.def.fields];
      const [m] = fields.splice(from, 1);
      fields.splice(to, 0, m);
      return { def: { ...s.def, fields }, ...bump(s) };
    }),

  setWhere: (g) => set((s) => ({ def: { ...s.def, where: g }, ...bump(s) })),
  addCondition: (groupId, c) =>
    set((s) => ({
      def: { ...s.def, where: mapGroup(s.def.where, (g) => (g.id === groupId ? { ...g, items: [...g.items, { ...c, kind: "cond", id: uid() }] } : g))! },
      ...bump(s),
    })),
  addGroup: (groupId) =>
    set((s) => ({
      def: { ...s.def, where: mapGroup(s.def.where, (g) => (g.id === groupId ? { ...g, items: [...g.items, { kind: "group", id: uid(), op: "OR", items: [] }] } : g))! },
      ...bump(s),
    })),
  updateItem: (id, patch) =>
    set((s) => {
      const upd = (g: FilterGroup): FilterGroup => {
        const base = g.id === id ? ({ ...g, ...(patch as Partial<FilterGroup>) } as FilterGroup) : g;
        return {
          ...base,
          items: base.items.map((i) => (i.kind === "group" ? upd(i) : i.id === id ? ({ ...i, ...(patch as Partial<FilterCondition>) } as FilterCondition) : i)),
        };
      };
      return { def: { ...s.def, where: upd(s.def.where) }, ...bump(s) };
    }),
  removeItem: (id) =>
    set((s) => {
      const rm = (g: FilterGroup): FilterGroup => ({ ...g, items: g.items.filter((i) => i.id !== id).map((i) => (i.kind === "group" ? rm(i) : i)) });
      return { def: { ...s.def, where: rm(s.def.where) }, ...bump(s) };
    }),
}));
