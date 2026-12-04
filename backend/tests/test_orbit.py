"""Automated Pytest integration suite for ORBIT backend APIs."""

from datetime import date, timedelta

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import create_access_token
from app.models.user import UserRole
from tests.conftest import auth_headers, make_user, test_engine


def test_user_registration_and_login(client: TestClient):
    """1. User registration creates a hashed user and login returns a valid JWT."""
    reg_res = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Nova Sterling",
            "email": "nova@orbit.app",
            "password": "StrongPass@123",
            "role": "DEVELOPER",
        },
    )
    assert reg_res.status_code == 201
    reg_data = reg_res.json()
    assert reg_data["access_token"]
    assert reg_data["user"]["email"] == "nova@orbit.app"
    assert reg_data["user"]["role"] == "DEVELOPER"
    assert "hashed_password" not in reg_data["user"]

    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "nova@orbit.app", "password": "StrongPass@123"},
    )
    assert login_res.status_code == 200
    assert login_res.json()["access_token"]


def test_invalid_login_credentials(client: TestClient, db_session: Session):
    """2. Wrong password, unknown email, and deactivated accounts are rejected."""
    make_user(
        db_session,
        name="Active Dev",
        email="active@orbit.app",
        password="ValidPass@123",
        role=UserRole.DEVELOPER,
    )
    make_user(
        db_session,
        name="Disabled Dev",
        email="disabled@orbit.app",
        password="ValidPass@123",
        role=UserRole.DEVELOPER,
        is_active=False,
    )

    bad_pw = client.post(
        "/api/v1/auth/login",
        json={"email": "active@orbit.app", "password": "WrongPassword"},
    )
    assert bad_pw.status_code == 401

    unknown = client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@orbit.app", "password": "ValidPass@123"},
    )
    assert unknown.status_code == 401

    disabled = client.post(
        "/api/v1/auth/login",
        json={"email": "disabled@orbit.app", "password": "ValidPass@123"},
    )
    assert disabled.status_code == 403


def test_jwt_authentication_enforcement(client: TestClient, db_session: Session):
    """3. Protected routes require a valid Bearer JWT and reject forged tokens."""
    user = make_user(db_session, name="JWT User", email="jwt@orbit.app")

    unauth = client.get("/api/v1/auth/me")
    assert unauth.status_code == 401

    forged = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer invalid.jwt.token"},
    )
    assert forged.status_code == 401

    valid = client.get("/api/v1/auth/me", headers=auth_headers(user))
    assert valid.status_code == 200
    assert valid.json()["email"] == "jwt@orbit.app"


def test_admin_only_user_management(client: TestClient, db_session: Session):
    """4. Only Admins can list, create, update, toggle status, and delete users."""
    admin = make_user(db_session, name="Admin", email="admin@orbit.app", role=UserRole.ADMIN)
    pm = make_user(db_session, name="PM", email="pm@orbit.app", role=UserRole.PROJECT_MANAGER)
    dev = make_user(db_session, name="Dev", email="dev@orbit.app", role=UserRole.DEVELOPER)

    assert client.get("/api/v1/users", headers=auth_headers(pm)).status_code == 403
    assert client.get("/api/v1/users", headers=auth_headers(dev)).status_code == 403

    create_res = client.post(
        "/api/v1/users",
        headers=auth_headers(admin),
        json={
            "name": "Created User",
            "email": "created@orbit.app",
            "password": "Password@123",
            "role": "DEVELOPER",
        },
    )
    assert create_res.status_code == 201
    created_id = create_res.json()["id"]

    status_res = client.patch(
        f"/api/v1/users/{created_id}/status",
        headers=auth_headers(admin),
        json={"is_active": False},
    )
    assert status_res.status_code == 200
    assert status_res.json()["is_active"] is False

    role_res = client.patch(
        f"/api/v1/users/{created_id}/role",
        headers=auth_headers(admin),
        json={"role": "PROJECT_MANAGER"},
    )
    assert role_res.status_code == 200
    assert role_res.json()["role"] == "PROJECT_MANAGER"

    del_res = client.delete(f"/api/v1/users/{created_id}", headers=auth_headers(admin))
    assert del_res.status_code == 200


