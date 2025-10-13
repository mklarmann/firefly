"""Activity management API endpoints."""
from fastapi import APIRouter, HTTPException, Query
from typing import Optional

from app.models.activity import ActivityList, ActivityDetail
from app.services.brightway_service import brightway_service

router = APIRouter(prefix="/activities", tags=["activities"])


@router.get("/database/{database_name}", response_model=ActivityList)
async def list_activities(
    database_name: str,
    offset: int = Query(0, ge=0, description="Pagination offset"),
    limit: int = Query(100, ge=1, le=50000, description="Items per page"),
    search: Optional[str] = Query(None, description="Search term for name/code")
):
    """List activities in database with pagination and search."""
    try:
        result = brightway_service.get_activities(
            database_name,
            offset,
            limit,
            search
        )
        return result
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to get activities: {str(e)}"
        )


@router.get("/{database}/{code}", response_model=ActivityDetail)
async def get_activity(database: str, code: str):
    """Get detailed activity information."""
    try:
        activity = brightway_service.get_activity_detail(database, code)
        return activity
    except Exception as e:
        raise HTTPException(
            status_code=404,
            detail=f"Activity not found: {str(e)}"
        )
