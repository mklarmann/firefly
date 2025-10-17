"""Activity management API endpoints."""

from fastapi import APIRouter, HTTPException, Query, Depends
from typing import Optional, List
from pydantic import BaseModel

from app.models.activity import ActivityList, ActivityDetail, Activity
from app.services.brightway_service import brightway_service
from app.core.config import get_settings
from app.core.process_manager import get_process_manager
from app.api.auth import get_current_user_optional

router = APIRouter(prefix="/activities", tags=["activities"])
settings = get_settings()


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


class ComponentActivity(BaseModel):
    """Model for a component activity in a grouped activity."""

    database: str
    code: str
    name: str
    amount: float = 1.0


class CreateGroupedActivityRequest(BaseModel):
    """Request model for creating a grouped activity."""

    database: str
    name: str
    location: str = "GLO"
    unit: str = "unit"
    components: List[ComponentActivity]


@router.get("/database/{database_name}", response_model=ActivityList)
async def list_activities(
    database_name: str,
    project_name: str,
    offset: int = Query(0, ge=0, description="Pagination offset"),
    limit: Optional[int] = Query(
        None, ge=1, le=50000, description="Items per page (None = all activities)"
    ),
    search: Optional[str] = Query(None, description="Search term for name/code"),
    user: Optional[dict] = Depends(get_current_user_optional),
):
    """List activities in database with pagination and search.

    In multi-user mode, requires authentication and executes via process manager.
    In single-user mode, uses brightway service directly.
    """
    try:
        if settings.MULTI_USER:
            # Multi-user mode: use process manager
            if not user:
                raise HTTPException(401, "Authentication required in multi-user mode")

            process_manager = get_process_manager()
            result = await process_manager.execute_operation(
                project_name=project_name,
                user_id=user["user_id"],
                operation={
                    "type": "get_activities",
                    "params": {
                        "database_name": database_name,
                        "offset": offset,
                        "limit": limit,
                        "search_term": search,
                    },
                },
            )
            return result
        else:
            # Single-user mode: use brightway service
            result = brightway_service.get_activities(database_name, offset, limit, search)
            return result
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get activities: {str(e)}")


@router.get("/{database}/{code}", response_model=ActivityDetail)
async def get_activity(
    database: str,
    code: str,
    project_name: str,
    user: Optional[dict] = Depends(get_current_user_optional),
):
    """Get detailed activity information.

    In multi-user mode, requires authentication and executes via process manager.
    In single-user mode, uses brightway service directly.
    """
    try:
        if settings.MULTI_USER:
            # Multi-user mode: use process manager
            if not user:
                raise HTTPException(401, "Authentication required in multi-user mode")

            process_manager = get_process_manager()
            result = await process_manager.execute_operation(
                project_name=project_name,
                user_id=user["user_id"],
                operation={
                    "type": "get_activity_detail",
                    "params": {"database": database, "code": code},
                },
            )
            return result
        else:
            # Single-user mode: use brightway service
            activity = brightway_service.get_activity_detail(database, code)
            return activity
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=404, detail=f"Activity not found: {str(e)}")


@router.post("/")
async def create_activity(
    request: CreateActivityRequest,
    project_name: str,
    user: Optional[dict] = Depends(get_current_user_optional),
):
    """Create a new empty activity in a database.

    In multi-user mode, requires authentication and write permission.
    In single-user mode, uses brightway service directly.
    """
    try:
        if settings.MULTI_USER:
            # Multi-user mode: use process manager
            if not user:
                raise HTTPException(401, "Authentication required in multi-user mode")

            process_manager = get_process_manager()
            result = await process_manager.execute_operation(
                project_name=project_name,
                user_id=user["user_id"],
                operation={
                    "type": "create_activity",
                    "params": {
                        "database_name": request.database,
                        "code": request.code,
                        "name": request.name,
                        "unit": request.unit,
                        "location": request.location,
                        "comment": request.comment,
                    },
                },
            )
            return result
        else:
            # Single-user mode: use brightway service
            result = brightway_service.create_activity(
                database_name=request.database,
                code=request.code,
                name=request.name,
                unit=request.unit,
                location=request.location,
                comment=request.comment,
            )
            return result
    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create activity: {str(e)}")


@router.post("/add-exchange")
async def add_exchange(
    request: AddExchangeRequest,
    project_name: str,
    user: Optional[dict] = Depends(get_current_user_optional),
):
    """Add an exchange (sub-activity) to an existing activity.

    In multi-user mode, requires authentication and write permission.
    In single-user mode, uses brightway service directly.
    """
    try:
        if settings.MULTI_USER:
            # Multi-user mode: use process manager
            if not user:
                raise HTTPException(401, "Authentication required in multi-user mode")

            process_manager = get_process_manager()
            result = await process_manager.execute_operation(
                project_name=project_name,
                user_id=user["user_id"],
                operation={
                    "type": "add_exchange",
                    "params": {
                        "target_database": request.target_database,
                        "target_code": request.target_code,
                        "input_database": request.input_database,
                        "input_code": request.input_code,
                        "amount": request.amount,
                        "exchange_type": request.exchange_type,
                    },
                },
            )
            return result
        else:
            # Single-user mode: use brightway service
            result = brightway_service.add_exchange_to_activity(
                target_database=request.target_database,
                target_code=request.target_code,
                input_database=request.input_database,
                input_code=request.input_code,
                amount=request.amount,
                exchange_type=request.exchange_type,
            )
            return result
    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to add exchange: {str(e)}")


