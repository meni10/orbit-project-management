"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import AuthBrandPanel from "@/components/auth/AuthBrandPanel";
import OrbitLogo from "@/components/common/OrbitLogo";
import FormField from "@/components/common/FormField";
import { useAuth } from "@/context/AuthContext";
import { getDashboardPathForRole } from "@/services/api";

const DEMO_ACCOUNTS = [
  { label: "Admin", email: "admin@orbit.app", pass: "Admin@123" },
  { label: "Project Manager", email: "manager@orbit.app", pass: "Manager@123" },
  { label: "Developer 1", email: "dev1@orbit.app", pass: "Developer@123" },
  { label: "Developer 2", email: "dev2@orbit.app", pass: "Developer@123" },
];

export default function LoginPage() {
  const { user, login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (user) {
      router.replace(getDashboardPathForRole(user.role));
    }
  }, [user, router]);

  const validate = () => {
    const errs = {};
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = "Please enter a valid email address.";
    }
    if (!password) {
      errs.password = "Password is required.";
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!validate()) return;
    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(err.message || "Unable to sign in. Please verify your credentials.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-split">
      <AuthBrandPanel />

      <div className="auth-form-panel">
        <div style={{ width: "100%", maxWidth: 410 }}>
          <div className="mobile-only" style={{ marginBottom: 24 }}>
            <OrbitLogo size={30} />
          </div>

          <div style={{ marginBottom: 24 }}>
            <h2 style={{ fontSize: 22, fontWeight: 700, letterSpacing: "-0.02em" }}>
              Sign in to ORBIT
            </h2>
            <p style={{ fontSize: 13.5, color: "var(--text-muted)", marginTop: 4 }}>
              Enter your workspace credentials to access your role dashboard.
            </p>
          </div>

          {error && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 12px",
                marginBottom: 16,
                borderRadius: "var(--radius-sm)",
                backgroundColor: "var(--danger-soft)",
                border: "1px solid rgba(251, 113, 133, 0.3)",
                color: "var(--danger)",
                fontSize: 13,
              }}
            >
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }} noValidate>
            <FormField label="Email Address" error={fieldErrors.email} required>
              <input
                type="email"
                className="form-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@orbit.app"
                autoComplete="email"
              />
            </FormField>

            <FormField label="Password" error={fieldErrors.password} required>
              <div style={{ position: "relative" }}>
                <input
                  type={showPassword ? "text" : "password"}
                  className="form-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  style={{ paddingRight: 38 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  style={{
                    position: "absolute",
                    right: 10,
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "transparent",
                    border: "none",
                    color: "var(--text-muted)",
                    cursor: "pointer",
                    display: "flex",
                    padding: 2,
                  }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </FormField>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
              style={{ width: "100%", padding: "10px 14px", marginTop: 4 }}
            >
              {submitting ? (
                <>
                  <Loader2 size={16} style={{ animation: "spin 1s linear infinite" }} />
                  Signing in...
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>

          <p style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 18, textAlign: "center" }}>
            Need a workspace account?{" "}
            <Link href="/register" style={{ color: "var(--accent-primary)", fontWeight: 500 }}>
              Create an account
            </Link>
          </p>

          {/* Quick Demo Access */}
          <div
            className="orbit-card"
            style={{
              marginTop: 24,
              padding: 14,
              backgroundColor: "var(--bg-card)",
            }}
          >
            <div style={{ fontSize: 11.5, fontWeight: 600, color: "var(--text-muted)", marginBottom: 8 }}>
              DEMO CREDENTIALS (CLICK TO FILL)
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {DEMO_ACCOUNTS.map((acct) => (
                <button
                  key={acct.email}
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ justifyContent: "flex-start", fontSize: 11.5 }}
                  onClick={() => {
                    setEmail(acct.email);
                    setPassword(acct.pass);
                    setError("");
                    setFieldErrors({});
                  }}
                >
                  {acct.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
