// src/routes/login.tsx
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Database, ArrowRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import authStore from "@/store/authStore";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — SchemaPilot" },
      { name: "description", content: "Sign in or create an account for SchemaPilot." },
    ],
  }),
  component: LoginPage,
});

type Mode = "login" | "register" | "forgot" | "reset";

function LoginPage() {
  const navigate = useNavigate();
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const token = new URLSearchParams(window.location.search).get("reset_token");
    if (token) {
      setResetToken(token);
      setMode("reset");
    }
  }, []);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setInfo(null);
    setPassword("");
    setConfirmPassword("");
    if (next === "register") {
      setFirstName("");
      setLastName("");
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (mode === "forgot") {
      if (!email) {
        setError("Enter your email address.");
        return;
      }
      setSubmitting(true);
      try {
        await authStore.forgotPassword(email);
        setInfo("If that email exists, a password reset link was sent.");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Request failed.");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === "reset") {
      if (!resetToken) {
        setError("Reset link is invalid. Request a new one.");
        return;
      }
      if (password.length < 8) {
        setError("Password must be at least 8 characters.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
      setSubmitting(true);
      try {
        await authStore.resetPassword(resetToken, password);
        setInfo("Password updated. Sign in with your new password.");
        setResetToken(null);
        setMode("login");
        setPassword("");
        setConfirmPassword("");
        if (typeof window !== "undefined") {
          window.history.replaceState(null, "", window.location.pathname);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Request failed.");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!email || !password) {
      setError("Enter your email and password.");
      return;
    }
    if (mode === "register" && (!firstName || !lastName)) {
      setError("Enter your first name and last name.");
      return;
    }
    if (mode === "register" && password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setSubmitting(true);
    try {
      if (mode === "login") {
        const { data, error } = await signIn(email, password);
        if (error) {
          setError(error.message);
          return;
        }
        if (data?.user) {
          sessionStorage.setItem("dba_user_email", data.user.email);
          sessionStorage.setItem("dba_user_id", data.user.id);
        }
        navigate({ to: "/connections" });
      } else {
        const { data, error } = await signUp(email, password, firstName, lastName);
        if (error) {
          setError(error.message);
          return;
        }
        if (data?.user) {
          sessionStorage.setItem("dba_user_email", data.user.email);
          sessionStorage.setItem("dba_user_id", data.user.id);
        }
        navigate({ to: "/connections" });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="bolt-stage min-h-screen flex flex-col items-center justify-center px-4 text-[#e6edf3]">
      {/* Brand */}
      <div className="flex items-center gap-2 mb-10">
        <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-[#3b82f6] to-[#1d4ed8] flex items-center justify-center shadow-[0_0_30px_rgba(59,130,246,0.5)]">
          <Database className="h-4 w-4 text-white" />
        </div>
        <div className="font-display text-lg font-semibold tracking-tight">
          Schema<span className="italic font-normal text-[#93c5fd]">Pilot</span>
        </div>
      </div>

      {/* Hero headline */}
      <h1 className="font-display text-center text-4xl sm:text-5xl font-semibold tracking-tight max-w-3xl">
        Ready for your next{" "}
        <span className="italic font-normal bg-gradient-to-r from-[#93c5fd] to-[#3b82f6] bg-clip-text text-transparent">
          schema
        </span>{" "}
        migration?
      </h1>
      <p className="mt-3 text-sm text-[#8b949e] text-center max-w-md">
        Analyze impact, detect drift, and plan migrations with confidence.
      </p>

      {/* Composer-style auth card */}
      <div className="bolt-composer mt-8 w-full max-w-md p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="font-display text-sm font-semibold">
            {mode === "login"
              ? "Sign in"
              : mode === "register"
                ? "Create account"
                : mode === "forgot"
                  ? "Reset password"
                  : "Choose a new password"}
          </div>
          {(mode === "login" || mode === "register") && (
            <div className="flex gap-0.5 rounded-full bg-white/5 border border-white/10 p-0.5 text-[11px]" suppressHydrationWarning>
              <button
                type="button"
                suppressHydrationWarning
                onClick={() => switchMode("login")}
                className={`px-3 py-1 rounded-full transition ${mode === "login" ? "bg-white/10 text-white" : "text-[#8b949e] hover:text-white"}`}
              >
                Sign in
              </button>
              <button
                type="button"
                suppressHydrationWarning
                onClick={() => switchMode("register")}
                className={`px-3 py-1 rounded-full transition ${mode === "register" ? "bg-white/10 text-white" : "text-[#8b949e] hover:text-white"}`}
              >
                Register
              </button>
            </div>
          )}
        </div>
 
        <form onSubmit={onSubmit} className="space-y-3" suppressHydrationWarning>
          {mode === "register" && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="firstName" className="text-[11px] uppercase tracking-wider text-[#8b949e]">
                  First Name
                </Label>
                <Input
                  id="firstName"
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="John"
                  className="bg-black/40 border-white/10 rounded-xl h-10 text-xs text-[#e6edf3]"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lastName" className="text-[11px] uppercase tracking-wider text-[#8b949e]">
                  Last Name
                </Label>
                <Input
                  id="lastName"
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Doe"
                  className="bg-black/40 border-white/10 rounded-xl h-10 text-xs text-[#e6edf3]"
                  required
                />
              </div>
            </div>
          )}

          {mode !== "reset" && (
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-[11px] uppercase tracking-wider text-[#8b949e]">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="bg-black/40 border-white/10 rounded-xl h-10 text-xs text-[#e6edf3]"
              />
            </div>
          )}
          {mode !== "forgot" && (
            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-[11px] uppercase tracking-wider text-[#8b949e]">
                {mode === "reset" ? "New password" : "Password"}
              </Label>
              <Input
                id="password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="bg-black/40 border-white/10 rounded-xl h-10"
              />
            </div>
          )}
          {mode === "reset" && (
            <div className="space-y-1.5">
              <Label htmlFor="confirmPassword" className="text-[11px] uppercase tracking-wider text-[#8b949e]">
                Confirm password
              </Label>
              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="bg-black/40 border-white/10 rounded-xl h-10"
              />
            </div>
          )}

          {error && <div className="text-xs text-red-400">{error}</div>}
          {info && <div className="text-xs text-emerald-400">{info}</div>}

          <div className="flex items-center justify-between pt-1">
            {mode === "login" ? (
              <button
                type="button"
                onClick={() => switchMode("forgot")}
                className="text-[11px] text-[#93c5fd] hover:text-white underline"
              >
                Forgot password?
              </button>
            ) : mode === "forgot" || mode === "reset" ? (
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="text-[11px] text-[#93c5fd] hover:text-white underline"
              >
                Back to sign in
              </button>
            ) : (
              <span className="text-[11px] text-[#8b949e]">Min. 8 characters</span>
            )}
            <button
              type="submit"
              disabled={submitting}
              suppressHydrationWarning
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#3b82f6] to-[#2563eb] px-4 py-1.5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(59,130,246,0.45)] hover:shadow-[0_0_32px_rgba(59,130,246,0.65)] transition disabled:opacity-60"
            >
              {submitting
                ? "Working…"
                : mode === "login"
                  ? "Sign in"
                  : mode === "register"
                    ? "Create"
                    : mode === "forgot"
                      ? "Send reset link"
                      : "Update password"}
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </form>
      </div>

      <p className="mt-6 text-[11px] text-[#8b949e]/70">
        Secure auth via your local PostgreSQL <code className="text-[#93c5fd]">public.users</code> table.
      </p>
    </div>
  );
}