def test_project_creation_and_scoped_retrieval(client: TestClient, db_session: Session):
    """5. Admin creates projects with manager & developers; PMs and Devs only see assigned projects."""
    admin = make_user(db_session, name="Admin", email="admin@orbit.app", role=UserRole.ADMIN)
    pm1 = make_user(db_session, name="PM1", email="pm1@orbit.app", role=UserRole.PROJECT_MANAGER)
    pm2 = make_user(db_session, name="PM2", email="pm2@orbit.app", role=UserRole.PROJECT_MANAGER)
    dev1 = make_user(db_session, name="Dev1", email="dev1@orbit.app", role=UserRole.DEVELOPER)
    dev2 = make_user(db_session, name="Dev2", email="dev2@orbit.app", role=UserRole.DEVELOPER)

    res = client.post(
        "/api/v1/projects",
        headers=auth_headers(admin),
        json={
            "name": "Alpha Infrastructure",
            "description": "Core platform deployment",
            "manager_id": pm1.id,
            "developer_ids": [dev1.id],
            "start_date": str(date.today()),
            "end_date": str(date.today() + timedelta(days=30)),
            "status": "ACTIVE",
        },
    )
    assert res.status_code == 201
    proj_id = res.json()["id"]
    assert res.json()["manager"]["id"] == pm1.id
    assert len(res.json()["developers"]) == 1

    # PM1 & Dev1 can view; PM2 & Dev2 receive 403
    assert client.get(f"/api/v1/projects/{proj_id}", headers=auth_headers(pm1)).status_code == 200
    assert client.get(f"/api/v1/projects/{proj_id}", headers=auth_headers(dev1)).status_code == 200
    assert client.get(f"/api/v1/projects/{proj_id}", headers=auth_headers(pm2)).status_code == 403
    assert client.get(f"/api/v1/projects/{proj_id}", headers=auth_headers(dev2)).status_code == 403


def test_task_creation_and_assignment(client: TestClient, db_session: Session):
    """6. Project Manager creates tasks in their project and assigns project developers."""
    admin = make_user(db_session, name="Admin", email="admin@orbit.app", role=UserRole.ADMIN)
    pm = make_user(db_session, name="PM", email="pm@orbit.app", role=UserRole.PROJECT_MANAGER)
    dev_member = make_user(db_session, name="Member", email="mem@orbit.app", role=UserRole.DEVELOPER)
    dev_outsider = make_user(db_session, name="Outsider", email="out@orbit.app", role=UserRole.DEVELOPER)

    proj = client.post(
        "/api/v1/projects",
        headers=auth_headers(admin),
        json={
            "name": "Beta Service",
            "manager_id": pm.id,
            "developer_ids": [dev_member.id],
            "status": "ACTIVE",
        },
    ).json()

    # Assigning a developer not in the project must fail
    bad_assign = client.post(
        "/api/v1/tasks",
        headers=auth_headers(pm),
        json={
            "title": "Invalid assignment task",
            "project_id": proj["id"],
            "assigned_developer_id": dev_outsider.id,
            "priority": "HIGH",
        },
    )
    assert bad_assign.status_code == 400

    # Valid assignment succeeds and logs activity
    ok_task = client.post(
        "/api/v1/tasks",
        headers=auth_headers(pm),
        json={
            "title": "Build API Gateway",
            "description": "Implement FastAPI gateway routes",
            "project_id": proj["id"],
            "assigned_developer_id": dev_member.id,
            "priority": "CRITICAL",
            "start_date": str(date.today()),
            "due_date": str(date.today() + timedelta(days=5)),
        },
    )
    assert ok_task.status_code == 201
    task_data = ok_task.json()
    assert task_data["assigned_developer"]["id"] == dev_member.id

    acts = client.get(f"/api/v1/tasks/{task_data['id']}/activities", headers=auth_headers(pm))
    assert acts.status_code == 200
    assert any(a["action"] == "Task created" for a in acts.json())


