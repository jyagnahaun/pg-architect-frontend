# PostgreSQL Object Lifecycle Pipeline

Open **Database Comparison** in the workspace sidebar. Choose two saved PostgreSQL connections, compare, expand an object, select changes, and generate SQL. Apply requires the exact target database name; destructive SQL is disabled by default. Dry run rolls back database changes, but source functions and extensions can have external side effects.

## Setup and permissions

Use the existing application sign-in service with a server-verifiable bearer token (`API_URL` or `JWT_SECRET`). Secure snapshot storage requires Lovable Cloud and the secret-manager-provisioned `LIFECYCLE_ENCRYPTION_KEY`. PostgreSQL connections need catalog visibility and schema usage for inspection; apply requires privileges to execute each selected DDL statement. Use least-privileged database accounts and backups.

## Verification

150 tests pass across compiler, lifecycle, PGlite and real PostgreSQL 17 round trips. Set `LIFECYCLE_PG_TEST=1` for the integration test against a temporary local PostgreSQL server on port 55432. Desktop and phone layouts and all 20 tabs were exercised in both themes. Signed-in compare/history/apply has not been verified: the existing sign-in verifier is not configured.

## Limitations

This is not complete coverage of the original brief. Unsupported DDL is explicitly blocked for manual review, including partitions/inheritance, domains/composite/range types, aggregates, roles/default privileges/collations/event triggers, generated-column changes and dependent-view type migrations. Catalog dependencies are not exhaustive. Name-based object matching has no confirmed rename detection or definition-based name matching. Credential encryption applies to stored comparison snapshots, not the pre-existing connection-profile service. Lists are paginated, not virtualized; introspection has a busy state, not cancellable streaming jobs. JSON and Markdown reports and SQL exports exist; HTML reports, data synchronization, scheduling, CLI and up/down migration export are deferred. Production scale and organization permissions require further verification.