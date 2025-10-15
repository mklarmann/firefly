"""Unit tests for permissions database."""
import pytest
import tempfile
import os
from pathlib import Path

from app.core.permissions_db import PermissionsDB


@pytest.fixture
def temp_db():
    """Create a temporary database for testing."""
    with tempfile.TemporaryDirectory() as tmpdir:
        yield tmpdir


@pytest.fixture
def permissions_db(temp_db):
    """Create a PermissionsDB instance with temporary database."""
    return PermissionsDB(temp_db)


class TestUserManagement:
    """Test user creation and authentication."""

    def test_create_user(self, permissions_db):
        """Test creating a new user."""
        user_id = permissions_db.create_user(
            username="testuser",
            email="test@example.com",
            password="password123"
        )
        assert user_id > 0

        # Verify user exists
        user = permissions_db.get_user(user_id)
        assert user is not None
        assert user['username'] == "testuser"
        assert user['email'] == "test@example.com"
        assert user['is_active'] == 1
        assert user['is_admin'] == 0

    def test_create_admin_user(self, permissions_db):
        """Test creating an admin user."""
        user_id = permissions_db.create_user(
            username="admin",
            email="admin@example.com",
            password="admin123",
            is_admin=True
        )

        user = permissions_db.get_user(user_id)
        assert user['is_admin'] == 1

    def test_duplicate_username(self, permissions_db):
        """Test that duplicate usernames are rejected."""
        permissions_db.create_user("testuser", "test1@example.com", "pass1")

        with pytest.raises(Exception):  # Should raise integrity error
            permissions_db.create_user("testuser", "test2@example.com", "pass2")

    def test_authenticate_user_success(self, permissions_db):
        """Test successful authentication."""
        permissions_db.create_user("testuser", "test@example.com", "password123")

        user = permissions_db.authenticate_user("testuser", "password123")
        assert user is not None
        assert user['username'] == "testuser"

    def test_authenticate_user_wrong_password(self, permissions_db):
        """Test authentication with wrong password."""
        permissions_db.create_user("testuser", "test@example.com", "password123")

        user = permissions_db.authenticate_user("testuser", "wrongpassword")
        assert user is None

    def test_authenticate_nonexistent_user(self, permissions_db):
        """Test authentication with non-existent user."""
        user = permissions_db.authenticate_user("nonexistent", "password")
        assert user is None

    def test_get_user_by_username(self, permissions_db):
        """Test getting user by username."""
        user_id = permissions_db.create_user("testuser", "test@example.com", "password123")

        user = permissions_db.get_user_by_username("testuser")
        assert user is not None
        assert user['id'] == user_id
        assert user['username'] == "testuser"


class TestPermissionManagement:
    """Test permission granting and checking."""

    def test_grant_permission(self, permissions_db):
        """Test granting permission to a user."""
        user_id = permissions_db.create_user("testuser", "test@example.com", "password123")

        permissions_db.grant_permission(user_id, "eco39", "write")

        permission = permissions_db.get_user_permission(user_id, "eco39")
        assert permission == "write"

    def test_grant_invalid_permission(self, permissions_db):
        """Test that invalid permissions are rejected."""
        user_id = permissions_db.create_user("testuser", "test@example.com", "password123")

        with pytest.raises(ValueError):
            permissions_db.grant_permission(user_id, "eco39", "invalid")

    def test_update_permission(self, permissions_db):
        """Test updating an existing permission."""
        user_id = permissions_db.create_user("testuser", "test@example.com", "password123")

        # Grant read permission
        permissions_db.grant_permission(user_id, "eco39", "read")
        assert permissions_db.get_user_permission(user_id, "eco39") == "read"

        # Upgrade to write permission
        permissions_db.grant_permission(user_id, "eco39", "write")
        assert permissions_db.get_user_permission(user_id, "eco39") == "write"

    def test_revoke_permission(self, permissions_db):
        """Test revoking a permission."""
        user_id = permissions_db.create_user("testuser", "test@example.com", "password123")
        permissions_db.grant_permission(user_id, "eco39", "write")

        permissions_db.revoke_permission(user_id, "eco39")

        permission = permissions_db.get_user_permission(user_id, "eco39")
        assert permission is None

    def test_check_permission_hierarchy(self, permissions_db):
        """Test permission hierarchy: owner > write > read."""
        user_id = permissions_db.create_user("testuser", "test@example.com", "password123")

        # Grant write permission
        permissions_db.grant_permission(user_id, "eco39", "write")

        # Write permission should satisfy read requirement
        assert permissions_db.check_permission(user_id, "eco39", "read") is True
        assert permissions_db.check_permission(user_id, "eco39", "write") is True
        assert permissions_db.check_permission(user_id, "eco39", "owner") is False

    def test_check_permission_owner(self, permissions_db):
        """Test that owner permission satisfies all requirements."""
        user_id = permissions_db.create_user("testuser", "test@example.com", "password123")
        permissions_db.grant_permission(user_id, "eco39", "owner")

        # Owner should satisfy all permission levels
        assert permissions_db.check_permission(user_id, "eco39", "read") is True
        assert permissions_db.check_permission(user_id, "eco39", "write") is True
        assert permissions_db.check_permission(user_id, "eco39", "owner") is True

    def test_get_user_projects(self, permissions_db):
        """Test getting all projects a user has access to."""
        user_id = permissions_db.create_user("testuser", "test@example.com", "password123")

        # Grant permissions to multiple projects
        permissions_db.grant_permission(user_id, "eco39", "owner")
        permissions_db.grant_permission(user_id, "test_project", "write")
        permissions_db.grant_permission(user_id, "readonly_project", "read")

        projects = permissions_db.get_user_projects(user_id)
        assert len(projects) == 3

        # Check that all projects are present
        project_names = {p['project_name'] for p in projects}
        assert project_names == {"eco39", "test_project", "readonly_project"}

    def test_get_project_users(self, permissions_db):
        """Test getting all users with access to a project."""
        user1_id = permissions_db.create_user("user1", "user1@example.com", "pass1")
        user2_id = permissions_db.create_user("user2", "user2@example.com", "pass2")
        user3_id = permissions_db.create_user("user3", "user3@example.com", "pass3")

        # Grant different permissions to same project
        permissions_db.grant_permission(user1_id, "eco39", "owner")
        permissions_db.grant_permission(user2_id, "eco39", "write")
        permissions_db.grant_permission(user3_id, "eco39", "read")

        users = permissions_db.get_project_users("eco39")
        assert len(users) == 3

        # Verify user info and permissions
        usernames = {u['username'] for u in users}
        assert usernames == {"user1", "user2", "user3"}


