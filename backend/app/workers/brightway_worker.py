"""Brightway worker process - handles operations for a single project.

This worker runs as a separate process and is dedicated to a single Brightway project.
Multiple users can send operations to the same worker (shared project access).
"""
import sys
import os
import time
import traceback
from queue import Empty, Queue
from typing import Optional, Dict, List, Any
import logging

# Set BRIGHTWAY2_DIR before importing brightway
from app.core.config import get_settings
settings = get_settings()
os.environ['BRIGHTWAY2_DIR'] = settings.BRIGHTWAY2_DIR

import bw2data as bd

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)


def worker_main(project_name: str, request_queue: Queue, response_queue: Queue):
    """Worker process main loop - one worker per project.

    Args:
        project_name: Brightway project name
        request_queue: Queue for receiving operation requests
        response_queue: Queue for sending operation responses
    """
    try:
        # Initialize brightway for this project
        bd.projects.set_current(project_name)
        logger.info(f"Worker initialized for project: {project_name}")

        worker = BrightwayWorker(project_name)

        # Process requests
        while True:
            try:
                request = request_queue.get(timeout=300)  # 5 min timeout

                response = {
                    "id": request["id"],
                    "status": "success",
                    "data": None,
                    "error": None
                }

                try:
                    result = worker.handle_operation(
                        request["operation"],
                        request["params"]
                    )
                    response["data"] = result

                except Exception as e:
                    response["status"] = "error"
                    response["error"] = str(e)
                    logger.error(f"Operation error in {project_name}: {e}")
                    traceback.print_exc()

                response_queue.put(response)

            except Empty:
                # Idle timeout - just continue
                continue

            except Exception as e:
                logger.error(f"Worker error in {project_name}: {e}")
                break

    except Exception as e:
        logger.error(f"Worker initialization failed for {project_name}: {e}")
        sys.exit(1)


