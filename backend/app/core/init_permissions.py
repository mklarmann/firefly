"""Initialize permissions database with admin user and project assignments."""

import os
import logging
from typing import List

logger = logging.getLogger(__name__)


def initialize_permissions_db(brightway_dir: str, admin_username: str, admin_password: str) -> None:
    """Initialize permissions database if it doesn't exist.

    Creates:
    1. permissions.db (if missing)
    2. Admin user (from env vars)
    3. Assigns all existing Brightway projects to admin user as owner

    Args:
        brightway_dir: Path to BRIGHTWAY2_DIR
        admin_username: Admin username from config
        admin_password: Admin password from config
    """
    from app.core.permissions_db import PermissionsDB

    permissions_db_path = os.path.join(brightway_dir, "permissions.db")
    db_exists = os.path.exists(permissions_db_path)

    if db_exists:
        logger.info(f"Permissions database found at {permissions_db_path}")
        return

    logger.info(f"Permissions database not found at {permissions_db_path}")
    logger.info("Creating new permissions database and setting up admin user...")

    # Initialize PermissionsDB (will create tables if needed)
    permissions_db = PermissionsDB(brightway_dir)

    try:
        # Create admin user
        admin_user_id = permissions_db.create_user(
            username=admin_username,
            email=f"{admin_username}@example.com",  # Default email
            password=admin_password,
            is_admin=True,
        )
        logger.info(f"Created admin user '{admin_username}' (id={admin_user_id})")

        # Get all existing Brightway projects
        project_names = _get_all_brightway_projects(brightway_dir)

        if not project_names:
            logger.warning("No Brightway projects found to assign")
            return

        logger.info(f"Found {len(project_names)} Brightway projects")

        # Get projects admin already has access to
        admin_projects = {
            p["project_name"] for p in permissions_db.get_user_projects(admin_user_id)
        }

        # Assign all projects to admin user as owner (only if not already assigned)
        assigned_count = 0
        for project_name in project_names:
            try:
                if project_name not in admin_projects:
                    permissions_db.grant_permission(
                        user_id=admin_user_id,
                        project_name=project_name,
                        permission="owner",
                        granted_by=None,  # Self-granted during initialization
                    )
                    logger.info(f"Granted owner permission for project '{project_name}' to admin")
                    assigned_count += 1
                else:
                    logger.debug(f"Admin already has access to project '{project_name}'")
            except Exception as e:
                logger.error(f"Failed to grant permission for project '{project_name}': {e}")

        logger.info(
            f"Successfully initialized permissions database with {len(project_names)} projects"
        )

    except Exception as e:
        logger.error(f"Failed to initialize permissions database: {e}")
        raise


def _get_all_brightway_projects(brightway_dir: str) -> List[str]:
    """Get list of all Brightway project names.

    Args:
        brightway_dir: Path to BRIGHTWAY2_DIR

    Returns:
        List of project names
    """
    try:
        # Import bw2data to use the projects API
        # Note: BRIGHTWAY2_DIR should already be set from environment variable
        import bw2data as bd

        # Get all project names using Brightway's API
        project_names = [p.name for p in bd.projects]

        logger.info(f"Found {len(project_names)} Brightway projects: {project_names}")
        return project_names

    except Exception as e:
        logger.error(f"Failed to read Brightway projects: {e}")
        return []
