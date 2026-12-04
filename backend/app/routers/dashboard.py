"""Dashboard & PostgreSQL analytics router."""

from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.dashboard import (
    DashboardMetrics,
    DashboardResponse,
    PriorityDistributionItem,
    ProjectProgressItem,
    StatusDistributionItem,
)
from app.services.analytics import build_dashboard_data

router = APIRouter(prefix="/dashboard", tags=["Dashboard Analytics"])


@router.get("", response_model=DashboardResponse)
def get_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DashboardResponse:
    """Return full role-scoped analytics, charts, deadlines, and recent activity from PostgreSQL."""
    return build_dashboard_data(db, current_user)


@router.get("/summary", response_model=DashboardMetrics)
def get_dashboard_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DashboardMetrics:
    """Return aggregated KPI summary counts and completion percentage."""
    return build_dashboard_data(db, current_user).metrics


@router.get("/status-distribution", response_model=List[StatusDistributionItem])
def get_status_distribution(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[StatusDistributionItem]:
    """Return task counts grouped by status."""
    return build_dashboard_data(db, current_user).status_distribution


@router.get("/priority-distribution", response_model=List[PriorityDistributionItem])
def get_priority_distribution(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[PriorityDistributionItem]:
    """Return task counts grouped by priority."""
    return build_dashboard_data(db, current_user).priority_distribution


@router.get("/project-progress", response_model=List[ProjectProgressItem])
def get_project_progress(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[ProjectProgressItem]:
    """Return completion progress metrics per accessible project."""
    return build_dashboard_data(db, current_user).project_progress
