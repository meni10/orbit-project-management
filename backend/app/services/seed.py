"""Idempotent demonstration data seeder for ORBIT."""

from datetime import date, timedelta

from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.activity import ActivityLog
from app.models.comment import Comment
from app.models.project import Project, ProjectDeveloper, ProjectStatus
from app.models.task import Task, TaskPriority, TaskStatus
from app.models.user import User, UserRole


def seed_demo_data(db: Session) -> None:
    """Seed demo accounts, projects, tasks, comments, and activity logs if database is empty."""
    existing_user = db.query(User).first()
    if existing_user is not None:
        return

    today = date.today()

    # Demo Accounts (Section 15: 1 Admin, 1 Project Manager, 2 Developers)
    admin = User(
        name="Elena Vance",
        email="admin@orbit.app",
        hashed_password=hash_password("Admin@123"),
        role=UserRole.ADMIN.value,
        is_active=True,
    )
    pm = User(
        name="Marcus Chen",
        email="manager@orbit.app",
        hashed_password=hash_password("Manager@123"),
        role=UserRole.PROJECT_MANAGER.value,
        is_active=True,
    )
    dev1 = User(
        name="Aria Patel",
        email="dev1@orbit.app",
        hashed_password=hash_password("Developer@123"),
        role=UserRole.DEVELOPER.value,
        is_active=True,
    )
    dev2 = User(
        name="Liam O'Connor",
        email="dev2@orbit.app",
        hashed_password=hash_password("Developer@123"),
        role=UserRole.DEVELOPER.value,
        is_active=True,
    )

    db.add_all([admin, pm, dev1, dev2])
    db.flush()

    # Projects
    p1 = Project(
        name="Orbit Core Platform v2",
        description="Next-generation multi-tenant API gateway, RBAC enforcement layer, and real-time analytics engine.",
        manager_id=pm.id,
        start_date=today - timedelta(days=25),
        end_date=today + timedelta(days=35),
        status=ProjectStatus.ACTIVE.value,
    )
    p2 = Project(
        name="Appzeon Telemetry Dashboard",
        description="Executive telemetry workspace featuring interactive Recharts visualizations and latency tracking.",
        manager_id=pm.id,
        start_date=today - timedelta(days=14),
        end_date=today + timedelta(days=45),
        status=ProjectStatus.ACTIVE.value,
    )
    p3 = Project(
        name="Zero-Trust Auth Migration",
        description="Migrate legacy session tokens to short-lived HS256 JWTs with bcrypt password rotation.",
        manager_id=pm.id,
        start_date=today - timedelta(days=40),
        end_date=today - timedelta(days=2),
        status=ProjectStatus.COMPLETED.value,
    )

    db.add_all([p1, p2, p3])
    db.flush()

    # Project Developer Memberships
    memberships = [
        ProjectDeveloper(project_id=p1.id, developer_id=dev1.id),
        ProjectDeveloper(project_id=p1.id, developer_id=dev2.id),
        ProjectDeveloper(project_id=p2.id, developer_id=dev1.id),
        ProjectDeveloper(project_id=p2.id, developer_id=dev2.id),
        ProjectDeveloper(project_id=p3.id, developer_id=dev1.id),
    ]
    db.add_all(memberships)
    db.flush()

    # Tasks across projects and statuses (including overdue, in_review, in_progress, pending, completed)
    tasks = [
        Task(
            title="Implement JWT refresh & role middleware",
            description="Enforce strict role-based dependencies across FastAPI routers and verify token expiry handling.",
            project_id=p1.id,
            assigned_developer_id=dev1.id,
            priority=TaskPriority.CRITICAL.value,
            status=TaskStatus.COMPLETED.value,
            start_date=today - timedelta(days=20),
            due_date=today - timedelta(days=5),
        ),
        Task(
            title="Optimize PostgreSQL composite indexes for task filtering",
            description="Add composite indexes on (project_id, status) and (status, due_date) and benchmark query plans.",
            project_id=p1.id,
            assigned_developer_id=dev1.id,
            priority=TaskPriority.HIGH.value,
            status=TaskStatus.IN_REVIEW.value,
            start_date=today - timedelta(days=7),
            due_date=today + timedelta(days=2),
        ),
        Task(
            title="Build Kanban drag-free status transition board",
            description="Create responsive 4-column Kanban board with inline priority badges and instant API updates.",
            project_id=p1.id,
            assigned_developer_id=dev2.id,
            priority=TaskPriority.HIGH.value,
            status=TaskStatus.IN_PROGRESS.value,
            start_date=today - timedelta(days=4),
            due_date=today + timedelta(days=4),
        ),
        Task(
            title="Add rate limiting on authentication endpoints",
            description="Protect /auth/login and /auth/register against brute-force attempts.",
            project_id=p1.id,
            assigned_developer_id=dev2.id,
            priority=TaskPriority.MEDIUM.value,
            status=TaskStatus.PENDING.value,
            start_date=today - timedelta(days=5),
            due_date=today - timedelta(days=1),  # Overdue task
        ),
        Task(
            title="Integrate Recharts project progress bar chart",
            description="Connect Project Progress Comparison bar chart to /api/v1/dashboard endpoint.",
            project_id=p2.id,
            assigned_developer_id=dev1.id,
            priority=TaskPriority.MEDIUM.value,
            status=TaskStatus.IN_PROGRESS.value,
            start_date=today - timedelta(days=3),
            due_date=today + timedelta(days=6),
        ),
        Task(
            title="Design skeleton loaders for analytics tables",
            description="Ensure all table and dashboard metric cards render clean skeleton states during async fetch.",
            project_id=p2.id,
            assigned_developer_id=dev2.id,
            priority=TaskPriority.LOW.value,
            status=TaskStatus.PENDING.value,
            start_date=today,
            due_date=today + timedelta(days=10),
        ),
        Task(
            title="Audit bcrypt cost factor & password policy",
            description="Verify minimum 8-character password validation and bcrypt work factor across user creation flows.",
            project_id=p3.id,
            assigned_developer_id=dev1.id,
            priority=TaskPriority.HIGH.value,
            status=TaskStatus.COMPLETED.value,
            start_date=today - timedelta(days=30),
            due_date=today - timedelta(days=10),
        ),
        Task(
            title="Document Swagger OpenAPI tags and schemas",
            description="Add rich descriptions and response schemas for all 7 API router groups.",
            project_id=p3.id,
            assigned_developer_id=dev1.id,
            priority=TaskPriority.MEDIUM.value,
            status=TaskStatus.COMPLETED.value,
            start_date=today - timedelta(days=18),
            due_date=today - timedelta(days=4),
        ),
    ]
    db.add_all(tasks)
    db.flush()

    # Comments
    comments = [
        Comment(
            task_id=tasks[1].id,
            user_id=dev1.id,
            content="Composite indexes added on tasks(project_id, status) and tasks(status, due_date). Ready for PM review.",
        ),
        Comment(
            task_id=tasks[1].id,
            user_id=pm.id,
            content="Reviewed the query execution plan — looks solid. Checking test coverage next.",
        ),
        Comment(
            task_id=tasks[2].id,
            user_id=dev2.id,
            content="Kanban columns and status transitions are wired up; polishing mobile breakpoints now.",
        ),
        Comment(
            task_id=tasks[3].id,
            user_id=pm.id,
            content="Please prioritize this item today since it passed yesterday's target date.",
        ),
    ]
    db.add_all(comments)

    # Activity Logs
    activities = [
        ActivityLog(
            task_id=tasks[0].id,
            user_id=pm.id,
            action="Task created",
            old_value=None,
            new_value="PENDING",
        ),
        ActivityLog(
            task_id=tasks[0].id,
            user_id=dev1.id,
            action="Status changed",
            old_value="IN_PROGRESS",
            new_value="IN_REVIEW",
        ),
        ActivityLog(
            task_id=tasks[0].id,
            user_id=pm.id,
            action="Status changed",
            old_value="IN_REVIEW",
            new_value="COMPLETED",
        ),
        ActivityLog(
            task_id=tasks[1].id,
            user_id=pm.id,
            action="Assigned developer",
            old_value="Unassigned",
            new_value=dev1.name,
        ),
        ActivityLog(
            task_id=tasks[1].id,
            user_id=dev1.id,
            action="Status changed",
            old_value="IN_PROGRESS",
            new_value="IN_REVIEW",
        ),
        ActivityLog(
            task_id=tasks[2].id,
            user_id=dev2.id,
            action="Status changed",
            old_value="PENDING",
            new_value="IN_PROGRESS",
        ),
    ]
    db.add_all(activities)
    db.commit()