class TestAuditLogging:
    """Test audit logging functionality."""

    def test_log_action(self, permissions_db):
        """Test logging a user action."""
        user_id = permissions_db.create_user("testuser", "test@example.com", "password123")

        # Log an action
        permissions_db.log_action(
            user_id=user_id,
            action="create_activity",
            project_name="eco39",
            database_name="test_db",
            activity_code="act_001",
            details='{"name": "Test Activity"}'
        )

        # Retrieve audit log
        logs = permissions_db.get_audit_log(user_id=user_id)
        assert len(logs) == 1
        assert logs[0]['action'] == "create_activity"
        assert logs[0]['project_name'] == "eco39"
        assert logs[0]['database_name'] == "test_db"

    def test_get_audit_log_by_project(self, permissions_db):
        """Test filtering audit log by project."""
        user_id = permissions_db.create_user("testuser", "test@example.com", "password123")

        # Log actions for different projects
        permissions_db.log_action(user_id, "create_activity", project_name="project1")
        permissions_db.log_action(user_id, "delete_activity", project_name="project2")
        permissions_db.log_action(user_id, "update_activity", project_name="project1")

        # Get logs for project1 only
        logs = permissions_db.get_audit_log(project_name="project1")
        assert len(logs) == 2
        assert all(log['project_name'] == "project1" for log in logs)

    def test_audit_log_limit(self, permissions_db):
        """Test audit log limit parameter."""
        user_id = permissions_db.create_user("testuser", "test@example.com", "password123")

        # Log multiple actions
        for i in range(10):
            permissions_db.log_action(user_id, f"action_{i}", project_name="test")

        # Get limited results
        logs = permissions_db.get_audit_log(user_id=user_id, limit=5)
        assert len(logs) == 5


class TestDatabaseSchema:
    """Test database schema and constraints."""

    def test_database_initialization(self, temp_db):
        """Test that database is properly initialized."""
        db_path = os.path.join(temp_db, "permissions.db")
        db = PermissionsDB(temp_db)

        # Verify database file exists
        assert os.path.exists(db_path)

    def test_foreign_key_cascade(self, permissions_db):
        """Test that deleting a user cascades to permissions."""
        user_id = permissions_db.create_user("testuser", "test@example.com", "password123")
        permissions_db.grant_permission(user_id, "eco39", "write")

        # Delete user
        with permissions_db.get_connection() as conn:
            conn.execute("DELETE FROM users WHERE id = ?", (user_id,))

        # Verify permission was also deleted (cascade)
        permission = permissions_db.get_user_permission(user_id, "eco39")
        assert permission is None

    def test_unique_constraint_user_project(self, permissions_db):
        """Test unique constraint on (user_id, project_name)."""
        user_id = permissions_db.create_user("testuser", "test@example.com", "password123")

        # First grant should succeed
        permissions_db.grant_permission(user_id, "eco39", "read")

        # Second grant should update (not insert) due to ON CONFLICT
        permissions_db.grant_permission(user_id, "eco39", "write")

        # Should still have only one permission entry
        projects = permissions_db.get_user_projects(user_id)
        assert len(projects) == 1
        assert projects[0]['permission'] == "write"
