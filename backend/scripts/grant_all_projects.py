#!/usr/bin/env python3
"""Grant user access to all existing Brightway projects.

This is useful when migrating from single-user to multi-user mode.

Usage:
    python scripts/grant_all_projects.py --user admin --permission owner

Example:
    python scripts/grant_all_projects.py --user admin --permission owner
"""
import sys
import argparse
import os
from pathlib import Path

# Add parent directory to Python path
backend_dir = Path(__file__).parent.parent
sys.path.insert(0, str(backend_dir))

# Set BRIGHTWAY2_DIR before importing brightway
from app.core.config import get_settings
settings = get_settings()
os.environ['BRIGHTWAY2_DIR'] = settings.BRIGHTWAY2_DIR

import bw2data as bd
from app.core.permissions_db import PermissionsDB


def main():
    """Grant user access to all projects."""
    parser = argparse.ArgumentParser(description="Grant user access to all existing projects")
    parser.add_argument("--user", required=True, help="Username to grant permissions to")
    parser.add_argument(
        "--permission",
        choices=["read", "write", "owner"],
        default="owner",
        help="Permission level (default: owner)"
    )

    args = parser.parse_args()

    # Initialize permissions database
    permissions_db = PermissionsDB(settings.BRIGHTWAY2_DIR)

    # Get user
    user = permissions_db.get_user_by_username(args.user)
    if not user:
        print(f"❌ Error: User '{args.user}' not found")
        sys.exit(1)

    user_id = user['id']
    print(f"Found user: {args.user} (ID: {user_id})")

    # Get all Brightway projects
    try:
        projects = list(bd.projects)
        print(f"\nFound {len(projects)} Brightway projects")

        if not projects:
            print("No projects found. Nothing to do.")
            sys.exit(0)

        # Grant permissions
        granted_count = 0
        for project in projects:
            project_name = project.name
            try:
                permissions_db.grant_permission(
                    user_id=user_id,
                    project_name=project_name,
                    permission=args.permission,
                    granted_by=None  # System grant
                )
                print(f"  ✅ Granted '{args.permission}' permission for project: {project_name}")
                granted_count += 1
            except Exception as e:
                print(f"  ❌ Failed to grant permission for {project_name}: {e}")

        print(f"\n✅ Successfully granted '{args.permission}' permission to {granted_count} projects")

    except Exception as e:
        print(f"❌ Error accessing Brightway projects: {e}")
        sys.exit(1)


if __name__ == "__main__":
    main()
