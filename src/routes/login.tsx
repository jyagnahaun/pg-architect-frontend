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
      { name: "description", content: "Sign in to DB Architect AI." },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email || !password) {
      setError("Enter your email and password.");
      return;
    }
    setSubmitting(true);
    try {
      // No auth wired yet — proceed into the app.
      sessionStorage.setItem("dba_user_email", email);
      navigate({ to: "/connections" });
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
          <h1 className="text-lg font-semibold">Sign in</h1>
          <p className="text-xs text-[#8b949e] mt-1">
            Use your email and password to continue.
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
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="bg-[#0a0c10] border-white/10"
              />
            </div>

            {error && (
              <div className="text-xs text-red-400">{error}</div>
            )}

            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? "Signing in…" : "Sign in"}
            </Button>
          </form>
        </div>

        <p className="mt-4 text-center text-[11px] text-[#8b949e]">
          Auth backend not wired yet — any credentials let you in.
        </p>
      </div>
    </div>
  );
}
