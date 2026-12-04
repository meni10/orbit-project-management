"""Task comments router."""

from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.dependencies.auth import ensure_task_access, get_current_user
from app.models.comment import Comment
from app.models.user import User
from app.routers.tasks import _load_task_full
from app.schemas.comment import CommentCreate, CommentOut
from app.services.serializers import record_activity, serialize_comment

router = APIRouter(tags=["Comments"])


@router.get("/tasks/{task_id}/comments", response_model=List[CommentOut])
def list_task_comments(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[CommentOut]:
    """List comments for a task if the user is authorized to view the task."""
    task = _load_task_full(db, task_id)
    ensure_task_access(db, current_user, task, write_details=False)

    comments = (
        db.query(Comment)
        .options(joinedload(Comment.user))
        .filter(Comment.task_id == task_id)
        .order_by(Comment.created_at.asc(), Comment.id.asc())
        .all()
    )
    return [serialize_comment(c) for c in comments]


@router.post(
    "/tasks/{task_id}/comments",
    response_model=CommentOut,
    status_code=status.HTTP_201_CREATED,
)
def add_task_comment(
    task_id: int,
    payload: CommentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CommentOut:
    """Add a comment to a task and record an activity entry."""
    task = _load_task_full(db, task_id)
    ensure_task_access(db, current_user, task, write_details=False)

    content = payload.content.strip()
    comment = Comment(task_id=task.id, user_id=current_user.id, content=content)
    db.add(comment)
    db.flush()

    snippet = content[:80] + ("..." if len(content) > 80 else "")
    record_activity(
        db,
        task_id=task.id,
        user_id=current_user.id,
        action="Comment added",
        old_value=None,
        new_value=snippet,
    )

    db.commit()
    loaded = (
        db.query(Comment)
        .options(joinedload(Comment.user))
        .filter(Comment.id == comment.id)
        .first()
    )
    return serialize_comment(loaded)
