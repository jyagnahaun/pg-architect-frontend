// src/routes/_dashboard.architect.tsx
// Architect AI has been merged into Chat. This route redirects to /chat,
// preserving any pending prompt the user passed in via the shared chat store.
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_dashboard/architect")({
  beforeLoad: () => {
    throw redirect({ to: "/chat" });
  },
  component: () => null,
});
