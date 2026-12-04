"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, ChevronDown, ChevronRight, LogOut, Menu, Search, UserCircle2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { api, getDashboardPathForRole } from "@/services/api";

const SEGMENT_LABELS = {
  admin: "Admin Dashboard",
  manager: "Manager Dashboard",
  developer: "Developer Dashboard",
  projects: "Projects",
  tasks: "Tasks",
  users: "Users",
  profile: "Profile",
};

export default function Header({ onOpenMobile }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [activities, setActivities] = useState([]);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const loadNotifications = async () => {
    if (!notifOpen) {
      try {
        const list = await api.activities.me(6);
        setActivities(list);
      } catch {
        setActivities([]);
      }
    }
    setNotifOpen((prev) => !prev);
    setProfileOpen(false);
  };

  const handleGlobalSearch = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    router.push(`/tasks?search=${encodeURIComponent(q)}`);
  };

  const segments = pathname.split("/").filter(Boolean);
  const homeHref = user ? getDashboardPathForRole(user.role) : "/";

  return (
    <header className="topbar">
      <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
        <button
          type="button"
          onClick={onOpenMobile}
          className="btn-ghost mobile-only"
          style={{ border: "1px solid var(--border)", borderRadius: 6, padding: 6, cursor: "pointer" }}
          aria-label="Open navigation menu"
        >
          <Menu size={18} />
        </button>

        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="topbar-breadcrumb"
          style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, minWidth: 0, overflow: "hidden" }}
        >
          <Link href={homeHref} className="hide-xs" style={{ color: "var(--text-muted)", fontWeight: 500, whiteSpace: "nowrap" }}>
            Workspace
          </Link>
          {segments.map((seg, idx) => {
            const href = "/" + segments.slice(0, idx + 1).join("/");
            const isLast = idx === segments.length - 1;
            const label = SEGMENT_LABELS[seg] || `#${seg}`;
            return (
              <span
                key={href}
                className={idx === 0 ? "topbar-crumb-item" : "hide-xs"}
                style={{ display: "inline-flex", alignItems: "center", gap: 6, minWidth: 0 }}
              >
                <ChevronRight size={13} color="var(--text-dim)" className="hide-xs" />
                {isLast ? (
                  <span style={{ color: "var(--text-main)", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {label}
                  </span>
                ) : (
                  <Link href={href} style={{ color: "var(--text-muted)", whiteSpace: "nowrap" }}>
                    {label}
                  </Link>
                )}
              </span>
            );
          })}
        </nav>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
        <form onSubmit={handleGlobalSearch} className="topbar-search-form" style={{ position: "relative" }}>
          <Search
            size={14}
            style={{
              position: "absolute",
              left: 10,
              top: "50%",
              transform: "translateY(-50%)",
              color: "var(--text-dim)",
              pointerEvents: "none",
            }}
          />
          <input
            type="text"
            className="form-input topbar-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks..."
          />
        </form>

        {/* Notifications */}
        <div ref={notifRef} style={{ position: "relative" }}>
          <button
            type="button"
            onClick={loadNotifications}
            className="btn-ghost"
            style={{
              border: "1px solid var(--border)",
              borderRadius: 8,
              padding: 7,
              cursor: "pointer",
              position: "relative",
            }}
            aria-label="Recent activity notifications"
          >
            <Bell size={16} />
          </button>
          {notifOpen && (
            <div
              className="orbit-card"
              style={{
                position: "absolute",
                right: 0,
                top: "calc(100% + 8px)",
                width: 310,
                padding: 14,
                zIndex: 50,
                boxShadow: "var(--shadow-lg)",
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>Recent Activity</div>
              {activities.length === 0 ? (
                <div style={{ fontSize: 12.5, color: "var(--text-muted)", padding: "10px 0" }}>
                  No recent notifications.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {activities.map((a) => (
                    <Link
                      key={a.id}
                      href={`/tasks/${a.task_id}`}
                      onClick={() => setNotifOpen(false)}
                      style={{
                        padding: "7px 8px",
                        borderRadius: 6,
                        backgroundColor: "var(--bg-elevated)",
                        border: "1px solid var(--border)",
                        fontSize: 12,
                      }}
                    >
                      <div style={{ color: "var(--text-main)" }}>
                        <strong>{a.user?.name || "System"}</strong> {a.action.toLowerCase()}
                      </div>
                      <div style={{ color: "var(--text-muted)", marginTop: 2 }}>{a.task_title}</div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Profile Dropdown */}
        {user && (
          <div ref={profileRef} style={{ position: "relative" }}>
            <button
              type="button"
              onClick={() => {
                setProfileOpen((p) => !p);
                setNotifOpen(false);
              }}
              className="btn btn-secondary btn-sm"
              style={{ gap: 7 }}
            >
              <span
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: "50%",
                  backgroundColor: "var(--accent-primary-soft)",
                  color: "var(--accent-primary)",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 11,
                  fontWeight: 700,
                }}
              >
                {user.name.charAt(0).toUpperCase()}
              </span>
              <span className="hide-xs">{user.name.split(" ")[0]}</span>
              <ChevronDown size={13} color="var(--text-muted)" />
            </button>
            {profileOpen && (
              <div
                className="orbit-card"
                style={{
                  position: "absolute",
                  right: 0,
                  top: "calc(100% + 8px)",
                  width: 210,
                  padding: 8,
                  zIndex: 50,
                  boxShadow: "var(--shadow-lg)",
                }}
              >
                <div style={{ padding: "8px 10px", borderBottom: "1px solid var(--border)", marginBottom: 4 }}>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{user.name}</div>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{user.email}</div>
                </div>
                <Link
                  href="/profile"
                  onClick={() => setProfileOpen(false)}
                  className="btn btn-ghost"
                  style={{ width: "100%", justifyContent: "flex-start" }}
                >
                  <UserCircle2 size={15} />
                  Profile & Security
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="btn btn-ghost"
                  style={{ width: "100%", justifyContent: "flex-start", color: "var(--danger)" }}
                >
                  <LogOut size={15} />
                  Sign out
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
