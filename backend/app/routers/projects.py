"""Project management router with strict RBAC and developer membership control."""

import math
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.dependencies.auth import ensure_project_access, get_current_user, require_roles
from app.models.project import Project, ProjectDeveloper, ProjectStatus
from app.models.user import User, UserRole
from app.schemas.project import (
    PaginatedProjects,
    ProjectCreate,
    ProjectDevelopersAssign,
    ProjectOut,
    ProjectUpdate,
)
from app.services.serializers import serialize_project

router = APIRouter(prefix="/projects", tags=["Projects"])


def _validate_manager(db: Session, manager_id: Optional[int]) -> Optional[User]:
    if manager_id is None:
        return None
    manager = db.query(User).filter(User.id == manager_id).first()
    if not manager:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Manager with id {manager_id} not found.",
        )
    if manager.role not in (UserRole.PROJECT_MANAGER.value, UserRole.ADMIN.value):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Assigned manager must hold the PROJECT_MANAGER or ADMIN role.",
        )
    if not manager.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot assign a deactivated user as project manager.",
        )
    return manager


def _validate_developers(db: Session, developer_ids: List[int]) -> List[int]:
    unique_ids = list(dict.fromkeys(developer_ids))
    if not unique_ids:
        return []
    users = db.query(User).filter(User.id.in_(unique_ids)).all()
    if len(users) != len(unique_ids):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="One or more specified developers were not found.",
        )
    for u in users:
        if u.role != UserRole.DEVELOPER.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"User '{u.name}' is not a Developer.",
            )
        if not u.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Developer '{u.name}' is deactivated.",
            )
    return unique_ids


def _load_project_full(db: Session, project_id: int) -> Project:
    project = (
        db.query(Project)
        .options(
            joinedload(Project.manager),
            joinedload(Project.developer_links).joinedload(ProjectDeveloper.developer),
            joinedload(Project.tasks),
        )
        .filter(Project.id == project_id)
        .first()
    )
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    return project


@router.get("", response_model=PaginatedProjects)
def list_projects(
    search: Optional[str] = Query(None, description="Search by project name or description"),
    status_filter: Optional[ProjectStatus] = Query(None, alias="status"),
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PaginatedProjects:
    """List projects scoped to the current user's role."""
    query = db.query(Project).options(
        joinedload(Project.manager),
        joinedload(Project.developer_links).joinedload(ProjectDeveloper.developer),
        joinedload(Project.tasks),
    )

    if current_user.role == UserRole.PROJECT_MANAGER.value:
        query = query.filter(Project.manager_id == current_user.id)
    elif current_user.role == UserRole.DEVELOPER.value:
        query = query.join(
            ProjectDeveloper, ProjectDeveloper.project_id == Project.id
        ).filter(ProjectDeveloper.developer_id == current_user.id)

    if search:
        term = f"%{search.strip()}%"
        query = query.filter(or_(Project.name.ilike(term), Project.description.ilike(term)))

    if status_filter is not None:
        query = query.filter(Project.status == status_filter.value)

    all_matching = query.order_by(Project.updated_at.desc(), Project.id.desc()).all()
    # Deduplicate when joinedload + join are combined
    seen = set()
    unique_projects: List[Project] = []
    for p in all_matching:
        if p.id not in seen:
            seen.add(p.id)
            unique_projects.append(p)

    total = len(unique_projects)
    total_pages = max(1, math.ceil(total / page_size))
    start = (page - 1) * page_size
    paginated = unique_projects[start : start + page_size]

    return PaginatedProjects(
        items=[serialize_project(p) for p in paginated],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.post("", response_model=ProjectOut, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> ProjectOut:
    """Create a new project, assign manager and developers (Admin only)."""
    _validate_manager(db, payload.manager_id)
    dev_ids = _validate_developers(db, payload.developer_ids)

    project = Project(
        name=payload.name.strip(),
        description=payload.description.strip() if payload.description else None,
        manager_id=payload.manager_id,
        start_date=payload.start_date,
        end_date=payload.end_date,
        status=payload.status.value,
    )
    db.add(project)
    db.flush()

    for dev_id in dev_ids:
        db.add(ProjectDeveloper(project_id=project.id, developer_id=dev_id))

    db.commit()
    full_project = _load_project_full(db, project.id)
    return serialize_project(full_project)


@router.get("/{project_id}", response_model=ProjectOut)
def get_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProjectOut:
    """Retrieve project details if the user is authorized to view it."""
    project = _load_project_full(db, project_id)
    ensure_project_access(db, current_user, project, manage=False)
    return serialize_project(project)


@router.put("/{project_id}", response_model=ProjectOut)
def update_project(
    project_id: int,
    payload: ProjectUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> ProjectOut:
    """Update project fields, manager, and developer assignments (Admin only)."""
    project = _load_project_full(db, project_id)

    if payload.name is not None:
        project.name = payload.name.strip()
    if payload.description is not None:
        project.description = payload.description.strip() if payload.description else None
    if "manager_id" in payload.model_fields_set:
        _validate_manager(db, payload.manager_id)
        project.manager_id = payload.manager_id
    if payload.start_date is not None:
        project.start_date = payload.start_date
    if payload.end_date is not None:
        project.end_date = payload.end_date
    if project.start_date and project.end_date and project.end_date < project.start_date:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="end_date cannot be earlier than start_date.",
        )
    if payload.status is not None:
        project.status = payload.status.value

    if payload.developer_ids is not None:
        dev_ids = _validate_developers(db, payload.developer_ids)
        db.query(ProjectDeveloper).filter(ProjectDeveloper.project_id == project.id).delete()
        for dev_id in dev_ids:
            db.add(ProjectDeveloper(project_id=project.id, developer_id=dev_id))

    db.commit()
    refreshed = _load_project_full(db, project.id)
    return serialize_project(refreshed)


@router.put("/{project_id}/developers", response_model=ProjectOut)
def assign_project_developers(
    project_id: int,
    payload: ProjectDevelopersAssign,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> ProjectOut:
    """Replace the set of developers assigned to a project (Admin only)."""
    project = _load_project_full(db, project_id)
    dev_ids = _validate_developers(db, payload.developer_ids)
    db.query(ProjectDeveloper).filter(ProjectDeveloper.project_id == project.id).delete()
    for dev_id in dev_ids:
        db.add(ProjectDeveloper(project_id=project.id, developer_id=dev_id))
    db.commit()
    refreshed = _load_project_full(db, project.id)
    return serialize_project(refreshed)


@router.delete("/{project_id}")
def delete_project(
    project_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Delete a project and its tasks/comments/activities (Admin only)."""
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    name = project.name
    db.delete(project)
    db.commit()
    return {"message": f"Project '{name}' deleted successfully."}
