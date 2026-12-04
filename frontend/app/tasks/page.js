"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpDown,
  Columns3,
  Edit2,
  Eye,
  MessageSquare,
  Plus,
  Table2,
  Trash2,
} from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import DataTable from "@/components/common/DataTable";
import FilterPanel from "@/components/common/FilterPanel";
import SearchBar from "@/components/common/SearchBar";
import StatusBadge from "@/components/common/StatusBadge";
import PriorityBadge from "@/components/common/PriorityBadge";
import Modal from "@/components/common/Modal";
import FormField from "@/components/common/FormField";
import EmptyState from "@/components/common/EmptyState";
import LoadingSkeleton from "@/components/common/LoadingSkeleton";
import { api } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";

const KANBAN_COLUMNS = [
  { key: "PENDING", label: "Pending", accent: "var(--warning)" },
  { key: "IN_PROGRESS", label: "In Progress", accent: "var(--accent-secondary)" },
  { key: "IN_REVIEW", label: "In Review", accent: "var(--accent-primary)" },
  { key: "COMPLETED", label: "Completed", accent: "var(--success)" },
];

function TasksPageContent() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const { showToast } = useToast();

  const canManageTasks = user?.role === "ADMIN" || user?.role === "PROJECT_MANAGER";
  const isDeveloper = user?.role === "DEVELOPER";

  const [viewMode, setViewMode] = useState("table");
  const [tasks, setTasks] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const pageSize = viewMode === "kanban" ? 50 : 10;

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [sortOrder, setSortOrder] = useState("asc");
  const [loading, setLoading] = useState(true);

  const [projects, setProjects] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const handledActionRef = useRef(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    project_id: "",
    assigned_developer_id: "",
    priority: "MEDIUM",
    status: "PENDING",
    start_date: "",
    due_date: "",
  });

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.tasks.list({
        search: search.trim() || undefined,
        status: viewMode === "table" && statusFilter ? statusFilter : undefined,
        priority: priorityFilter || undefined,
        overdue_only: overdueOnly ? "true" : undefined,
        sort_by: "due_date",
        sort_order: sortOrder,
        page,
        page_size: pageSize,
      });
      setTasks(res.items || []);
      setTotal(res.total || 0);
      setTotalPages(res.total_pages || 1);
    } catch (err) {
      showToast(err.message || "Failed to load tasks", "error");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, priorityFilter, overdueOnly, sortOrder, page, pageSize, viewMode, showToast]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    if (!canManageTasks) return;
    api.projects
      .list({ page: 1, page_size: 100 })
      .then((res) => setProjects(res.items || []))
      .catch(() => {});
  }, [canManageTasks]);

  useEffect(() => {
    const q = searchParams.get("search") || "";
    setSearch(q);
    setPage(1);
  }, [searchParams]);

  useEffect(() => {
    if (canManageTasks && searchParams.get("action") === "create" && !handledActionRef.current) {
      handledActionRef.current = true;
      setEditingTask(null);
      setForm({
        title: "",
        description: "",
        project_id: projects[0]?.id ? String(projects[0].id) : "",
        assigned_developer_id: "",
        priority: "MEDIUM",
        status: "PENDING",
        start_date: "",
        due_date: "",
      });
      setModalOpen(true);
    }
  }, [canManageTasks, searchParams, projects]);

  useEffect(() => {
    if (modalOpen && !editingTask && !form.project_id && projects.length > 0) {
      setForm((f) => ({ ...f, project_id: String(projects[0].id) }));
    }
  }, [modalOpen, editingTask, form.project_id, projects]);

  const selectedProject = projects.find((p) => String(p.id) === String(form.project_id));
  const projectDevelopers = selectedProject?.developers || [];

  const openCreateModal = () => {
    const defaultProj = projects[0];
    setEditingTask(null);
    setForm({
      title: "",
      description: "",
      project_id: defaultProj ? String(defaultProj.id) : "",
      assigned_developer_id: "",
      priority: "MEDIUM",
      status: "PENDING",
      start_date: "",
      due_date: "",
    });
    setModalOpen(true);
  };

  const openEditModal = (task) => {
    setEditingTask(task);
    setForm({
      title: task.title,
      description: task.description || "",
      project_id: String(task.project_id),
      assigned_developer_id: task.assigned_developer_id ? String(task.assigned_developer_id) : "",
      priority: task.priority,
      status: task.status,
      start_date: task.start_date || "",
      due_date: task.due_date || "",
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      showToast("Task title is required", "error");
      return;
    }
    if (!editingTask && !form.project_id) {
      showToast("Please select a project", "error");
      return;
    }
    setSaving(true);
    try {
      if (editingTask) {
        await api.tasks.update(editingTask.id, {
          title: form.title.trim(),
          description: form.description.trim() || null,
          assigned_developer_id: form.assigned_developer_id ? Number(form.assigned_developer_id) : null,
          priority: form.priority,
          status: form.status,
          start_date: form.start_date || null,
          due_date: form.due_date || null,
        });
        showToast("Task updated", "success");
      } else {
        await api.tasks.create({
          title: form.title.trim(),
          description: form.description.trim() || null,
          project_id: Number(form.project_id),
          assigned_developer_id: form.assigned_developer_id ? Number(form.assigned_developer_id) : null,
          priority: form.priority,
          status: form.status,
          start_date: form.start_date || null,
          due_date: form.due_date || null,
        });
        showToast("Task created", "success");
      }
      setModalOpen(false);
      loadTasks();
    } catch (err) {
      showToast(err.message || "Failed to save task", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (taskId, newStatus) => {
    try {
      await api.tasks.updateStatus(taskId, newStatus);
      showToast(`Status updated to ${newStatus.replace("_", " ")}`, "success");
      loadTasks();
    } catch (err) {
      showToast(err.message || "Failed to update status", "error");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.tasks.remove(deleteTarget.id);
      showToast("Task deleted", "success");
      setDeleteTarget(null);
      loadTasks();
    } catch (err) {
      showToast(err.message || "Failed to delete task", "error");
    }
  };

  const columns = [
    {
      key: "title",
      header: "Task",
      render: (row) => (
        <div>
          <Link href={`/tasks/${row.id}`} style={{ fontWeight: 600 }}>
            {row.title}
          </Link>
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
            {row.project?.name || `Project #${row.project_id}`}
          </div>
        </div>
      ),
    },
    {
      key: "assigned_developer",
      header: "Developer",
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
      render: (row) => (
        <select
          className="form-select"
          value={row.status}
          onChange={(e) => handleStatusChange(row.id, e.target.value)}
          style={{ width: 140, padding: "5px 8px", fontSize: 12 }}
          aria-label={`Change status for ${row.title}`}
        >
          <option value="PENDING">Pending</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="IN_REVIEW">In Review</option>
          {(!isDeveloper || row.status === "COMPLETED") && (
            <option value="COMPLETED" disabled={isDeveloper}>
              Completed
            </option>
          )}
        </select>
      ),
    },
    {
      key: "due_date",
      header: "Due Date",
      render: (row) => (
        <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <span style={{ color: row.is_overdue ? "var(--danger)" : "var(--text-muted)", fontSize: 12.5 }}>
            {row.due_date || "—"}
          </span>
          {row.is_overdue && (
            <span className="badge" style={{ backgroundColor: "var(--danger-soft)", color: "var(--danger)" }}>
              Overdue
            </span>
          )}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      thStyle: { textAlign: "right" },
      tdStyle: { textAlign: "right" },
      render: (row) => (
        <div style={{ display: "inline-flex", gap: 6 }}>
          <Link href={`/tasks/${row.id}`} className="btn btn-secondary btn-sm">
            <Eye size={13} />
            Open
          </Link>
          {canManageTasks && (
            <>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEditModal(row)}>
                <Edit2 size={13} />
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => setDeleteTarget(row)}>
                <Trash2 size={13} />
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <AppShell>
      <div className="page-header">
        <div>
          <h1 className="page-title">Tasks</h1>
          <p className="page-subtitle">
            {isDeveloper
              ? "Your assigned engineering tasks across projects."
              : "Plan, assign, prioritize, and track execution across projects."}
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <div
            className="orbit-surface"
            style={{ display: "inline-flex", padding: 3, gap: 3, borderRadius: "var(--radius-sm)" }}
          >
            <button
              type="button"
              className={`btn btn-sm ${viewMode === "table" ? "btn-primary" : "btn-ghost"}`}
              onClick={() => {
                setViewMode("table");
                setPage(1);
              }}
            >
              <Table2 size={14} />
              Table
            </button>
            <button
              type="button"
              className={`btn btn-sm ${viewMode === "kanban" ? "btn-primary" : "btn-ghost"}`}
              onClick={() => {
                setViewMode("kanban");
                setPage(1);
              }}
            >
              <Columns3 size={14} />
              Kanban
            </button>
          </div>

          {canManageTasks && (
            <button type="button" className="btn btn-primary" onClick={openCreateModal}>
              <Plus size={15} />
              Create Task
            </button>
          )}
        </div>
      </div>

      <FilterPanel
        hasActiveFilters={Boolean(search || statusFilter || priorityFilter || overdueOnly)}
        onReset={() => {
          setSearch("");
          setStatusFilter("");
          setPriorityFilter("");
          setOverdueOnly(false);
          setPage(1);
        }}
      >
        <SearchBar
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search tasks by title..."
        />
        {viewMode === "table" && (
          <select
            className="form-select"
            style={{ width: 150 }}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="IN_REVIEW">In Review</option>
            <option value="COMPLETED">Completed</option>
          </select>
        )}
        <select
          className="form-select"
          style={{ width: 150 }}
          value={priorityFilter}
          onChange={(e) => {
            setPriorityFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Priorities</option>
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
          <option value="CRITICAL">Critical</option>
        </select>
        <button
          type="button"
          className={`btn btn-sm ${overdueOnly ? "btn-danger" : "btn-secondary"}`}
          onClick={() => {
            setOverdueOnly((o) => !o);
            setPage(1);
          }}
        >
          <AlertTriangle size={13} />
          Overdue Only
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => setSortOrder((o) => (o === "asc" ? "desc" : "asc"))}
        >
          <ArrowUpDown size={13} />
          Due Date ({sortOrder === "asc" ? "Earliest" : "Latest"})
        </button>
      </FilterPanel>

      {viewMode === "table" ? (
        <DataTable
          columns={columns}
          rows={tasks}
          loading={loading}
          emptyTitle="No tasks found"
          emptyDescription="Adjust your filters or create a new task."
          pagination={{
            page,
            totalPages,
            total,
            pageSize,
            onPageChange: setPage,
          }}
        />
      ) : loading ? (
        <LoadingSkeleton variant="cards" rows={4} />
      ) : tasks.length === 0 ? (
        <EmptyState
          title="No tasks on the board"
          description="Try clearing your search or filters to view tasks across workflow stages."
        />
      ) : (
        <div className="kanban-grid">
          {KANBAN_COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.key);
            return (
              <div
                key={col.key}
                className="orbit-card"
                style={{ padding: 12, display: "flex", flexDirection: "column", gap: 10 }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "4px 6px 8px",
                    borderBottom: "1px solid var(--border)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        backgroundColor: col.accent,
                      }}
                    />
                    <span style={{ fontWeight: 600, fontSize: 13 }}>{col.label}</span>
                  </div>
                  <span
                    style={{
                      fontSize: 11.5,
                      color: "var(--text-muted)",
                      backgroundColor: "var(--bg-elevated)",
                      padding: "2px 8px",
                      borderRadius: 99,
                    }}
                  >
                    {colTasks.length}
                  </span>
                </div>

                {colTasks.length === 0 ? (
                  <div style={{ fontSize: 12, color: "var(--text-dim)", padding: "18px 6px", textAlign: "center" }}>
                    No tasks
                  </div>
                ) : (
                  colTasks.map((task) => (
                    <div
                      key={task.id}
                      className="orbit-surface"
                      style={{
                        padding: 12,
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                        <PriorityBadge priority={task.priority} />
                        {task.is_overdue && (
                          <span style={{ fontSize: 11, color: "var(--danger)", fontWeight: 600 }}>
                            Overdue
                          </span>
                        )}
                      </div>

                      <Link href={`/tasks/${task.id}`} style={{ fontWeight: 600, fontSize: 13.5, lineHeight: 1.35 }}>
                        {task.title}
                      </Link>

                      <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                        {task.project?.name}
                      </div>

                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          fontSize: 11.5,
                          color: "var(--text-muted)",
                          paddingTop: 6,
                          borderTop: "1px solid var(--border)",
                        }}
                      >
                        <span>{task.assigned_developer?.name || "Unassigned"}</span>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                          <MessageSquare size={11} />
                          {task.comments_count}
                        </span>
                      </div>

                      <select
                        className="form-select"
                        value={task.status}
                        onChange={(e) => handleStatusChange(task.id, e.target.value)}
                        style={{ padding: "5px 8px", fontSize: 11.5 }}
                        aria-label={`Move ${task.title}`}
                      >
                        <option value="PENDING">Move to Pending</option>
                        <option value="IN_PROGRESS">Move to In Progress</option>
                        <option value="IN_REVIEW">Submit for Review</option>
                        {(!isDeveloper || task.status === "COMPLETED") && (
                          <option value="COMPLETED" disabled={isDeveloper}>
                            Mark Completed
                          </option>
                        )}
                      </select>
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTask ? "Edit Task" : "Create Task"}
        subtitle="Configure task details, priority, timeline, and developer assignment."
      >
        <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <FormField label="Task Title" required>
            <input
              type="text"
              className="form-input"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              required
            />
          </FormField>

          <FormField label="Description">
            <textarea
              className="form-textarea"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </FormField>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <FormField label="Project" required>
              <select
                className="form-select"
                value={form.project_id}
                disabled={Boolean(editingTask)}
                onChange={(e) =>
                  setForm((f) => ({ ...f, project_id: e.target.value, assigned_developer_id: "" }))
                }
              >
                <option value="">Select project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Assign Developer">
              <select
                className="form-select"
                value={form.assigned_developer_id}
                onChange={(e) => setForm((f) => ({ ...f, assigned_developer_id: e.target.value }))}
              >
                <option value="">Unassigned</option>
                {projectDevelopers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <FormField label="Priority">
              <select
                className="form-select"
                value={form.priority}
                onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </FormField>

            <FormField label="Status">
              <select
                className="form-select"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              >
                <option value="PENDING">Pending</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="IN_REVIEW">In Review</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </FormField>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <FormField label="Start Date">
              <input
                type="date"
                className="form-input"
                value={form.start_date}
                onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))}
              />
            </FormField>
            <FormField label="Due Date">
              <input
                type="date"
                className="form-input"
                value={form.due_date}
                onChange={(e) => setForm((f) => ({ ...f, due_date: e.target.value }))}
              />
            </FormField>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : editingTask ? "Save Changes" : "Create Task"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Task"
        subtitle="This action removes the task and its discussion history."
        maxWidth={420}
      >
        <p style={{ fontSize: 13.5, color: "var(--text-muted)", marginBottom: 18 }}>
          Delete <strong style={{ color: "var(--text-main)" }}>{deleteTarget?.title}</strong>?
        </p>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
          <button type="button" className="btn btn-secondary" onClick={() => setDeleteTarget(null)}>
            Cancel
          </button>
          <button type="button" className="btn btn-danger" onClick={handleConfirmDelete}>
            Delete Task
          </button>
        </div>
      </Modal>
    </AppShell>
  );
}

export default function TasksPage() {
  return (
    <Suspense fallback={<LoadingSkeleton variant="dashboard" />}>
      <TasksPageContent />
    </Suspense>
  );
}
