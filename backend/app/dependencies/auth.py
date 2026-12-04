"""Authentication and role-based authorization dependencies."""

from typing import Callable

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.security import decode_access_token
from app.database import get_db
from app.models.project import Project, ProjectDeveloper
from app.models.task import Task
from app.models.user import User, UserRole

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Validate Bearer JWT token and return the authenticated active user."""
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials were not provided.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials
    try:
        payload = decode_access_token(token)
        user_id = payload.get("sub")
        if user_id is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication token.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        user_id_int = int(user_id)
    except (jwt.PyJWTError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = db.query(User).filter(User.id == user_id_int).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been deactivated. Contact an administrator.",
        )

    return user


def require_roles(*allowed_roles: UserRole) -> Callable[[User], User]:
    """Dependency factory enforcing that current user holds one of allowed_roles."""
    allowed_values = {role.value for role in allowed_roles}

    def role_checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed_values:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to perform this action.",
            )
        return current_user

    return role_checker


def ensure_project_access(db: Session, user: User, project: Project, manage: bool = False) -> None:
    """Enforce project-level RBAC and membership/ownership checks."""
    if user.role == UserRole.ADMIN.value:
        return

    if user.role == UserRole.PROJECT_MANAGER.value:
        if project.manager_id != user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only access projects assigned to you.",
            )
        return

    # Developer
    if manage:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Developers cannot manage project settings.",
        )

    membership = (
        db.query(ProjectDeveloper)
        .filter(
            ProjectDeveloper.project_id == project.id,
            ProjectDeveloper.developer_id == user.id,
        )
        .first()
    )
    if not membership:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not assigned to this project.",
        )


def ensure_task_access(db: Session, user: User, task: Task, write_details: bool = False) -> None:
    """Enforce strict task-level ownership and project-manager boundaries."""
    if user.role == UserRole.ADMIN.value:
        return

    if user.role == UserRole.PROJECT_MANAGER.value:
        project = db.query(Project).filter(Project.id == task.project_id).first()
        if not project or project.manager_id != user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only access tasks within your assigned projects.",
            )
        return

    # Developer: strictly isolated to tasks assigned to them
    if task.assigned_developer_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access another developer's task.",
        )

    if write_details:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Developers cannot modify task metadata; only status updates and comments are permitted.",
        )
