"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { getDashboardPathForRole } from "@/services/api";

export function useRequireAuth(allowedRoles = null) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (allowedRoles && !allowedRoles.includes(user.role)) {
      router.replace(getDashboardPathForRole(user.role));
    }
  }, [user, loading, allowedRoles, router]);

  return {
    user,
    loading,
    isAuthorized: Boolean(user && (!allowedRoles || allowedRoles.includes(user.role))),
  };
}
