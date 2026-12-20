// Shared browser API helper. Adds the bearer token and logs out on 401.
const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "");

/** Resolve a backend path (e.g. "/connections") to the Express API base URL. */
export function apiUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  if (!API_BASE) return path;
  return `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;
}

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem("accessToken");
  } catch {
    return null;
  }
}

function handleUnauthorized(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem("accessToken");
    window.dispatchEvent(new CustomEvent("auth:logout"));
  } catch {
    // ignore
  }
}

/**
 * Fetch with the signed-in user's bearer token.
 * Relative paths (e.g. "/api/chat") stay on the current origin.
 * On 401 the stored token is cleared and an auth:logout event is emitted.
 */
export async function authedFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = getAuthToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const res = await fetch(input, { ...init, headers });
  if (res.status === 401) handleUnauthorized();
  return res;
}
