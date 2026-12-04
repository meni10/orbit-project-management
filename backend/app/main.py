"""ORBIT — Intelligent Team Workspace FastAPI Application."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.exceptions import register_exception_handlers
from app.database import Base, SessionLocal, engine
from app.routers import activities, auth, comments, dashboard, projects, tasks, users
from app.services.seed import seed_demo_data


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize relational tables and optionally seed demo data on startup."""
    Base.metadata.create_all(bind=engine)
    if settings.SEED_DEMO_DATA:
        db = SessionLocal()
        try:
            seed_demo_data(db)
        finally:
            db.close()
    yield


OPENAPI_TAGS = [
    {"name": "Authentication", "description": "User login, registration, logout, and password management."},
    {"name": "Users", "description": "Admin-only user directory, role assignment, and account activation."},
    {"name": "Projects", "description": "Project CRUD, manager assignment, and developer membership."},
    {"name": "Tasks", "description": "Role-scoped task management, assignment, status transitions, and filtering."},
    {"name": "Comments", "description": "Task discussion comments for assigned developers and project managers."},
    {"name": "Activity Logs", "description": "Chronological audit trail of status, priority, and assignment changes."},
    {"name": "Dashboard Analytics", "description": "Real-time PostgreSQL aggregations and chart datasets."},
]

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="ORBIT Project & Team Management Platform REST API (APPZEON Assessment).",
    openapi_tags=OPENAPI_TAGS,
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

register_exception_handlers(app)

api_prefix = settings.API_V1_PREFIX
app.include_router(auth.router, prefix=api_prefix)
app.include_router(users.router, prefix=api_prefix)
app.include_router(projects.router, prefix=api_prefix)
app.include_router(tasks.router, prefix=api_prefix)
app.include_router(comments.router, prefix=api_prefix)
app.include_router(activities.router, prefix=api_prefix)
app.include_router(dashboard.router, prefix=api_prefix)


@app.get("/health", tags=["Health"])
def health_check() -> dict:
    """Service liveness endpoint."""
    return {"status": "healthy", "service": "orbit-api", "version": settings.APP_VERSION}
