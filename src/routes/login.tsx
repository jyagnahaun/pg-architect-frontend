// src/routes/login.tsx
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Database } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — DB Architect AI" },
      { name: "description", content: "Sign in or create an account for DB Architect AI." },
    ],
  }),
  component: LoginPage,
});

type Mode = "login" | "register";

interface AuthResponse {
  success: boolean;
  error?: string;
  data?: { id: string; email: string };
}

function LoginPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!email || !password) {
      setError("Enter your email and password.");
      return;
    }
    if (mode === "register" && password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const body: AuthResponse = await res.json().catch(() => ({ success: false }));
      if (!res.ok || !body.success) {
        setError(body.error ?? `${mode === "login" ? "Login" : "Registration"} failed.`);
        return;
      }
      if (mode === "register") {
        setInfo("Account created. You can sign in now.");
        setMode("login");
        setPassword("");
        return;
      }
      if (body.data) {
        sessionStorage.setItem("dba_user_email", body.data.email);
        sessionStorage.setItem("dba_user_id", body.data.id);
      }
      navigate({ to: "/connections" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0a0c10] text-[#e6edf3] px-4">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-2 mb-8 justify-center">
          <div className="h-9 w-9 rounded-md bg-gradient-to-br from-[#3b82f6] to-[#2563eb] flex items-center justify-center">
            <Database className="h-4 w-4 text-white" />
          </div>
          <div>
            <div className="text-sm font-semibold">DB Architect</div>
            <div className="text-[11px] text-[#8b949e]">PostgreSQL AI</div>
          </div>
        </div>

        <div className="rounded-lg border border-white/8 bg-[#0d1117] p-6">
          <div className="flex items-center justify-between">
            <h1 className="text-lg font-semibold">
              {mode === "login" ? "Sign in" : "Create account"}
            </h1>
            <div className="flex gap-1 rounded-md bg-[#0a0c10] border border-white/10 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                  setInfo(null);
                }}
                className={`px-2.5 py-1 rounded ${mode === "login" ? "bg-white/10" : "text-[#8b949e]"}`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError(null);
                  setInfo(null);
                }}
                className={`px-2.5 py-1 rounded ${mode === "register" ? "bg-white/10" : "text-[#8b949e]"}`}
              >
                Register
              </button>
            </div>
          </div>
          <p className="text-xs text-[#8b949e] mt-1">
            {mode === "login"
              ? "Use your email and password to continue."
              : "Create an account with email and a password (min. 8 characters)."}
          </p>

          <form onSubmit={onSubmit} className="mt-5 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs text-[#8b949e]">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="bg-[#0a0c10] border-white/10"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-xs text-[#8b949e]">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="bg-[#0a0c10] border-white/10"
              />
            </div>

            {error && <div className="text-xs text-red-400">{error}</div>}
            {info && <div className="text-xs text-emerald-400">{info}</div>}

            <Button type="submit" disabled={submitting} className="w-full">
              {submitting
                ? mode === "login" ? "Signing in…" : "Creating account…"
                : mode === "login" ? "Sign in" : "Create account"}
            </Button>
          </form>
        </div>

        <p className="mt-4 text-center text-[11px] text-[#8b949e]">
          Auth uses your local PostgreSQL <code>public.users</code> table via{" "}
          <code>AUTH_DATABASE_URL</code>.
        </p>
      </div>
    </div>
  );
}
