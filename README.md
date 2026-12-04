# ORBIT — Intelligent Team Workspace

**Assessment Organization:** APPZEON  
**Application Type:** Full-Stack Project & Team Management SaaS Platform  

ORBIT is a centralized, role-scoped workspace where organizations organize projects, manage engineering tasks, review deliverables, audit activity history, and track real-time performance metrics backed by PostgreSQL.

---

## Features

- **JWT Authentication & Bcrypt Security:** Registration, login, logout, profile updates, and password rotation with `bcrypt` hashing and signed HS256 JWTs.
- **Backend-Enforced Role-Based Access Control (RBAC):**
  - **Admin:** Full user directory CRUD, role assignment, account activation/deactivation, project creation/deletion, manager & developer allocation, and organization-wide analytics.
  - **Project Manager:** Scoped to assigned projects; create/edit/delete tasks within their projects, assign tasks to project developers, review submitted work (`IN_REVIEW` -> `COMPLETED`), monitor developer workload, and view project analytics.
  - **Developer:** Scoped strictly to assigned projects and personally assigned tasks (with backend IDOR protection preventing access to other developers' tasks), update task status, submit completed work for review (`IN_REVIEW`), comment on tasks, and view personal task stats & activity timeline.
- **Dual Task Views:** Interactive **Table View** (with search, status/priority/overdue filters, due-date sorting, pagination) and **Kanban Board View** across `Pending`, `In Progress`, `In Review`, and `Completed`.
- **Task Details & Audit Trail:** Dedicated task detail view with live comments and chronological `ActivityLogs` tracking task creation, status transitions, priority changes, and developer reassignments.
- **Dynamic PostgreSQL Analytics:** Real-time dashboard metrics and Recharts visualizations (`Task Status Distribution`, `Project Progress Comparison`, and `Task Priority Distribution`) computed directly from PostgreSQL records.
- **Automated Backend Testing:** Pytest + FastAPI `TestClient` suite executed against an isolated PostgreSQL test database (`orbit_test_db`).

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | Next.js 14 (App Router), React 18, JavaScript, HTML5, CSS3, Recharts, Lucide React |
| **Backend** | Python 3.10+, FastAPI, SQLAlchemy 2.0, Pydantic v2, Uvicorn |
| **Database** | PostgreSQL 17 (`psycopg2-binary`) |
| **Security** | JWT (`PyJWT`), Password Hashing (`bcrypt`) |
| **Testing** | Pytest, FastAPI `TestClient` (`httpx`) |

---

## Architecture

```text
+-------------------------------------------------------------------+
|                     Next.js 14 App Router UI                      |
|  (/login, /register, /admin, /manager, /developer,                |
|   /users, /projects, /projects/[id], /tasks, /tasks/[id], /profile)|
+----------------------------------+--------------------------------+
                                   | REST + Bearer JWT
                                   v
+-------------------------------------------------------------------+
|                        FastAPI Application                        |
|  Routers: auth, users, projects, tasks, comments, activities,     |
|           dashboard                                               |
|  Dependencies: get_current_user, require_roles,                   |
|                ensure_project_access, ensure_task_access          |
|  Services: analytics.py, seed.py, serializers.py                  |
+----------------------------------+--------------------------------+
                                   | SQLAlchemy 2.0 ORM
                                   v
+-------------------------------------------------------------------+
|                           PostgreSQL 17                           |
|  users, projects, project_developers, tasks, comments,            |
|  activity_logs                                                    |
+-------------------------------------------------------------------+
```

---

## Database Schema & Relationships

1. **`users`**: `id`, `name`, `email` (unique), `hashed_password`, `role` (`ADMIN`, `PROJECT_MANAGER`, `DEVELOPER`), `is_active`, `created_at`, `updated_at`
2. **`projects`**: `id`, `name`, `description`, `manager_id` (FK -> `users.id` ON DELETE SET NULL), `start_date`, `end_date`, `status` (`PLANNING`, `ACTIVE`, `ON_HOLD`, `COMPLETED`, `ARCHIVED`), `created_at`, `updated_at`
3. **`project_developers`**: `id`, `project_id` (FK -> `projects.id` ON DELETE CASCADE), `developer_id` (FK -> `users.id` ON DELETE CASCADE), unique constraint `(project_id, developer_id)`
4. **`tasks`**: `id`, `title`, `description`, `project_id` (FK -> `projects.id` ON DELETE CASCADE), `assigned_developer_id` (FK -> `users.id` ON DELETE SET NULL), `priority` (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), `status` (`PENDING`, `IN_PROGRESS`, `IN_REVIEW`, `COMPLETED`), `start_date`, `due_date`, `created_at`, `updated_at`
5. **`comments`**: `id`, `task_id` (FK -> `tasks.id` ON DELETE CASCADE), `user_id` (FK -> `users.id` ON DELETE CASCADE), `content`, `created_at`
6. **`activity_logs`**: `id`, `task_id` (FK -> `tasks.id` ON DELETE CASCADE), `user_id` (FK -> `users.id` ON DELETE SET NULL), `action`, `old_value`, `new_value`, `created_at`

### Indexing Decisions

- **`users(email)`** (unique index) & **`users(role, is_active)`**: Accelerates authentication lookups by email and Admin user filtering by role and active state.
- **`projects(manager_id, status)`**: Optimizes Project Manager dashboard scoping (`WHERE manager_id = ?`) and status filtering without full table scans.
- **`project_developers(developer_id, project_id)`** & unique `(project_id, developer_id)`: Prevents duplicate team memberships and enables fast bidirectional lookups for Developer project visibility and task assignment validation.
- **`tasks(project_id, status)`**, **`tasks(assigned_developer_id, status)`**, and **`tasks(status, due_date)`**: Composite indexes aligned with the platform's most frequent query patterns—per-project progress aggregations, Developer task isolation (`WHERE assigned_developer_id = ?`), and overdue task detection (`status != 'COMPLETED' AND due_date < CURRENT_DATE`).
- **`comments(task_id, created_at)`** & **`activity_logs(task_id, created_at)`**: Supports chronological loading of task discussions and audit timelines on `/tasks/[id]`.

---

## Prerequisites

- **Python** 3.10+
- **Node.js** 18+ and **npm**
- **PostgreSQL** 14+ (tested on PostgreSQL 17.6)
- **Bash** (macOS/Linux terminal, WSL, or Git Bash on Windows)

---

## Environment Setup

1. Copy the example environment file:
   ```bash
   cp .env.example .env
   ```
2. Update `.env` with your PostgreSQL connection string and a strong `JWT_SECRET_KEY`:
   ```env
   DATABASE_URL=postgresql+psycopg2://postgres:postgres@localhost:5432/orbit_db
   TEST_DATABASE_URL=postgresql+psycopg2://postgres:postgres@localhost:5432/orbit_test_db
   JWT_SECRET_KEY=replace-with-secure-random-key
   ```
3. Ensure PostgreSQL is running and create the databases (`orbit_db` and `orbit_test_db`):
   ```sql
   CREATE DATABASE orbit_db;
   CREATE DATABASE orbit_test_db;
   ```

---

## Installation Instructions

### Backend
```bash
cd backend
python -m venv .venv
# Linux/macOS: source .venv/bin/activate
# Windows Git Bash: source .venv/Scripts/activate
pip install -r requirements.txt
```

### Frontend
```bash
cd frontend
npm install
npm run build
```

---

## Running & Stopping the Application

### Ports
- **Frontend (Next.js):** `http://localhost:3000`
- **Backend (FastAPI):** `http://localhost:8000`
- **PostgreSQL:** `5432` (or `5433` if using a secondary local cluster)

### Start Both Services
```bash
./start.sh
```
`start.sh` verifies dependencies and `.env`, prevents duplicate instances via `.pids/`, ensures PostgreSQL is ready, launches FastAPI and Next.js, waits for `/health`, and prints service URLs.

### Stop Both Services
```bash
./stop.sh
```
`stop.sh` gracefully terminates only the processes tracked in `.pids/` along with their child processes and cleans up PID files.

---

## API Documentation

Interactive Swagger / OpenAPI documentation is available while the backend is running:

- **Swagger UI:** [http://localhost:8000/docs](http://localhost:8000/docs)
- **ReDoc:** [http://localhost:8000/redoc](http://localhost:8000/redoc)

API router groups:
- **Authentication:** `/api/v1/auth/*`
- **Users:** `/api/v1/users/*`
- **Projects:** `/api/v1/projects/*`
- **Tasks:** `/api/v1/tasks/*`
- **Comments:** `/api/v1/tasks/{task_id}/comments`
- **Activity Logs:** `/api/v1/tasks/{task_id}/activities`, `/api/v1/activities/me`
- **Dashboard Analytics:** `/api/v1/dashboard`, `/api/v1/dashboard/summary`, `/api/v1/dashboard/status-distribution`, `/api/v1/dashboard/priority-distribution`, `/api/v1/dashboard/project-progress`

---

## Automated Testing

Run the Pytest suite against the isolated `orbit_test_db` database:

```bash
cd backend
# Windows: .venv\Scripts\pytest.exe -v
# Linux/macOS: .venv/bin/pytest -v
pytest -v
```

Covered test cases (`backend/tests/test_orbit.py`):
1. User registration and login (`201` / `200`, bcrypt verification, no password hash leakage).
2. Invalid login credentials & deactivated account rejection (`401` / `403`).
3. JWT authentication enforcement (`401` on missing/forged tokens, `200` on valid token).
4. Admin-only user management (`403` for PM/Developer, full CRUD for Admin).
5. Project creation and role-scoped retrieval (`200` for assigned PM/Developer, `403` for unassigned users).
6. Task creation and project-member developer assignment (`400` for non-member developer, activity log creation).
7. Strict Developer IDOR protection (Developer cannot view, update, or comment on another developer's task -> `403`).
8. Invalid task input (`422` for inverted dates) and unauthorized role mutations (`403`).
9. Comments, activity logs, and dynamic PostgreSQL dashboard analytics verification.

---

## Demo Accounts (Seeded Automatically on Empty DB)

When `SEED_DEMO_DATA=true`, ORBIT seeds initial projects, tasks, comments, and activity records for these accounts:

| Role | Email | Password |
|---|---|---|
| **Admin** | `admin@orbit.app` | `Admin@123` |
| **Project Manager** | `manager@orbit.app` | `Manager@123` |
| **Developer 1** | `dev1@orbit.app` | `Developer@123` |
| **Developer 2** | `dev2@orbit.app` | `Developer@123` |
