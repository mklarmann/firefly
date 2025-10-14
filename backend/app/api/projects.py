"""Project management API endpoints."""
from fastapi import APIRouter, HTTPException, Body
from typing import List
from pydantic import BaseModel

from app.models.project import Project, ProjectSwitch
from app.services.brightway_service import brightway_service

router = APIRouter(prefix="/projects", tags=["projects"])


class ProjectCreate(BaseModel):
    name: str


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
        
        
@router.post("/", response_model=Project)
async def create_project(project_data: ProjectCreate):
    """Create a new Brightway project."""
    try:
        result = brightway_service.create_project(project_data.name)
        return result
    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e)
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to create project: {str(e)}"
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