class BrightwayWorker:
    """Handles brightway operations for a single project."""

    def __init__(self, project_name: str):
        """Initialize worker for a specific project.

        Args:
            project_name: Brightway project name
        """
        self.project = project_name
        logger.info(f"BrightwayWorker initialized for project: {project_name}")

    def handle_operation(self, operation: str, params: dict) -> Any:
        """Route operations to handlers.

        Args:
            operation: Operation type (e.g., "get_activities")
            params: Operation parameters

        Returns:
            Operation result

        Raises:
            ValueError: If operation type is unknown
        """
        handlers = {
            "get_projects": self.get_projects,
            "get_databases": self.get_databases,
            "get_activities": self.get_activities,
            "get_activity_detail": self.get_activity_detail,
            "search_activities": self.search_activities_for_exchange,
            "get_consumers": self.get_consumers,
            "create_activity": self.create_activity,
            "create_database": self.create_database,
            "copy_activity": self.copy_activity,
            "add_exchange": self.add_exchange_to_activity,
            "update_exchange": self.update_exchange_amount,
            "delete_exchange": self.delete_exchange,
        }

        if operation not in handlers:
            raise ValueError(f"Unknown operation: {operation}")

        return handlers[operation](**params)

    # ========================================================================
    # Project Operations
    # ========================================================================

    def get_projects(self) -> List[Dict]:
        """Get all available brightway projects."""
        projects = []
        current_project = bd.projects.current

        for project in bd.projects:
            try:
                # Temporarily switch to get metadata
                bd.projects.set_current(project.name)
                projects.append({
                    "name": project.name,
                    "current": project.name == current_project,
                    "num_databases": len(bd.databases),
                    "databases": list(bd.databases.keys())
                })
            except Exception as e:
                logger.error(f"Error accessing project {project.name}: {e}")

        # Restore current project
        if current_project:
            bd.projects.set_current(current_project)

        return projects

    # ========================================================================
    # Database Operations
    # ========================================================================

    def get_databases(self) -> List[Dict]:
        """Get databases in current project."""
        databases = []

        for db_name in bd.databases:
            try:
                db = bd.Database(db_name)
                databases.append({
                    "name": db_name,
                    "num_activities": len(db),
                    "depends": list(db.metadata.get("depends", [])),
                    "backend": db.metadata.get("backend", "unknown")
                })
            except Exception as e:
                logger.error(f"Error accessing database {db_name}: {e}")

        return databases

    def create_database(self, database_name: str) -> Dict:
        """Create a new empty database."""
        if database_name in bd.databases:
            raise ValueError(f"Database '{database_name}' already exists")

        # Create new database
        db = bd.Database(database_name)
        db.register()

        logger.info(f"Created new database: {database_name}")
        return {
            "success": True,
            "database": database_name,
            "message": f"Database '{database_name}' created successfully"
        }

    # ========================================================================
    # Activity Operations
    # ========================================================================

    def get_activities(
        self,
        database_name: str,
        offset: int = 0,
        limit: int = 100,
        search_term: Optional[str] = None
    ) -> Dict:
        """Get paginated activities from database."""
        db = bd.Database(database_name)
        total = len(db)

        # Get activities
        activities = []
        count = 0
        skipped = 0

        for activity in db:
            # Apply search filter
            if search_term:
                name = activity.get("name", "").lower()
                code = activity.get("code", "").lower()
                if search_term.lower() not in name and search_term.lower() not in code:
                    continue

            # Skip to offset
            if skipped < offset:
                skipped += 1
                continue

            # Collect up to limit
            if count >= limit:
                break

            activities.append({
                "key": activity.key,
                "name": activity.get("name", ""),
                "code": activity.get("code", ""),
                "unit": activity.get("unit", ""),
                "location": activity.get("location", ""),
                "database": database_name
            })
            count += 1

        return {
            "activities": activities,
            "pagination": {
                "offset": offset,
                "limit": limit,
                "total": total,
                "has_more": offset + len(activities) < total
            }
        }

    def get_activity_detail(self, database: str, code: str) -> Dict:
        """Get detailed activity information."""
        activity = bd.get_activity((database, code))

        # Group exchanges by type
        exchanges_by_type = {
            "production": [],
            "technosphere": [],
            "biosphere": []
        }

        for exc in activity.exchanges():
            exc_type = exc.get("type", "technosphere")
            if exc_type not in exchanges_by_type:
                exc_type = "technosphere"

            exchange_data = {
                "amount": float(exc.get("amount", 0)),
                "unit": exc.get("unit", ""),
                "input_key": exc.input.key if exc.input else None,
                "input_name": exc.input.get("name", "") if exc.input else "",
                "input_database": exc.input.key[0] if exc.input else "",
                "input_location": exc.input.get("location", "") if exc.input else "",
                "formula": exc.get("formula", ""),
                "uncertainty_type": exc.get("uncertainty type", 0)
            }

            exchanges_by_type[exc_type].append(exchange_data)

        return {
            "key": activity.key,
            "name": activity.get("name", ""),
            "code": activity.get("code", ""),
            "unit": activity.get("unit", ""),
            "location": activity.get("location", ""),
            "comment": activity.get("comment", ""),
            "database": database,
            "exchanges": exchanges_by_type,
            "metadata": {
                k: str(v) for k, v in activity.items()
                if k not in ["name", "code", "unit", "location", "comment", "exchanges"]
            }
        }

    def create_activity(
        self,
        database_name: str,
        code: str,
        name: str,
        unit: str = "kilogram",
        location: str = "GLO",
        comment: str = ""
    ) -> Dict:
        """Create a new empty activity in a database."""
        if database_name not in bd.databases:
            raise ValueError(f"Database '{database_name}' does not exist")

        # Check if activity already exists
        if (database_name, code) in bd.mapping:
            raise ValueError(f"Activity with code '{code}' already exists in '{database_name}'")

        db = bd.Database(database_name)

        # Create the activity
        activity = db.new_activity(
            code=code,
            name=name,
            unit=unit,
            location=location
        )

        if comment:
            activity['comment'] = comment

        activity.save()

        # Add production exchange
        activity.new_exchange(
            amount=1.0,
            type='production',
            input=activity.key,
            unit=unit
        ).save()

        logger.info(f"Created new activity: ({database_name}, {code})")

        return {
            "success": True,
            "database": database_name,
            "code": code,
            "message": f"Activity '{name}' created successfully"
        }

    def copy_activity(
        self,
        source_database: str,
        source_code: str,
        target_database: str,
        new_code: Optional[str] = None,
        new_name: Optional[str] = None
    ) -> Dict:
        """Copy an activity from one database to another."""
        # Get source activity
        source_activity = bd.get_activity((source_database, source_code))

        # Ensure target database exists
        if target_database not in bd.databases:
            raise ValueError(f"Target database '{target_database}' does not exist")

        target_db = bd.Database(target_database)

        # Generate new code if not provided
        if new_code is None:
            new_code = source_code

        # Check if activity with this code already exists in target
        if (target_database, new_code) in bd.mapping:
            raise ValueError(f"Activity with code '{new_code}' already exists in '{target_database}'")

        # Create new activity data
        activity_data = dict(source_activity.as_dict())
        activity_data['code'] = new_code
        activity_data['database'] = target_database

        if new_name:
            activity_data['name'] = new_name

        # Copy exchanges
        exchanges = []
        for exc in source_activity.exchanges():
            exc_data = {
                'amount': exc.get('amount', 0),
                'type': exc.get('type', 'technosphere'),
                'input': exc.input.key if exc.input else None,
                'unit': exc.get('unit', ''),
            }

            # Copy other relevant fields
            for field in ['uncertainty type', 'loc', 'scale', 'shape', 'minimum', 'maximum', 'formula']:
                if field in exc:
                    exc_data[field] = exc[field]

            exchanges.append(exc_data)

        # Write the activity
        target_db.write({
            (target_database, new_code): activity_data
        })

        # Add exchanges
        new_activity = bd.get_activity((target_database, new_code))
        for exc_data in exchanges:
            new_activity.new_exchange(**exc_data).save()

        new_activity.save()

        logger.info(f"Copied activity from ({source_database}, {source_code}) to ({target_database}, {new_code})")

        return {
            "success": True,
            "source": {"database": source_database, "code": source_code},
            "target": {"database": target_database, "code": new_code},
            "message": "Activity copied successfully"
        }

    # ========================================================================
    # Exchange Operations
    # ========================================================================

    def add_exchange_to_activity(
        self,
        target_database: str,
        target_code: str,
        input_database: str,
        input_code: str,
        amount: float = 1.0,
        exchange_type: str = "technosphere"
    ) -> Dict:
        """Add an exchange (sub-activity) to an existing activity."""
        # Get target activity
        target_activity = bd.get_activity((target_database, target_code))

        # Get input activity
        input_activity = bd.get_activity((input_database, input_code))

        # Add the exchange
        target_activity.new_exchange(
            amount=amount,
            type=exchange_type,
            input=input_activity.key,
            unit=input_activity.get('unit', '')
        ).save()

        target_activity.save()

        logger.info(f"Added exchange from ({input_database}, {input_code}) to ({target_database}, {target_code})")

        return {
            "success": True,
            "message": f"Added {input_activity.get('name', input_code)} as sub-activity",
            "target": {"database": target_database, "code": target_code},
            "input": {"database": input_database, "code": input_code, "name": input_activity.get('name', '')},
            "amount": amount
        }

    def update_exchange_amount(
        self,
        target_database: str,
        target_code: str,
        input_database: str,
        input_code: str,
        new_amount: float
    ) -> Dict:
        """Update the amount of an existing exchange."""
        # Get target activity
        target_activity = bd.get_activity((target_database, target_code))

        # Find the exchange to update
        exchange_found = False
        for exc in target_activity.exchanges():
            if exc.input and exc.input.key == (input_database, input_code):
                exc['amount'] = new_amount
                exc.save()
                exchange_found = True
                break

        if not exchange_found:
            raise ValueError(f"Exchange from ({input_database}, {input_code}) not found in ({target_database}, {target_code})")

        target_activity.save()

        logger.info(f"Updated exchange amount from ({input_database}, {input_code}) to ({target_database}, {target_code}): {new_amount}")

        return {
            "success": True,
            "message": f"Updated exchange amount to {new_amount}",
            "target": {"database": target_database, "code": target_code},
            "input": {"database": input_database, "code": input_code},
            "amount": new_amount
        }

    def delete_exchange(
        self,
        target_database: str,
        target_code: str,
        input_database: str,
        input_code: str
    ) -> Dict:
        """Delete an exchange from an activity."""
        # Get target activity
        target_activity = bd.get_activity((target_database, target_code))

        # Find and delete the exchange
        exchange_found = False
        for exc in target_activity.exchanges():
            if exc.input and exc.input.key == (input_database, input_code):
                # Don't delete production exchanges
                if exc.get("type") == "production":
                    raise ValueError("Cannot delete production exchange")
                exc.delete()
                exchange_found = True
                break

        if not exchange_found:
            raise ValueError(f"Exchange from ({input_database}, {input_code}) not found in ({target_database}, {target_code})")

        target_activity.save()

        logger.info(f"Deleted exchange from ({input_database}, {input_code}) in ({target_database}, {target_code})")

        return {
            "success": True,
            "message": "Exchange deleted successfully",
            "target": {"database": target_database, "code": target_code},
            "input": {"database": input_database, "code": input_code}
        }

    # ========================================================================
    # Search Operations
    # ========================================================================

    def search_activities_for_exchange(
        self,
        search_term: str,
        limit: int = 50
    ) -> List[Dict]:
        """Search for activities across all databases to add as exchanges."""
        results = []
        count = 0
        search_lower = search_term.lower()

        logger.info(f"Searching for activities matching '{search_term}'")

        # Search across all databases in current project
        for db_name in bd.databases:
            if count >= limit:
                break

            try:
                db = bd.Database(db_name)
                for activity in db:
                    if count >= limit:
                        break

                    # Check if search term matches name or code
                    name = activity.get("name", "").lower()
                    code = activity.get("code", "").lower()

                    if search_lower in name or search_lower in code:
                        results.append({
                            "key": activity.key,
                            "name": activity.get("name", ""),
                            "code": activity.get("code", ""),
                            "unit": activity.get("unit", ""),
                            "location": activity.get("location", ""),
                            "database": db_name,
                        })
                        count += 1

            except Exception as db_error:
                logger.error(f"Error searching database {db_name}: {db_error}")
                continue

        logger.info(f"Found {len(results)} activities matching '{search_term}'")
        return results

    def get_consumers(
        self,
        database: str,
        code: str,
        limit: int = 50
    ) -> List[Dict]:
        """Find activities that consume this activity (downstream consumers)."""
        target_key = (database, code)
        consumers = []
        count = 0

        logger.info(f"Searching for consumers of {database}::{code}")

        # Search across all databases in current project
        for db_name in bd.databases:
            if count >= limit:
                break

            try:
                db = bd.Database(db_name)
                for activity in db:
                    if count >= limit:
                        break

                    # Check if this activity has the target as an input
                    for exc in activity.exchanges():
                        if exc.input and exc.input.key == target_key:
                            # Found a consumer!
                            exc_type = exc.get("type", "technosphere")

                            # Only include technosphere exchanges (actual consumption)
                            if exc_type == "technosphere":
                                consumers.append({
                                    "key": activity.key,
                                    "name": activity.get("name", ""),
                                    "code": activity.get("code", ""),
                                    "unit": activity.get("unit", ""),
                                    "location": activity.get("location", ""),
                                    "database": db_name,
                                    "exchange_amount": float(exc.get("amount", 0)),
                                    "exchange_unit": exc.get("unit", "")
                                })
                                count += 1
                                break  # Only count each activity once

            except Exception as db_error:
                logger.error(f"Error searching database {db_name} for consumers: {db_error}")
                continue

        logger.info(f"Found {len(consumers)} consumers for {database}::{code}")
        return consumers
