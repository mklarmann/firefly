"""Pydantic models for projects."""

from pydantic import BaseModel, Field
from typing import List, Optional


class Project(BaseModel):
    """Project model."""

    name: str
    current: bool
    num_databases: int = Field(default=0)
    databases: List[str] = Field(default_factory=list)
    permission: Optional[str] = None  # For multi-user mode: 'read', 'write', or 'owner'


class ProjectSwitch(BaseModel):
    """Response model for project switch."""

    success: bool
    project: str
    num_databases: Optional[int] = 0  # Optional for multi-user mode
    message: Optional[str] = None  # For multi-user mode status messages


class RemoteProject(BaseModel):
    """Remote project available for installation."""

    name: str


class ProjectCreate(BaseModel):
    """Request model for creating a new project."""

    name: str
    remote_seed: Optional[str] = None  # Optional remote project to seed from


class ProjectCreateResponse(BaseModel):
    """Response model for project creation."""

    success: bool
    project: str
    num_databases: int
    databases: List[str]
    message: str


class ProjectBackupResponse(BaseModel):
    """Response model for project backup."""

    success: bool
    project: str
    backup_path: str
    message: str


class ProjectRestoreRequest(BaseModel):
    """Request model for restoring a project from backup."""

    project_name: Optional[str] = None  # Optional name for restored project
    overwrite: bool = False  # Whether to overwrite existing project
