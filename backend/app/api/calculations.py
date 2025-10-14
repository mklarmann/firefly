"""
API endpoints for LCA calculations
"""

from fastapi import APIRouter, HTTPException, Depends, Query
from typing import List, Optional
import logging

from ..models.lca import (
    Method,
    LCARequest,
    LCAResponse,
    ActivityExchangesSummary
)
from ..services.lca_service import lca_service
from ..core.config import get_settings
from ..core.process_manager import get_process_manager
from ..api.auth import get_current_user_optional

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/calculations", tags=["calculations"])
settings = get_settings()


@router.get("/methods", response_model=List[Method])
async def list_methods(
    project_name: str = Query(..., description="Project name"),
    user: Optional[dict] = Depends(get_current_user_optional)
):
    """
    List all available LCIA (Life Cycle Impact Assessment) methods.

    Returns a list of impact assessment methods available in the current
    Brightway project, including climate change (GWP), eutrophication,
    acidification, and other impact categories.

    In multi-user mode, requires authentication and executes via process manager.
    In single-user mode, uses lca service directly.

    Returns:
        List of Method objects with name, unit, and description
    """
    try:
        logger.info("Fetching available LCIA methods")

        if settings.MULTI_USER:
            # Multi-user mode: use process manager
            if not user:
                raise HTTPException(401, "Authentication required in multi-user mode")

            process_manager = get_process_manager()
            methods = await process_manager.execute_operation(
                project_name=project_name,
                user_id=user['user_id'],
                operation={
                    "type": "get_methods",
                    "params": {}
                }
            )
            logger.info(f"Found {len(methods)} methods")
            return methods
        else:
            # Single-user mode: use lca service
            methods = lca_service.get_methods()
            logger.info(f"Found {len(methods)} methods")
            return methods
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get methods: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"Failed to get LCIA methods: {str(e)}"
        )


@router.post("/lca", response_model=LCAResponse)
async def calculate_lca(
    request: LCARequest,
    project_name: str = Query(..., description="Project name"),
    user: Optional[dict] = Depends(get_current_user_optional)
):
    """
    Perform Life Cycle Assessment (LCA) calculation.

    Calculates the environmental impact of a functional unit (activity + amount)
    using the specified impact assessment method. Returns the total impact score
    and contribution analysis showing which activities contribute most.

    In multi-user mode, requires authentication and executes via process manager.
    In single-user mode, uses lca service directly.

    Args:
        request: LCA calculation request with:
            - activity_database: Database containing the activity
            - activity_code: Code of the activity to assess
            - amount: Amount of the functional unit (e.g., 1.0 kWh)
            - method: Impact method to use (e.g., ['IPCC 2021', 'climate change', 'GWP 100a'])
            - top_contributions: Number of top contributors to return (default 10)
        project_name: Name of the project to use

    Returns:
        LCAResponse with:
            - functional_unit: Information about the assessed activity
            - method: Impact method details
            - results: Total impact score
            - contributions: Top contributing activities

    Example:
        ```json
        {
          "activity_database": "ecoinvent-3.9.1",
          "activity_code": "electricity_production_wind",
          "amount": 1.0,
          "method": ["IPCC 2021", "climate change", "GWP 100a"],
          "top_contributions": 10
        }
        ```
    """
    try:
        logger.info(f"Starting LCA calculation for {request.activity_database}/{request.activity_code}")
        logger.info(f"Method: {' - '.join(request.method)}, Amount: {request.amount}")

        if settings.MULTI_USER:
            # Multi-user mode: use process manager
            if not user:
                raise HTTPException(401, "Authentication required in multi-user mode")

            process_manager = get_process_manager()
            result = await process_manager.execute_operation(
                project_name=project_name,
                user_id=user['user_id'],
                operation={
                    "type": "calculate_lca",
                    "params": {
                        "activity_database": request.activity_database,
                        "activity_code": request.activity_code,
                        "amount": request.amount,
                        "method": request.method,
                        "top_contributions": request.top_contributions
                    }
                }
            )
            logger.info(f"LCA calculation completed successfully. Score: {result['results']['total_score']}")
            return result
        else:
            # Single-user mode: use lca service
            # Convert to tuples for Brightway
            activity_key = (request.activity_database, request.activity_code)
            method_tuple = tuple(request.method)

            # Perform calculation
            result = lca_service.calculate_lca(
                activity_key=activity_key,
                amount=request.amount,
                method=method_tuple,
                top_contributions=request.top_contributions
            )

            logger.info(f"LCA calculation completed successfully. Score: {result['results']['total_score']}")
            return result

    except HTTPException:
        raise
    except KeyError as e:
        logger.error(f"Activity or method not found: {e}")
        raise HTTPException(
            status_code=404,
            detail=f"Activity or method not found: {str(e)}"
        )
    except ValueError as e:
        logger.error(f"Invalid input: {e}")
        raise HTTPException(
            status_code=400,
            detail=f"Invalid input: {str(e)}"
        )
    except Exception as e:
        logger.error(f"LCA calculation failed: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"LCA calculation failed: {str(e)}"
        )


@router.get("/activities/{database}/{code}/exchanges-summary", response_model=ActivityExchangesSummary)
async def get_activity_exchanges_summary(
    database: str,
    code: str,
    project_name: str = Query(..., description="Project name"),
    user: Optional[dict] = Depends(get_current_user_optional)
):
    """
    Get summary of activity exchanges for LCA setup.

    Provides a quick overview of the number and types of exchanges
    (production, technosphere, biosphere) for an activity. Useful for
    validating that an activity is suitable for LCA calculations.

    In multi-user mode, requires authentication and executes via process manager.
    In single-user mode, uses lca service directly.

    Args:
        database: Database name
        code: Activity code
        project_name: Name of the project to use

    Returns:
        ActivityExchangesSummary with exchange counts by type
    """
    try:
        if settings.MULTI_USER:
            # Multi-user mode: use process manager
            if not user:
                raise HTTPException(401, "Authentication required in multi-user mode")

            process_manager = get_process_manager()
            summary = await process_manager.execute_operation(
                project_name=project_name,
                user_id=user['user_id'],
                operation={
                    "type": "get_activity_exchanges_summary",
                    "params": {
                        "database": database,
                        "code": code
                    }
                }
            )
            return summary
        else:
            # Single-user mode: use lca service
            activity_key = (database, code)
            summary = lca_service.get_activity_exchanges_summary(activity_key)
            return summary
    except HTTPException:
        raise
    except KeyError:
        raise HTTPException(
            status_code=404,
            detail=f"Activity not found: ({database}, {code})"
        )
    except Exception as e:
        logger.error(f"Failed to get exchanges summary: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"Failed to get exchanges summary: {str(e)}"
        )