def test_developer_cannot_access_another_developers_task(client: TestClient, db_session: Session):
    """7. Strict IDOR protection: Dev2 cannot view, update status, or comment on Dev1's task."""
    admin = make_user(db_session, name="Admin", email="admin@orbit.app", role=UserRole.ADMIN)
    pm = make_user(db_session, name="PM", email="pm@orbit.app", role=UserRole.PROJECT_MANAGER)
    dev1 = make_user(db_session, name="Dev1", email="dev1@orbit.app", role=UserRole.DEVELOPER)
    dev2 = make_user(db_session, name="Dev2", email="dev2@orbit.app", role=UserRole.DEVELOPER)

    proj = client.post(
        "/api/v1/projects",
        headers=auth_headers(admin),
        json={
            "name": "Gamma Security",
            "manager_id": pm.id,
            "developer_ids": [dev1.id, dev2.id],
        },
    ).json()

    task = client.post(
        "/api/v1/tasks",
        headers=auth_headers(pm),
        json={
            "title": "Dev1 Private Task",
            "project_id": proj["id"],
            "assigned_developer_id": dev1.id,
        },
    ).json()

    # Dev2 is in the same project, yet must still be denied access to Dev1's task
    assert client.get(f"/api/v1/tasks/{task['id']}", headers=auth_headers(dev2)).status_code == 403
    assert (
        client.patch(
            f"/api/v1/tasks/{task['id']}/status",
            headers=auth_headers(dev2),
            json={"status": "IN_PROGRESS"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/v1/tasks/{task['id']}/comments",
            headers=auth_headers(dev2),
            json={"content": "Should be blocked"},
        ).status_code
        == 403
    )

    # Dev2's task list must not include Dev1's task
    dev2_list = client.get("/api/v1/tasks", headers=auth_headers(dev2)).json()
    assert dev2_list["total"] == 0


def test_invalid_task_input_and_unauthorized_modifications(client: TestClient, db_session: Session):
    """8. Invalid date ranges, developer metadata edits, and cross-PM mutations are blocked."""
    admin = make_user(db_session, name="Admin", email="admin@orbit.app", role=UserRole.ADMIN)
    pm1 = make_user(db_session, name="PM1", email="pm1@orbit.app", role=UserRole.PROJECT_MANAGER)
    pm2 = make_user(db_session, name="PM2", email="pm2@orbit.app", role=UserRole.PROJECT_MANAGER)
    dev1 = make_user(db_session, name="Dev1", email="dev1@orbit.app", role=UserRole.DEVELOPER)

    proj = client.post(
        "/api/v1/projects",
        headers=auth_headers(admin),
        json={"name": "Delta Ops", "manager_id": pm1.id, "developer_ids": [dev1.id]},
    ).json()

    # due_date before start_date -> 422
    bad_dates = client.post(
        "/api/v1/tasks",
        headers=auth_headers(pm1),
        json={
            "title": "Inverted dates",
            "project_id": proj["id"],
            "start_date": "2026-12-10",
            "due_date": "2026-12-01",
        },
    )
    assert bad_dates.status_code == 422

    task = client.post(
        "/api/v1/tasks",
        headers=auth_headers(pm1),
        json={
            "title": "Valid Task",
            "project_id": proj["id"],
            "assigned_developer_id": dev1.id,
        },
    ).json()

    # Developer cannot edit task title/priority via PUT or skip directly to COMPLETED
    assert (
        client.put(
            f"/api/v1/tasks/{task['id']}",
            headers=auth_headers(dev1),
            json={"title": "Hacked Title"},
        ).status_code
        == 403
    )
    assert (
        client.patch(
            f"/api/v1/tasks/{task['id']}/status",
            headers=auth_headers(dev1),
            json={"status": "COMPLETED"},
        ).status_code
        == 403
    )

    # Developer submits for review, PM1 approves to COMPLETED; PM2 is blocked
    assert (
        client.patch(
            f"/api/v1/tasks/{task['id']}/status",
            headers=auth_headers(dev1),
            json={"status": "IN_REVIEW"},
        ).status_code
        == 200
    )
    assert (
        client.patch(
            f"/api/v1/tasks/{task['id']}/status",
            headers=auth_headers(pm2),
            json={"status": "COMPLETED"},
        ).status_code
        == 403
    )
    completed = client.patch(
        f"/api/v1/tasks/{task['id']}/status",
        headers=auth_headers(pm1),
        json={"status": "COMPLETED"},
    )
    assert completed.status_code == 200
    assert completed.json()["status"] == "COMPLETED"


def test_comments_and_dashboard_analytics_from_db(client: TestClient, db_session: Session):
    """9. Comments, activity logs, and PostgreSQL dashboard analytics reflect real records."""
    admin = make_user(db_session, name="Admin", email="admin@orbit.app", role=UserRole.ADMIN)
    pm = make_user(db_session, name="PM", email="pm@orbit.app", role=UserRole.PROJECT_MANAGER)
    dev = make_user(db_session, name="Dev", email="dev@orbit.app", role=UserRole.DEVELOPER)

    proj = client.post(
        "/api/v1/projects",
        headers=auth_headers(admin),
        json={"name": "Analytics Project", "manager_id": pm.id, "developer_ids": [dev.id]},
    ).json()

    t1 = client.post(
        "/api/v1/tasks",
        headers=auth_headers(pm),
        json={
            "title": "Overdue Task",
            "project_id": proj["id"],
            "assigned_developer_id": dev.id,
            "priority": "HIGH",
            "due_date": str(date.today() - timedelta(days=2)),
        },
    ).json()
    t2 = client.post(
        "/api/v1/tasks",
        headers=auth_headers(pm),
        json={
            "title": "Completed Task",
            "project_id": proj["id"],
            "assigned_developer_id": dev.id,
            "priority": "LOW",
            "status": "COMPLETED",
        },
    ).json()

    c_res = client.post(
        f"/api/v1/tasks/{t1['id']}/comments",
        headers=auth_headers(dev),
        json={"content": "Investigating root cause."},
    )
    assert c_res.status_code == 201

    dash = client.get("/api/v1/dashboard", headers=auth_headers(admin))
    assert dash.status_code == 200
    metrics = dash.json()["metrics"]
    assert metrics["total_users"] == 3
    assert metrics["total_projects"] == 1
    assert metrics["total_tasks"] == 2
    assert metrics["completed_tasks"] == 1
    assert metrics["overdue_tasks"] == 1
    assert metrics["completion_percentage"] == 50.0
    assert t2["id"] != t1["id"]


def test_expired_jwt_and_deactivated_token_rejected(client: TestClient, db_session: Session):
    """10. Expired JWTs return 401 and tokens for deactivated users return 403."""
    user = make_user(db_session, name="Token User", email="token@orbit.app", role=UserRole.DEVELOPER)
    expired_token = create_access_token(
        subject=user.id,
        role=user.role,
        expires_delta=timedelta(minutes=-5),
    )
    res_expired = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {expired_token}"},
    )
    assert res_expired.status_code == 401

    valid_headers = auth_headers(user)
    user.is_active = False
    db_session.commit()
    res_deactivated = client.get("/api/v1/auth/me", headers=valid_headers)
    assert res_deactivated.status_code == 403


