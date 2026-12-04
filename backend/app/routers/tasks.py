"""Task management router with role-based isolation, sorting, filtering, and audit logging."""

import math
from datetime import date
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import asc, desc
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.dependencies.auth import ensure_task_access, get_current_user, require_roles
from app.models.project import Project, ProjectDeveloper
from app.models.task import Task, TaskPriority, TaskStatus
from app.models.user import User, UserRole
from app.schemas.task import (
    PaginatedTasks,
    TaskAssignUpdate,
    TaskCreate,
    TaskOut,
    TaskStatusUpdate,
    TaskUpdate,
)
from app.services.serializers import is_task_overdue, record_activity, serialize_task

router = APIRouter(prefix="/tasks", tags=["Tasks"])


def _load_task_full(db: Session, task_id: int) -> Task:
    task = (
        db.query(Task)
        .options(
            joinedload(Task.project),
            joinedload(Task.assigned_developer),
            joinedload(Task.comments),
        )
        .filter(Task.id == task_id)
        .first()
    )
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
    return task


def _validate_developer_for_project(db: Session, project_id: int, developer_id: Optional[int]) -> Optional[User]:
    if developer_id is None:
        return None
    dev = db.query(User).filter(User.id == developer_id).first()
    if not dev:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assigned developer not found.",
        )
    if dev.role != UserRole.DEVELOPER.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tasks can only be assigned to users with the DEVELOPER role.",
        )
    if not dev.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot assign a task to a deactivated developer.",
        )
    membership = (
        db.query(ProjectDeveloper)
        .filter(
            ProjectDeveloper.project_id == project_id,
            ProjectDeveloper.developer_id == developer_id,
        )
        .first()
    )
    if not membership:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Developer must belong to the project before being assigned tasks in it.",
        )
    return dev


@router.get("", response_model=PaginatedTasks)
def list_tasks(
    search: Optional[str] = Query(None, description="Search tasks by title"),
    status_filter: Optional[TaskStatus] = Query(None, alias="status"),
    priority: Optional[TaskPriority] = Query(None),
    project_id: Optional[int] = Query(None),
    assigned_developer_id: Optional[int] = Query(None),
    overdue_only: bool = Query(False),
    sort_by: Literal["due_date", "created_at", "updated_at", "priority"] = Query("due_date"),
    sort_order: Literal["asc", "desc"] = Query("asc"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PaginatedTasks:
    """List tasks scoped by role, with search, status/priority filtering, and sorting."""
    query = db.query(Task).options(
        joinedload(Task.project),
        joinedload(Task.assigned_developer),
        joinedload(Task.comments),
    )

    if current_user.role == UserRole.PROJECT_MANAGER.value:
        query = query.join(Project, Project.id == Task.project_id).filter(
            Project.manager_id == current_user.id
        )
    elif current_user.role == UserRole.DEVELOPER.value:
        query = query.filter(Task.assigned_developer_id == current_user.id)

    if search:
        query = query.filter(Task.title.ilike(f"%{search.strip()}%"))

    if status_filter is not None:
        query = query.filter(Task.status == status_filter.value)

    if priority is not None:
        query = query.filter(Task.priority == priority.value)

    if project_id is not None:
        query = query.filter(Task.project_id == project_id)

    if assigned_developer_id is not None and current_user.role != UserRole.DEVELOPER.value:
        query = query.filter(Task.assigned_developer_id == assigned_developer_id)

    today = date.today()
    if overdue_only:
        query = query.filter(
            Task.due_date.is_not(None),
            Task.due_date < today,
            Task.status != TaskStatus.COMPLETED.value,
        )

    order_fn = asc if sort_order == "asc" else desc
    if sort_by == "due_date":
        query = query.order_by(
            Task.due_date.is_(None).asc(),
            order_fn(Task.due_date),
            Task.id.desc(),
        )
    elif sort_by == "created_at":
        query = query.order_by(order_fn(Task.created_at), Task.id.desc())
    elif sort_by == "updated_at":
        query = query.order_by(order_fn(Task.updated_at), Task.id.desc())
    else:
        query = query.order_by(order_fn(Task.priority), Task.id.desc())

    all_tasks = query.all()
    total = len(all_tasks)
    total_pages = max(1, math.ceil(total / page_size))
    start = (page - 1) * page_size
    paginated = all_tasks[start : start + page_size]

    return PaginatedTasks(
        items=[serialize_task(t, today) for t in paginated],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.post("", response_model=TaskOut, status_code=status.HTTP_201_CREATED)
def create_task(
    payload: TaskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.PROJECT_MANAGER)),
) -> TaskOut:
    """Create a task in a project (Admin or assigned Project Manager)."""
    project = db.query(Project).filter(Project.id == payload.project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")

    if current_user.role == UserRole.PROJECT_MANAGER.value and project.manager_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only create tasks within projects assigned to you.",
        )

    dev = _validate_developer_for_project(db, project.id, payload.assigned_developer_id)

    task = Task(
        title=payload.title.strip(),
        description=payload.description.strip() if payload.description else None,
        project_id=project.id,
        assigned_developer_id=payload.assigned_developer_id,
        priority=payload.priority.value,
        status=payload.status.value,
        start_date=payload.start_date,
        due_date=payload.due_date,
    )
    db.add(task)
    db.flush()

    record_activity(
        db,
        task_id=task.id,
        user_id=current_user.id,
        action="Task created",
        old_value=None,
        new_value=task.status,
    )
    if dev:
        record_activity(
            db,
            task_id=task.id,
            user_id=current_user.id,
            action="Assigned developer",
            old_value="Unassigned",
            new_value=dev.name,
        )

    db.commit()
    full_task = _load_task_full(db, task.id)
    return serialize_task(full_task)


@router.get("/{task_id}", response_model=TaskOut)
def get_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TaskOut:
    """Retrieve task details if authorized."""
    task = _load_task_full(db, task_id)
    ensure_task_access(db, current_user, task, write_details=False)
    return serialize_task(task)


@router.put("/{task_id}", response_model=TaskOut)
def update_task(
    task_id: int,
    payload: TaskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.PROJECT_MANAGER)),
) -> TaskOut:
    """Update task details, priority, schedule, status, or developer assignment (Admin/PM)."""
    task = _load_task_full(db, task_id)
    ensure_task_access(db, current_user, task, write_details=True)

    if payload.title is not None and payload.title.strip() != task.title:
        old_title = task.title
        task.title = payload.title.strip()
        record_activity(
            db,
            task_id=task.id,
            user_id=current_user.id,
            action="Title updated",
            old_value=old_title,
            new_value=task.title,
        )

    if payload.description is not None:
        task.description = payload.description.strip() if payload.description else None

    if payload.priority is not None and payload.priority.value != task.priority:
        old_prio = task.priority
        task.priority = payload.priority.value
        record_activity(
            db,
            task_id=task.id,
            user_id=current_user.id,
            action="Priority changed",
            old_value=old_prio,
            new_value=task.priority,
        )

    if payload.status is not None and payload.status.value != task.status:
        old_status = task.status
        task.status = payload.status.value
        record_activity(
            db,
            task_id=task.id,
            user_id=current_user.id,
            action="Status changed",
            old_value=old_status,
            new_value=task.status,
        )

    if "assigned_developer_id" in payload.model_fields_set:
        if payload.assigned_developer_id != task.assigned_developer_id:
            old_dev_name = task.assigned_developer.name if task.assigned_developer else "Unassigned"
            new_dev = _validate_developer_for_project(db, task.project_id, payload.assigned_developer_id)
            task.assigned_developer_id = payload.assigned_developer_id
            record_activity(
                db,
                task_id=task.id,
                user_id=current_user.id,
                action="Assigned developer",
                old_value=old_dev_name,
                new_value=new_dev.name if new_dev else "Unassigned",
            )

    if payload.start_date is not None:
        task.start_date = payload.start_date
    if payload.due_date is not None:
        task.due_date = payload.due_date
    if task.start_date and task.due_date and task.due_date < task.start_date:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="due_date cannot be earlier than start_date.",
        )

    db.commit()
    refreshed = _load_task_full(db, task.id)
    return serialize_task(refreshed)


