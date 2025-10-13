"""Database management API endpoints."""
from fastapi import APIRouter, HTTPException
from typing import List

from app.models.database import Database
from app.services.brightway_service import brightway_service

router = APIRouter(prefix="/databases", tags=["databases"])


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
