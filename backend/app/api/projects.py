"""Project management API endpoints."""
from fastapi import APIRouter, HTTPException
from typing import List

from app.models.project import Project, ProjectSwitch
from app.services.brightway_service import brightway_service

router = APIRouter(prefix="/projects", tags=["projects"])


@router.get("/", response_model=List[Project])
async def list_projects():
    """List all brightway projects."""
    try:
        projects = brightway_service.get_projects()
        return projects
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to get projects: {str(e)}"
        )


@router.post("/{project_name}/switch", response_model=ProjectSwitch)
async def switch_project(project_name: str):
    """Switch to a different project."""
    try:
        result = brightway_service.switch_project(project_name)
        return result
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to switch project: {str(e)}"
        )
