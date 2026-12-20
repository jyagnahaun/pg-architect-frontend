import apiClient from '../types/apiClient';

const TOKEN_KEY = 'accessToken';

export function setAuthToken(token: string | null) {
  if (token) {
    try { localStorage.setItem(TOKEN_KEY, token); } catch (e) {}
    if (apiClient && apiClient.defaults) apiClient.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    try { window.dispatchEvent(new CustomEvent('auth:login')); } catch (e) {}
  } else {
    try { localStorage.removeItem(TOKEN_KEY); } catch (e) {}
    if (apiClient && apiClient.defaults) delete apiClient.defaults.headers.common['Authorization'];
    try { window.dispatchEvent(new CustomEvent('auth:logout')); } catch (e) {}
  }
}

export function getAuthToken(): string | null {
  try { return localStorage.getItem(TOKEN_KEY); } catch (e) { return null; }
}

function decodeTokenPayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=");
    return JSON.parse(atob(b64)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Returns true when the token is missing, malformed, or past its `exp` claim. */
export function isTokenExpired(token: string | null): boolean {
  if (!token) return true;
  const payload = decodeTokenPayload(token);
  if (!payload) return true;
  if (typeof payload.exp === "number" && payload.exp * 1000 <= Date.now()) return true;
  return false;
}

// Backwards-compatible aliases expected by other modules
export const setToken = setAuthToken;
export const getToken = getAuthToken;

export async function login(email: string, password: string) {
  try {
    const res = await apiClient.post('/auth/login', { email, password });
    const token = res.data?.data?.token ?? res.data?.token ?? res.data?.data?.accessToken ?? null;
    if (token) setAuthToken(token);
    return res.data;
  } catch (err: any) {
    const serverData = err?.response?.data;
    if (serverData && typeof serverData === 'object') return serverData;
    return { success: false, error: err?.message || 'Network error' };
  }
}

export async function register(payload: { email: string; password: string; first_name: string; last_name: string }) {
  try {
    const res = await apiClient.post('/auth/register', payload);
    const token = res.data?.data?.token ?? res.data?.token ?? res.data?.data?.accessToken ?? null;
    if (token) setAuthToken(token);
    return res.data;
  } catch (err: any) {
    const serverData = err?.response?.data;
    if (serverData && typeof serverData === 'object') return serverData;
    return { success: false, error: err?.message || 'Network error' };
  }
}

export async function me() {
  const res = await apiClient.get('/auth/me');
  return res.data?.data || null;
}

export async function logout() {
  try { await apiClient.post('/auth/logout'); } catch (e) {}
  setAuthToken(null);
}

export async function logoutAll() {
  try {
    const res = await apiClient.post('/auth/logout-all');
    setAuthToken(null);
    return res.data;
  } catch (err: any) {
    setAuthToken(null);
    return { success: false, error: err?.response?.data?.error || err?.message || 'Network error' };
  }
}

export async function listSessions() {
  try {
    const res = await apiClient.get('/users/sessions');
    return res.data?.data ?? [];
  } catch (e) {
    return [];
  }
}

export async function revokeSession(id: string) {
  try {
    const res = await apiClient.delete(`/users/sessions/${id}`);
    return res.data;
  } catch (err: any) {
    return { success: false, error: err?.response?.data?.error || err?.message || 'Network error' };
  }
}

export async function forgotPassword(email: string) {
  const res = await apiClient.post('/auth/forgot-password', { email });
  return res.data?.data || null;
}

export async function resetPassword(token: string, newPassword: string) {
  const res = await apiClient.post('/auth/reset-password', { token, newPassword });
  return res.data?.data || null;
}

export async function changePassword(oldPassword: string, newPassword: string) {
  try {
    const res = await apiClient.post('/users/reset-password', { oldPassword, newPassword });
    return res.data;
  } catch (err: any) {
    const serverData = err?.response?.data;
    if (serverData && typeof serverData === 'object') return serverData;
    return { success: false, error: err?.message || 'Network error' };
  }
}

export async function updateProfile(email: string, firstName: string, lastName: string) {
  try {
    const res = await apiClient.put('/users/update', { email, first_name: firstName, last_name: lastName });
    return res.data;
  } catch (err: any) {
    const serverData = err?.response?.data;
    if (serverData && typeof serverData === 'object') return serverData;
    return { success: false, error: err?.message || 'Network error' };
  }
}

// initialize client header if token exists
try {
  const t = getAuthToken();
  if (t && apiClient && apiClient.defaults) apiClient.defaults.headers.common['Authorization'] = `Bearer ${t}`;
} catch (e) {}

export default { setAuthToken, getAuthToken, isTokenExpired, login, register, me, logout, logoutAll, listSessions, revokeSession, forgotPassword, resetPassword, changePassword, updateProfile };
