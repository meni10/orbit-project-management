"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Calendar, Edit2, Eye, Plus, Trash2, Users } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import DataTable from "@/components/common/DataTable";
import FilterPanel from "@/components/common/FilterPanel";
import SearchBar from "@/components/common/SearchBar";
import StatusBadge from "@/components/common/StatusBadge";
import Modal from "@/components/common/Modal";
import FormField from "@/components/common/FormField";
import LoadingSkeleton from "@/components/common/LoadingSkeleton";
import { api } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";

function ProjectsPageContent() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === "ADMIN";

  const [projects, setProjects] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const [managers, setManagers] = useState([]);
  const [developers, setDevelopers] = useState([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const handledActionRef = useRef(false);

  const [form, setForm] = useState({
    name: "",
    description: "",
    manager_id: "",
    developer_ids: [],
    start_date: "",
    end_date: "",
    status: "ACTIVE",
  });

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.projects.list({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        page,
        page_size: pageSize,
      });
      setProjects(res.items || []);
      setTotal(res.total || 0);
      setTotalPages(res.total_pages || 1);
    } catch (err) {
      showToast(err.message || "Failed to load projects", "error");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page, showToast]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (isAdmin && searchParams.get("action") === "create" && !handledActionRef.current) {
      handledActionRef.current = true;
      setEditingProject(null);
      setForm({
        name: "",
        description: "",
        manager_id: managers[0]?.id ? String(managers[0].id) : "",
        developer_ids: [],
        start_date: "",
        end_date: "",
        status: "ACTIVE",
      });
      setModalOpen(true);
    }
  }, [isAdmin, searchParams, managers]);

  useEffect(() => {
    if (modalOpen && !editingProject && !form.manager_id && managers.length > 0) {
      setForm((f) => ({ ...f, manager_id: String(managers[0].id) }));
    }
  }, [modalOpen, editingProject, form.manager_id, managers]);

  useEffect(() => {
    if (!isAdmin) return;
    api.users
      .list({ page: 1, page_size: 100 })
      .then((res) => {
        const items = res.items || [];
        setManagers(items.filter((u) => u.role === "PROJECT_MANAGER" || u.role === "ADMIN"));
        setDevelopers(items.filter((u) => u.role === "DEVELOPER"));
      })
      .catch(() => {});
  }, [isAdmin]);

  const openCreateModal = () => {
    setEditingProject(null);
    setForm({
      name: "",
      description: "",
      manager_id: managers[0]?.id ? String(managers[0].id) : "",
      developer_ids: [],
      start_date: "",
      end_date: "",
      status: "ACTIVE",
    });
    setModalOpen(true);
  };

  const openEditModal = (proj) => {
    setEditingProject(proj);
    setForm({
      name: proj.name,
      description: proj.description || "",
      manager_id: proj.manager_id ? String(proj.manager_id) : "",
      developer_ids: (proj.developers || []).map((d) => d.id),
      start_date: proj.start_date || "",
      end_date: proj.end_date || "",
      status: proj.status,
    });
    setModalOpen(true);
  };

  const toggleDeveloper = (devId) => {
    setForm((prev) => ({
      ...prev,
      developer_ids: prev.developer_ids.includes(devId)
        ? prev.developer_ids.filter((id) => id !== devId)
        : [...prev.developer_ids, devId],
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      showToast("Project name is required", "error");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        manager_id: form.manager_id ? Number(form.manager_id) : null,
        developer_ids: form.developer_ids,
        start_date: form.start_date || null,
        end_date: form.end_date || null,
        status: form.status,
      };
      if (editingProject) {
        await api.projects.update(editingProject.id, payload);
        showToast("Project updated", "success");
      } else {
        await api.projects.create(payload);
        showToast("Project created", "success");
      }
      setModalOpen(false);
      loadProjects();
    } catch (err) {
      showToast(err.message || "Failed to save project", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.projects.remove(deleteTarget.id);
      showToast(`Project '${deleteTarget.name}' deleted`, "success");
      setDeleteTarget(null);
      loadProjects();
    } catch (err) {
      showToast(err.message || "Could not delete project", "error");
    }
  };

  const columns = [
    {
      key: "name",
      header: "Project",
      render: (row) => (
        <div>
          <Link href={`/projects/${row.id}`} style={{ fontWeight: 600, color: "var(--text-main)" }}>
            {row.name}
          </Link>
          <div style={{ fontSize: 12, color: "var(--text-muted)", maxWidth: 320, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {row.description || "No description"}
          </div>
        </div>
      ),
    },
    {
      key: "manager",
      header: "Project Manager",
      render: (row) => (
        <span style={{ color: row.manager ? "var(--text-main)" : "var(--text-dim)" }}>
          {row.manager?.name || "Unassigned"}
        </span>
      ),
    },
    {
      key: "developers",
      header: "Team",
      render: (row) => (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: "var(--text-muted)" }}>
          <Users size={13} />
          {row.developers?.length || 0} devs
        </span>
      ),
    },
    {
      key: "progress",
      header: "Progress",
      render: (row) => (
        <div style={{ minWidth: 110 }}>
          <div style={{ fontSize: 12, marginBottom: 4 }}>
            {row.completed_task_count}/{row.task_count} ({row.progress_percentage}%)
          </div>
          <div style={{ height: 5, borderRadius: 99, backgroundColor: "rgba(255,255,255,0.06)", overflow: "hidden" }}>
            <div style={{ width: `${row.progress_percentage}%`, height: "100%", backgroundColor: "var(--accent-primary)" }} />
          </div>
        </div>
      ),
    },
    {
      key: "timeline",
      header: "Timeline",
      render: (row) => (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, color: "var(--text-muted)" }}>
          <Calendar size={12} />
          {row.start_date || "—"} → {row.end_date || "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      thStyle: { textAlign: "right" },
      tdStyle: { textAlign: "right" },
      render: (row) => (
        <div style={{ display: "inline-flex", gap: 6 }}>
          <Link href={`/projects/${row.id}`} className="btn btn-secondary btn-sm">
            <Eye size={13} />
            Details
          </Link>
          {isAdmin && (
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
          <h1 className="page-title">Projects</h1>
          <p className="page-subtitle">
            {isAdmin
              ? "Manage workspace initiatives, assign project managers, and allocate developers."
              : "Projects you are currently assigned to."}
          </p>
        </div>
        {isAdmin && (
          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            <Plus size={15} />
            Create Project
          </button>
        )}
      </div>

      <FilterPanel
        hasActiveFilters={Boolean(search || statusFilter)}
        onReset={() => {
          setSearch("");
          setStatusFilter("");
          setPage(1);
        }}
      >
        <SearchBar
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search projects by name or description..."
        />
        <select
          className="form-select"
          style={{ width: 170 }}
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Statuses</option>
          <option value="PLANNING">Planning</option>
          <option value="ACTIVE">Active</option>
          <option value="ON_HOLD">On Hold</option>
          <option value="COMPLETED">Completed</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </FilterPanel>

      <DataTable
        columns={columns}
        rows={projects}
        loading={loading}
        emptyTitle="No projects found"
        emptyDescription="No projects match your filters or current role assignment."
        pagination={{
          page,
          totalPages,
          total,
          pageSize,
          onPageChange: setPage,
        }}
      />

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProject ? "Edit Project" : "Create Project"}
        subtitle="Configure project details, manager ownership, and assigned engineering team."
      >
        <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <FormField label="Project Name" required>
            <input
              type="text"
              className="form-input"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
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
            <FormField label="Project Manager">
              <select
                className="form-select"
                value={form.manager_id}
                onChange={(e) => setForm((f) => ({ ...f, manager_id: e.target.value }))}
              >
                <option value="">Unassigned</option>
                {managers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role === "ADMIN" ? "Admin" : "PM"})
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Status">
              <select
                className="form-select"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              >
                <option value="PLANNING">Planning</option>
                <option value="ACTIVE">Active</option>
                <option value="ON_HOLD">On Hold</option>
                <option value="COMPLETED">Completed</option>
                <option value="ARCHIVED">Archived</option>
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
            <FormField label="End Date">
              <input
                type="date"
                className="form-input"
                value={form.end_date}
                onChange={(e) => setForm((f) => ({ ...f, end_date: e.target.value }))}
              />
            </FormField>
          </div>

          <FormField label="Assigned Developers">
            <div
              className="orbit-surface"
              style={{
                padding: 10,
                maxHeight: 150,
                overflowY: "auto",
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              {developers.length === 0 ? (
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>No developer accounts available.</span>
              ) : (
                developers.map((dev) => (
                  <label
                    key={dev.id}
                    style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, cursor: "pointer" }}
                  >
                    <input
                      type="checkbox"
                      checked={form.developer_ids.includes(dev.id)}
                      onChange={() => toggleDeveloper(dev.id)}
                    />
                    <span>{dev.name}</span>
                    <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>({dev.email})</span>
                  </label>
                ))
              )}
            </div>
          </FormField>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 6 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : editingProject ? "Save Project" : "Create Project"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Project"
        subtitle="Deleting a project permanently removes all associated tasks and activity logs."
        maxWidth={430}
      >
        <p style={{ fontSize: 13.5, color: "var(--text-muted)", marginBottom: 18 }}>
          Confirm deletion of <strong style={{ color: "var(--text-main)" }}>{deleteTarget?.name}</strong>?
        </p>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
          <button type="button" className="btn btn-secondary" onClick={() => setDeleteTarget(null)}>
            Cancel
          </button>
          <button type="button" className="btn btn-danger" onClick={handleConfirmDelete}>
            Delete Project
          </button>
        </div>
      </Modal>
    </AppShell>
  );
}

export default function ProjectsPage() {
  return (
    <Suspense fallback={<LoadingSkeleton variant="dashboard" />}>
      <ProjectsPageContent />
    </Suspense>
  );
}
