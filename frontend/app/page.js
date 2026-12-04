"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { getDashboardPathForRole } from "@/services/api";
import OrbitLogo from "@/components/common/OrbitLogo";

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (user) {
      router.replace(getDashboardPathForRole(user.role));
    } else {
      router.replace("/login");
    }
  }, [user, loading, router]);

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 14,
        backgroundColor: "var(--bg-main)",
      }}
    >
      <OrbitLogo size={36} />
      <span style={{ fontSize: 13, color: "var(--text-muted)" }}>Loading workspace...</span>
    </div>
  );
}
