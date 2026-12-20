// src/routes/api/github/repos.ts
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { requireUser, authErrorResponse } from "@/lib/auth.server";

const BodySchema = z.object({
  token: z.string().min(10).max(512),
});

export const Route = createFileRoute("/api/github/repos")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          await requireUser(request);
        } catch (authErr) {
          return authErrorResponse(authErr);
        }
        const raw = await request.json().catch(() => null);
        const parsed = BodySchema.safeParse(raw);
        if (!parsed.success) {
          return new Response(JSON.stringify({ success: false, error: "Invalid body" }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }
        try {
          const res = await fetch(
            "https://api.github.com/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator,organization_member",
            {
              headers: {
                Authorization: `Bearer ${parsed.data.token}`,
                Accept: "application/vnd.github+json",
                "User-Agent": "SchemaPilot",
              },
            },
          );
          if (!res.ok) {
            const text = await res.text();
            return new Response(
              JSON.stringify({ success: false, error: `GitHub ${res.status}`, details: [text.slice(0, 300)] }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }
          const data = (await res.json()) as Array<{
            id: number;
            name: string;
            full_name: string;
            private: boolean;
            default_branch: string;
            description: string | null;
          }>;
          return new Response(
            JSON.stringify({
              success: true,
              data: data.map((r) => ({
                id: r.id,
                name: r.name,
                full_name: r.full_name,
                private: r.private,
                default_branch: r.default_branch,
                description: r.description,
              })),
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          return new Response(JSON.stringify({ success: false, error: msg }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});
