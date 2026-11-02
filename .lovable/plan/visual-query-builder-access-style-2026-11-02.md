# Visual Query Builder (Access-style)

A new "Query Builder" item in the left menu opens a full workspace: table explorer on the left, a drag-and-drop canvas in the middle, and a bottom panel with Design Grid / Results / SQL tabs. It works against whichever PostgreSQL connection is currently active.

## What exists today (and what it means)

- Database access: connections are saved in the browser and sent to server routes (`/api/connections/*`), which open a short-lived `pg` client per request. The builder will follow this same pattern.
- Sign-in: `/api/auth/login` checks `public.users` but returns only `{id, email}` — no session token. So the server cannot currently prove who a caller is.
- There is no organization model in the app, so "organization isolation" has nothing to bind to yet.

Because of the two points above, the plan adds a small signed session token (see Security) and scopes saved queries per user. Organization isolation is designed as a pluggable rule (a configurable tenant column, e.g. `organization_id`) that is enforced automatically when present — tell me if you have a real organizations table to bind it to.

## User experience

```text
+------------------------------------------------------------------+
| New | Open | Save | Run | Export v | Reset | Auto-preview [ ]     |
+-----------+------------------------------------------------------+
| Explorer  |   Canvas (tables, columns, checkboxes, join lines)   |
| schemas   |   zoom / pan / fit / minimap                         |
| search    |                                                      |
| tables >  +------------------------------------------------------+
|  columns  | [Design Grid] [Filters] [Results] [SQL]   (resizable)|
+-----------+------------------------------------------------------+
```

- Explorer: schemas, tables, searchable columns with type, PK and FK badges; drag a table onto the canvas (again = new alias like `mi2`). Collapsible.
- Canvas table cards: alias (rename), remove, column checkboxes, "select all", drag a column onto another table's column to create a join. Existing foreign keys are suggested automatically (dashed line, one click to accept) when both tables are present.
- Join editor (click a line): join type INNER/LEFT/RIGHT/FULL/CROSS, multiple AND conditions, type-compatibility warning, delete.
- Design Grid: Field, Table, Alias, Total (Group By / Count / Count Distinct / Sum / Avg / Min / Max), Sort, Show, Criteria, Or — rows reorderable by drag; synced both ways with canvas checkboxes.
- Filters tab: nested AND/OR groups with operators (=, ≠, contains, not contains, starts/ends with, >, <, ≥, ≤, between, in, not in, is null, is not null, date range) and type-aware inputs (date picker, number, text, chips for IN). Aggregate criteria become HAVING.
- Results: server-side pagination, header-click sorting (server), quick search, resizable columns, sticky header, row count, execution time, loading/empty/error states; export CSV and Excel (current page or full result up to the cap).
- SQL tab: read-only syntax-highlighted SQL (existing Monaco editor) with Copy; regenerates on every change.
- Saved queries: dialog to save (name, description), open with search, rename, duplicate, delete, run. Table positions and page size are restored.
- Cartesian guard: running with unconnected tables shows a warning and requires choosing CROSS JOIN explicitly.
- Works in light and dark themes using existing tokens.

## Technical details

**Dependencies:** `@xyflow/react` (canvas), `@dnd-kit/core` + `@dnd-kit/sortable` (grid reorder), `react-resizable-panels` (if not already present), `xlsx` (Excel export, loaded dynamically).

**Shared model** `src/lib/query-builder/definition.ts` (zod, client-safe):
```text
QueryDefinition {
  version: 1, connectionKey,
  tables:  [{ alias, schema, name, position{x,y} }],
  joins:   [{ id, leftAlias, rightAlias, type, conditions:[{leftColumn,rightColumn}] }],
  fields:  [{ id, alias, column, outputName?, show, sort?, aggregate? }],
  where:   FilterGroup  (recursive { op: AND|OR, items: (Condition|FilterGroup)[] }),
  having:  FilterGroup,
  pageSize
}
```

