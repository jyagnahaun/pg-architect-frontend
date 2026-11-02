
- Visual Query Builder: client sends a structured QueryDefinition (never SQL); `src/lib/query-builder/compile.ts` is the only SQL generator and is re-validated against live catalog metadata on every run inside a READ ONLY transaction — keeps user-built queries injection-safe and read-only.
