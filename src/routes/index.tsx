// src/routes/index.tsx
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "SchemaPilot — PostgreSQL Workspace" },
    { name: "description", content: "Manage PostgreSQL connections, build visual queries, and compare database schemas in SchemaPilot." },
    { property: "og:title", content: "SchemaPilot — PostgreSQL Workspace" },
    { property: "og:description", content: "A PostgreSQL workspace for visual queries and schema lifecycle management." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  beforeLoad: () => {
    throw redirect({ to: "/login" });
  },
});
