"""Project permissions management API endpoints."""
from fastapi import APIRouter, HTTPException, Depends
from typing import List

from app.models.permission import (
    ProjectPermissionsResponse,
    UserPermissionInfo,
    PermissionGrantRequest,
    PermissionResponse,
    UserSearchResponse,
    UserSearchResult
)
from app.api.auth import get_current_user
from app.core.config import get_settings
from app.core.permissions_db import PermissionsDB

router = APIRouter(prefix="/permissions", tags=["permissions"])
settings = get_settings()

# Lazy singleton for permissions database
_permissions_db_instance = None


def get_permissions_db() -> PermissionsDB:
    """Get or create permissions database instance (lazy singleton)."""
    global _permissions_db_instance
    if _permissions_db_instance is None:
        _permissions_db_instance = PermissionsDB(settings.get_permissions_db_path())
    return _permissions_db_instance


@router.get("/projects/{project_name}", response_model=ProjectPermissionsResponse)
async def get_project_permissions(
    project_name: str,
    user: dict = Depends(get_current_user)
):
    """Get all users with permissions for a project.

    Only project owners can view this information.
    """
    if not settings.MULTI_USER:
        raise HTTPException(400, "Permissions are only available in multi-user mode")

    try:
        db = get_permissions_db()

        # Check if user is owner of the project
        user_permission = db.get_user_permission(user['user_id'], project_name)
        if user_permission != 'owner':
            raise HTTPException(
                403,
                "Only project owners can view permissions"
            )

        # Get all users with access to this project
        project_users = db.get_project_users(project_name)

        # Convert to response model
        users_info = [
            UserPermissionInfo(
                id=u['id'],
                username=u['username'],
                email=u['email'],
                permission=u['permission'],
                granted_at=str(u['granted_at'])
            )
            for u in project_users
        ]

        return ProjectPermissionsResponse(
            project_name=project_name,
            users=users_info
        )

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, f"Failed to get project permissions: {str(e)}")


@router.post("/projects/{project_name}", response_model=PermissionResponse)
async def grant_project_permission(
    project_name: str,
    request: PermissionGrantRequest,
    user: dict = Depends(get_current_user)
):
    """Grant permission to a user for a project.

    Only project owners can grant permissions.
    """
    if not settings.MULTI_USER:
        raise HTTPException(400, "Permissions are only available in multi-user mode")

    try:
        db = get_permissions_db()

        # Check if user is owner of the project
        user_permission = db.get_user_permission(user['user_id'], project_name)
        if user_permission != 'owner':
            raise HTTPException(
                403,
                "Only project owners can grant permissions"
            )

        # Get target user
        if request.user_id:
            target_user = db.get_user(request.user_id)
        elif request.username:
            target_user = db.get_user_by_username(request.username)
        else:
            raise HTTPException(400, "Either user_id or username must be provided")

        if not target_user:
            raise HTTPException(404, "User not found")

        # Grant permission
        db.grant_permission(
            user_id=target_user['id'],
            project_name=project_name,
            permission=request.permission,
            granted_by=user['user_id']
        )

        # Log action
        db.log_action(
            user_id=user['user_id'],
            action='grant_permission',
            project_name=project_name,
            details=f"Granted {request.permission} to user {target_user['username']}"
        )

        return PermissionResponse(
            success=True,
            message=f"Granted {request.permission} permission to {target_user['username']}"
        )

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, f"Failed to grant permission: {str(e)}")


@router.delete("/projects/{project_name}/users/{target_user_id}", response_model=PermissionResponse)
async def revoke_project_permission(
    project_name: str,
    target_user_id: int,
    user: dict = Depends(get_current_user)
):
    """Revoke a user's permission for a project.

    Only project owners can revoke permissions.
    Users cannot revoke their own owner permission if they are the only owner.
    """
    if not settings.MULTI_USER:
        raise HTTPException(400, "Permissions are only available in multi-user mode")

    try:
        db = get_permissions_db()

        # Check if user is owner of the project
        user_permission = db.get_user_permission(user['user_id'], project_name)
        if user_permission != 'owner':
            raise HTTPException(
                403,
                "Only project owners can revoke permissions"
            )

        # Check if target user exists and has permission
        target_user = db.get_user(target_user_id)
        if not target_user:
            raise HTTPException(404, "User not found")

        target_permission = db.get_user_permission(target_user_id, project_name)
        if not target_permission:
            raise HTTPException(404, "User does not have permission for this project")

        # Prevent removing the last owner
        if target_permission == 'owner':
            project_users = db.get_project_users(project_name)
            owner_count = sum(1 for u in project_users if u['permission'] == 'owner')

            if owner_count <= 1:
                raise HTTPException(
                    400,
                    "Cannot remove the last owner of the project"
                )

        # Revoke permission
        db.revoke_permission(target_user_id, project_name)

        # Log action
        db.log_action(
            user_id=user['user_id'],
            action='revoke_permission',
            project_name=project_name,
            details=f"Revoked permission from user {target_user['username']}"
        )

        return PermissionResponse(
            success=True,
            message=f"Revoked permission from {target_user['username']}"
        )

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, f"Failed to revoke permission: {str(e)}")


@router.get("/users/search", response_model=UserSearchResponse)
async def search_users(
    q: str,
    user: dict = Depends(get_current_user)
):
    """Search for users by username or email.

    Used when adding users to a project.
    """
    if not settings.MULTI_USER:
        raise HTTPException(400, "User search is only available in multi-user mode")

    try:
        db = get_permissions_db()

        # Search users (simple implementation - can be improved)
        # For now, we'll get all users and filter (not ideal for large user bases)
        # In production, add a proper search method to PermissionsDB

        import sqlite3
        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                SELECT id, username
                FROM users
                WHERE username LIKE ? AND is_active = 1
                ORDER BY username
                LIMIT 20
            """, (f"%{q}%",))

            results = [
                UserSearchResult(
                    id=row['id'],
                    username=row['username']
                )
                for row in cursor.fetchall()
            ]

        return UserSearchResponse(users=results)

    except Exception as e:
        raise HTTPException(500, f"Failed to search users: {str(e)}")
