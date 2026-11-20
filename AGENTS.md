
- Visual Query Builder: client sends a structured QueryDefinition (never SQL); `src/lib/query-builder/compile.ts` is the only SQL generator and is re-validated against live catalog metadata on every run inside a READ ONLY transaction — keeps user-built queries injection-safe and read-only.
- Lifecycle comparisons use normalized catalog snapshots and a dedicated generator; apply accepts comparison IDs and object keys, never browser SQL, and re-introspects before execution to prevent stale plans.
- Lifecycle storage uses server-only access after the existing app's bearer verification; connection URLs are encrypted with an app-owned key and never returned or exported.
- Dashboard navigation uses an icon rail below the desktop breakpoint so workspace content remains usable on phones.