@router.put("/update-exchange")
async def update_exchange(
    request: UpdateExchangeRequest,
    project_name: str,
    user: Optional[dict] = Depends(get_current_user_optional),
):
    """Update the amount of an existing exchange.

    In multi-user mode, requires authentication and write permission.
    In single-user mode, uses brightway service directly.
    """
    try:
        if settings.MULTI_USER:
            # Multi-user mode: use process manager
            if not user:
                raise HTTPException(401, "Authentication required in multi-user mode")

            process_manager = get_process_manager()
            result = await process_manager.execute_operation(
                project_name=project_name,
                user_id=user["user_id"],
                operation={
                    "type": "update_exchange",
                    "params": {
                        "target_database": request.target_database,
                        "target_code": request.target_code,
                        "input_database": request.input_database,
                        "input_code": request.input_code,
                        "new_amount": request.amount,
                    },
                },
            )
            return result
        else:
            # Single-user mode: use brightway service
            result = brightway_service.update_exchange_amount(
                target_database=request.target_database,
                target_code=request.target_code,
                input_database=request.input_database,
                input_code=request.input_code,
                new_amount=request.amount,
            )
            return result
    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to update exchange: {str(e)}")


@router.delete("/{database}/{code}/exchanges/{input_database}/{input_code}")
async def delete_exchange(
    database: str,
    code: str,
    input_database: str,
    input_code: str,
    project_name: str,
    user: Optional[dict] = Depends(get_current_user_optional),
):
    """Delete an exchange from an activity.

    In multi-user mode, requires authentication and write permission.
    In single-user mode, uses brightway service directly.
    """
    try:
        if settings.MULTI_USER:
            # Multi-user mode: use process manager
            if not user:
                raise HTTPException(401, "Authentication required in multi-user mode")

            process_manager = get_process_manager()
            result = await process_manager.execute_operation(
                project_name=project_name,
                user_id=user["user_id"],
                operation={
                    "type": "delete_exchange",
                    "params": {
                        "target_database": database,
                        "target_code": code,
                        "input_database": input_database,
                        "input_code": input_code,
                    },
                },
            )
            return result
        else:
            # Single-user mode: use brightway service
            result = brightway_service.delete_exchange(
                target_database=database,
                target_code=code,
                input_database=input_database,
                input_code=input_code,
            )
            return result
    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to delete exchange: {str(e)}")


@router.post("/create-grouped")
async def create_grouped_activity(request: CreateGroupedActivityRequest):
    """
    Create a new grouped activity with multiple component activities.

    This endpoint creates a new activity in the specified database with
    technosphere exchanges to all the component activities at the specified amounts.
    """
    try:
        # Convert Pydantic models to dicts
        components = [
            {"database": comp.database, "code": comp.code, "amount": comp.amount}
            for comp in request.components
        ]

        result = brightway_service.create_grouped_activity(
            database_name=request.database,
            name=request.name,
            location=request.location,
            unit=request.unit,
            components=components,
        )
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create grouped activity: {str(e)}")


@router.get("/search", response_model=List[Activity])
async def search_activities(
    q: str = Query(..., description="Search term for activity name or code"),
    project_name: str = Query(..., description="Project name"),
    limit: int = Query(50, ge=1, le=500, description="Maximum results"),
    user: Optional[dict] = Depends(get_current_user_optional),
):
    """Search activities across all databases for adding as exchanges.

    In multi-user mode, requires authentication and executes via process manager.
    In single-user mode, uses brightway service directly.
    """
    try:
        if settings.MULTI_USER:
            # Multi-user mode: use process manager
            if not user:
                raise HTTPException(401, "Authentication required in multi-user mode")

            process_manager = get_process_manager()
            result = await process_manager.execute_operation(
                project_name=project_name,
                user_id=user["user_id"],
                operation={
                    "type": "search_activities",
                    "params": {"search_term": q, "limit": limit},
                },
            )
            return result
        else:
            # Single-user mode: use brightway service
            results = brightway_service.search_activities_for_exchange(q, limit)
            return results
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Search failed: {str(e)}")


@router.get("/{database}/{code}/consumers", response_model=List[Activity])
async def get_consumers(
    database: str,
    code: str,
    project_name: str,
    limit: int = Query(50, ge=1, le=500, description="Maximum consumers to return"),
    user: Optional[dict] = Depends(get_current_user_optional),
):
    """
    Get activities that consume this activity (downstream consumers).

    Finds activities that have technosphere exchanges where the input
    is the specified activity. This is used for building output/downstream
    sections of supply chain graphs.

    In multi-user mode, requires authentication and executes via process manager.
    In single-user mode, uses brightway service directly.
    """
    try:
        if settings.MULTI_USER:
            # Multi-user mode: use process manager
            if not user:
                raise HTTPException(401, "Authentication required in multi-user mode")

            process_manager = get_process_manager()
            result = await process_manager.execute_operation(
                project_name=project_name,
                user_id=user["user_id"],
                operation={
                    "type": "get_consumers",
                    "params": {"database": database, "code": code, "limit": limit},
                },
            )
            return result
        else:
            # Single-user mode: use brightway service
            consumers = brightway_service.get_consumers(database, code, limit)
            return consumers
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to find consumers: {str(e)}")
