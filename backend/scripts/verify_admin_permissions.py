#!/usr/bin/env python3
"""Verify admin user has access to Brightway projects."""
import sys
from pathlib import Path

# Add parent directory to Python path
backend_dir = Path(__file__).parent.parent
sys.path.insert(0, str(backend_dir))

from app.core.config import get_settings
from app.core.permissions_db import PermissionsDB


def main():
    """Verify admin permissions."""
    settings = get_settings()
    db = PermissionsDB(settings.BRIGHTWAY2_DIR)

    print("=" * 70)
    print("ADMIN PERMISSIONS VERIFICATION")
    print("=" * 70)

    # Get admin user
    admin = db.get_user_by_username("admin")
    if not admin:
        print("❌ Admin user not found!")
        sys.exit(1)

    admin_id = admin['id']
    print(f"\nAdmin User: {admin['username']} (ID: {admin_id})")
    print(f"Email: {admin['email']}")
    print(f"Is Admin: {bool(admin['is_admin'])}")

    # Get all projects admin has access to
    projects = db.get_user_projects(admin_id)
    print(f"\n📁 Admin has access to {len(projects)} projects:")
    print("-" * 70)

    for project in projects:
        print(f"\n✅ Project: {project['project_name']}")
        print(f"   Permission: {project['permission']}")
        print(f"   Granted: {project['granted_at']}")

        # Test permission levels
        can_read = db.check_permission(admin_id, project['project_name'], 'read')
        can_write = db.check_permission(admin_id, project['project_name'], 'write')
        is_owner = db.check_permission(admin_id, project['project_name'], 'owner')

        print(f"   Permissions: Read={can_read}, Write={can_write}, Owner={is_owner}")

    # Show all users for each project
    print("\n" + "=" * 70)
    print("PROJECT USERS")
    print("=" * 70)

    for project in projects:
        users = db.get_project_users(project['project_name'])
        print(f"\n📁 Project '{project['project_name']}' has {len(users)} user(s):")
        for user in users:
            print(f"   - {user['username']} ({user['email']}): {user['permission']}")

    print("\n" + "=" * 70)
    print("✅ VERIFICATION COMPLETE!")
    print("=" * 70)


if __name__ == "__main__":
    main()
