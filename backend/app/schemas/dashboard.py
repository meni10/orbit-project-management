"""Dashboard analytics Pydantic schemas."""

from datetime import date, datetime
from typing import List, Optional
from pydantic import BaseModel

from app.schemas.comment import ActivityOut, CommentOut
from app.schemas.project import ProjectOut
from app.schemas.task import TaskOut


class StatusDistributionItem(BaseModel):
    status: str
    label: str
    count: int


class PriorityDistributionItem(BaseModel):
    priority: str
    label: str
    count: int


class ProjectProgressItem(BaseModel):
    project_id: int
    project_name: str
    total_tasks: int
    completed_tasks: int
    in_progress_tasks: int
    pending_tasks: int
    in_review_tasks: int
    completion_percentage: float
    status: str


class DeveloperWorkloadItem(BaseModel):
    developer_id: int
    developer_name: str
    developer_email: str
    total_tasks: int
    completed_tasks: int
    active_tasks: int
    overdue_tasks: int
    completion_rate: float


class DashboardMetrics(BaseModel):
    total_users: int = 0
    active_users: int = 0
    total_projects: int = 0
    active_projects: int = 0
    total_tasks: int = 0
    pending_tasks: int = 0
    in_progress_tasks: int = 0
    in_review_tasks: int = 0
    completed_tasks: int = 0
    overdue_tasks: int = 0
    completion_percentage: float = 0.0


class DashboardResponse(BaseModel):
    role: str
    metrics: DashboardMetrics
    status_distribution: List[StatusDistributionItem]
    priority_distribution: List[PriorityDistributionItem]
    project_progress: List[ProjectProgressItem]
    developer_workload: List[DeveloperWorkloadItem]
    recent_projects: List[ProjectOut]
    upcoming_deadlines: List[TaskOut]
    recent_activities: List[ActivityOut]
    recent_comments: List[CommentOut]
