#!/usr/bin/env python3
"""Grant demo user access to all existing Brightway projects."""
import os
import sys
import logging

# Add parent directory to path to import app modules
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

import bw2data as bd
from app.core.permissions_db import PermissionsDB
from app.core.config import get_settings

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


def main():
    """Grant demo user access to all Brightway projects."""
    settings = get_settings()

    # The permissions.db is in the parent directory, not the subdirectory with hash
    bw_dir = os.environ.get('BRIGHTWAY2_DIR', settings.BRIGHTWAY2_DIR)
    # Remove trailing slash if present
    bw_dir = bw_dir.rstrip('/')
    # Remove the hash subdirectory if present (e.g., Base.095a1b43effec73955e31e790438de49)
    if 'Base.' in os.path.basename(bw_dir):
        bw_dir = os.path.dirname(bw_dir)
    logger.info(f"Using BRIGHTWAY2_DIR: {bw_dir}")

    # Verify permissions.db exists
    db_path = os.path.join(bw_dir, 'permissions.db')
    if not os.path.exists(db_path):
        logger.error(f"permissions.db not found at {db_path}")
        sys.exit(1)
    logger.info(f"Found permissions.db at {db_path}")

    # Initialize permissions database
    permissions_db = PermissionsDB(bw_dir)

    # Get demo user
    demo_user = permissions_db.get_user_by_username('demo')
    if not demo_user:
        logger.error("Demo user not found! Please create it first.")
        sys.exit(1)

    demo_user_id = demo_user['id']
    logger.info(f"Found demo user: id={demo_user_id}, username={demo_user['username']}")

    # Get all existing Brightway projects
    logger.info("\nExisting Brightway projects:")
    projects = []
    for project in bd.projects:
        projects.append(project.name)
        logger.info(f"  - {project.name}")

    if not projects:
        logger.warning("No Brightway projects found!")
        return

    # Grant 'read' permission to demo user for all projects
    logger.info(f"\nGranting permissions to demo user...")
    for project_name in projects:
        try:
            # Check if permission already exists
            existing_perm = permissions_db.get_user_permission(demo_user_id, project_name)
            if existing_perm:
                logger.info(f"  ✓ {project_name}: already has '{existing_perm}' permission")
            else:
                # Grant read permission (change to 'write' or 'owner' if needed)
                permissions_db.grant_permission(
                    user_id=demo_user_id,
                    project_name=project_name,
                    permission='read',  # Change to 'write' or 'owner' if demo needs write access
                    granted_by=None  # System-granted
                )
                logger.info(f"  ✓ {project_name}: granted 'read' permission")
        except Exception as e:
            logger.error(f"  ✗ {project_name}: failed - {e}")

    # Verify permissions
    logger.info("\n=== Final permissions for demo user ===")
    demo_projects = permissions_db.get_user_projects(demo_user_id)
    if demo_projects:
        for proj in demo_projects:
            logger.info(f"  - {proj['project_name']}: {proj['permission']}")
    else:
        logger.warning("Demo user still has no project permissions!")

    logger.info("\n✅ Done!")


if __name__ == '__main__':
    main()
