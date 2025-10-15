"""Integration tests for API endpoints with multi-user support.

Tests both single-user and multi-user modes for all API endpoints.
"""
import pytest
import tempfile
import shutil
import os
from unittest.mock import patch
from fastapi.testclient import TestClient

import bw2data as bd

from app.main import app
from app.core.config import get_settings
from app.core.permissions_db import PermissionsDB


@pytest.fixture
def temp_brightway_dir():
    """Create temporary Brightway directory for testing."""
    temp_dir = tempfile.mkdtemp(prefix="bw_test_")
    original_dir = os.environ.get("BRIGHTWAY2_DIR")

    # Set environment variable
    os.environ["BRIGHTWAY2_DIR"] = temp_dir

    # Initialize brightway with test data
    bd.projects.set_current("test_project")

    # Create test database
    test_db = bd.Database("test_db")
    test_db.write({
        ("test_db", "activity1"): {
            "name": "Test Activity 1",
            "unit": "kilogram",
            "location": "GLO",
        },
        ("test_db", "activity2"): {
            "name": "Test Activity 2",
            "unit": "kilogram",
            "location": "US",
        }
    })

    yield temp_dir

    # Cleanup
    if original_dir:
        os.environ["BRIGHTWAY2_DIR"] = original_dir
    else:
        del os.environ["BRIGHTWAY2_DIR"]

    shutil.rmtree(temp_dir, ignore_errors=True)


@pytest.fixture
def permissions_db(temp_brightway_dir):
    """Create test permissions database with users."""
    db = PermissionsDB(temp_brightway_dir)

    # Create test users with different permissions
    admin_id = db.create_user("admin", "admin@test.com", "admin123", is_admin=True)
    writer_id = db.create_user("writer", "writer@test.com", "write123")
    reader_id = db.create_user("reader", "reader@test.com", "read123")

    # Grant permissions
    db.grant_permission(admin_id, "test_project", "owner", admin_id)
    db.grant_permission(writer_id, "test_project", "write", admin_id)
    db.grant_permission(reader_id, "test_project", "read", admin_id)

    return db


@pytest.fixture
def client(temp_brightway_dir, permissions_db):
    """Create test client with mocked permissions database."""
    # Patch the get_permissions_db function to return our test permissions_db
    with patch('app.api.auth.get_permissions_db', return_value=permissions_db):
        yield TestClient(app)


@pytest.fixture
def auth_tokens(client, permissions_db):
    """Get authentication tokens for test users."""
    tokens = {}

    # Admin token
    response = client.post("/api/v1/auth/login", json={
        "username": "admin",
        "password": "admin123"
    })
    assert response.status_code == 200
    tokens["admin"] = response.json()["access_token"]

    # Writer token
    response = client.post("/api/v1/auth/login", json={
        "username": "writer",
        "password": "write123"
    })
    assert response.status_code == 200
    tokens["writer"] = response.json()["access_token"]

    # Reader token
    response = client.post("/api/v1/auth/login", json={
        "username": "reader",
        "password": "read123"
    })
    assert response.status_code == 200
    tokens["reader"] = response.json()["access_token"]

    return tokens


class TestSingleUserMode:
    """Test API endpoints in single-user mode (backward compatibility)."""

    def test_health_check(self, client):
        """Health check should work without authentication."""
        response = client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"

    def test_list_projects_no_auth(self, client):
        """List projects should work without authentication in single-user mode."""
        settings = get_settings()
        original_multi_user = settings.MULTI_USER
        try:
            settings.MULTI_USER = False

            response = client.get("/api/v1/projects/")
            assert response.status_code == 200
            projects = response.json()
            assert isinstance(projects, list)
            assert len(projects) > 0

        finally:
            settings.MULTI_USER = original_multi_user

    def test_list_databases_no_auth(self, client):
        """List databases should work without authentication in single-user mode."""
        settings = get_settings()
        original_multi_user = settings.MULTI_USER
        try:
            settings.MULTI_USER = False

            response = client.get("/api/v1/databases/", params={"project_name": "test_project"})
            assert response.status_code == 200
            databases = response.json()
            assert isinstance(databases, list)

        finally:
            settings.MULTI_USER = original_multi_user

    def test_list_activities_no_auth(self, client):
        """List activities should work without authentication in single-user mode."""
        settings = get_settings()
        original_multi_user = settings.MULTI_USER
        try:
            settings.MULTI_USER = False

            response = client.get(
                "/api/v1/activities/database/test_db",
                params={"project_name": "test_project", "offset": 0, "limit": 100}
            )
            assert response.status_code == 200
            data = response.json()
            assert "activities" in data
            assert "pagination" in data

        finally:
            settings.MULTI_USER = original_multi_user


