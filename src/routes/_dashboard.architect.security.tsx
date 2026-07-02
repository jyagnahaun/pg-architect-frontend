// src/routes/_dashboard.architect.security.tsx
import { createFileRoute } from "@tanstack/react-router";
import { getSpecialist } from "@/lib/specialists";
import { SpecialistPlaceholder } from "@/components/architect/SpecialistPlaceholder";

export const Route = createFileRoute("/_dashboard/architect/security")({
  head: () => ({ meta: [{ title: "Security Auditor — SchemaPilot" }] }),
  component: () => (
    <SpecialistPlaceholder
      s={getSpecialist("security")!}
      sections={[
        {
          title: "Audit surface",
          body: "Security Auditor reviews RBAC, RLS coverage, missing constraints, sensitive columns, audit trails, and permission mistakes — then recommends concrete remediations.",
        },
      ]}
    />
  ),
});
