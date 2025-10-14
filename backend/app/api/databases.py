"""Database management API endpoints."""
from fastapi import APIRouter, HTTPException, Depends
from typing import List, Optional
from pydantic import BaseModel

from app.models.database import Database
from app.services.brightway_service import brightway_service
from app.core.config import get_settings
from app.core.process_manager import get_process_manager
from app.api.auth import get_current_user_optional

router = APIRouter(prefix="/databases", tags=["databases"])
settings = get_settings()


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
async def list_databases(
    project_name: str,
    user: Optional[dict] = Depends(get_current_user_optional)
):
    """List databases in current project.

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
                user_id=user['user_id'],
                operation={"type": "get_databases", "params": {}}
            )
            return result
        else:
            # Single-user mode: use brightway service
            databases = brightway_service.get_databases()
            return databases
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to get databases: {str(e)}"
        )


@router.post("/")
async def create_database(
    request: CreateDatabaseRequest,
    project_name: str,
    user: Optional[dict] = Depends(get_current_user_optional)
):
    """Create a new empty database in the current project.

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
                user_id=user['user_id'],
                operation={
                    "type": "create_database",
                    "params": {"name": request.name}
                }
            )
            return result
        else:
            # Single-user mode: use brightway service
            result = brightway_service.create_database(request.name)
            return result
    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to create database: {str(e)}"
        )


@router.post("/copy-activity")
async def copy_activity(
    request: CopyActivityRequest,
    project_name: str,
    user: Optional[dict] = Depends(get_current_user_optional)
):
    """Copy an activity from one database to another.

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
                user_id=user['user_id'],
                operation={
                    "type": "copy_activity",
                    "params": {
                        "source_database": request.source_database,
                        "source_code": request.source_code,
                        "target_database": request.target_database,
                        "new_code": request.new_code,
                        "new_name": request.new_name
                    }
                }
            )
            return result
        else:
            # Single-user mode: use brightway service
            result = brightway_service.copy_activity(
                source_database=request.source_database,
                source_code=request.source_code,
                target_database=request.target_database,
                new_code=request.new_code,
                new_name=request.new_name
            )
            return result
    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to copy activity: {str(e)}"
        )