class TestMultiUserModeAuthentication:
    """Test authentication requirements in multi-user mode."""

    def test_list_projects_requires_auth(self, client, permissions_db):
        """List projects should require authentication in multi-user mode."""
        settings = get_settings()
        original_multi_user = settings.MULTI_USER
        try:
            settings.MULTI_USER = True

            # Without token - should fail
            response = client.get("/api/v1/projects/")
            assert response.status_code == 401

        finally:
            settings.MULTI_USER = original_multi_user

    @pytest.mark.skip(reason="Process manager integration test - requires full setup")
    def test_list_projects_with_auth(self, client, permissions_db, auth_tokens):
        """List projects should work with valid token in multi-user mode."""
        settings = get_settings()
        original_multi_user = settings.MULTI_USER
        try:
            settings.MULTI_USER = True

            response = client.get(
                "/api/v1/projects/",
                headers={"Authorization": f"Bearer {auth_tokens['admin']}"}
            )
            assert response.status_code == 200
            projects = response.json()
            assert isinstance(projects, list)

            # Verify permission field is included
            if len(projects) > 0:
                assert "permission" in projects[0]

        finally:
            settings.MULTI_USER = original_multi_user

    def test_list_databases_requires_auth(self, client, permissions_db):
        """List databases should require authentication in multi-user mode."""
        settings = get_settings()
        original_multi_user = settings.MULTI_USER
        try:
            settings.MULTI_USER = True

            response = client.get("/api/v1/databases/", params={"project_name": "test_project"})
            assert response.status_code == 401

        finally:
            settings.MULTI_USER = original_multi_user

    def test_list_activities_requires_auth(self, client, permissions_db):
        """List activities should require authentication in multi-user mode."""
        settings = get_settings()
        original_multi_user = settings.MULTI_USER
        try:
            settings.MULTI_USER = True

            response = client.get(
                "/api/v1/activities/database/test_db",
                params={"project_name": "test_project"}
            )
            assert response.status_code == 401

        finally:
            settings.MULTI_USER = original_multi_user


class TestPermissionEnforcement:
    """Test permission-based access control."""

    @pytest.mark.skip(reason="Process manager integration test - requires full setup")
    def test_reader_can_list_databases(self, client, permissions_db, auth_tokens):
        """User with read permission can list databases."""
        settings = get_settings()
        original_multi_user = settings.MULTI_USER
        try:
            settings.MULTI_USER = True

            response = client.get(
                "/api/v1/databases/",
                params={"project_name": "test_project"},
                headers={"Authorization": f"Bearer {auth_tokens['reader']}"}
            )
            assert response.status_code == 200

        finally:
            settings.MULTI_USER = original_multi_user

    @pytest.mark.skip(reason="Process manager integration test - requires full setup")
    def test_reader_cannot_create_database(self, client, permissions_db, auth_tokens):
        """User with read permission cannot create databases."""
        settings = get_settings()
        original_multi_user = settings.MULTI_USER
        try:
            settings.MULTI_USER = True

            response = client.post(
                "/api/v1/databases/",
                json={"name": "new_db"},
                params={"project_name": "test_project"},
                headers={"Authorization": f"Bearer {auth_tokens['reader']}"}
            )
            assert response.status_code == 403

        finally:
            settings.MULTI_USER = original_multi_user

    @pytest.mark.skip(reason="Process manager integration test - requires full setup")
    def test_writer_can_create_database(self, client, permissions_db, auth_tokens):
        """User with write permission can create databases."""
        settings = get_settings()
        original_multi_user = settings.MULTI_USER
        try:
            settings.MULTI_USER = True

            response = client.post(
                "/api/v1/databases/",
                json={"name": "writer_db"},
                params={"project_name": "test_project"},
                headers={"Authorization": f"Bearer {auth_tokens['writer']}"}
            )
            assert response.status_code in [200, 201]

        finally:
            settings.MULTI_USER = original_multi_user

    @pytest.mark.skip(reason="Process manager integration test - requires full setup")
    def test_reader_cannot_create_activity(self, client, permissions_db, auth_tokens):
        """User with read permission cannot create activities."""
        settings = get_settings()
        original_multi_user = settings.MULTI_USER
        try:
            settings.MULTI_USER = True

            response = client.post(
                "/api/v1/activities/",
                json={
                    "database": "test_db",
                    "code": "new_activity",
                    "name": "New Activity",
                    "unit": "kilogram",
                    "location": "GLO"
                },
                params={"project_name": "test_project"},
                headers={"Authorization": f"Bearer {auth_tokens['reader']}"}
            )
            assert response.status_code == 403

        finally:
            settings.MULTI_USER = original_multi_user


