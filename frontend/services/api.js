const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

const TOKEN_KEY = "orbit_access_token";
const USER_KEY = "orbit_user";

export function getStoredToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredSession(token, user) {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearStoredSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getStoredUser() {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function getDashboardPathForRole(role) {
  switch (role) {
    case "ADMIN":
      return "/admin";
    case "PROJECT_MANAGER":
      return "/manager";
    case "DEVELOPER":
      return "/developer";
    default:
      return "/login";
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  let data = null;
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await res.json();
  }

  if (!res.ok) {
    if (res.status === 401 && typeof window !== "undefined") {
      const currentPath = window.location.pathname;
      if (currentPath !== "/login" && currentPath !== "/register") {
        clearStoredSession();
      }
    }
    const message = data?.detail || data?.error || `Request failed (${res.status})`;
    const err = new Error(message);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

function buildQuery(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== "") {
      sp.set(key, String(val));
    }
  });
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

export const api = {
  auth: {
    login: (payload) => request("/auth/login", { method: "POST", body: JSON.stringify(payload) }),
    register: (payload) => request("/auth/register", { method: "POST", body: JSON.stringify(payload) }),
    logout: () => request("/auth/logout", { method: "POST" }),
    me: () => request("/auth/me"),
    updateProfile: (payload) => request("/auth/me", { method: "PATCH", body: JSON.stringify(payload) }),
    changePassword: (payload) =>
      request("/auth/change-password", { method: "POST", body: JSON.stringify(payload) }),
  },
  dashboard: {
    get: () => request("/dashboard"),
  },
  users: {
    list: (params) => request(`/users${buildQuery(params)}`),
    create: (payload) => request("/users", { method: "POST", body: JSON.stringify(payload) }),
    update: (id, payload) => request(`/users/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
    updateRole: (id, role) =>
      request(`/users/${id}/role`, { method: "PATCH", body: JSON.stringify({ role }) }),
    updateStatus: (id, is_active) =>
      request(`/users/${id}/status`, { method: "PATCH", body: JSON.stringify({ is_active }) }),
    remove: (id) => request(`/users/${id}`, { method: "DELETE" }),
  },
  projects: {
    list: (params) => request(`/projects${buildQuery(params)}`),
    get: (id) => request(`/projects/${id}`),
    create: (payload) => request("/projects", { method: "POST", body: JSON.stringify(payload) }),
    update: (id, payload) => request(`/projects/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
    assignDevelopers: (id, developer_ids) =>
      request(`/projects/${id}/developers`, {
        method: "PUT",
        body: JSON.stringify({ developer_ids }),
      }),
    remove: (id) => request(`/projects/${id}`, { method: "DELETE" }),
  },
  tasks: {
    list: (params) => request(`/tasks${buildQuery(params)}`),
    get: (id) => request(`/tasks/${id}`),
    create: (payload) => request("/tasks", { method: "POST", body: JSON.stringify(payload) }),
    update: (id, payload) => request(`/tasks/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
    updateStatus: (id, status) =>
      request(`/tasks/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
    assign: (id, assigned_developer_id) =>
      request(`/tasks/${id}/assign`, {
        method: "PATCH",
        body: JSON.stringify({ assigned_developer_id }),
      }),
    remove: (id) => request(`/tasks/${id}`, { method: "DELETE" }),
    comments: (id) => request(`/tasks/${id}/comments`),
    addComment: (id, content) =>
      request(`/tasks/${id}/comments`, { method: "POST", body: JSON.stringify({ content }) }),
    activities: (id) => request(`/tasks/${id}/activities`),
  },
  activities: {
    me: (limit = 20) => request(`/activities/me?limit=${limit}`),
  },
};
