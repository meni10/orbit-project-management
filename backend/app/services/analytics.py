"""Dynamic PostgreSQL analytics queries scoped by user role."""

from datetime import date
from typing import Dict, List

from sqlalchemy.orm import Session, joinedload

from app.models.activity import ActivityLog
from app.models.comment import Comment
from app.models.project import Project, ProjectDeveloper, ProjectStatus
from app.models.task import Task, TaskPriority, TaskStatus
from app.models.user import User, UserRole
from app.schemas.dashboard import (
    DashboardMetrics,
    DashboardResponse,
    DeveloperWorkloadItem,
    PriorityDistributionItem,
    ProjectProgressItem,
    StatusDistributionItem,
)
from app.services.serializers import (
    is_task_overdue,
    serialize_activity,
    serialize_comment,
    serialize_project,
    serialize_task,
)


STATUS_LABELS: Dict[str, str] = {
    TaskStatus.PENDING.value: "Pending",
    TaskStatus.IN_PROGRESS.value: "In Progress",
    TaskStatus.IN_REVIEW.value: "In Review",
    TaskStatus.COMPLETED.value: "Completed",
}

PRIORITY_LABELS: Dict[str, str] = {
    TaskPriority.LOW.value: "Low",
    TaskPriority.MEDIUM.value: "Medium",
    TaskPriority.HIGH.value: "High",
    TaskPriority.CRITICAL.value: "Critical",
}


def get_scoped_projects(db: Session, user: User) -> List[Project]:
    """Return projects visible to the given user."""
    query = db.query(Project).options(
        joinedload(Project.manager),
        joinedload(Project.developer_links).joinedload(ProjectDeveloper.developer),
        joinedload(Project.tasks),
    )
    if user.role == UserRole.ADMIN.value:
        return query.order_by(Project.updated_at.desc()).all()
    if user.role == UserRole.PROJECT_MANAGER.value:
        return query.filter(Project.manager_id == user.id).order_by(Project.updated_at.desc()).all()

    return (
        query.join(ProjectDeveloper, ProjectDeveloper.project_id == Project.id)
        .filter(ProjectDeveloper.developer_id == user.id)
        .order_by(Project.updated_at.desc())
        .all()
    )


def get_scoped_tasks(db: Session, user: User) -> List[Task]:
    """Return tasks visible to the given user."""
    query = db.query(Task).options(
        joinedload(Task.project),
        joinedload(Task.assigned_developer),
        joinedload(Task.comments),
    )
    if user.role == UserRole.ADMIN.value:
        return query.order_by(Task.updated_at.desc()).all()
    if user.role == UserRole.PROJECT_MANAGER.value:
        return (
            query.join(Project, Project.id == Task.project_id)
            .filter(Project.manager_id == user.id)
            .order_by(Task.updated_at.desc())
            .all()
        )
    return query.filter(Task.assigned_developer_id == user.id).order_by(Task.updated_at.desc()).all()


