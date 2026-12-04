"use client";

import { useEffect, useState } from "react";
import { KeyRound, Save, ShieldCheck, UserCircle2 } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import FormField from "@/components/common/FormField";
import { api, setStoredSession, getStoredToken } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (user?.name) {
      setName(user.name);
    }
  }, [user]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      showToast("Name must be at least 2 characters", "error");
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await api.auth.updateProfile({ name: name.trim() });
      setUser(updated);
      const token = getStoredToken();
      if (token) setStoredSession(token, updated);
      showToast("Profile updated successfully", "success");
    } catch (err) {
      showToast(err.message || "Failed to update profile", "error");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!currentPassword) {
      showToast("Enter your current password", "error");
      return;
    }
    if (newPassword.length < 8) {
      showToast("New password must be at least 8 characters", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("New passwords do not match", "error");
      return;
    }
    setSavingPassword(true);
    try {
      await api.auth.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showToast("Password changed successfully", "success");
    } catch (err) {
      showToast(err.message || "Failed to change password", "error");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <AppShell>
      <div className="page-header">
        <div>
          <h1 className="page-title">Profile & Security</h1>
          <p className="page-subtitle">Manage your ORBIT account details and update your password.</p>
        </div>
      </div>

      <div className="two-col-grid" style={{ alignItems: "start" }}>
        {/* Account Details */}
        <div className="orbit-card" style={{ padding: 22 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 18 }}>
            <UserCircle2 size={18} color="var(--accent-primary)" />
            <h2 className="section-title">Account Information</h2>
          </div>

          <form onSubmit={handleSaveProfile} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <FormField label="Full Name" required>
              <input
                type="text"
                className="form-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </FormField>

            <FormField label="Email Address">
              <input type="email" className="form-input" value={user?.email || ""} disabled />
            </FormField>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <FormField label="Workspace Role">
                <div className="orbit-surface" style={{ padding: "9px 12px", display: "flex", alignItems: "center", gap: 7, fontSize: 13 }}>
                  <ShieldCheck size={14} color="var(--accent-secondary)" />
                  <span>{user?.role?.replace("_", " ")}</span>
                </div>
              </FormField>

              <FormField label="Account Status">
                <div className="orbit-surface" style={{ padding: "9px 12px", fontSize: 13, color: "var(--success)" }}>
                  {user?.is_active ? "Active" : "Inactive"}
                </div>
              </FormField>
            </div>

            {user?.created_at && (
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                Member since {new Date(user.created_at).toLocaleDateString()}
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 6 }}>
              <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                <Save size={14} />
                {savingProfile ? "Saving..." : "Save Profile"}
              </button>
            </div>
          </form>
        </div>

        {/* Change Password */}
        <div className="orbit-card" style={{ padding: 22 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 18 }}>
            <KeyRound size={18} color="var(--accent-secondary)" />
            <h2 className="section-title">Change Password</h2>
          </div>

          <form onSubmit={handleChangePassword} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <FormField label="Current Password" required>
              <input
                type="password"
                className="form-input"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                required
              />
            </FormField>

            <FormField label="New Password" required>
              <input
                type="password"
                className="form-input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                required
              />
            </FormField>

            <FormField label="Confirm New Password" required>
              <input
                type="password"
                className="form-input"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                required
              />
            </FormField>

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 6 }}>
              <button type="submit" className="btn btn-secondary" disabled={savingPassword}>
                {savingPassword ? "Updating..." : "Update Password"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
