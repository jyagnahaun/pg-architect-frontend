// src/routes/api/auth/register.ts
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";


const BodySchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(512),
});

function json(payload: unknown, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function getAuthConnectionString(): string | null {
  return process.env.AUTH_DATABASE_URL ?? process.env.DATABASE_URL ?? null;
}

export const Route = createFileRoute("/api/auth/register")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const cs = getAuthConnectionString();
        if (!cs) {
          return json(
            { success: false, error: "AUTH_DATABASE_URL not configured on the server." },
            500,
          );
        }
        const raw: unknown = await request.json().catch(() => null);
        const parsed = BodySchema.safeParse(raw);
        if (!parsed.success) {
          return json(
            {
              success: false,
              error: "Password must be at least 8 characters and email must be valid.",
            },
            400,
          );
        }
        const { email, password } = parsed.data;
        try {
          const [{ withClient }, bcryptMod] = await Promise.all([
            import("@/lib/pg-pool.server"),
            import("bcryptjs"),
          ]);
          const bcrypt = bcryptMod.default;
          const hash = await bcrypt.hash(password, 10);
          const result = await withClient(cs, async (client) => {
            return client.query<{ id: string; email: string }>(
              `INSERT INTO public.users (email, encrypted_password)
               VALUES ($1, $2)
               RETURNING id, email`,
              [email, hash],
            );
          });
          const row = result.rows[0];
          return json({ success: true, data: row }, 201);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          // unique_violation
          if (/duplicate key|unique/i.test(msg)) {
            return json(
              { success: false, error: "An account with this email already exists." },
              409,
            );
          }
          console.error("[api/auth/register] failure:", msg);
          return json({ success: false, error: "Registration failed", details: [msg] }, 500);
        }
      },
    },
  },
});