@router.patch("/{task_id}/status", response_model=TaskOut)
def update_task_status(
    task_id: int,
    payload: TaskStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TaskOut:
    """Update task status (Developers can update their own tasks up to IN_REVIEW; PM/Admin can approve COMPLETED)."""
    task = _load_task_full(db, task_id)
    ensure_task_access(db, current_user, task, write_details=False)

    if (
        current_user.role == UserRole.DEVELOPER.value
        and payload.status == TaskStatus.COMPLETED
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Developers must submit tasks for review (IN_REVIEW); only a Project Manager or Admin can mark a task COMPLETED.",
        )

    if payload.status.value != task.status:
        old_status = task.status
        task.status = payload.status.value
        record_activity(
            db,
            task_id=task.id,
            user_id=current_user.id,
            action="Status changed",
            old_value=old_status,
            new_value=task.status,
        )
        db.commit()

    refreshed = _load_task_full(db, task.id)
    return serialize_task(refreshed)


@router.patch("/{task_id}/assign", response_model=TaskOut)
def assign_task_developer(
    task_id: int,
    payload: TaskAssignUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.PROJECT_MANAGER)),
) -> TaskOut:
    """Assign or reassign a developer to a task (Admin or assigned Project Manager)."""
    task = _load_task_full(db, task_id)
    ensure_task_access(db, current_user, task, write_details=True)

    if payload.assigned_developer_id != task.assigned_developer_id:
        old_dev_name = task.assigned_developer.name if task.assigned_developer else "Unassigned"
        new_dev = _validate_developer_for_project(db, task.project_id, payload.assigned_developer_id)
        task.assigned_developer_id = payload.assigned_developer_id
        record_activity(
            db,
            task_id=task.id,
            user_id=current_user.id,
            action="Assigned developer",
            old_value=old_dev_name,
            new_value=new_dev.name if new_dev else "Unassigned",
        )
        db.commit()

    refreshed = _load_task_full(db, task.id)
    return serialize_task(refreshed)


@router.delete("/{task_id}")
def delete_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.PROJECT_MANAGER)),
) -> dict:
    """Delete a task (Admin or assigned Project Manager)."""
    task = _load_task_full(db, task_id)
    ensure_task_access(db, current_user, task, write_details=True)
    title = task.title
    db.delete(task)
    db.commit()
    return {"message": f"Task '{title}' deleted successfully."}