def build_dashboard_data(db: Session, user: User) -> DashboardResponse:
    """Calculate all dashboard metrics and chart datasets directly from PostgreSQL."""
    today = date.today()
    projects = get_scoped_projects(db, user)
    tasks = get_scoped_tasks(db, user)

    total_users = 0
    active_users = 0
    if user.role == UserRole.ADMIN.value:
        total_users = db.query(User).count()
        active_users = db.query(User).filter(User.is_active.is_(True)).count()

    total_projects = len(projects)
    active_projects = sum(1 for p in projects if p.status == ProjectStatus.ACTIVE.value)

    total_tasks = len(tasks)
    pending_tasks = sum(1 for t in tasks if t.status == TaskStatus.PENDING.value)
    in_progress_tasks = sum(1 for t in tasks if t.status == TaskStatus.IN_PROGRESS.value)
    in_review_tasks = sum(1 for t in tasks if t.status == TaskStatus.IN_REVIEW.value)
    completed_tasks = sum(1 for t in tasks if t.status == TaskStatus.COMPLETED.value)
    overdue_tasks = sum(1 for t in tasks if is_task_overdue(t, today))
    completion_pct = round((completed_tasks / total_tasks) * 100, 1) if total_tasks > 0 else 0.0

    metrics = DashboardMetrics(
        total_users=total_users,
        active_users=active_users,
        total_projects=total_projects,
        active_projects=active_projects,
        total_tasks=total_tasks,
        pending_tasks=pending_tasks,
        in_progress_tasks=in_progress_tasks,
        in_review_tasks=in_review_tasks,
        completed_tasks=completed_tasks,
        overdue_tasks=overdue_tasks,
        completion_percentage=completion_pct,
    )

    status_counts = {
        TaskStatus.PENDING.value: pending_tasks,
        TaskStatus.IN_PROGRESS.value: in_progress_tasks,
        TaskStatus.IN_REVIEW.value: in_review_tasks,
        TaskStatus.COMPLETED.value: completed_tasks,
    }
    status_distribution = [
        StatusDistributionItem(status=key, label=STATUS_LABELS[key], count=status_counts[key])
        for key in [
            TaskStatus.PENDING.value,
            TaskStatus.IN_PROGRESS.value,
            TaskStatus.IN_REVIEW.value,
            TaskStatus.COMPLETED.value,
        ]
    ]

    priority_counts = {p.value: 0 for p in TaskPriority}
    for task in tasks:
        if task.priority in priority_counts:
            priority_counts[task.priority] += 1
    priority_distribution = [
        PriorityDistributionItem(
            priority=p.value, label=PRIORITY_LABELS[p.value], count=priority_counts[p.value]
        )
        for p in [
            TaskPriority.LOW,
            TaskPriority.MEDIUM,
            TaskPriority.HIGH,
            TaskPriority.CRITICAL,
        ]
    ]

    project_progress: List[ProjectProgressItem] = []
    for proj in projects:
        proj_tasks = proj.tasks or []
        p_total = len(proj_tasks)
        p_comp = sum(1 for t in proj_tasks if t.status == TaskStatus.COMPLETED.value)
        p_prog = sum(1 for t in proj_tasks if t.status == TaskStatus.IN_PROGRESS.value)
        p_pend = sum(1 for t in proj_tasks if t.status == TaskStatus.PENDING.value)
        p_rev = sum(1 for t in proj_tasks if t.status == TaskStatus.IN_REVIEW.value)
        pct = round((p_comp / p_total) * 100, 1) if p_total > 0 else 0.0
        project_progress.append(
            ProjectProgressItem(
                project_id=proj.id,
                project_name=proj.name,
                total_tasks=p_total,
                completed_tasks=p_comp,
                in_progress_tasks=p_prog,
                pending_tasks=p_pend,
                in_review_tasks=p_rev,
                completion_percentage=pct,
                status=proj.status,
            )
        )

    # Developer workload (for Admin and PM)
    developer_workload: List[DeveloperWorkloadItem] = []
    if user.role in (UserRole.ADMIN.value, UserRole.PROJECT_MANAGER.value):
        dev_map: Dict[int, Dict] = {}
        for proj in projects:
            for link in proj.developer_links:
                if link.developer and link.developer.id not in dev_map:
                    dev_map[link.developer.id] = {
                        "developer": link.developer,
                        "total": 0,
                        "completed": 0,
                        "active": 0,
                        "overdue": 0,
                    }
        for task in tasks:
            if task.assigned_developer_id and task.assigned_developer:
                if task.assigned_developer_id not in dev_map:
                    dev_map[task.assigned_developer_id] = {
                        "developer": task.assigned_developer,
                        "total": 0,
                        "completed": 0,
                        "active": 0,
                        "overdue": 0,
                    }
                entry = dev_map[task.assigned_developer_id]
                entry["total"] += 1
                if task.status == TaskStatus.COMPLETED.value:
                    entry["completed"] += 1
                else:
                    entry["active"] += 1
                if is_task_overdue(task, today):
                    entry["overdue"] += 1

        for dev_id, entry in dev_map.items():
            dev = entry["developer"]
            total_d = entry["total"]
            rate = round((entry["completed"] / total_d) * 100, 1) if total_d > 0 else 0.0
            developer_workload.append(
                DeveloperWorkloadItem(
                    developer_id=dev_id,
                    developer_name=dev.name,
                    developer_email=dev.email,
                    total_tasks=total_d,
                    completed_tasks=entry["completed"],
                    active_tasks=entry["active"],
                    overdue_tasks=entry["overdue"],
                    completion_rate=rate,
                )
            )
        developer_workload.sort(key=lambda d: (-d.active_tasks, d.developer_name))

    # Upcoming deadlines: incomplete tasks sorted by due_date ascending
    upcoming_raw = sorted(
        [t for t in tasks if t.status != TaskStatus.COMPLETED.value and t.due_date is not None],
        key=lambda t: t.due_date,
    )[:6]
    upcoming_deadlines = [serialize_task(t, today) for t in upcoming_raw]

    task_ids = [t.id for t in tasks]
    recent_activities = []
    recent_comments = []
    if task_ids:
        act_rows = (
            db.query(ActivityLog)
            .options(joinedload(ActivityLog.user), joinedload(ActivityLog.task))
            .filter(ActivityLog.task_id.in_(task_ids))
            .order_by(ActivityLog.created_at.desc())
            .limit(10)
            .all()
        )
        recent_activities = [serialize_activity(a) for a in act_rows]

        comm_rows = (
            db.query(Comment)
            .options(joinedload(Comment.user))
            .filter(Comment.task_id.in_(task_ids))
            .order_by(Comment.created_at.desc())
            .limit(8)
            .all()
        )
        recent_comments = [serialize_comment(c) for c in comm_rows]

    recent_projects = [serialize_project(p) for p in projects[:5]]

    return DashboardResponse(
        role=user.role,
        metrics=metrics,
        status_distribution=status_distribution,
        priority_distribution=priority_distribution,
        project_progress=project_progress,
        developer_workload=developer_workload,
        recent_projects=recent_projects,
        upcoming_deadlines=upcoming_deadlines,
        recent_activities=recent_activities,
        recent_comments=recent_comments,
    )
