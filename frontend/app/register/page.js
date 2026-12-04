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

export default function RegisterPage() {
  const { user, register } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("DEVELOPER");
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
    if (name.trim().length < 2) {
      errs.name = "Full name must be at least 2 characters.";
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = "Please enter a valid email address.";
    }
    if (password.length < 8) {
      errs.password = "Password must be at least 8 characters long.";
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
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
      });
    } catch (err) {
      setError(err.message || "Registration failed.");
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
              Create your ORBIT account
            </h2>
            <p style={{ fontSize: 13.5, color: "var(--text-muted)", marginTop: 4 }}>
              Join your engineering team workspace.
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

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 15 }} noValidate>
            <FormField label="Full Name" error={fieldErrors.name} required>
              <input
                type="text"
                className="form-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Morgan"
              />
            </FormField>

            <FormField label="Work Email" error={fieldErrors.email} required>
              <input
                type="email"
                className="form-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex@orbit.app"
              />
            </FormField>

            <FormField label="Workspace Role" required>
              <select
                className="form-select"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                <option value="DEVELOPER">Developer</option>
                <option value="PROJECT_MANAGER">Project Manager</option>
              </select>
            </FormField>

            <FormField label="Password" error={fieldErrors.password} required>
              <div style={{ position: "relative" }}>
                <input
                  type={showPassword ? "text" : "password"}
                  className="form-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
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
                  <Loader2 size={16} />
                  Creating account...
                </>
              ) : (
                <>
                  Create account
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>

          <p style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 18, textAlign: "center" }}>
            Already have an account?{" "}
            <Link href="/login" style={{ color: "var(--accent-primary)", fontWeight: 500 }}>
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