**Pure SQL compiler** `src/lib/query-builder/compile.ts` (no I/O, fully tested):
- Input: definition + server metadata. Validates every schema/table/column/operator against metadata; aliases must match `^[a-z_][a-z0-9_]{0,30}$`.
- Identifiers quoted with `"` escaping; all values become `$n` parameters; LIKE values escaped.
- Builds FROM with a join tree walked from the first table; disconnected tables raise an error unless CROSS; cycles become extra ON conditions; duplicate output names auto-suffixed.
- GROUP BY auto-derived from non-aggregated shown fields when any aggregate exists.
- Returns `{ sql, params, displaySql }` (displaySql inlines literals for the SQL tab only).
- Pagination wraps the query: `SELECT * FROM (...) q ORDER BY ... LIMIT $ OFFSET $` plus a `count(*)` query; hard cap 1,000 rows/page, 50,000 for export.

**Server routes** (TanStack server routes, same style as `/api/connections/*`):
- `POST /api/query-builder/metadata` — schemas, tables, columns, PK, FK from `pg_catalog`/`information_schema`, filtered by `has_table_privilege`/`has_column_privilege` and excluding `pg_catalog`, `information_schema`, `pg_toast`.
- `POST /api/query-builder/compile` — returns SQL for the SQL tab (validation errors listed).
- `POST /api/query-builder/run` — re-fetches metadata, compiles, executes inside `BEGIN READ ONLY; SET LOCAL statement_timeout = '15s'; ... ROLLBACK`, returns rows, columns, total, elapsed ms. Client-supplied SQL is never accepted.
- `POST /api/query-builder/export` — same pipeline, streams CSV; Excel built client-side from JSON.
- `GET/POST/PATCH/DELETE /api/query-builder/saved[...]` — saved query CRUD + duplicate.

**Security:**
- Add an HMAC-signed session token on login (`SESSION_SECRET` secret), stored client-side and sent as `Authorization: Bearer`; every query-builder route verifies it. Existing login/register behavior otherwise unchanged.
- Read-only transaction + timeouts + row caps; only catalog-validated identifiers; parameterized values.
- Tenant rule: optional per-connection setting "tenant column" + value; when set, the compiler adds `alias.tenant_col = $n` for every table that has that column, so joining tables cannot leak other tenants' rows.
- Saved definitions are re-validated against live metadata on every run.

**Migration** (run against the app's auth database, same one holding `public.users`):
```text
public.saved_queries(id uuid pk, user_id uuid fk users, name text, description text,
  connection_key text, definition jsonb, created_at, updated_at; unique(user_id, lower(name)))
```
Applied via a SQL file under `db/migrations/` plus a startup `CREATE TABLE IF NOT EXISTS` check, since this project uses its own Postgres, not Lovable Cloud.

**Frontend files:**
- `src/routes/_dashboard.query-builder.tsx` (route + head metadata), Sidebar entry.
- `src/stores/query-builder.store.ts` (zustand, single source of truth for canvas + grid).
- `src/components/query-builder/`: `Toolbar`, `ExplorerSidebar`, `QueryCanvas`, `TableNode`, `JoinEdge`, `JoinEditorDialog`, `DesignGrid`, `FilterBuilder`, `ResultsGrid`, `SqlView`, `SavedQueriesDialog`.
- Auto-preview: debounced 800 ms, ignores position-only changes.

**Tests** (vitest): compiler — selects/aliases, each join type, multi-condition joins, disconnected-table rejection, cycles, every filter operator incl. NULL/IN/BETWEEN, nested AND/OR, aggregates + HAVING, unknown table/column/operator rejection, injection attempts in identifiers and values, tenant-column injection, duplicate output names; token verification; the menu_schedule/menu_items example producing the expected LEFT JOIN SQL.

## Steps
1. Install deps; add model, compiler, tests.
2. Session token + saved_queries migration.
3. Server routes (metadata, compile, run, export, saved CRUD).
4. Store + UI components + route + sidebar link.
5. End-to-end check in the browser with a real connection and the example workflow.
