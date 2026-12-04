"use client";

import { useState } from "react";
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import LoadingSkeleton from "@/components/common/LoadingSkeleton";

export default function AppShell({ children, allowedRoles = null }) {
  const { loading, isAuthorized } = useRequireAuth(allowedRoles);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  if (loading || !isAuthorized) {
    return (
      <div style={{ minHeight: "100vh", padding: 32, backgroundColor: "var(--bg-main)" }}>
        <LoadingSkeleton variant="dashboard" />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className={`main-wrapper ${collapsed ? "sidebar-collapsed" : ""}`}>
        <Header onOpenMobile={() => setMobileOpen(true)} />
        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
