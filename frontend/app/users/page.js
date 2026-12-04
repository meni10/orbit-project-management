"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Edit2, Plus, Shield, Trash2, UserCheck, UserX } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import DataTable from "@/components/common/DataTable";
import FilterPanel from "@/components/common/FilterPanel";
import SearchBar from "@/components/common/SearchBar";
import Modal from "@/components/common/Modal";
import FormField from "@/components/common/FormField";
import LoadingSkeleton from "@/components/common/LoadingSkeleton";
import { api } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";

const ROLE_LABELS = {
  ADMIN: "Admin",
  PROJECT_MANAGER: "Project Manager",
  DEVELOPER: "Developer",
};

const ROLE_COLORS = {
  ADMIN: { color: "var(--accent-primary)", bg: "var(--accent-primary-soft)" },
  PROJECT_MANAGER: { color: "var(--accent-secondary)", bg: "var(--accent-secondary-soft)" },
  DEVELOPER: { color: "var(--success)", bg: "var(--success-soft)" },
};

function UsersPageContent() {
  const searchParams = useSearchParams();
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "DEVELOPER",
    is_active: true,
  });

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.users.list({
        search: search.trim() || undefined,
        role: roleFilter || undefined,
        is_active: statusFilter === "" ? undefined : statusFilter === "active",
        page,
        page_size: pageSize,
      });
      setUsers(res.items || []);
      setTotal(res.total || 0);
      setTotalPages(res.total_pages || 1);
    } catch (err) {
      showToast(err.message || "Failed to load users", "error");
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, statusFilter, page, showToast]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    if (searchParams.get("action") === "create") {
      setEditingUser(null);
      setForm({ name: "", email: "", password: "", role: "DEVELOPER", is_active: true });
      setModalOpen(true);
    }
  }, [searchParams]);

  const openCreateModal = () => {
    setEditingUser(null);
    setForm({ name: "", email: "", password: "", role: "DEVELOPER", is_active: true });
    setModalOpen(true);
  };

  const openEditModal = (u) => {
    setEditingUser(u);
    setForm({
      name: u.name,
      email: u.email,
      password: "",
      role: u.role,
      is_active: u.is_active,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) {
      showToast("Name and email are required", "error");
      return;
    }
    if (!editingUser && form.password.length < 8) {
      showToast("Password must be at least 8 characters", "error");
      return;
    }

    setSaving(true);
    try {
      if (editingUser) {
        const payload = {
          name: form.name.trim(),
          email: form.email.trim(),
          role: form.role,
          is_active: form.is_active,
        };
        if (form.password.trim()) payload.password = form.password;
        await api.users.update(editingUser.id, payload);
        showToast("User updated successfully", "success");
      } else {
        await api.users.create({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
          is_active: form.is_active,
        });
        showToast("User created successfully", "success");
      }
      setModalOpen(false);
      loadUsers();
    } catch (err) {
      showToast(err.message || "Failed to save user", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (u) => {
    try {
      await api.users.updateStatus(u.id, !u.is_active);
      showToast(`${u.name} ${!u.is_active ? "activated" : "deactivated"}`, "success");
      loadUsers();
    } catch (err) {
      showToast(err.message || "Could not update user status", "error");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.users.remove(deleteTarget.id);
      showToast(`Deleted user ${deleteTarget.name}`, "success");
      setDeleteTarget(null);
      loadUsers();
    } catch (err) {
      showToast(err.message || "Failed to delete user", "error");
    }
  };

  const columns = [
    {
      key: "name",
      header: "User",
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600 }}>{row.name}</div>
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{row.email}</div>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (row) => {
        const style = ROLE_COLORS[row.role] || ROLE_COLORS.DEVELOPER;
        return (
          <span className="badge" style={{ color: style.color, backgroundColor: style.bg }}>
            <Shield size={11} />
            {ROLE_LABELS[row.role] || row.role}
          </span>
        );
      },
    },
    {
      key: "is_active",
      header: "Status",
      render: (row) => (
        <span
          className="badge"
          style={{
            color: row.is_active ? "var(--success)" : "var(--danger)",
            backgroundColor: row.is_active ? "var(--success-soft)" : "var(--danger-soft)",
          }}
        >
          {row.is_active ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      key: "created_at",
      header: "Joined",
      render: (row) => (
        <span style={{ color: "var(--text-muted)", fontSize: 12.5 }}>
          {new Date(row.created_at).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      thStyle: { textAlign: "right" },
      tdStyle: { textAlign: "right" },
      render: (row) => (
        <div style={{ display: "inline-flex", gap: 6 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => openEditModal(row)}
            title="Edit user"
          >
            <Edit2 size={13} />
            Edit
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={currentUser?.id === row.id}
            onClick={() => handleToggleStatus(row)}
            title={row.is_active ? "Deactivate user" : "Activate user"}
          >
            {row.is_active ? <UserX size={13} /> : <UserCheck size={13} />}
            {row.is_active ? "Deactivate" : "Activate"}
          </button>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            disabled={currentUser?.id === row.id}
            onClick={() => setDeleteTarget(row)}
            title="Delete user"
          >
            <Trash2 size={13} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <AppShell allowedRoles={["ADMIN"]}>
      <div className="page-header">
        <div>
          <h1 className="page-title">User Management</h1>
          <p className="page-subtitle">
            Create accounts, assign workspace roles, and manage active access across ORBIT.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreateModal}>
          <Plus size={15} />
          Create User
        </button>
      </div>

      <FilterPanel
        hasActiveFilters={Boolean(search || roleFilter || statusFilter)}
        onReset={() => {
          setSearch("");
          setRoleFilter("");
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
          placeholder="Search users by name or email..."
        />
        <select
          className="form-select"
          style={{ width: 180 }}
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Roles</option>
          <option value="ADMIN">Admin</option>
          <option value="PROJECT_MANAGER">Project Manager</option>
          <option value="DEVELOPER">Developer</option>
        </select>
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
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </FilterPanel>

      <DataTable
        columns={columns}
        rows={users}
        loading={loading}
        emptyTitle="No users match your filters"
        emptyDescription="Create a new user or clear your active filters."
        pagination={{
          page,
          totalPages,
          total,
          pageSize,
          onPageChange: setPage,
        }}
      />

      {/* Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingUser ? "Edit User" : "Create User"}
        subtitle={editingUser ? `Update account settings for ${editingUser.email}` : "Provision a new workspace member"}
      >
        <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <FormField label="Full Name" required>
            <input
              type="text"
              className="form-input"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              required
            />
          </FormField>

          <FormField label="Email Address" required>
            <input
              type="email"
              className="form-input"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              required
            />
          </FormField>

          <FormField label={editingUser ? "New Password (leave blank to keep)" : "Password"} required={!editingUser}>
            <input
              type="password"
              className="form-input"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              placeholder="Minimum 8 characters"
            />
          </FormField>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <FormField label="Role" required>
              <select
                className="form-select"
                value={form.role}
                onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
              >
                <option value="ADMIN">Admin</option>
                <option value="PROJECT_MANAGER">Project Manager</option>
                <option value="DEVELOPER">Developer</option>
              </select>
            </FormField>

            <FormField label="Account Status">
              <select
                className="form-select"
                value={form.is_active ? "true" : "false"}
                onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.value === "true" }))}
              >
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </FormField>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : editingUser ? "Save Changes" : "Create User"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete User Account"
        subtitle="This action permanently removes the user record."
        maxWidth={420}
      >
        <p style={{ fontSize: 13.5, color: "var(--text-muted)", marginBottom: 18 }}>
          Are you sure you want to delete <strong style={{ color: "var(--text-main)" }}>{deleteTarget?.name}</strong>?
        </p>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
          <button type="button" className="btn btn-secondary" onClick={() => setDeleteTarget(null)}>
            Cancel
          </button>
          <button type="button" className="btn btn-danger" onClick={handleConfirmDelete}>
            Delete User
          </button>
        </div>
      </Modal>
    </AppShell>
  );
}

export default function UsersPage() {
  return (
    <Suspense fallback={<LoadingSkeleton variant="dashboard" />}>
      <UsersPageContent />
    </Suspense>
  );
}
