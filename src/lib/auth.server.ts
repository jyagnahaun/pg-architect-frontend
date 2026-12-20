// Server-only auth helper for TanStack Start API route handlers.
// Verifies the same bearer JWT that the Express API issues.
import process from "node:process";

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

export interface AuthUser {
  userId: string;
  email?: string;
  role?: string;
  token: string;
}

function b64urlToBytes(s: string): Uint8Array<ArrayBuffer> {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "="));
  return Uint8Array.from(b, (ch) => ch.charCodeAt(0));
}

async function verifyHs256(token: string, secret: string): Promise<Record<string, unknown> | null> {
  const [h, p, s] = token.split(".");
  if (!h || !p || !s) return null;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const ok = await crypto.subtle.verify(
    "HMAC",
    key,
    b64urlToBytes(s),
    new TextEncoder().encode(`${h}.${p}`),
  );
  if (!ok) return null;
  const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(p))) as Record<string, unknown>;
  if (typeof payload.exp === "number" && payload.exp * 1000 < Date.now()) return null;
  return payload;
}

function getApiBase(): string | null {
  const api = process.env["API_URL"] ?? process.env["VITE_API_URL"] ?? null;
  return api ? api.replace(/\/$/, "") : null;
}

/**
 * Verify a bearer token. First tries a local HS256 check with JWT_SECRET;
 * otherwise (or when the local secret is absent) asks the Express API `/auth/me`.
 */
export async function verifyUser(request: Request): Promise<AuthUser> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) throw new AuthError("Please sign in to continue.");

  const secret = process.env["JWT_SECRET"];
  if (secret) {
    const payload = await verifyHs256(token, secret).catch(() => null);
    const id = payload && (payload.sub ?? payload.id ?? payload.userId ?? payload.user_id);
    if (id) {
      return {
        userId: String(id),
        email: typeof payload!.email === "string" ? payload!.email : undefined,
        role: typeof payload!.role === "string" ? payload!.role : undefined,
        token,
      };
    }
  }

  const api = getApiBase();
  if (!api) {
    throw new AuthError("Server auth is not configured (JWT_SECRET or API_URL is missing).", 500);
  }
  const res = await fetch(`${api}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => null);
  if (!res || res.status === 401) {
    throw new AuthError("Your session is invalid or expired. Please sign in again.");
  }
  if (!res.ok) {
    throw new AuthError(`Auth check failed (${res.status}).`, 502);
  }
  const body = (await res.json().catch(() => null)) as
    | { data?: { id?: string; email?: string; role?: string }; id?: string }
    | null;
  const id = body?.data?.id ?? body?.id;
  if (!id) throw new AuthError("Your session is invalid or expired. Please sign in again.");
  return {
    userId: String(id),
    email: body?.data?.email,
    role: body?.data?.role,
    token,
  };
}

export async function requireUser(request: Request): Promise<AuthUser> {
  return verifyUser(request);
}

export function authErrorResponse(err: unknown): Response {
  const status = err instanceof AuthError ? err.status : 401;
  const message = err instanceof Error ? err.message : "Please sign in to continue.";
  return new Response(JSON.stringify({ success: false, error: message }), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
