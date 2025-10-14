"""Pydantic models for user permissions."""
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime


class UserPermissionInfo(BaseModel):
    """User info with permission for a project."""
    id: int
    username: str
    email: str
    permission: str  # 'read', 'write', or 'owner'
    granted_at: str


class PermissionGrantRequest(BaseModel):
    """Request to grant permission to a user."""
    user_id: Optional[int] = None
    username: Optional[str] = None  # Alternative to user_id
    permission: str = Field(..., pattern="^(read|write|owner)$")


class PermissionResponse(BaseModel):
    """Response after granting/revoking permission."""
    success: bool
    message: str


class ProjectPermissionsResponse(BaseModel):
    """Response containing all users with permissions for a project."""
    project_name: str
    users: List[UserPermissionInfo]


class UserSearchResult(BaseModel):
    """User search result."""
    id: int
    username: str


class UserSearchResponse(BaseModel):
    """Response for user search."""
    users: List[UserSearchResult]
