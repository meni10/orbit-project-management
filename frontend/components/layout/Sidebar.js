"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  UserCircle2,
  Users,
  X,
} from "lucide-react";
import OrbitLogo from "@/components/common/OrbitLogo";
import { useAuth } from "@/context/AuthContext";
import { getDashboardPathForRole } from "@/services/api";

export default function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  if (!user) return null;

  const dashboardHref = getDashboardPathForRole(user.role);

  const navItems = [
    { label: "Dashboard", href: dashboardHref, icon: LayoutDashboard },
    { label: "Projects", href: "/projects", icon: FolderKanban },
    { label: "Tasks", href: "/tasks", icon: CheckSquare },
    ...(user.role === "ADMIN" ? [{ label: "Users", href: "/users", icon: Users }] : []),
    { label: "Profile", href: "/profile", icon: UserCircle2 },
  ];

  return (
    <>
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.6)",
            zIndex: 35,
          }}
        />
      )}
      <aside className={`sidebar ${collapsed ? "collapsed" : ""} ${mobileOpen ? "mobile-open" : ""}`}>
        <div
          style={{
            height: "var(--topbar-height)",
            display: "flex",
            alignItems: "center",
            justifyContent: collapsed ? "center" : "space-between",
            padding: collapsed ? "0 12px" : "0 18px",
            borderBottom: "1px solid var(--border)",
          }}
        >
          <Link href={dashboardHref} onClick={onCloseMobile}>
            <OrbitLogo size={28} compact={collapsed} />
          </Link>

          <button
            type="button"
            onClick={onToggleCollapse}
            className="btn-ghost"
            style={{
              border: "1px solid var(--border)",
              borderRadius: 6,
              padding: 4,
              cursor: "pointer",
              display: mobileOpen ? "none" : "inline-flex",
            }}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>

          {mobileOpen && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="btn-ghost mobile-only"
              style={{ border: "none", padding: 4, cursor: "pointer" }}
              aria-label="Close navigation"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <nav style={{ flex: 1, padding: "14px 10px", display: "flex", flexDirection: "column", gap: 4 }}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || (item.href !== dashboardHref && pathname.startsWith(item.href + "/"));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onCloseMobile}
                title={collapsed ? item.label : undefined}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: collapsed ? "center" : "flex-start",
                  gap: 11,
                  padding: collapsed ? "10px 8px" : "9px 12px",
                  borderRadius: "var(--radius-sm)",
                  fontSize: 13.5,
                  fontWeight: active ? 600 : 500,
                  color: active ? "var(--text-main)" : "var(--text-muted)",
                  backgroundColor: active ? "var(--accent-primary-soft)" : "transparent",
                  border: active ? "1px solid rgba(139, 92, 246, 0.25)" : "1px solid transparent",
                  transition: "all 0.15s ease",
                }}
              >
                <Icon size={17} color={active ? "var(--accent-primary)" : "currentColor"} />
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div style={{ padding: 12, borderTop: "1px solid var(--border)" }}>
          {!collapsed && (
            <div
              style={{
                padding: "10px 10px",
                marginBottom: 8,
                borderRadius: "var(--radius-sm)",
                backgroundColor: "var(--bg-card)",
                border: "1px solid var(--border)",
              }}
            >
              <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-main)" }}>{user.name}</div>
              <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 1 }}>
                {user.role.replace("_", " ")}
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={logout}
            className="btn btn-ghost"
            style={{
              width: "100%",
              justifyContent: collapsed ? "center" : "flex-start",
              color: "var(--danger)",
              padding: "9px 12px",
            }}
            title="Sign out"
          >
            <LogOut size={16} />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
