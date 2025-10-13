"""Pydantic models for projects."""
from pydantic import BaseModel
from typing import List, Optional


class Project(BaseModel):
    """Project model."""
    name: str
    current: bool
    num_databases: int
    databases: List[str]


class ProjectSwitch(BaseModel):
    """Response model for project switch."""
    success: bool
    project: str
    num_databases: int