def test_public_registration_rejects_admin_role(client: TestClient):
    """11. Public registration cannot self-assign the ADMIN role."""
    res = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Privilege Escalator",
            "email": "hacker@orbit.app",
            "password": "StrongPass@123",
            "role": "ADMIN",
        },
    )
    assert res.status_code == 422


def test_password_change_validation_and_login(client: TestClient, db_session: Session):
    """12. Password change enforces current password, length, and difference checks."""
    user = make_user(
        db_session,
        name="Rotate User",
        email="rotate@orbit.app",
        password="OldPassword@123",
        role=UserRole.DEVELOPER,
    )
    headers = auth_headers(user)

    wrong_curr = client.post(
        "/api/v1/auth/change-password",
        headers=headers,
        json={"current_password": "WrongPassword", "new_password": "NewPassword@123"},
    )
    assert wrong_curr.status_code == 400

    same_pw = client.post(
        "/api/v1/auth/change-password",
        headers=headers,
        json={"current_password": "OldPassword@123", "new_password": "OldPassword@123"},
    )
    assert same_pw.status_code == 400

    short_pw = client.post(
        "/api/v1/auth/change-password",
        headers=headers,
        json={"current_password": "OldPassword@123", "new_password": "short"},
    )
    assert short_pw.status_code == 422

    ok_change = client.post(
        "/api/v1/auth/change-password",
        headers=headers,
        json={"current_password": "OldPassword@123", "new_password": "NewPassword@123"},
    )
    assert ok_change.status_code == 200

    old_login = client.post(
        "/api/v1/auth/login",
        json={"email": "rotate@orbit.app", "password": "OldPassword@123"},
    )
    assert old_login.status_code == 401

    new_login = client.post(
        "/api/v1/auth/login",
        json={"email": "rotate@orbit.app", "password": "NewPassword@123"},
    )
    assert new_login.status_code == 200


