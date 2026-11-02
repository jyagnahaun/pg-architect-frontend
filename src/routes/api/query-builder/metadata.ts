import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/query-builder/metadata")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const qb = await import("@/lib/query-builder/qb.server");
        const parsed = qb.ConnSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return qb.json({ success: false, error: "A PostgreSQL connection is required." }, 400);
        try {
          const meta = await qb.withReadOnly(parsed.data.connectionString, (c) => qb.loadCatalog(c));
          return qb.json({ success: true, data: meta });
        } catch (err) {
          console.error("[query-builder/metadata]", err);
          return qb.json({ success: false, error: qb.friendlyDbError(err) }, 500);
        }
      },
    },
  },
});