class TestProjectSwitching:
    """Test project switching functionality."""

    @pytest.mark.skip(reason="Process manager integration test - requires full setup")
    def test_switch_project_with_permission(self, client, permissions_db, auth_tokens):
        """User can switch to project they have access to."""
        settings = get_settings()
        original_multi_user = settings.MULTI_USER
        try:
            settings.MULTI_USER = True

            response = client.post(
                "/api/v1/projects/test_project/switch",
                headers={"Authorization": f"Bearer {auth_tokens['admin']}"}
            )
            assert response.status_code == 200
            data = response.json()
            assert data["success"] is True
            assert data["project"] == "test_project"

        finally:
            settings.MULTI_USER = original_multi_user

    @pytest.mark.skip(reason="Process manager integration test - requires full setup")
    def test_switch_project_without_permission(self, client, permissions_db, auth_tokens):
        """User cannot switch to project without permission."""
        settings = get_settings()
        original_multi_user = settings.MULTI_USER
        try:
            settings.MULTI_USER = True

            # Create a project the reader doesn't have access to
            bd.projects.set_current("restricted_project")

            response = client.post(
                "/api/v1/projects/restricted_project/switch",
                headers={"Authorization": f"Bearer {auth_tokens['reader']}"}
            )
            assert response.status_code == 403

        finally:
            settings.MULTI_USER = original_multi_user


class TestActivityEndpoints:
    """Test activity-related endpoints."""

    def test_get_activity_detail_single_user(self, client):
        """Get activity detail in single-user mode."""
        settings = get_settings()
        original_multi_user = settings.MULTI_USER
        try:
            settings.MULTI_USER = False

            response = client.get(
                "/api/v1/activities/test_db/activity1",
                params={"project_name": "test_project"}
            )
            assert response.status_code == 200
            data = response.json()
            assert data["code"] == "activity1"
            assert data["name"] == "Test Activity 1"

        finally:
            settings.MULTI_USER = original_multi_user

    def test_search_activities_single_user(self, client):
        """Search activities in single-user mode."""
        settings = get_settings()
        original_multi_user = settings.MULTI_USER
        try:
            settings.MULTI_USER = False

            response = client.get(
                "/api/v1/activities/search",
                params={
                    "q": "Test",
                    "project_name": "test_project",
                    "limit": 50
                }
            )
            assert response.status_code == 200
            activities = response.json()
            assert isinstance(activities, list)

        finally:
            settings.MULTI_USER = original_multi_user


class TestAuthenticationEndpoints:
    """Test authentication endpoints."""

    def test_register_new_user(self, client, permissions_db):
        """Register a new user."""
        response = client.post("/api/v1/auth/register", json={
            "username": "newuser",
            "email": "newuser@test.com",
            "password": "newpass123"
        })
        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert data["username"] == "newuser"
        assert data["user_id"] > 0

    def test_register_duplicate_username(self, client, permissions_db):
        """Cannot register with duplicate username."""
        response = client.post("/api/v1/auth/register", json={
            "username": "admin",  # Already exists
            "email": "admin2@test.com",
            "password": "admin456"
        })
        assert response.status_code == 400

    def test_login_success(self, client, permissions_db):
        """Login with valid credentials."""
        response = client.post("/api/v1/auth/login", json={
            "username": "admin",
            "password": "admin123"
        })
        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert data["token_type"] == "bearer"

    def test_login_wrong_password(self, client, permissions_db):
        """Login fails with wrong password."""
        response = client.post("/api/v1/auth/login", json={
            "username": "admin",
            "password": "wrongpassword"
        })
        assert response.status_code == 401

    def test_login_nonexistent_user(self, client, permissions_db):
        """Login fails with nonexistent user."""
        response = client.post("/api/v1/auth/login", json={
            "username": "nonexistent",
            "password": "password"
        })
        assert response.status_code == 401