def test_unauthorized_task_assignment_and_inactive_member_blocking(client: TestClient, db_session: Session):
    """13. Developers cannot reassign tasks; deactivated users cannot be assigned to projects."""
    admin = make_user(db_session, name="Admin", email="admin@orbit.app", role=UserRole.ADMIN)
    pm = make_user(db_session, name="PM", email="pm@orbit.app", role=UserRole.PROJECT_MANAGER)
    dev = make_user(db_session, name="Dev", email="dev@orbit.app", role=UserRole.DEVELOPER)
    inactive_dev = make_user(
        db_session,
        name="Inactive Dev",
        email="inactive@orbit.app",
        role=UserRole.DEVELOPER,
        is_active=False,
    )

    bad_proj = client.post(
        "/api/v1/projects",
        headers=auth_headers(admin),
        json={"name": "Blocked Project", "manager_id": pm.id, "developer_ids": [inactive_dev.id]},
    )
    assert bad_proj.status_code == 400

    proj = client.post(
        "/api/v1/projects",
        headers=auth_headers(admin),
        json={"name": "Valid Project", "manager_id": pm.id, "developer_ids": [dev.id]},
    ).json()

    task = client.post(
        "/api/v1/tasks",
        headers=auth_headers(pm),
        json={"title": "Assign Check", "project_id": proj["id"], "assigned_developer_id": dev.id},
    ).json()

    dev_assign = client.patch(
        f"/api/v1/tasks/{task['id']}/assign",
        headers=auth_headers(dev),
        json={"assigned_developer_id": None},
    )
    assert dev_assign.status_code == 403


def test_search_filter_sort_and_pagination(client: TestClient, db_session: Session):
    """14. Search, status/priority/overdue filters, due_date sort, and pagination work end-to-end."""
    admin = make_user(db_session, name="Admin", email="admin@orbit.app", role=UserRole.ADMIN)
    pm = make_user(db_session, name="PM", email="pm@orbit.app", role=UserRole.PROJECT_MANAGER)
    dev = make_user(db_session, name="Dev", email="dev@orbit.app", role=UserRole.DEVELOPER)

    proj = client.post(
        "/api/v1/projects",
        headers=auth_headers(admin),
        json={"name": "Search Project", "manager_id": pm.id, "developer_ids": [dev.id]},
    ).json()

    client.post(
        "/api/v1/tasks",
        headers=auth_headers(pm),
        json={
            "title": "Alpha Late",
            "project_id": proj["id"],
            "assigned_developer_id": dev.id,
            "priority": "CRITICAL",
            "status": "PENDING",
            "due_date": str(date.today() + timedelta(days=5)),
        },
    )
    client.post(
        "/api/v1/tasks",
        headers=auth_headers(pm),
        json={
            "title": "Alpha Soon",
            "project_id": proj["id"],
            "assigned_developer_id": dev.id,
            "priority": "HIGH",
            "status": "IN_PROGRESS",
            "due_date": str(date.today() + timedelta(days=1)),
        },
    )
    client.post(
        "/api/v1/tasks",
        headers=auth_headers(pm),
        json={
            "title": "Beta Overdue",
            "project_id": proj["id"],
            "assigned_developer_id": dev.id,
            "priority": "LOW",
            "status": "PENDING",
            "due_date": str(date.today() - timedelta(days=2)),
        },
    )

    page1 = client.get(
        "/api/v1/tasks?search=Alpha&sort_by=due_date&sort_order=asc&page=1&page_size=1",
        headers=auth_headers(dev),
    )
    assert page1.status_code == 200
    d1 = page1.json()
    assert d1["total"] == 2
    assert d1["total_pages"] == 2
    assert d1["items"][0]["title"] == "Alpha Soon"

    overdue_res = client.get("/api/v1/tasks?overdue_only=true", headers=auth_headers(dev))
    assert overdue_res.status_code == 200
    assert overdue_res.json()["total"] == 1
    assert overdue_res.json()["items"][0]["title"] == "Beta Overdue"


def test_isolated_test_database_verified():
    """15. Automated tests execute strictly against orbit_test_db, never development orbit_db."""
    assert test_engine.url.database == "orbit_test_db"
