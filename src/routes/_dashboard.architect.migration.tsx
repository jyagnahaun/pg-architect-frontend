// src/routes/_dashboard.architect.migration.tsx
import { createFileRoute } from "@tanstack/react-router";
import { getSpecialist } from "@/lib/specialists";
import { SpecialistPlaceholder } from "@/components/architect/SpecialistPlaceholder";

export const Route = createFileRoute("/_dashboard/architect/migration")({
  head: () => ({ meta: [{ title: "Migration Architect — SchemaPilot" }] }),
  component: () => (
    <SpecialistPlaceholder
      s={getSpecialist("migration")!}
      sections={[
        {
          title: "What this specialist does",
          body: "Migration Architect focuses on the lifecycle of a schema change — planning safe migrations, generating rollbacks, diffing schemas across snapshots, and estimating impact before you apply anything.",
        },
        {
          title: "Where it plugs in",
          body: "It reads snapshots, migration history, and drift signals gathered by the Database Architect. When ready, it hands off approved SQL for execution.",
        },
      ]}
    />
  ),
});
