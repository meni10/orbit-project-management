"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  api,
  clearStoredSession,
  getDashboardPathForRole,
  getStoredToken,
  getStoredUser,
  setStoredSession,
} from "@/services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return null;
    }

    try {
      const freshUser = await api.auth.me();
      setStoredSession(token, freshUser);
      setUser(freshUser);
      return freshUser;
    } catch {
      clearStoredSession();
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const cached = getStoredUser();
    if (cached) {
      setUser(cached);
    }
    refreshUser();
  }, [refreshUser]);

  const login = async (email, password) => {
    const data = await api.auth.login({ email, password });
    setStoredSession(data.access_token, data.user);
    setUser(data.user);
    router.push(getDashboardPathForRole(data.user.role));
    return data.user;
  };

  const register = async (payload) => {
    const data = await api.auth.register(payload);
    setStoredSession(data.access_token, data.user);
    setUser(data.user);
    router.push(getDashboardPathForRole(data.user.role));
    return data.user;
  };

  const logout = async () => {
    try {
      if (getStoredToken()) {
        await api.auth.logout();
      }
    } catch {
      // Stateless token logout fallback
    } finally {
      clearStoredSession();
      setUser(null);
      router.push("/login");
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        refreshUser,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
