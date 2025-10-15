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
