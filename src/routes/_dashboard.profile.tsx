import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { User, Lock, Mail, Shield, CheckCircle, AlertCircle, Edit2, Save, X, Sun, Moon, Sparkles, Monitor, Check } from "lucide-react";
import { toast } from "sonner";
import authStore from "@/store/authStore";
import { useAiSettingsStore, OPENROUTER_MODELS } from "@/stores/ai-settings.store";

export const Route = createFileRoute("/_dashboard/profile")({
  head: () => ({ meta: [{ title: "Settings — SchemaPilot" }] }),
  component: ProfilePage,
});

function ProfilePage() {
  const { profile, changePassword, updateProfile } = useAuth();
  
  // Tab navigation state
  const [activeTab, setActiveTab] = useState<"profile" | "theme" | "security" | "ai">("profile");
  const { model: aiModel, setModel: setAiModel } = useAiSettingsStore();
  const [sessions, setSessions] = useState<any[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  
  // Profile edit states
  const [isEditing, setIsEditing] = useState(false);
  const [editEmail, setEditEmail] = useState(profile?.email || "");
  const [editFirstName, setEditFirstName] = useState(profile?.first_name || "");
  const [editLastName, setEditLastName] = useState(profile?.last_name || "");
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState("");

  // Theme Mode (light / dark) state
  const [isDarkMode, setIsDarkMode] = useState(() => {
    if (typeof window !== "undefined") {
      return document.documentElement.classList.contains("dark");
    }
    return true;
  });

  // Password change form states
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [resetLoading, setResetLoading] = useState(false);

  useEffect(() => {
    if (profile) {
      setEditEmail(profile.email || "");
      setEditFirstName(profile.first_name || "");
      setEditLastName(profile.last_name || "");
    }
  }, [profile]);

  const loadSessions = async () => {
    setSessionsLoading(true);
    try {
      setSessions(await authStore.listSessions());
    } finally {
      setSessionsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "security") void loadSessions();
  }, [activeTab]);

  const handleRevokeSession = async (id: string) => {
    const result = await authStore.revokeSession(id);
    if (result?.success) {
      toast.success("Session revoked");
      void loadSessions();
    } else {
      toast.error(result?.error || "Could not revoke session");
    }
  };

  const selectThemeScheme = (scheme: "light" | "dark") => {
    if (typeof window !== "undefined") {
      if (scheme === "dark") {
        document.documentElement.classList.add("dark");
        localStorage.setItem("app_scheme", "dark");
        setIsDarkMode(true);
      } else {
        document.documentElement.classList.remove("dark");
        localStorage.setItem("app_scheme", "light");
        setIsDarkMode(false);
      }
      toast.success(`Theme mode updated to ${scheme} mode`);
    }
  };

  const handleEditSave = async () => {
    setEditError("");
    if (!editEmail || !editFirstName || !editLastName) {
      setEditError("First name, last name, and email are required.");
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(editEmail)) {
      setEditError("Invalid email format.");
      return;
    }

    setEditLoading(true);
    try {
      const result = await updateProfile(editEmail, editFirstName, editLastName);
      if (result && result.success) {
        toast.success("Account details updated successfully!");
        setIsEditing(false);
      } else {
        const error = result?.error || "Failed to update profile details.";
        setEditError(error);
        toast.error(error);
      }
    } catch (err: any) {
      const error = err?.message || "An error occurred while updating profile.";
      setEditError(error);
      toast.error(error);
    } finally {
      setEditLoading(false);
    }
  };

  const handleEditCancel = () => {
    setEditEmail(profile?.email || "");
    setEditFirstName(profile?.first_name || "");
    setEditLastName(profile?.last_name || "");
    setEditError("");
    setIsEditing(false);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!oldPassword || !newPassword || !confirmPassword) {
      setErrorMsg("All password fields are required.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("New passwords do not match.");
      return;
    }
    if (newPassword.length < 8) {
      setErrorMsg("New password must be at least 8 characters.");
      return;
    }

    setResetLoading(true);
    try {
      const result = await changePassword(oldPassword, newPassword);
      if (result && result.success) {
        setSuccessMsg("Password changed successfully!");
        toast.success("Password changed successfully!");
        setOldPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        const error = result?.error || "Failed to reset password.";
        setErrorMsg(error);
        toast.error(error);
      }
    } catch (err: any) {
      const error = err?.message || "An error occurred while resetting password.";
      setErrorMsg(error);
      toast.error(error);
    } finally {
      setResetLoading(false);
    }
  };

  const tabs = [
    { id: "profile" as const, label: "Profile Details", icon: User, desc: "Manage personal details" },
    { id: "theme" as const, label: "Theme Selection", icon: Sun, desc: "Light & dark mode preferences" },
    { id: "security" as const, label: "Security", icon: Lock, desc: "Password and active sessions" },
    { id: "ai" as const, label: "AI Model", icon: Sparkles, desc: "Choose the AI model" }
  ];

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="pb-4 border-b border-border/60">
        <h1 className="text-xl font-semibold text-foreground font-display">Settings</h1>
        <p className="text-xs text-muted-foreground mt-1">Manage your account credentials, workspace preferences, and application themes.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
        {/* Left Side: Navigation Sidebar Menu */}
        <div className="md:col-span-1 flex flex-col gap-1.5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-start gap-3 p-3 rounded-xl transition text-left cursor-pointer border ${
                  isActive
                    ? "bg-primary/5 border-primary/20 text-foreground shadow-sm font-medium"
                    : "border-transparent hover:bg-hover hover:text-foreground text-muted-foreground"
                }`}
              >
                <Icon className={`h-4.5 w-4.5 mt-0.5 shrink-0 transition-colors ${isActive ? "text-primary" : "text-muted-foreground"}`} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold">{tab.label}</div>
                  <div className="text-[9px] opacity-75 mt-0.5 truncate">{tab.desc}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Side: Dynamic Content Panel */}
        <div className="md:col-span-3">
          {activeTab === "profile" && (
            <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-6 animate-in fade-in duration-200">
              <div className="flex items-center justify-between pb-4 border-b border-border">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                    <User className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Profile Details</h3>
                    <p className="text-[10px] text-muted-foreground">Manage your personal information and contact details.</p>
                  </div>
                </div>
                {!isEditing ? (
                  <button
                    onClick={() => setIsEditing(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-background hover:bg-hover text-xs text-foreground font-medium transition cursor-pointer"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    Edit Profile
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleEditSave}
                      disabled={editLoading}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-white hover:bg-primary-hover text-xs font-medium transition disabled:opacity-50 cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save
                    </button>
                    <button
                      onClick={handleEditCancel}
                      disabled={editLoading}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-background hover:bg-hover text-xs text-muted-foreground hover:text-foreground font-medium transition disabled:opacity-50 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
                {/* Profile Summary Badge */}
                <div className="flex flex-col items-center justify-center text-center p-5 border border-border/50 bg-background/30 rounded-xl space-y-3">
                  <div className="h-20 w-20 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-2xl font-bold text-primary shadow-sm animate-in zoom-in-75 duration-300">
                    {profile?.first_name?.slice(0, 1).toUpperCase()}{profile?.last_name?.slice(0, 1).toUpperCase() || "DV"}
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">{profile?.full_name || "Developer"}</h3>
                    <span className="inline-block text-[10px] font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-full border border-primary/20 mt-1.5 capitalize">
                      {profile?.role || "admin"}
                    </span>
                  </div>
                  
                  <div className="w-full pt-4 border-t border-border/40 flex flex-col items-center">
                    <div className="text-[10px] text-muted-foreground flex items-center gap-1">
                      <Shield className="h-3.5 w-3.5 text-emerald-500" />
                      <span>Status: <span className="text-emerald-500 font-semibold">Active</span></span>
                    </div>
                  </div>
                </div>

                {/* Form Fields */}
                <div className="md:col-span-2 space-y-4">
                  {/* First Name */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4 items-center">
                    <label className="text-xs text-muted-foreground font-medium flex items-center gap-2">
                      <User className="h-4 w-4 shrink-0 text-muted-foreground" />
                      First Name
                    </label>
                    <div className="sm:col-span-2">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editFirstName}
                          onChange={(e) => setEditFirstName(e.target.value)}
                          disabled={editLoading}
                          className="w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-xs text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition"
                        />
                      ) : (
                        <div className="w-full bg-background/30 border border-border/40 px-3.5 py-2.5 rounded-lg text-xs text-foreground font-medium min-h-[38px] flex items-center">
                          {profile?.first_name}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Last Name */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4 items-center">
                    <label className="text-xs text-muted-foreground font-medium flex items-center gap-2">
                      <User className="h-4 w-4 shrink-0 text-muted-foreground" />
                      Last Name
                    </label>
                    <div className="sm:col-span-2">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editLastName}
                          onChange={(e) => setEditLastName(e.target.value)}
                          disabled={editLoading}
                          className="w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-xs text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition"
                        />
                      ) : (
                        <div className="w-full bg-background/30 border border-border/40 px-3.5 py-2.5 rounded-lg text-xs text-foreground font-medium min-h-[38px] flex items-center">
                          {profile?.last_name}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Email Address */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4 items-center">
                    <label className="text-xs text-muted-foreground font-medium flex items-center gap-2">
                      <Mail className="h-4 w-4 shrink-0 text-muted-foreground" />
                      Email Address
                    </label>
                    <div className="sm:col-span-2">
                      {isEditing ? (
                        <input
                          type="email"
                          value={editEmail}
                          onChange={(e) => setEditEmail(e.target.value)}
                          disabled={editLoading}
                          className="w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-xs text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition"
                        />
                      ) : (
                        <div className="w-full bg-background/30 border border-border/40 px-3.5 py-2.5 rounded-lg text-xs text-foreground font-medium min-h-[38px] flex items-center truncate">
                          {profile?.email}
                        </div>
                      )}
                    </div>
                  </div>

                  {editError && (
                    <div className="text-[10px] text-destructive bg-destructive/10 border border-destructive/20 px-3 py-2 rounded-lg animate-in fade-in duration-100 flex items-center gap-1.5">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>{editError}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === "theme" && (
            <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-6 animate-in fade-in duration-200">
              <div className="flex items-center gap-2.5 pb-4 border-b border-border">
                <div className="h-8 w-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                  <Sun className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Theme Mode</h3>
                  <p className="text-[10px] text-muted-foreground">Toggle between light and dark interface styles.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => selectThemeScheme("light")}
                  className={`flex items-center gap-3.5 rounded-xl border p-4 transition text-left cursor-pointer ${
                    !isDarkMode
                      ? "border-primary/40 bg-primary/10 text-foreground shadow-md font-medium"
                      : "border-border bg-background hover:border-border-strong text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Sun className="h-5 w-5 text-amber-500 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold">Light Mode</div>
                    <div className="text-[9px] opacity-75 mt-0.5">Clean & warm cream aesthetic</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => selectThemeScheme("dark")}
                  className={`flex items-center gap-3.5 rounded-xl border p-4 transition text-left cursor-pointer ${
                    isDarkMode
                      ? "border-primary/40 bg-primary/10 text-foreground shadow-md font-medium"
                      : "border-border bg-background hover:border-border-strong text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Moon className="h-5 w-5 text-indigo-400 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold">Dark Mode</div>
                    <div className="text-[9px] opacity-75 mt-0.5">Sleek & developer dark theme</div>
                  </div>
                </button>
              </div>
            </div>
          )}

          {activeTab === "security" && (
            <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-6 animate-in fade-in duration-200">
              <div className="flex items-center gap-2.5 pb-4 border-b border-border">
                <div className="h-8 w-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                  <Lock className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Change Password</h3>
                  <p className="text-[10px] text-muted-foreground">Update your account password safely.</p>
                </div>
              </div>

              <form onSubmit={handleResetPassword} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4 items-center">
                  <label className="text-xs text-muted-foreground font-medium">Current Password</label>
                  <input
                    type="password"
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    className="sm:col-span-2 w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition"
                    placeholder="Enter current password"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4 items-center">
                  <label className="text-xs text-muted-foreground font-medium">New Password</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="sm:col-span-2 w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition"
                    placeholder="Enter new password (min. 8 chars)"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4 items-center">
                  <label className="text-xs text-muted-foreground font-medium">Confirm New Password</label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="sm:col-span-2 w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition"
                    placeholder="Confirm new password"
                    required
                  />
                </div>

                {errorMsg && (
                  <div className="flex items-center gap-2 text-xs text-destructive bg-destructive/10 border border-destructive/20 px-4 py-3 rounded-lg animate-in fade-in duration-150">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {successMsg && (
                  <div className="flex items-center gap-2 text-xs text-[#22c55e] bg-[#22c55e]/10 border border-[#22c55e]/20 px-4 py-3 rounded-lg animate-in fade-in duration-150">
                    <CheckCircle className="h-4 w-4 shrink-0" />
                    <span>{successMsg}</span>
                  </div>
                )}

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="rounded-lg bg-primary hover:bg-primary-hover disabled:opacity-50 text-white px-5 py-2.5 text-xs font-semibold shadow-md transition-all duration-150 cursor-pointer"
                  >
                    {resetLoading ? "Updating Password..." : "Update Password"}
                  </button>
                </div>
              </form>

              <div className="pt-4 border-t border-border space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-semibold text-foreground flex items-center gap-2">
                      <Monitor className="h-3.5 w-3.5" /> Active sessions
                    </h4>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      Sign out other devices that you no longer use.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm("Sign out of every session, including this one?")) {
                        void authStore.logoutAll();
                      }
                    }}
                    className="text-[11px] text-destructive hover:underline"
                  >
                    Sign out everywhere
                  </button>
                </div>
                {sessionsLoading && <div className="text-[11px] text-muted-foreground">Loading sessions…</div>}
                {!sessionsLoading && sessions.length === 0 && (
                  <div className="text-[11px] text-muted-foreground">No active sessions.</div>
                )}
                <div className="space-y-2">
                  {sessions.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-background/30 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] text-foreground font-medium truncate">
                          {s.userAgent || "Unknown device"}
                        </div>
                        <div className="text-[10px] text-muted-foreground truncate">
                          {s.ipAddress || "unknown IP"} · expires {s.expiresAt ? new Date(s.expiresAt).toLocaleDateString() : "—"}
                        </div>
                      </div>
                      {s.current ? (
                        <span className="text-[10px] font-medium text-emerald-500 border border-emerald-500/30 bg-emerald-500/10 rounded-full px-2 py-0.5 shrink-0">
                          This device
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleRevokeSession(s.id)}
                          className="text-[10px] text-destructive hover:underline shrink-0"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === "ai" && (
            <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-6 animate-in fade-in duration-200">
              <div className="flex items-center gap-2.5 pb-4 border-b border-border">
                <div className="h-8 w-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                  <Sparkles className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">AI Model</h3>
                  <p className="text-[10px] text-muted-foreground">
                    Pick the model that SchemaPilot uses for chat and generation.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {OPENROUTER_MODELS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setAiModel(m.id);
                      toast.success(`Model set to ${m.label}`);
                    }}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-left text-xs transition cursor-pointer ${
                      aiModel === m.id
                        ? "border-primary/40 bg-primary/10 text-foreground"
                        : "border-border bg-background hover:bg-hover text-muted-foreground"
                    }`}
                  >
                    <span>{m.label}</span>
                    {aiModel === m.id && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
