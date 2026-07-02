// src/routes/_dashboard.architect.docs.tsx
import { createFileRoute } from "@tanstack/react-router";
import { getSpecialist } from "@/lib/specialists";
import { SpecialistPlaceholder } from "@/components/architect/SpecialistPlaceholder";

export const Route = createFileRoute("/_dashboard/architect/docs")({
  head: () => ({ meta: [{ title: "Documentation Writer — SchemaPilot" }] }),
  component: () => (
    <SpecialistPlaceholder
      s={getSpecialist("docs")!}
      sections={[
        {
          title: "What it generates",
          body: "READMEs, ER documentation, data dictionaries, OpenAPI/Swagger specs, and architecture docs — sourced from your live schema plus the shared repository knowledge.",
        },
      ]}
    />
  ),
});
