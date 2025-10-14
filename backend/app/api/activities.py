"""Activity management API endpoints."""
from fastapi import APIRouter, HTTPException, Query
from typing import Optional, List

from app.models.activity import (
    ActivityList,
    ActivityDetail,
    ExchangeCreate,
    ExchangeUpdate,
    ExchangeDeleteResponse,
    Activity
)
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


@router.post("/{database}/{code}/exchanges", response_model=ActivityDetail)
async def add_exchange(database: str, code: str, exchange: ExchangeCreate):
    """Add a new exchange to an activity."""
    try:
        result = brightway_service.add_exchange(
            database=database,
            code=code,
            input_database=exchange.input_database,
            input_code=exchange.input_code,
            amount=exchange.amount,
            exchange_type=exchange.type,
            unit=exchange.unit,
            formula=exchange.formula,
            uncertainty_type=exchange.uncertainty_type
        )
        return result
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to add exchange: {str(e)}"
        )


@router.delete("/{database}/{code}/exchanges/{input_database}/{input_code}",
               response_model=ExchangeDeleteResponse)
async def delete_exchange(database: str, code: str, input_database: str, input_code: str):
    """Delete an exchange from an activity."""
    try:
        result = brightway_service.delete_exchange(
            database=database,
            code=code,
            input_database=input_database,
            input_code=input_code
        )
        return result
    except ValueError as e:
        raise HTTPException(
            status_code=404,
            detail=str(e)
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to delete exchange: {str(e)}"
        )


@router.put("/{database}/{code}/exchanges/{input_database}/{input_code}",
            response_model=ActivityDetail)
async def update_exchange(
    database: str,
    code: str,
    input_database: str,
    input_code: str,
    exchange: ExchangeUpdate
):
    """Update an existing exchange."""
    try:
        result = brightway_service.update_exchange(
            database=database,
            code=code,
            input_database=input_database,
            input_code=input_code,
            amount=exchange.amount,
            formula=exchange.formula,
            uncertainty_type=exchange.uncertainty_type
        )
        return result
    except ValueError as e:
        raise HTTPException(
            status_code=404,
            detail=str(e)
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to update exchange: {str(e)}"
        )


@router.get("/search", response_model=List[Activity])
async def search_activities(
    q: str = Query(..., description="Search term for activity name or code"),
    limit: int = Query(50, ge=1, le=500, description="Maximum results")
):
    """Search activities across all databases for adding as exchanges."""
    try:
        results = brightway_service.search_activities_for_exchange(q, limit)
        return results
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Search failed: {str(e)}"
        )


@router.get("/{database}/{code}/consumers", response_model=List[Activity])
async def get_consumers(
    database: str,
    code: str,
    limit: int = Query(50, ge=1, le=500, description="Maximum consumers to return")
):
    """
    Get activities that consume this activity (downstream consumers).

    Finds activities that have technosphere exchanges where the input
    is the specified activity. This is used for building output/downstream
    sections of supply chain graphs.
    """
    try:
        consumers = brightway_service.get_consumers(database, code, limit)
        return consumers
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to find consumers: {str(e)}"
        )
