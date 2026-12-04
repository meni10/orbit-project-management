"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  ListChecks,
  MessageSquare,
  Percent,
  PlayCircle,
  RefreshCw,
} from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import StatCard from "@/components/common/StatCard";
import StatusBadge from "@/components/common/StatusBadge";
import PriorityBadge from "@/components/common/PriorityBadge";
import ActivityTimeline from "@/components/common/ActivityTimeline";
import LoadingSkeleton from "@/components/common/LoadingSkeleton";
import { PriorityDistributionChart } from "@/components/dashboard/Charts";
import { api } from "@/services/api";
import { useToast } from "@/context/ToastContext";

export default function DeveloperDashboardPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [myTasks, setMyTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [dashRes, tasksRes] = await Promise.all([
        api.dashboard.get(),
        api.tasks.list({ page: 1, page_size: 8, sort_by: "due_date", sort_order: "asc" }),
      ]);
      setData(dashRes);
      setMyTasks(tasksRes.items || []);
    } catch (err) {
      showToast(err.message || "Failed to load developer workspace", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleQuickStatus = async (taskId, newStatus) => {
    try {
      await api.tasks.updateStatus(taskId, newStatus);
      showToast(`Task updated to ${newStatus.replace("_", " ")}`, "success");
      loadData();
    } catch (err) {
      showToast(err.message || "Could not update task status", "error");
    }
  };

  const m = data?.metrics;

  return (
    <AppShell allowedRoles={["DEVELOPER", "ADMIN"]}>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Engineering Workspace</h1>
          <p className="page-subtitle">
            Track assigned tasks, deadlines, review submissions, and recent project feedback.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadData}>
            <RefreshCw size={14} />
            Refresh
          </button>
          <Link href="/tasks" className="btn btn-primary btn-sm">
            Open Task Board
          </Link>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton variant="dashboard" />
      ) : !data ? null : (
        <>
          <div className="kpi-grid">
            <StatCard label="My Assigned Tasks" value={m.total_tasks} icon={ListChecks} accent="var(--accent-primary)" />
            <StatCard label="Pending Tasks" value={m.pending_tasks} icon={Clock} accent="var(--warning)" />
            <StatCard label="In-Progress" value={m.in_progress_tasks} icon={PlayCircle} accent="var(--accent-secondary)" />
            <StatCard label="Awaiting Review" value={m.in_review_tasks} icon={Eye} accent="var(--accent-primary)" />
            <StatCard label="Completed" value={m.completed_tasks} icon={CheckCircle2} accent="var(--success)" />
            <StatCard label="Overdue" value={m.overdue_tasks} icon={AlertTriangle} accent="var(--danger)" />
            <StatCard label="Completion Rate" value={`${m.completion_percentage}%`} icon={Percent} accent="var(--success)" />
          </div>

          <div className="charts-grid">
            {/* My Task List */}
            <div className="orbit-card" style={{ padding: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <h3 className="section-title">My Task Queue</h3>
                <Link href="/tasks" className="btn btn-ghost btn-sm">
                  View all
                </Link>
              </div>
              {myTasks.length === 0 ? (
                <div style={{ fontSize: 13, color: "var(--text-muted)", padding: "18px 0" }}>
                  No tasks assigned to you yet.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {myTasks.map((task) => (
                    <div
                      key={task.id}
                      className="orbit-surface"
                      style={{
                        padding: "11px 13px",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 10,
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ minWidth: 180, flex: 1 }}>
                        <Link href={`/tasks/${task.id}`} style={{ fontWeight: 600, fontSize: 13.5 }}>
                          {task.title}
                        </Link>
                        <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 2 }}>
                          {task.project?.name} {task.due_date ? `• Due ${task.due_date}` : ""}
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <PriorityBadge priority={task.priority} />
                        <StatusBadge status={task.status} />
                        {task.status === "PENDING" && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleQuickStatus(task.id, "IN_PROGRESS")}
                          >
                            Start
                          </button>
                        )}
                        {task.status === "IN_PROGRESS" && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleQuickStatus(task.id, "IN_REVIEW")}
                          >
                            Submit Review
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <PriorityDistributionChart data={data.priority_distribution} />
          </div>

          <div className="two-col-grid" style={{ marginBottom: 20 }}>
            {/* Upcoming Deadlines */}
            <div className="orbit-card" style={{ padding: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <h3 className="section-title">Upcoming Deadlines</h3>
                <CalendarClock size={16} color="var(--text-muted)" />
              </div>
              {data.upcoming_deadlines.length === 0 ? (
                <div style={{ fontSize: 13, color: "var(--text-muted)" }}>No upcoming task deadlines.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {data.upcoming_deadlines.map((t) => (
                    <Link
                      key={t.id}
                      href={`/tasks/${t.id}`}
                      className="orbit-surface"
                      style={{ padding: "10px 12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}
                    >
                      <div>
                        <div style={{ fontWeight: 500, fontSize: 13 }}>{t.title}</div>
                        <div style={{ fontSize: 11.5, color: t.is_overdue ? "var(--danger)" : "var(--text-muted)" }}>
                          Due {t.due_date} {t.is_overdue ? "• Overdue" : ""}
                        </div>
                      </div>
                      <StatusBadge status={t.status} />
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Comments */}
            <div className="orbit-card" style={{ padding: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <h3 className="section-title">Recent Comments</h3>
                <MessageSquare size={16} color="var(--text-muted)" />
              </div>
              {data.recent_comments.length === 0 ? (
                <div style={{ fontSize: 13, color: "var(--text-muted)" }}>No comments on your tasks yet.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {data.recent_comments.map((c) => (
                    <Link
                      key={c.id}
                      href={`/tasks/${c.task_id}`}
                      className="orbit-surface"
                      style={{ padding: "10px 12px" }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text-main)" }}>
                        {c.user?.name || "Member"}
                      </div>
                      <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 3 }}>{c.content}</div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="orbit-card" style={{ padding: 20 }}>
            <h3 className="section-title" style={{ marginBottom: 14 }}>Personal Activity Timeline</h3>
            <ActivityTimeline activities={data.recent_activities} />
          </div>
        </>
      )}
    </AppShell>
  );
}
