"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Calendar, Plus, Users } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import StatusBadge from "@/components/common/StatusBadge";
import PriorityBadge from "@/components/common/PriorityBadge";
import DataTable from "@/components/common/DataTable";
import Modal from "@/components/common/Modal";
import FormField from "@/components/common/FormField";
import LoadingSkeleton from "@/components/common/LoadingSkeleton";
import { api } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";

export default function ProjectDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [taskForm, setTaskForm] = useState({
    title: "",
    description: "",
    assigned_developer_id: "",
    priority: "MEDIUM",
    start_date: "",
    due_date: "",
  });

  const canCreateTask = user?.role === "ADMIN" || user?.role === "PROJECT_MANAGER";

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [projRes, taskRes] = await Promise.all([
        api.projects.get(id),
        api.tasks.list({ project_id: id, page: 1, page_size: 50 }),
      ]);
      setProject(projRes);
      setTasks(taskRes.items || []);
    } catch (err) {
      showToast(err.message || "Unable to load project details", "error");
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!taskForm.title.trim()) {
      showToast("Task title is required", "error");
      return;
    }
    setSaving(true);
    try {
      await api.tasks.create({
        title: taskForm.title.trim(),
        description: taskForm.description.trim() || null,
        project_id: Number(id),
        assigned_developer_id: taskForm.assigned_developer_id
          ? Number(taskForm.assigned_developer_id)
          : null,
        priority: taskForm.priority,
        start_date: taskForm.start_date || null,
        due_date: taskForm.due_date || null,
      });
      showToast("Task created in project", "success");
      setModalOpen(false);
      setTaskForm({
        title: "",
        description: "",
        assigned_developer_id: "",
        priority: "MEDIUM",
        start_date: "",
        due_date: "",
      });
      loadData();
    } catch (err) {
      showToast(err.message || "Failed to create task", "error");
    } finally {
      setSaving(false);
    }
  };

  const taskColumns = [
    {
      key: "title",
      header: "Task",
      render: (row) => (
        <Link href={`/tasks/${row.id}`} style={{ fontWeight: 600 }}>
          {row.title}
        </Link>
      ),
    },
    {
      key: "assigned_developer",
      header: "Assignee",
      render: (row) => (
        <span style={{ color: row.assigned_developer ? "var(--text-main)" : "var(--text-dim)" }}>
          {row.assigned_developer?.name || "Unassigned"}
        </span>
      ),
    },
    {
      key: "priority",
      header: "Priority",
      render: (row) => <PriorityBadge priority={row.priority} />,
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "due_date",
      header: "Due Date",
      render: (row) => (
        <span style={{ color: row.is_overdue ? "var(--danger)" : "var(--text-muted)" }}>
          {row.due_date || "—"} {row.is_overdue ? "(Overdue)" : ""}
        </span>
      ),
    },
  ];

  return (
    <AppShell>
      <div style={{ marginBottom: 16 }}>
        <Link href="/projects" className="btn btn-ghost btn-sm">
          <ArrowLeft size={14} />
          Back to Projects
        </Link>
      </div>

      {loading ? (
        <LoadingSkeleton variant="dashboard" />
      ) : !project ? (
        <div className="orbit-card" style={{ padding: 24, color: "var(--text-muted)" }}>
          Project not found or access denied.
        </div>
      ) : (
        <>
          <div className="orbit-card" style={{ padding: 22, marginBottom: 20 }}>
            <div className="page-header" style={{ marginBottom: 14 }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <h1 className="page-title">{project.name}</h1>
                  <StatusBadge status={project.status} />
                </div>
                <p style={{ fontSize: 13.5, color: "var(--text-muted)", marginTop: 6, maxWidth: 740 }}>
                  {project.description || "No project description provided."}
                </p>
              </div>
              {canCreateTask && (
                <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
                  <Plus size={15} />
                  Add Task
                </button>
              )}
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
                gap: 12,
                paddingTop: 14,
                borderTop: "1px solid var(--border)",
              }}
            >
              <div>
                <div style={{ fontSize: 11.5, color: "var(--text-dim)" }}>PROJECT ID</div>
                <div style={{ fontWeight: 600, marginTop: 2 }}>PRJ-{project.id}</div>
              </div>
              <div>
                <div style={{ fontSize: 11.5, color: "var(--text-dim)" }}>PROJECT MANAGER</div>
                <div style={{ fontWeight: 600, marginTop: 2 }}>{project.manager?.name || "Unassigned"}</div>
              </div>
              <div>
                <div style={{ fontSize: 11.5, color: "var(--text-dim)" }}>TIMELINE</div>
                <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 2 }}>
                  <Calendar size={13} color="var(--text-muted)" />
                  <span>
                    {project.start_date || "—"} → {project.end_date || "—"}
                  </span>
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11.5, color: "var(--text-dim)" }}>COMPLETION</div>
                <div style={{ fontWeight: 600, marginTop: 2 }}>
                  {project.completed_task_count}/{project.task_count} tasks ({project.progress_percentage}%)
                </div>
              </div>
            </div>

            <div style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid var(--border)" }}>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
                <Users size={13} />
                Assigned Developers ({project.developers?.length || 0})
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {(!project.developers || project.developers.length === 0) ? (
                  <span style={{ fontSize: 12.5, color: "var(--text-dim)" }}>No developers assigned.</span>
                ) : (
                  project.developers.map((dev) => (
                    <span
                      key={dev.id}
                      className="orbit-surface"
                      style={{ padding: "5px 10px", fontSize: 12.5 }}
                    >
                      {dev.name}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>

          <h2 className="section-title" style={{ marginBottom: 12 }}>
            Project Tasks ({tasks.length})
          </h2>
          <DataTable
            columns={taskColumns}
            rows={tasks}
            emptyTitle="No tasks in this project yet"
            emptyDescription={
              canCreateTask
                ? "Create the first task and assign it to a team developer."
                : "No tasks assigned to you inside this project."
            }
          />
        </>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Project Task"
        subtitle={`Add a task to ${project?.name || "project"}`}
      >
        <form onSubmit={handleCreateTask} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <FormField label="Task Title" required>
            <input
              type="text"
              className="form-input"
              value={taskForm.title}
              onChange={(e) => setTaskForm((f) => ({ ...f, title: e.target.value }))}
              required
            />
          </FormField>

          <FormField label="Description">
            <textarea
              className="form-textarea"
              rows={3}
              value={taskForm.description}
              onChange={(e) => setTaskForm((f) => ({ ...f, description: e.target.value }))}
            />
          </FormField>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <FormField label="Assign Developer">
              <select
                className="form-select"
                value={taskForm.assigned_developer_id}
                onChange={(e) => setTaskForm((f) => ({ ...f, assigned_developer_id: e.target.value }))}
              >
                <option value="">Unassigned</option>
                {(project?.developers || []).map((dev) => (
                  <option key={dev.id} value={dev.id}>
                    {dev.name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Priority">
              <select
                className="form-select"
                value={taskForm.priority}
                onChange={(e) => setTaskForm((f) => ({ ...f, priority: e.target.value }))}
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </FormField>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <FormField label="Start Date">
              <input
                type="date"
                className="form-input"
                value={taskForm.start_date}
                onChange={(e) => setTaskForm((f) => ({ ...f, start_date: e.target.value }))}
              />
            </FormField>
            <FormField label="Due Date">
              <input
                type="date"
                className="form-input"
                value={taskForm.due_date}
                onChange={(e) => setTaskForm((f) => ({ ...f, due_date: e.target.value }))}
              />
            </FormField>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Creating..." : "Create Task"}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
