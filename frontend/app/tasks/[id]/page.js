"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Calendar, CheckCircle2, MessageSquare, Send, User } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import StatusBadge from "@/components/common/StatusBadge";
import PriorityBadge from "@/components/common/PriorityBadge";
import ActivityTimeline from "@/components/common/ActivityTimeline";
import LoadingSkeleton from "@/components/common/LoadingSkeleton";
import { api } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";

export default function TaskDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [task, setTask] = useState(null);
  const [comments, setComments] = useState([]);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState("");
  const [postingComment, setPostingComment] = useState(false);

  const isDeveloper = user?.role === "DEVELOPER";

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [taskRes, commRes, actRes] = await Promise.all([
        api.tasks.get(id),
        api.tasks.comments(id),
        api.tasks.activities(id),
      ]);
      setTask(taskRes);
      setComments(commRes || []);
      setActivities(actRes || []);
    } catch (err) {
      showToast(err.message || "Unable to load task details", "error");
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleStatusUpdate = async (newStatus) => {
    try {
      const updated = await api.tasks.updateStatus(id, newStatus);
      setTask(updated);
      const actRes = await api.tasks.activities(id);
      setActivities(actRes || []);
      showToast(`Task moved to ${newStatus.replace("_", " ")}`, "success");
    } catch (err) {
      showToast(err.message || "Could not update status", "error");
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setPostingComment(true);
    try {
      await api.tasks.addComment(id, commentText.trim());
      setCommentText("");
      const [commRes, actRes] = await Promise.all([
        api.tasks.comments(id),
        api.tasks.activities(id),
      ]);
      setComments(commRes || []);
      setActivities(actRes || []);
      showToast("Comment posted", "success");
    } catch (err) {
      showToast(err.message || "Failed to post comment", "error");
    } finally {
      setPostingComment(false);
    }
  };

  return (
    <AppShell>
      <div style={{ marginBottom: 16 }}>
        <Link href="/tasks" className="btn btn-ghost btn-sm">
          <ArrowLeft size={14} />
          Back to Tasks
        </Link>
      </div>

      {loading ? (
        <LoadingSkeleton variant="dashboard" />
      ) : !task ? (
        <div className="orbit-card" style={{ padding: 24, color: "var(--text-muted)" }}>
          Task not found or you do not have permission to view it.
        </div>
      ) : (
        <div className="two-col-grid" style={{ gridTemplateColumns: "1.45fr 1fr", alignItems: "start" }}>
          {/* Left Column: Task Info & Comments */}
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div className="orbit-card" style={{ padding: 22 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
                <span style={{ fontSize: 12, color: "var(--text-dim)", fontWeight: 600 }}>TSK-{task.id}</span>
                <PriorityBadge priority={task.priority} />
                <StatusBadge status={task.status} />
                {task.is_overdue && (
                  <span className="badge" style={{ backgroundColor: "var(--danger-soft)", color: "var(--danger)" }}>
                    Overdue
                  </span>
                )}
              </div>

              <h1 className="page-title" style={{ marginBottom: 10 }}>
                {task.title}
              </h1>

              <p style={{ fontSize: 13.5, color: "var(--text-muted)", lineHeight: 1.65, whiteSpace: "pre-wrap" }}>
                {task.description || "No detailed description provided for this task."}
              </p>

              {/* Status Controls */}
              <div
                style={{
                  marginTop: 20,
                  paddingTop: 16,
                  borderTop: "1px solid var(--border)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <span style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-muted)" }}>
                  Workflow Controls
                </span>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {task.status !== "PENDING" && task.status !== "COMPLETED" && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleStatusUpdate("PENDING")}
                    >
                      Move to Pending
                    </button>
                  )}
                  {task.status !== "IN_PROGRESS" && task.status !== "COMPLETED" && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleStatusUpdate("IN_PROGRESS")}
                    >
                      Mark In Progress
                    </button>
                  )}
                  {task.status !== "IN_REVIEW" && task.status !== "COMPLETED" && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleStatusUpdate("IN_REVIEW")}
                    >
                      Submit for Review
                    </button>
                  )}
                  {!isDeveloper && task.status !== "COMPLETED" && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ backgroundColor: "var(--success)", color: "#0B0D14" }}
                      onClick={() => handleStatusUpdate("COMPLETED")}
                    >
                      <CheckCircle2 size={14} />
                      Approve & Complete
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Comments Section */}
            <div className="orbit-card" style={{ padding: 22 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
                <MessageSquare size={16} color="var(--accent-secondary)" />
                <h2 className="section-title">Discussion ({comments.length})</h2>
              </div>

              {comments.length === 0 ? (
                <div style={{ fontSize: 13, color: "var(--text-muted)", padding: "12px 0 18px" }}>
                  No comments yet. Start the discussion below.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 18 }}>
                  {comments.map((c) => (
                    <div key={c.id} className="orbit-surface" style={{ padding: "12px 14px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                        <span style={{ fontWeight: 600, fontSize: 13 }}>
                          {c.user?.name || "Member"}{" "}
                          <span style={{ fontWeight: 400, fontSize: 11.5, color: "var(--text-muted)" }}>
                            ({c.user?.role?.replace("_", " ")})
                          </span>
                        </span>
                        <span style={{ fontSize: 11.5, color: "var(--text-dim)" }}>
                          {new Date(c.created_at).toLocaleString()}
                        </span>
                      </div>
                      <p style={{ fontSize: 13, color: "var(--text-main)", lineHeight: 1.55 }}>{c.content}</p>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleAddComment} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <textarea
                  className="form-textarea"
                  rows={3}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write an update, question, or review note..."
                />
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm"
                    disabled={postingComment || !commentText.trim()}
                  >
                    <Send size={13} />
                    {postingComment ? "Posting..." : "Post Comment"}
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Right Column: Metadata & Activity Timeline */}
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div className="orbit-card" style={{ padding: 20 }}>
              <h2 className="section-title" style={{ marginBottom: 14 }}>
                Task Metadata
              </h2>
              <div style={{ display: "flex", flexDirection: "column", gap: 12, fontSize: 13 }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "var(--text-muted)" }}>Project</span>
                  <Link href={`/projects/${task.project_id}`} style={{ color: "var(--accent-secondary)", fontWeight: 500 }}>
                    {task.project?.name || `#${task.project_id}`}
                  </Link>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "var(--text-muted)" }}>Assigned Developer</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                    <User size={13} color="var(--text-muted)" />
                    {task.assigned_developer?.name || "Unassigned"}
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "var(--text-muted)" }}>Start Date</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                    <Calendar size={13} color="var(--text-muted)" />
                    {task.start_date || "Not set"}
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "var(--text-muted)" }}>Due Date</span>
                  <span style={{ color: task.is_overdue ? "var(--danger)" : "var(--text-main)" }}>
                    {task.due_date || "Not set"}
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "var(--text-muted)" }}>Created</span>
                  <span>{new Date(task.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            </div>

            <div className="orbit-card" style={{ padding: 20 }}>
              <h2 className="section-title" style={{ marginBottom: 14 }}>
                Activity Timeline
              </h2>
              <ActivityTimeline activities={activities} />
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
