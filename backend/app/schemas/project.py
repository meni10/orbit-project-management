"""Project Pydantic schemas."""

from datetime import date, datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.project import ProjectStatus
from app.schemas.user import UserSummary


class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=180)
    description: Optional[str] = Field(None, max_length=4000)
    manager_id: Optional[int] = None
    developer_ids: List[int] = Field(default_factory=list)
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    status: ProjectStatus = ProjectStatus.ACTIVE

    @model_validator(mode="after")
    def validate_dates(self) -> "ProjectCreate":
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("end_date cannot be earlier than start_date")
        return self


class ProjectUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=180)
    description: Optional[str] = Field(None, max_length=4000)
    manager_id: Optional[int] = None
    developer_ids: Optional[List[int]] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    status: Optional[ProjectStatus] = None

    @model_validator(mode="after")
    def validate_dates(self) -> "ProjectUpdate":
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("end_date cannot be earlier than start_date")
        return self


class ProjectDevelopersAssign(BaseModel):
    developer_ids: List[int] = Field(default_factory=list)


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: Optional[str] = None
    manager_id: Optional[int] = None
    manager: Optional[UserSummary] = None
    developers: List[UserSummary] = Field(default_factory=list)
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    status: ProjectStatus
    task_count: int = 0
    completed_task_count: int = 0
    progress_percentage: float = 0.0
    created_at: datetime
    updated_at: datetime


class PaginatedProjects(BaseModel):
    items: List[ProjectOut]
    total: int
    page: int
    page_size: int
    total_pages: int
