# `src/lib/core/` — SchemaPilot abstraction layer

Six modules every feature is built on. Features must talk to these — never to a driver directly.

| Module | Purpose | Entry points |
| --- | --- | --- |
| `connectors/` | Per-engine `DbConnector` (`getSchema`, `explain`, `executeReadOnly`, `listIndexes`, `getStats`, `getQueryStats?`). Postgres only in Phase 1; other engines throw `NotImplementedConnectorError`. | `getConnector({ engine, connectionString, mode })` |
| `snapshots/` | Pure `diffSchemas(a, b)` + `hashSchema(s)`. Storage is `src/stores/snapshots.store.ts` (localStorage, capped at 50/connection). | `diffSchemas`, `hashSchema` + `useSnapshotsStore` |
| `git/` | Wraps `/api/github/*`. **Only mutation is `openPullRequest`** — no direct push / commit to default. | `readMigrationsDir`, `getCommitLog`, `openPullRequest` |
| `code-scan/` | Symbol search across fetched repo files. Classifies hits by surface (api/orm/sql/component). | `searchCodebase(files, symbols)`, `summarizeImpact(hits)` |
| `agent/` | AI SDK orchestrator + tool surface (`get_schema`, `get_snapshot_diff`, `run_explain`, `get_pg_stat_statements`, `search_codebase`, `get_git_log`, `get_org_conventions`). | `runAgent({ model, prompt, ctx })` |
| `audit-log` (`src/stores/audit-log.store.ts`) | Append-only, hash-chained log of suggestions / simulations / approvals / executions. `verifyChain()` detects tampering. | `useAuditLogStore` |

## Safety rails baked in

- `executeReadOnly` is the **only** query primitive in Phases 1-4. It wraps every statement in `BEGIN READ ONLY` and rejects DDL/DML keywords via regex before sending.
- A future `applyApprovedMigration` (Phase 5) is the only path that can write — it will require a matching `approval` row in the audit log.
- `git.openPullRequest` is the only repo mutation — no `push` / `commitToDefault`.
- Audit log has no `update` / `delete` exported; tamper is detectable via `verifyChain()`.

## What's NOT in scope yet

- MySQL / Oracle / Snowflake / Mongo adapters — stubs only.
- Server-side audit log / snapshot store — localStorage only (per project decision: run on user's own machine).
- Refactor of `src/routes/api/chat.ts` and `src/routes/api/ai/generate.ts` to consume `runAgent` — deferred to keep this pass surgical.
