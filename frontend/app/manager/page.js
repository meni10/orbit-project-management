"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  FolderKanban,
  ListChecks,
  PlayCircle,
  Plus,
  RefreshCw,
} from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import StatCard from "@/components/common/StatCard";
import StatusBadge from "@/components/common/StatusBadge";
import PriorityBadge from "@/components/common/PriorityBadge";
import ActivityTimeline from "@/components/common/ActivityTimeline";
import LoadingSkeleton from "@/components/common/LoadingSkeleton";
import { PriorityDistributionChart, TaskStatusChart } from "@/components/dashboard/Charts";
import { api } from "@/services/api";
import { useToast } from "@/context/ToastContext";

export default function ManagerDashboardPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const res = await api.dashboard.get();
      setData(res);
    } catch (err) {
      showToast(err.message || "Failed to load manager analytics", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const m = data?.metrics;

  return (
    <AppShell allowedRoles={["PROJECT_MANAGER", "ADMIN"]}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Project Manager Workspace</h1>
          <p className="page-subtitle">
            Monitor assigned projects, developer workload, pending reviews, and upcoming deadlines.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadDashboard}>
            <RefreshCw size={14} />
            Refresh
          </button>
          <Link href="/tasks?action=create" className="btn btn-primary btn-sm">
            <Plus size={14} />
            Create Task
          </Link>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton variant="dashboard" />
      ) : !data ? null : (
        <>
          <div className="kpi-grid">
            <StatCard label="Assigned Projects" value={m.total_projects} hint={`${m.active_projects} active`} icon={FolderKanban} accent="var(--accent-primary)" />
            <StatCard label="Total Tasks" value={m.total_tasks} hint={`${m.completion_percentage}% complete`} icon={ListChecks} accent="var(--text-main)" />
            <StatCard label="Pending Tasks" value={m.pending_tasks} icon={Clock} accent="var(--warning)" />
            <StatCard label="In-Progress Tasks" value={m.in_progress_tasks} icon={PlayCircle} accent="var(--accent-secondary)" />
            <StatCard label="Awaiting Review" value={m.in_review_tasks} hint="Ready for manager review" icon={Eye} accent="var(--accent-primary)" />
            <StatCard label="Completed Tasks" value={m.completed_tasks} icon={CheckCircle2} accent="var(--success)" />
            <StatCard label="Overdue Tasks" value={m.overdue_tasks} icon={AlertTriangle} accent="var(--danger)" />
          </div>

          <div className="charts-grid">
            <PriorityDistributionChart data={data.priority_distribution} />
            <TaskStatusChart data={data.status_distribution} />
          </div>

          {/* Project Progress Cards */}
          <div className="orbit-card" style={{ padding: 20, marginBottom: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h3 className="section-title">Assigned Project Progress</h3>
              <Link href="/projects" className="btn btn-ghost btn-sm">
                View projects
              </Link>
            </div>
            {data.project_progress.length === 0 ? (
              <div style={{ fontSize: 13, color: "var(--text-muted)" }}>No projects assigned to you yet.</div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
                {data.project_progress.map((proj) => (
                  <Link
                    key={proj.project_id}
                    href={`/projects/${proj.project_id}`}
                    className="orbit-surface"
                    style={{ padding: 14, display: "flex", flexDirection: "column", gap: 8 }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <span style={{ fontWeight: 600 }}>{proj.project_name}</span>
                      <StatusBadge status={proj.status} />
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      {proj.completed_tasks} / {proj.total_tasks} tasks completed ({proj.completion_percentage}%)
                    </div>
                    <div style={{ height: 6, borderRadius: 99, backgroundColor: "rgba(255,255,255,0.06)", overflow: "hidden" }}>
                      <div style={{ width: `${proj.completion_percentage}%`, height: "100%", backgroundColor: "var(--success)" }} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="two-col-grid" style={{ marginBottom: 20 }}>
            {/* Developer Workload */}
            <div className="orbit-card" style={{ padding: 20 }}>
              <h3 className="section-title" style={{ marginBottom: 12 }}>Developer Workload</h3>
              {data.developer_workload.length === 0 ? (
                <div style={{ fontSize: 13, color: "var(--text-muted)" }}>No developers assigned yet.</div>
              ) : (
                <div className="orbit-table-wrap">
                  <table className="orbit-table">
                    <thead>
                      <tr>
                        <th>Developer</th>
                        <th>Active</th>
                        <th>Completed</th>
                        <th>Overdue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.developer_workload.map((dev) => (
                        <tr key={dev.developer_id}>
                          <td style={{ fontWeight: 500 }}>{dev.developer_name}</td>
                          <td>{dev.active_tasks}</td>
                          <td style={{ color: "var(--success)" }}>{dev.completed_tasks}</td>
                          <td style={{ color: dev.overdue_tasks > 0 ? "var(--danger)" : "var(--text-muted)" }}>
                            {dev.overdue_tasks}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Upcoming Deadlines */}
            <div className="orbit-card" style={{ padding: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <h3 className="section-title">Upcoming Deadlines</h3>
                <CalendarClock size={16} color="var(--text-muted)" />
              </div>
              {data.upcoming_deadlines.length === 0 ? (
                <div style={{ fontSize: 13, color: "var(--text-muted)" }}>No pending deadlines.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {data.upcoming_deadlines.map((t) => (
                    <Link
                      key={t.id}
                      href={`/tasks/${t.id}`}
                      className="orbit-surface"
                      style={{ padding: "10px 12px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 500, fontSize: 13 }}>{t.title}</div>
                        <div style={{ fontSize: 11.5, color: t.is_overdue ? "var(--danger)" : "var(--text-muted)" }}>
                          Due {t.due_date} {t.is_overdue ? "(Overdue)" : ""}
                        </div>
                      </div>
                      <PriorityBadge priority={t.priority} />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="orbit-card" style={{ padding: 20 }}>
            <h3 className="section-title" style={{ marginBottom: 14 }}>Recent Task Activity</h3>
            <ActivityTimeline activities={data.recent_activities} />
          </div>
        </>
      )}
    </AppShell>
  );
}
