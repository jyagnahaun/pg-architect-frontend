import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { User, Lock, Mail, Shield, CheckCircle, AlertCircle, Edit2, Save, X } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_dashboard/profile")({
  head: () => ({ meta: [{ title: "My Profile — SchemaPilot" }] }),
  component: ProfilePage,
});

function ProfilePage() {
  const { profile, changePassword, updateProfile } = useAuth();
  
  // Profile edit states
  const [isEditing, setIsEditing] = useState(false);
  const [editEmail, setEditEmail] = useState(profile?.email || "");
  const [editFirstName, setEditFirstName] = useState(profile?.first_name || "");
  const [editLastName, setEditLastName] = useState(profile?.last_name || "");
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState("");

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
    if (newPassword.length < 6) {
      setErrorMsg("New password must be at least 6 characters.");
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

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-xl font-semibold text-[#e6edf3]">My Profile</h1>
        <p className="text-xs text-[#8b949e] mt-1">Manage your account details and security settings.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Side: Profile Details Card */}
        <div className="md:col-span-1 space-y-6">
          <div className="rounded-xl border border-white/10 bg-[#161b22] p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/5">
              <span className="text-xs font-semibold text-[#8b949e]">Profile Card</span>
              {!isEditing ? (
                <button
                  onClick={() => setIsEditing(true)}
                  className="flex items-center gap-1 text-[10px] text-blue-400 hover:text-blue-300 font-medium transition"
                >
                  <Edit2 className="h-3 w-3" />
                  Edit
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleEditSave}
                    disabled={editLoading}
                    className="flex items-center gap-1 text-[10px] text-emerald-400 hover:text-emerald-300 font-medium transition disabled:opacity-50"
                  >
                    <Save className="h-3 w-3" />
                    Save
                  </button>
                  <button
                    onClick={handleEditCancel}
                    disabled={editLoading}
                    className="flex items-center gap-1 text-[10px] text-red-400 hover:text-red-300 font-medium transition disabled:opacity-50"
                  >
                    <X className="h-3 w-3" />
                    Cancel
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-col items-center text-center space-y-3 pb-3 border-b border-white/5">
              <div className="h-16 w-16 rounded-full bg-blue-500/10 border-2 border-blue-500/20 flex items-center justify-center text-xl font-bold text-blue-400">
                {profile?.first_name?.slice(0, 1).toUpperCase()}{profile?.last_name?.slice(0, 1).toUpperCase() || "DV"}
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#e6edf3]">{profile?.full_name || "Developer"}</h3>
                <span className="inline-block text-[10px] font-medium text-[#58a6ff] bg-[#58a6ff]/10 px-2 py-0.5 rounded-full border border-[#58a6ff]/20 mt-1 capitalize">
                  {profile?.role || "admin"}
                </span>
              </div>
            </div>

            <div className="space-y-3.5 pt-1">
              {/* First Name */}
              <div className="flex flex-col gap-1.5 text-xs">
                <div className="flex items-center gap-2.5 text-[#8b949e]">
                  <User className="h-4 w-4 text-[#8b949e] shrink-0" />
                  <span className="text-[10px] text-[#6e7681]">First Name</span>
                </div>
                {isEditing ? (
                  <input
                    type="text"
                    value={editFirstName}
                    onChange={(e) => setEditFirstName(e.target.value)}
                    disabled={editLoading}
                    className="w-full rounded-lg border border-white/10 bg-[#0d1117] px-3 py-2 text-xs text-[#e6edf3] focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 transition"
                  />
                ) : (
                  <div className="text-[#e6edf3] truncate font-medium pl-[26px]">{profile?.first_name}</div>
                )}
              </div>

              {/* Last Name */}
              <div className="flex flex-col gap-1.5 text-xs">
                <div className="flex items-center gap-2.5 text-[#8b949e]">
                  <User className="h-4 w-4 text-[#8b949e] shrink-0" />
                  <span className="text-[10px] text-[#6e7681]">Last Name</span>
                </div>
                {isEditing ? (
                  <input
                    type="text"
                    value={editLastName}
                    onChange={(e) => setEditLastName(e.target.value)}
                    disabled={editLoading}
                    className="w-full rounded-lg border border-white/10 bg-[#0d1117] px-3 py-2 text-xs text-[#e6edf3] focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 transition"
                  />
                ) : (
                  <div className="text-[#e6edf3] truncate font-medium pl-[26px]">{profile?.last_name}</div>
                )}
              </div>

              {/* Email Address */}
              <div className="flex flex-col gap-1.5 text-xs">
                <div className="flex items-center gap-2.5 text-[#8b949e]">
                  <Mail className="h-4 w-4 text-[#8b949e] shrink-0" />
                  <span className="text-[10px] text-[#6e7681]">Email Address</span>
                </div>
                {isEditing ? (
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    disabled={editLoading}
                    className="w-full rounded-lg border border-white/10 bg-[#0d1117] px-3 py-2 text-xs text-[#e6edf3] focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 transition"
                  />
                ) : (
                  <div className="text-[#e6edf3] truncate font-medium pl-[26px]">{profile?.email}</div>
                )}
              </div>

              {editError && (
                <div className="text-[10px] text-[#ff7b72] bg-[#ff7b72]/10 border border-[#ff7b72]/20 px-2 py-1.5 rounded-lg animate-in fade-in duration-100">
                  {editError}
                </div>
              )}

              <div className="flex items-center gap-2.5 text-xs text-[#8b949e] pt-1">
                <Shield className="h-4 w-4 text-[#8b949e] shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] text-[#6e7681]">Account Status</div>
                  <div className="text-[#56d364] flex items-center gap-1 font-medium mt-0.5">
                    <CheckCircle className="h-3 w-3" />
                    Active
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Security / Password Change Card */}
        <div className="md:col-span-2">
          <div className="rounded-xl border border-white/10 bg-[#161b22] p-6 shadow-sm space-y-6">
            <div className="flex items-center gap-2.5 pb-4 border-b border-white/5">
              <div className="h-8 w-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                <Lock className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#e6edf3]">Change Password</h3>
                <p className="text-[10px] text-[#8b949e]">Update your account password safely.</p>
              </div>
            </div>

            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4 items-center">
                <label className="text-xs text-[#8b949e] font-medium">Current Password</label>
                <input
                  type="password"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  className="sm:col-span-2 w-full rounded-lg border border-white/10 bg-[#0d1117] px-3.5 py-2.5 text-xs text-[#e6edf3] placeholder:text-[#484f58] focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 transition"
                  placeholder="Enter current password"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4 items-center">
                <label className="text-xs text-[#8b949e] font-medium">New Password</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="sm:col-span-2 w-full rounded-lg border border-white/10 bg-[#0d1117] px-3.5 py-2.5 text-xs text-[#e6edf3] placeholder:text-[#484f58] focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 transition"
                  placeholder="Enter new password (min. 6 chars)"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4 items-center">
                <label className="text-xs text-[#8b949e] font-medium">Confirm New Password</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="sm:col-span-2 w-full rounded-lg border border-white/10 bg-[#0d1117] px-3.5 py-2.5 text-xs text-[#e6edf3] placeholder:text-[#484f58] focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 transition"
                  placeholder="Confirm new password"
                  required
                />
              </div>

              {errorMsg && (
                <div className="flex items-center gap-2 text-xs text-[#ff7b72] bg-[#ff7b72]/10 border border-[#ff7b72]/20 px-4 py-3 rounded-lg animate-in fade-in duration-150">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="flex items-center gap-2 text-xs text-[#56d364] bg-[#56d364]/10 border border-[#56d364]/20 px-4 py-3 rounded-lg animate-in fade-in duration-150">
                  <CheckCircle className="h-4 w-4 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={resetLoading}
                  className="rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white px-5 py-2.5 text-xs font-semibold shadow-md transition-all duration-150"
                >
                  {resetLoading ? "Updating Password..." : "Update Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
