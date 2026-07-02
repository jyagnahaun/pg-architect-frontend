// src/routes/_dashboard.architect.repository.tsx
import { createFileRoute } from "@tanstack/react-router";
import { getSpecialist } from "@/lib/specialists";
import { SpecialistPlaceholder } from "@/components/architect/SpecialistPlaceholder";

export const Route = createFileRoute("/_dashboard/architect/repository")({
  head: () => ({ meta: [{ title: "Repository Analyst — SchemaPilot" }] }),
  component: () => (
    <SpecialistPlaceholder
      s={getSpecialist("repository")!}
      sections={[
        {
          title: "Shared project knowledge",
          body: "Repository Analyst runs once and stores entities, relationships, business rules, forms, APIs, auth, RBAC, enums, and technology stack in a shared knowledge layer that every other specialist consumes.",
        },
      ]}
    />
  ),
});
