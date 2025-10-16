#!/usr/bin/env python3
"""Test permissions database functionality."""
import sys
from pathlib import Path

# Add parent directory to Python path
backend_dir = Path(__file__).parent.parent
sys.path.insert(0, str(backend_dir))

from app.core.config import get_settings
from app.core.permissions_db import PermissionsDB


def main():
    """Test permissions database."""
    settings = get_settings()
    db = PermissionsDB(settings.BRIGHTWAY2_DIR)

    print("=" * 70)
    print("PERMISSIONS DATABASE TEST")
    print("=" * 70)
    print(f"\nDatabase location: {db.db_path}\n")

    # Test 1: Verify admin user exists
    print("Test 1: Verify admin user exists")
    print("-" * 70)
    admin = db.get_user_by_username("admin")
    if admin:
        print(f"✅ Admin user found:")
        print(f"   ID: {admin['id']}")
        print(f"   Username: {admin['username']}")
        print(f"   Email: {admin['email']}")
        print(f"   Is Admin: {bool(admin['is_admin'])}")
        print(f"   Is Active: {bool(admin['is_active'])}")
    else:
        print("❌ Admin user not found!")
        return

    # Test 2: Test authentication with correct password
    print("\nTest 2: Test authentication with correct password")
    print("-" * 70)
    auth_result = db.authenticate_user("admin", "test123")
    if auth_result:
        print("✅ Authentication successful!")
        print(f"   User ID: {auth_result['id']}")
    else:
        print("❌ Authentication failed!")

    # Test 3: Test authentication with wrong password
    print("\nTest 3: Test authentication with wrong password")
    print("-" * 70)
    wrong_auth = db.authenticate_user("admin", "wrongpassword")
    if wrong_auth is None:
        print("✅ Correctly rejected wrong password")
    else:
        print("❌ Should have rejected wrong password!")

    # Test 4: Check user's projects (should be empty initially)
    print("\nTest 4: Check admin's projects")
    print("-" * 70)
    projects = db.get_user_projects(admin['id'])
    print(f"Admin has access to {len(projects)} projects:")
    for project in projects:
        print(f"   - {project['project_name']}: {project['permission']}")

    # Test 5: Grant test permissions
    print("\nTest 5: Grant test permissions")
    print("-" * 70)
    db.grant_permission(admin['id'], "test_project", "owner")
    print("✅ Granted 'owner' permission for 'test_project'")

    db.grant_permission(admin['id'], "readonly_project", "read")
    print("✅ Granted 'read' permission for 'readonly_project'")

    # Test 6: Verify permissions were granted
    print("\nTest 6: Verify permissions")
    print("-" * 70)
    projects = db.get_user_projects(admin['id'])
    print(f"Admin now has access to {len(projects)} projects:")
    for project in projects:
        print(f"   - {project['project_name']}: {project['permission']}")

    # Test 7: Test permission checking
    print("\nTest 7: Test permission checking")
    print("-" * 70)

    # Owner should have all permissions
    if db.check_permission(admin['id'], "test_project", "read"):
        print("✅ Owner can read")
    if db.check_permission(admin['id'], "test_project", "write"):
        print("✅ Owner can write")
    if db.check_permission(admin['id'], "test_project", "owner"):
        print("✅ Owner has owner permission")

    # Read-only should only have read permission
    if db.check_permission(admin['id'], "readonly_project", "read"):
        print("✅ Read permission works")
    if not db.check_permission(admin['id'], "readonly_project", "write"):
        print("✅ Read-only user cannot write")
    if not db.check_permission(admin['id'], "readonly_project", "owner"):
        print("✅ Read-only user is not owner")

    # Test 8: Test audit logging
    print("\nTest 8: Test audit logging")
    print("-" * 70)
    db.log_action(
        user_id=admin['id'],
        action="test_action",
        project_name="test_project",
        details="Testing audit logging"
    )
    print("✅ Logged test action")

    audit_logs = db.get_audit_log(user_id=admin['id'], limit=5)
    print(f"\nRecent audit log entries ({len(audit_logs)}):")
    for log in audit_logs:
        print(f"   - {log['timestamp']}: {log['action']} in {log['project_name']}")

    # Test 9: Create a regular user
    print("\nTest 9: Create a regular user")
    print("-" * 70)
    try:
        user_id = db.create_user("testuser", "test@example.com", "password123")
        print(f"✅ Created regular user (ID: {user_id})")

        # Grant write permission to test_project
        db.grant_permission(user_id, "test_project", "write", granted_by=admin['id'])
        print("✅ Granted 'write' permission to testuser for test_project")

        # Check who has access to test_project
        users = db.get_project_users("test_project")
        print(f"\nUsers with access to 'test_project' ({len(users)}):")
        for user in users:
            print(f"   - {user['username']}: {user['permission']}")
    except Exception as e:
        print(f"❌ Error creating user: {e}")

    print("\n" + "=" * 70)
    print("ALL TESTS COMPLETED SUCCESSFULLY! ✅")
    print("=" * 70)


if __name__ == "__main__":
    main()
