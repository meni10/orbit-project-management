"""Shared serialization and activity logging helpers."""

from datetime import date
from typing import List, Optional

from sqlalchemy.orm import Session

from app.models.activity import ActivityLog
from app.models.comment import Comment
from app.models.project import Project
from app.models.task import Task, TaskStatus
from app.models.user import User
from app.schemas.comment import ActivityOut, CommentOut
from app.schemas.project import ProjectOut
from app.schemas.task import TaskOut, TaskProjectSummary
from app.schemas.user import UserSummary


def is_task_overdue(task: Task, today: Optional[date] = None) -> bool:
    """Return True if a task has a past due_date and is not COMPLETED."""
    ref_date = today or date.today()
    return (
        task.due_date is not None
        and task.due_date < ref_date
        and task.status != TaskStatus.COMPLETED.value
    )


def serialize_project(project: Project) -> ProjectOut:
    """Convert a Project ORM object with relationships into ProjectOut."""
    developers = [
        UserSummary.model_validate(link.developer)
        for link in project.developer_links
        if link.developer is not None
    ]
    tasks = project.tasks or []
    total_tasks = len(tasks)
    completed_tasks = sum(1 for t in tasks if t.status == TaskStatus.COMPLETED.value)
    progress = round((completed_tasks / total_tasks) * 100, 1) if total_tasks > 0 else 0.0

    return ProjectOut(
        id=project.id,
        name=project.name,
        description=project.description,
        manager_id=project.manager_id,
        manager=UserSummary.model_validate(project.manager) if project.manager else None,
        developers=developers,
        start_date=project.start_date,
        end_date=project.end_date,
        status=project.status,
        task_count=total_tasks,
        completed_task_count=completed_tasks,
        progress_percentage=progress,
        created_at=project.created_at,
        updated_at=project.updated_at,
    )


def serialize_task(task: Task, today: Optional[date] = None) -> TaskOut:
    """Convert a Task ORM object into TaskOut with computed overdue & comment count."""
    return TaskOut(
        id=task.id,
        title=task.title,
        description=task.description,
        project_id=task.project_id,
        project=TaskProjectSummary.model_validate(task.project) if task.project else None,
        assigned_developer_id=task.assigned_developer_id,
        assigned_developer=(
            UserSummary.model_validate(task.assigned_developer)
            if task.assigned_developer
            else None
        ),
        priority=task.priority,
        status=task.status,
        start_date=task.start_date,
        due_date=task.due_date,
        is_overdue=is_task_overdue(task, today),
        comments_count=len(task.comments) if task.comments is not None else 0,
        created_at=task.created_at,
        updated_at=task.updated_at,
    )


def serialize_comment(comment: Comment) -> CommentOut:
    return CommentOut(
        id=comment.id,
        task_id=comment.task_id,
        user_id=comment.user_id,
        user=UserSummary.model_validate(comment.user) if comment.user else None,
        content=comment.content,
        created_at=comment.created_at,
    )


def serialize_activity(activity: ActivityLog) -> ActivityOut:
    return ActivityOut(
        id=activity.id,
        task_id=activity.task_id,
        task_title=activity.task.title if activity.task else None,
        user_id=activity.user_id,
        user=UserSummary.model_validate(activity.user) if activity.user else None,
        action=activity.action,
        old_value=activity.old_value,
        new_value=activity.new_value,
        created_at=activity.created_at,
    )


def record_activity(
    db: Session,
    task_id: int,
    user_id: Optional[int],
    action: str,
    old_value: Optional[str] = None,
    new_value: Optional[str] = None,
) -> ActivityLog:
    """Persist an ActivityLog entry inside the current DB session."""
    entry = ActivityLog(
        task_id=task_id,
        user_id=user_id,
        action=action,
        old_value=old_value,
        new_value=new_value,
    )
    db.add(entry)
    return entry