class TestProjectCurrentTracking:
    """Test current project tracking through login → switch → list activities flow."""

    @pytest.mark.skip(reason="Process manager integration test - requires full setup")
    def test_full_workflow_login_switch_list(self, client, permissions_db):
        """Test complete workflow: login → switch project → verify current → list activities."""
        settings = get_settings()
        original_multi_user = settings.MULTI_USER
        try:
            settings.MULTI_USER = True

            # Step 1: Login as admin
            login_response = client.post("/api/v1/auth/login", json={
                "username": "admin",
                "password": "admin123"
            })
            assert login_response.status_code == 200
            token = login_response.json()["access_token"]
            headers = {"Authorization": f"Bearer {token}"}

            # Step 2: List projects - should have no current project yet
            projects_response = client.get("/api/v1/projects/", headers=headers)
            assert projects_response.status_code == 200
            projects = projects_response.json()
            assert isinstance(projects, list)
            assert len(projects) > 0
            # No project should be marked as current yet
            assert all(not proj.get("current", False) for proj in projects)

            # Step 3: Get current project - should return None
            current_response = client.get("/api/v1/projects/current", headers=headers)
            assert current_response.status_code == 200
            current_data = current_response.json()
            assert current_data.get("project") is None

            # Step 4: Switch to test_project
            switch_response = client.post(
                "/api/v1/projects/test_project/switch",
                headers=headers
            )
            assert switch_response.status_code == 200
            switch_data = switch_response.json()
            assert switch_data["success"] is True
            assert switch_data["project"] == "test_project"

            # Step 5: List projects again - test_project should be marked as current
            projects_response2 = client.get("/api/v1/projects/", headers=headers)
            assert projects_response2.status_code == 200
            projects2 = projects_response2.json()
            # Find test_project
            test_proj = next((p for p in projects2 if p["name"] == "test_project"), None)
            assert test_proj is not None
            assert test_proj["current"] is True

            # Step 6: Get current project - should return test_project
            current_response2 = client.get("/api/v1/projects/current", headers=headers)
            assert current_response2.status_code == 200
            current_data2 = current_response2.json()
            assert current_data2["project"] == "test_project"

            # Step 7: List activities in test_db
            activities_response = client.get(
                "/api/v1/activities/database/test_db",
                params={"project_name": "test_project", "offset": 0, "limit": 100},
                headers=headers
            )
            assert activities_response.status_code == 200
            activities_data = activities_response.json()
            assert "activities" in activities_data
            assert "pagination" in activities_data
            assert len(activities_data["activities"]) > 0

        finally:
            settings.MULTI_USER = original_multi_user

    @pytest.mark.skip(reason="Process manager integration test - requires full setup")
    def test_current_project_persists_across_requests(self, client, permissions_db):
        """Verify current project persists across multiple requests."""
        settings = get_settings()
        original_multi_user = settings.MULTI_USER
        try:
            settings.MULTI_USER = True

            # Login
            login_response = client.post("/api/v1/auth/login", json={
                "username": "writer",
                "password": "write123"
            })
            assert login_response.status_code == 200
            token = login_response.json()["access_token"]
            headers = {"Authorization": f"Bearer {token}"}

            # Switch to test_project
            switch_response = client.post(
                "/api/v1/projects/test_project/switch",
                headers=headers
            )
            assert switch_response.status_code == 200

            # Make multiple requests - current project should persist
            for _ in range(3):
                projects_response = client.get("/api/v1/projects/", headers=headers)
                assert projects_response.status_code == 200
                projects = projects_response.json()
                test_proj = next((p for p in projects if p["name"] == "test_project"), None)
                assert test_proj is not None
                assert test_proj["current"] is True

        finally:
            settings.MULTI_USER = original_multi_user

    @pytest.mark.skip(reason="Process manager integration test - requires full setup")
    def test_different_users_have_different_current_projects(self, client, permissions_db):
        """Verify different users can have different current projects."""
        settings = get_settings()
        original_multi_user = settings.MULTI_USER
        try:
            settings.MULTI_USER = True

            # Create another project and grant permissions
            bd.projects.set_current("another_project")
            admin_user = permissions_db.get_user_by_username("admin")
            reader_user = permissions_db.get_user_by_username("reader")
            permissions_db.grant_permission(admin_user['id'], "another_project", "owner", admin_user['id'])
            permissions_db.grant_permission(reader_user['id'], "another_project", "read", admin_user['id'])

            # Admin logs in and switches to test_project
            admin_login = client.post("/api/v1/auth/login", json={
                "username": "admin",
                "password": "admin123"
            })
            admin_token = admin_login.json()["access_token"]
            admin_headers = {"Authorization": f"Bearer {admin_token}"}

            client.post("/api/v1/projects/test_project/switch", headers=admin_headers)

            # Reader logs in and switches to another_project
            reader_login = client.post("/api/v1/auth/login", json={
                "username": "reader",
                "password": "read123"
            })
            reader_token = reader_login.json()["access_token"]
            reader_headers = {"Authorization": f"Bearer {reader_token}"}

            client.post("/api/v1/projects/another_project/switch", headers=reader_headers)

            # Verify admin's current project
            admin_current = client.get("/api/v1/projects/current", headers=admin_headers)
            assert admin_current.json()["project"] == "test_project"

            # Verify reader's current project
            reader_current = client.get("/api/v1/projects/current", headers=reader_headers)
            assert reader_current.json()["project"] == "another_project"

        finally:
            settings.MULTI_USER = original_multi_user


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
