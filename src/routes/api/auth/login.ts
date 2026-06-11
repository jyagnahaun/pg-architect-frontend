// src/routes/api/auth/login.ts
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";


const BodySchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(512),
});

function json(payload: unknown, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function getAuthConnectionString(): string | null {
  return (
    process.env.AUTH_DATABASE_URL ??
    process.env.DATABASE_URL ??
    null
  );
}

export const Route = createFileRoute("/api/auth/login")({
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
          return json({ success: false, error: "Invalid email or password format" }, 400);
        }
        const { email, password } = parsed.data;
        try {
          const [{ withClient }, bcryptMod] = await Promise.all([
            import("@/lib/pg-pool.server"),
            import("bcryptjs"),
          ]);
          const bcrypt = bcryptMod.default;
          const result = await withClient(cs, async (client) => {
            return client.query<{
              id: string;
              email: string;
              encrypted_password: string | null;
            }>(
              "SELECT id, email, encrypted_password FROM public.users WHERE lower(email) = lower($1) LIMIT 1",
              [email],
            );
          });
          const row = result.rows[0];
          if (!row || !row.encrypted_password) {
            return json({ success: false, error: "Invalid email or password" }, 401);
          }
          const ok = await bcrypt.compare(password, row.encrypted_password);
          if (!ok) {
            return json({ success: false, error: "Invalid email or password" }, 401);
          }
          return json(
            { success: true, data: { id: row.id, email: row.email } },
            200,
          );
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          console.error("[api/auth/login] failure:", msg);
          return json({ success: false, error: "Login failed", details: [msg] }, 500);
        }
      },
    },
  },
});
