"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FolderKanban,
  ListChecks,
  Percent,
  PlayCircle,
  Plus,
  RefreshCw,
  UserPlus,
  Users,
} from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import StatCard from "@/components/common/StatCard";
import StatusBadge from "@/components/common/StatusBadge";
import ActivityTimeline from "@/components/common/ActivityTimeline";
import LoadingSkeleton from "@/components/common/LoadingSkeleton";
import { ProjectProgressChart, TaskStatusChart } from "@/components/dashboard/Charts";
import { api } from "@/services/api";
import { useToast } from "@/context/ToastContext";

export default function AdminDashboardPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const res = await api.dashboard.get();
      setData(res);
    } catch (err) {
      showToast(err.message || "Failed to load admin analytics", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const m = data?.metrics;

  return (
    <AppShell allowedRoles={["ADMIN"]}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Admin Control Center</h1>
          <p className="page-subtitle">
            Organization-wide metrics, project velocity, and team delivery performance.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadDashboard}>
            <RefreshCw size={14} />
            Refresh
          </button>
          <Link href="/users?action=create" className="btn btn-secondary btn-sm">
            <UserPlus size={14} />
            New User
          </Link>
          <Link href="/projects?action=create" className="btn btn-primary btn-sm">
            <Plus size={14} />
            New Project
          </Link>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton variant="dashboard" />
      ) : !data ? null : (
        <>
          <div className="kpi-grid">
            <StatCard label="Total Users" value={m.total_users} hint={`${m.active_users} active accounts`} icon={Users} accent="var(--accent-secondary)" />
            <StatCard label="Total Projects" value={m.total_projects} hint={`${m.active_projects} active projects`} icon={FolderKanban} accent="var(--accent-primary)" />
            <StatCard label="Total Tasks" value={m.total_tasks} hint="Across all projects" icon={ListChecks} accent="var(--text-main)" />
            <StatCard label="Active Projects" value={m.active_projects} hint="Currently in execution" icon={PlayCircle} accent="var(--success)" />
            <StatCard label="Pending Tasks" value={m.pending_tasks} hint="Queued in backlog" icon={Clock} accent="var(--warning)" />
            <StatCard label="In-Progress Tasks" value={m.in_progress_tasks} hint={`${m.in_review_tasks} awaiting review`} icon={PlayCircle} accent="var(--accent-secondary)" />
            <StatCard label="Completed Tasks" value={m.completed_tasks} hint="Verified and closed" icon={CheckCircle2} accent="var(--success)" />
            <StatCard label="Overdue Tasks" value={m.overdue_tasks} hint="Past scheduled due date" icon={AlertTriangle} accent="var(--danger)" />
            <StatCard label="Overall Completion" value={`${m.completion_percentage}%`} hint="Completed / total tasks" icon={Percent} accent="var(--accent-primary)" />
          </div>

          <div className="charts-grid">
            <TaskStatusChart data={data.status_distribution} />
            <ProjectProgressChart data={data.project_progress} />
          </div>

          <div className="two-col-grid" style={{ marginBottom: 20 }}>
            {/* Team Performance Overview */}
            <div className="orbit-card" style={{ padding: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <div>
                  <h3 className="section-title">Team Performance Overview</h3>
                  <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                    Developer completion rates and active load
                  </p>
                </div>
                <Link href="/users" className="btn btn-ghost btn-sm">
                  Manage team
                </Link>
              </div>
              {data.developer_workload.length === 0 ? (
                <div style={{ color: "var(--text-muted)", fontSize: 13, padding: "18px 0" }}>
                  No developer assignments recorded yet.
                </div>
              ) : (
                <div className="orbit-table-wrap">
                  <table className="orbit-table">
                    <thead>
                      <tr>
                        <th>Developer</th>
                        <th>Active</th>
                        <th>Done</th>
                        <th>Overdue</th>
                        <th>Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.developer_workload.map((dev) => (
                        <tr key={dev.developer_id}>
                          <td>
                            <div style={{ fontWeight: 500 }}>{dev.developer_name}</div>
                            <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{dev.developer_email}</div>
                          </td>
                          <td>{dev.active_tasks}</td>
                          <td style={{ color: "var(--success)" }}>{dev.completed_tasks}</td>
                          <td style={{ color: dev.overdue_tasks > 0 ? "var(--danger)" : "var(--text-muted)" }}>
                            {dev.overdue_tasks}
                          </td>
                          <td style={{ fontWeight: 600 }}>{dev.completion_rate}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Recent Projects */}
            <div className="orbit-card" style={{ padding: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <div>
                  <h3 className="section-title">Recent Projects</h3>
                  <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                    Latest active and upcoming initiatives
                  </p>
                </div>
                <Link href="/projects" className="btn btn-ghost btn-sm">
                  View all
                </Link>
              </div>
              {data.recent_projects.length === 0 ? (
                <div style={{ color: "var(--text-muted)", fontSize: 13, padding: "18px 0" }}>
                  No projects created yet.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {data.recent_projects.map((proj) => (
                    <Link
                      key={proj.id}
                      href={`/projects/${proj.id}`}
                      className="orbit-surface"
                      style={{
                        padding: "12px 14px",
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                        <span style={{ fontWeight: 600, fontSize: 13.5 }}>{proj.name}</span>
                        <StatusBadge status={proj.status} />
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--text-muted)" }}>
                        <span>Manager: {proj.manager?.name || "Unassigned"}</span>
                        <span>
                          {proj.completed_task_count}/{proj.task_count} tasks ({proj.progress_percentage}%)
                        </span>
                      </div>
                      <div style={{ height: 5, borderRadius: 99, backgroundColor: "rgba(255,255,255,0.06)", overflow: "hidden" }}>
                        <div
                          style={{
                            width: `${proj.progress_percentage}%`,
                            height: "100%",
                            backgroundColor: "var(--accent-primary)",
                          }}
                        />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recent Activities */}
          <div className="orbit-card" style={{ padding: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div>
                <h3 className="section-title">Recent Workspace Activity</h3>
                <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                  Real-time audit trail of task transitions, assignments, and comments
                </p>
              </div>
              <Link href="/tasks" className="btn btn-ghost btn-sm">
                Open tasks
              </Link>
            </div>
            <ActivityTimeline activities={data.recent_activities} />
          </div>
        </>
      )}
    </AppShell>
  );
}
