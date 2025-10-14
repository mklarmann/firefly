"""Activity management API endpoints."""
from fastapi import APIRouter, HTTPException, Query
from typing import Optional
from pydantic import BaseModel

from app.models.activity import ActivityList, ActivityDetail
from app.services.brightway_service import brightway_service

router = APIRouter(prefix="/activities", tags=["activities"])


class CreateActivityRequest(BaseModel):
    """Request model for creating a new activity."""
    database: str
    code: str
    name: str
    unit: str = "kilogram"
    location: str = "GLO"
    comment: str = ""


class AddExchangeRequest(BaseModel):
    """Request model for adding an exchange to an activity."""
    target_database: str
    target_code: str
    input_database: str
    input_code: str
    amount: float = 1.0
    exchange_type: str = "technosphere"


class UpdateExchangeRequest(BaseModel):
    """Request model for updating an exchange amount."""
    target_database: str
    target_code: str
    input_database: str
    input_code: str
    amount: float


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


@router.post("/")
async def create_activity(request: CreateActivityRequest):
    """Create a new empty activity in a database."""
    try:
        result = brightway_service.create_activity(
            database_name=request.database,
            code=request.code,
            name=request.name,
            unit=request.unit,
            location=request.location,
            comment=request.comment
        )
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to create activity: {str(e)}"
        )


@router.post("/add-exchange")
async def add_exchange(request: AddExchangeRequest):
    """Add an exchange (sub-activity) to an existing activity."""
    try:
        result = brightway_service.add_exchange_to_activity(
            target_database=request.target_database,
            target_code=request.target_code,
            input_database=request.input_database,
            input_code=request.input_code,
            amount=request.amount,
            exchange_type=request.exchange_type
        )
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to add exchange: {str(e)}"
        )


@router.put("/update-exchange")
async def update_exchange(request: UpdateExchangeRequest):
    """Update the amount of an existing exchange."""
    try:
        result = brightway_service.update_exchange_amount(
            target_database=request.target_database,
            target_code=request.target_code,
            input_database=request.input_database,
            input_code=request.input_code,
            new_amount=request.amount
        )
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to update exchange: {str(e)}"
        )
