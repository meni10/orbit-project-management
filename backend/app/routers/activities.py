"""Task and user activity logs router."""

from typing import List

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.dependencies.auth import ensure_task_access, get_current_user
from app.models.activity import ActivityLog
from app.models.user import User
from app.routers.tasks import _load_task_full
from app.schemas.comment import ActivityOut
from app.services.analytics import get_scoped_tasks
from app.services.serializers import serialize_activity

router = APIRouter(tags=["Activity Logs"])


@router.get("/tasks/{task_id}/activities", response_model=List[ActivityOut])
def list_task_activities(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[ActivityOut]:
    """List chronological activity timeline for a specific task."""
    task = _load_task_full(db, task_id)
    ensure_task_access(db, current_user, task, write_details=False)

    rows = (
        db.query(ActivityLog)
        .options(joinedload(ActivityLog.user), joinedload(ActivityLog.task))
        .filter(ActivityLog.task_id == task_id)
        .order_by(ActivityLog.created_at.desc(), ActivityLog.id.desc())
        .all()
    )
    return [serialize_activity(a) for a in rows]


@router.get("/activities/me", response_model=List[ActivityOut])
def list_my_activities(
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[ActivityOut]:
    """List recent activity records across tasks visible to the authenticated user."""
    scoped_tasks = get_scoped_tasks(db, current_user)
    task_ids = [t.id for t in scoped_tasks]
    if not task_ids:
        return []

    rows = (
        db.query(ActivityLog)
        .options(joinedload(ActivityLog.user), joinedload(ActivityLog.task))
        .filter(ActivityLog.task_id.in_(task_ids))
        .order_by(ActivityLog.created_at.desc(), ActivityLog.id.desc())
        .limit(limit)
        .all()
    )
    return [serialize_activity(a) for a in rows]
