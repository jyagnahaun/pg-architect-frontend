// src/routes/_dashboard.architect.query.tsx
import { createFileRoute } from "@tanstack/react-router";
import { getSpecialist } from "@/lib/specialists";
import { SpecialistPlaceholder } from "@/components/architect/SpecialistPlaceholder";

export const Route = createFileRoute("/_dashboard/architect/query")({
  head: () => ({ meta: [{ title: "Query Optimizer — SchemaPilot" }] }),
  component: () => (
    <SpecialistPlaceholder
      s={getSpecialist("query")!}
      sections={[
        {
          title: "How it works",
          body: "Paste a slow SQL query — Query Optimizer runs EXPLAIN against the active connection, scores execution, suggests indexes, and rewrites the query for better performance.",
        },
      ]}
    />
  ),
});
