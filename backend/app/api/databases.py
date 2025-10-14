"""Database management API endpoints."""
from fastapi import APIRouter, HTTPException
from typing import List
from pydantic import BaseModel

from app.models.database import Database
from app.services.brightway_service import brightway_service

router = APIRouter(prefix="/databases", tags=["databases"])


class CreateDatabaseRequest(BaseModel):
    """Request model for creating a new database."""
    name: str


class CopyActivityRequest(BaseModel):
    """Request model for copying an activity."""
    source_database: str
    source_code: str
    target_database: str
    new_code: str | None = None
    new_name: str | None = None


@router.get("/", response_model=List[Database])
async def list_databases():
    """List databases in current project."""
    try:
        databases = brightway_service.get_databases()
        return databases
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to get databases: {str(e)}"
        )


@router.post("/")
async def create_database(request: CreateDatabaseRequest):
    """Create a new empty database in the current project."""
    try:
        result = brightway_service.create_database(request.name)
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to create database: {str(e)}"
        )


@router.post("/copy-activity")
async def copy_activity(request: CopyActivityRequest):
    """Copy an activity from one database to another."""
    try:
        result = brightway_service.copy_activity(
            source_database=request.source_database,
            source_code=request.source_code,
            target_database=request.target_database,
            new_code=request.new_code,
            new_name=request.new_name
        )
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to copy activity: {str(e)}"
        )
