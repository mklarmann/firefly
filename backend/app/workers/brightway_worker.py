"""Brightway worker process - handles operations for a single project.

This worker runs as a separate process and is dedicated to a single Brightway project.
Multiple users can send operations to the same worker (shared project access).
"""

import sys
import os
import traceback
from queue import Empty, Queue
from typing import Optional, Dict, List, Any
import logging

# Set BRIGHTWAY2_DIR before importing brightway
from app.core.config import get_settings

settings = get_settings()
os.environ["BRIGHTWAY2_DIR"] = settings.BRIGHTWAY2_DIR

import bw2data as bd  # noqa: E402
import bw2calc as bc  # noqa: E402
from bw2io.backup import backup_project_directory, restore_project_directory  # noqa: E402

# Configure logging
logging.basicConfig(
    level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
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

                response = {"id": request["id"], "status": "success", "data": None, "error": None}

                try:
                    result = worker.handle_operation(request["operation"], request["params"])
                    response["data"] = result

                except Exception as e:
                    response["status"] = "error"
                    response["error"] = str(e)
                    logger.error(f"Operation error in {project_name}: {e}")
                    traceback.print_exc()

                # Try to send response with timeout to avoid blocking if client disconnected
                try:
                    response_queue.put(response, timeout=10)
                except Exception as put_error:
                    logger.warning(
                        f"Failed to send response for request {request['id']} "
                        f"(operation: {request['operation']}). "
                        f"Client likely disconnected. Error: {put_error}"
                    )

                    # Cleanup temporary files for operations that create them
                    if request["operation"] == "backup_project" and response["status"] == "success":
                        backup_path = response["data"].get("backup_path")
                        if backup_path:
                            worker._cleanup_orphaned_backup(backup_path)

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

    def _cleanup_orphaned_backup(self, backup_path: str):
        """Clean up backup file when client disconnected before receiving response.

        Args:
            backup_path: Path to the backup file to clean up
        """
        import shutil

        try:
            if os.path.exists(backup_path):
                temp_dir = os.path.dirname(backup_path)
                if "brightway_backup_" in temp_dir:
                    shutil.rmtree(temp_dir, ignore_errors=True)
                    logger.info(f"Cleaned up orphaned backup: {backup_path}")
        except Exception as e:
            logger.warning(f"Failed to clean up orphaned backup {backup_path}: {e}")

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
            "get_methods": self.get_methods,
            "calculate_lca": self.calculate_lca,
            "get_activity_exchanges_summary": self.get_activity_exchanges_summary,
            "backup_project": self.backup_project,
            "restore_project": self.restore_project,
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
                projects.append(
                    {
                        "name": project.name,
                        "current": project.name == current_project,
                        "num_databases": len(bd.databases),
                        "databases": list(bd.databases.keys()),
                    }
                )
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
                databases.append(
                    {
                        "name": db_name,
                        "num_activities": len(db),
                        "depends": list(db.metadata.get("depends", [])),
                        "backend": db.metadata.get("backend", "unknown"),
                    }
                )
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
            "message": f"Database '{database_name}' created successfully",
        }

    # ========================================================================
    # Activity Operations
    # ========================================================================

    def get_activities(
        self,
        database_name: str,
        offset: int = 0,
        limit: Optional[int] = None,
        search_term: Optional[str] = None,
    ) -> Dict:
        """Get paginated activities from database.

        Args:
            database_name: Name of the database
            offset: Number of items to skip
            limit: Maximum number of items to return (None = all activities)
            search_term: Optional search term to filter by name/code
        """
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

            # Collect up to limit (if limit is specified)
            if limit is not None and count >= limit:
                break

            # Extract categories for biosphere flows (stored as tuple in brightway)
            categories = activity.get("categories", None)
            if categories:
                # Convert tuple to list for JSON serialization
                categories = list(categories) if isinstance(categories, tuple) else categories

            activities.append(
                {
                    "key": activity.key,
                    "name": activity.get("name", ""),
                    "code": activity.get("code", ""),
                    "unit": activity.get("unit", ""),
                    "location": activity.get("location", ""),
                    "database": database_name,
                    "categories": categories,
                }
            )
            count += 1

        return {
            "activities": activities,
            "pagination": {
                "offset": offset,
                "limit": limit,
                "total": total,
                "has_more": offset + len(activities) < total,
            },
        }

    def get_activity_detail(self, database: str, code: str) -> Dict:
        """Get detailed activity information."""
        activity = bd.get_activity((database, code))

        # Group exchanges by type
        exchanges_by_type = {"production": [], "technosphere": [], "biosphere": []}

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
                "uncertainty_type": exc.get("uncertainty type", 0),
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
                k: str(v)
                for k, v in activity.items()
                if k not in ["name", "code", "unit", "location", "comment", "exchanges"]
            },
        }

    def create_activity(
        self,
        database_name: str,
        code: str,
        name: str,
        unit: str = "kilogram",
        location: str = "GLO",
        comment: str = "",
    ) -> Dict:
        """Create a new empty activity in a database."""
        if database_name not in bd.databases:
            raise ValueError(f"Database '{database_name}' does not exist")

        # Check if activity already exists
        if (database_name, code) in bd.mapping:
            raise ValueError(f"Activity with code '{code}' already exists in '{database_name}'")

        db = bd.Database(database_name)

        # Create the activity
        activity = db.new_activity(code=code, name=name, unit=unit, location=location)

        # Set required Brightway2 fields
        activity["type"] = "process"
        activity["reference product"] = name

        if comment:
            activity["comment"] = comment

        activity.save()

        # Add production exchange
        activity.new_exchange(amount=1.0, type="production", input=activity.key, unit=unit).save()

        logger.info(f"Created new activity: ({database_name}, {code})")

        return {
            "success": True,
            "database": database_name,
            "code": code,
            "message": f"Activity '{name}' created successfully",
        }

    def copy_activity(
        self,
        source_database: str,
        source_code: str,
        target_database: str,
        new_code: Optional[str] = None,
        new_name: Optional[str] = None,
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
            raise ValueError(
                f"Activity with code '{new_code}' already exists in '{target_database}'"
            )

        # Create new activity data
        activity_data = dict(source_activity.as_dict())
        activity_data["code"] = new_code
        activity_data["database"] = target_database

        if new_name:
            activity_data["name"] = new_name

        # Copy exchanges
        exchanges = []
        for exc in source_activity.exchanges():
            exc_data = {
                "amount": exc.get("amount", 0),
                "type": exc.get("type", "technosphere"),
                "input": exc.input.key if exc.input else None,
                "unit": exc.get("unit", ""),
            }

            # Copy other relevant fields
            for field in [
                "uncertainty type",
                "loc",
                "scale",
                "shape",
                "minimum",
                "maximum",
                "formula",
            ]:
                if field in exc:
                    exc_data[field] = exc[field]

            exchanges.append(exc_data)

        # Write the activity
        target_db.write({(target_database, new_code): activity_data})

        # Add exchanges
        new_activity = bd.get_activity((target_database, new_code))
        for exc_data in exchanges:
            new_activity.new_exchange(**exc_data).save()

        new_activity.save()

        logger.info(
            f"Copied activity from ({source_database}, {source_code}) "
            f"to ({target_database}, {new_code})"
        )

        return {
            "success": True,
            "source": {"database": source_database, "code": source_code},
            "target": {"database": target_database, "code": new_code},
            "message": "Activity copied successfully",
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
        exchange_type: str = "technosphere",
    ) -> Dict:
        """Add an exchange (sub-activity) to an existing activity."""
        # Get target activity
        target_activity = bd.get_activity((target_database, target_code))

        # Get input activity
        input_activity = bd.get_activity((input_database, input_code))

        # VALIDATION: Ensure biosphere flows are only added as biosphere exchanges
        input_type = input_activity.get("type")
        is_biosphere_flow = input_type in [
            "emission",
            "natural resource",
            "resource",
        ]

        if is_biosphere_flow and exchange_type != "biosphere":
            raise ValueError(
                f"Cannot add biosphere flow '{input_activity.get('name')}' "
                f"(type: {input_type}) as exchange type '{exchange_type}'. "
                f"Biosphere flows must be added as 'biosphere' exchanges."
            )

        if exchange_type == "biosphere" and not is_biosphere_flow:
            raise ValueError(
                f"Cannot add activity '{input_activity.get('name')}' "
                f"as 'biosphere' exchange. Only biosphere flows "
                f"(emissions, natural resources) can be biosphere exchanges."
            )

        # Add the exchange
        target_activity.new_exchange(
            amount=amount,
            type=exchange_type,
            input=input_activity.key,
            unit=input_activity.get("unit", ""),
        ).save()

        target_activity.save()

        logger.info(
            f"Added exchange from ({input_database}, {input_code}) "
            f"to ({target_database}, {target_code})"
        )

        return {
            "success": True,
            "message": f"Added {input_activity.get('name', input_code)} as sub-activity",
            "target": {"database": target_database, "code": target_code},
            "input": {
                "database": input_database,
                "code": input_code,
                "name": input_activity.get("name", ""),
            },
            "amount": amount,
        }

    def update_exchange_amount(
        self,
        target_database: str,
        target_code: str,
        input_database: str,
        input_code: str,
        new_amount: float,
    ) -> Dict:
        """Update the amount of an existing exchange."""
        # Get target activity
        target_activity = bd.get_activity((target_database, target_code))

        # Find the exchange to update
        exchange_found = False
        for exc in target_activity.exchanges():
            if exc.input and exc.input.key == (input_database, input_code):
                exc["amount"] = new_amount
                exc.save()
                exchange_found = True
                break

        if not exchange_found:
            raise ValueError(
                f"Exchange from ({input_database}, {input_code}) "
                f"not found in ({target_database}, {target_code})"
            )

        target_activity.save()

        logger.info(
            f"Updated exchange amount from ({input_database}, {input_code}) "
            f"to ({target_database}, {target_code}): {new_amount}"
        )

        return {
            "success": True,
            "message": f"Updated exchange amount to {new_amount}",
            "target": {"database": target_database, "code": target_code},
            "input": {"database": input_database, "code": input_code},
            "amount": new_amount,
        }

    def delete_exchange(
        self, target_database: str, target_code: str, input_database: str, input_code: str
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
            raise ValueError(
                f"Exchange from ({input_database}, {input_code}) "
                f"not found in ({target_database}, {target_code})"
            )

        target_activity.save()

        logger.info(
            f"Deleted exchange from ({input_database}, {input_code}) "
            f"in ({target_database}, {target_code})"
        )

        return {
            "success": True,
            "message": "Exchange deleted successfully",
            "target": {"database": target_database, "code": target_code},
            "input": {"database": input_database, "code": input_code},
        }

    # ========================================================================
    # Search Operations
    # ========================================================================

    def search_activities_for_exchange(self, search_term: str, limit: int = 50) -> List[Dict]:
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
                        # Extract categories for biosphere flows
                        categories = activity.get("categories", None)
                        if categories:
                            categories = (
                                list(categories) if isinstance(categories, tuple) else categories
                            )

                        results.append(
                            {
                                "key": activity.key,
                                "name": activity.get("name", ""),
                                "code": activity.get("code", ""),
                                "unit": activity.get("unit", ""),
                                "location": activity.get("location", ""),
                                "database": db_name,
                                "categories": categories,
                            }
                        )
                        count += 1

            except Exception as db_error:
                logger.error(f"Error searching database {db_name}: {db_error}")
                continue

        logger.info(f"Found {len(results)} activities matching '{search_term}'")
        return results

    def get_consumers(self, database: str, code: str, limit: int = 50) -> List[Dict]:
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
                                consumers.append(
                                    {
                                        "key": activity.key,
                                        "name": activity.get("name", ""),
                                        "code": activity.get("code", ""),
                                        "unit": activity.get("unit", ""),
                                        "location": activity.get("location", ""),
                                        "database": db_name,
                                        "exchange_amount": float(exc.get("amount", 0)),
                                        "exchange_unit": exc.get("unit", ""),
                                    }
                                )
                                count += 1
                                break  # Only count each activity once

            except Exception as db_error:
                logger.error(f"Error searching database {db_name} for consumers: {db_error}")
                continue

        logger.info(f"Found {len(consumers)} consumers for {database}::{code}")
        return consumers

    # ========================================================================
    # LCA Calculation Operations
    # ========================================================================

    def get_methods(self) -> List[Dict]:
        """
        Get all available LCIA methods.

        Returns:
            List of dictionaries containing method information:
            - name: Method tuple as list (e.g., ['IPCC 2021', 'climate change', 'GWP 100a'])
            - display_name: Human-readable name
            - unit: Impact unit (e.g., 'kg CO2-eq')
            - description: Method description
        """
        methods = []

        try:
            for method in bd.methods:
                try:
                    method_obj = bd.Method(method)
                    metadata = method_obj.metadata

                    methods.append(
                        {
                            "name": list(method),  # Convert tuple to list for JSON serialization
                            "display_name": " - ".join(method),
                            "unit": metadata.get("unit", "unknown"),
                            "description": metadata.get("description", ""),
                            "abbreviation": metadata.get("abbreviation", ""),
                        }
                    )
                except Exception as e:
                    logger.warning(f"Could not load method {method}: {e}")
                    continue

        except Exception as e:
            logger.error(f"Failed to get methods: {e}")
            raise

        logger.info(f"Found {len(methods)} LCIA methods")
        return methods

    def calculate_lca(
        self,
        activity_database: str,
        activity_code: str,
        amount: float,
        method: List[str],
        top_contributions: int = 10,
    ) -> Dict:
        """
        Perform LCA calculation for given functional unit and method.

        Args:
            activity_database: Database containing the activity
            activity_code: Code of the activity to assess
            amount: Amount of functional unit
            method: Impact method as list (e.g., ['IPCC 2021', 'climate change', 'GWP 100a'])
            top_contributions: Number of top contributing activities to return

        Returns:
            Dictionary with LCA results including:
            - functional_unit: Information about the functional unit
            - method: Information about the impact method
            - results: Total impact score
            - contributions: Top contributing activities
        """
        try:
            # Convert method list to tuple for Brightway
            method_tuple = tuple(method)
            activity_key = (activity_database, activity_code)

            # Get activity
            logger.info(f"Getting activity {activity_key}")
            activity = bd.get_activity(activity_key)

            # Prepare functional unit
            functional_unit = {activity: amount}

            # Get method metadata
            method_obj = bd.Method(method_tuple)
            method_metadata = method_obj.metadata
            unit = method_metadata.get("unit", "unknown")

            logger.info(
                f"Preparing LCA calculation for {amount} {activity.get('unit', '')} "
                f"of {activity.get('name', '')}"
            )
            logger.info(f"Using method: {' - '.join(method)}")

            # Create LCA object and calculate
            logger.info("Creating LCA object and calculating...")
            lca = bc.LCA(demand=functional_unit, method=method_tuple)
            lca.lci()
            lca.lcia()

            # Get total score
            total_score = lca.score
            logger.info(f"Total score: {total_score} {unit}")

            # Calculate contributions by activity
            logger.info(f"Calculating top {top_contributions} contributions...")
            contributions = self._calculate_contributions(lca, total_score, top_contributions)

            return {
                "functional_unit": {
                    "activity": list(activity_key),  # Convert tuple to list for JSON
                    "activity_name": activity.get("name", ""),
                    "amount": amount,
                    "unit": activity.get("unit", ""),
                },
                "method": {
                    "name": list(method_tuple),  # Convert tuple to list for JSON
                    "display_name": " - ".join(method),
                    "unit": unit,
                    "description": method_metadata.get("description", ""),
                },
                "results": {"total_score": float(total_score), "unit": unit},
                "contributions": contributions,
            }

        except Exception as e:
            logger.error(f"LCA calculation failed: {e}", exc_info=True)
            raise

    def _calculate_contributions(self, lca, total_score: float, top_n: int = 10) -> List[Dict]:
        """
        Calculate top N contributing activities.

        Args:
            lca: LCA calculation object with completed LCIA
            total_score: Total impact score for percentage calculation
            top_n: Number of top contributors to return

        Returns:
            List of dictionaries with contribution information
        """
        contributions = []

        try:
            # Get characterized inventory
            characterized_inventory = lca.characterized_inventory

            # Brightway 2.4.7: Iterate through activity_dict items to get key-index pairs
            for activity_key, activity_index in lca.activity_dict.items():
                try:
                    # Get contribution for this activity (sum of all flows)
                    # characterized_inventory is a sparse matrix with flows x activities
                    contribution = characterized_inventory[:, activity_index].sum()

                    # Skip negligible contributions
                    if abs(contribution) < 1e-10:
                        continue

                    # Get activity details
                    try:
                        activity = bd.get_activity(activity_key)
                        activity_name = activity.get("name", "Unknown")
                        location = activity.get("location", "")
                        database = activity_key[0] if isinstance(activity_key, tuple) else ""
                    except Exception as e:
                        logger.warning(f"Could not get activity details for {activity_key}: {e}")
                        activity_name = f"Activity {activity_key}"
                        location = ""
                        database = ""

                    contributions.append(
                        {
                            "activity_key": (
                                list(activity_key)
                                if isinstance(activity_key, tuple)
                                else activity_key
                            ),
                            "activity_name": activity_name,
                            "database": database,
                            "location": location,
                            "contribution": float(contribution),
                            "contribution_percent": 0.0,  # Will be calculated below
                        }
                    )

                except Exception as e:
                    logger.warning(f"Could not process activity at index {activity_index}: {e}")
                    continue

            # Sort by absolute contribution (descending)
            contributions.sort(key=lambda x: abs(x["contribution"]), reverse=True)

            # Calculate percentages relative to total score
            if total_score != 0:
                for contrib in contributions:
                    contrib["contribution_percent"] = (contrib["contribution"] / total_score) * 100

            # Return top N
            top_contributions = contributions[:top_n]
            logger.info(f"Returning {len(top_contributions)} top contributors")

            return top_contributions

        except Exception as e:
            logger.error(f"Failed to calculate contributions: {e}", exc_info=True)
            return []

    def get_activity_exchanges_summary(self, database: str, code: str) -> Dict:
        """
        Get a summary of activity exchanges for LCA setup.

        Args:
            database: Database name
            code: Activity code

        Returns:
            Dictionary with exchange counts and types
        """
        try:
            activity_key = (database, code)
            activity = bd.get_activity(activity_key)

            exchanges_by_type = {"production": 0, "technosphere": 0, "biosphere": 0}

            for exc in activity.exchanges():
                exc_type = exc.get("type", "technosphere")
                if exc_type in exchanges_by_type:
                    exchanges_by_type[exc_type] += 1

            return {
                "activity": list(activity_key),
                "name": activity.get("name", ""),
                "exchanges": exchanges_by_type,
                "total_exchanges": sum(exchanges_by_type.values()),
            }

        except Exception as e:
            logger.error(f"Failed to get exchanges summary: {e}")
            raise

    # ========================================================================
    # Project Backup/Restore Operations
    # ========================================================================

    def backup_project(self, project_name: str) -> Dict:
        """
        Backup a brightway project to a .tar.gz file.

        Note: bw2io.backup_project_directory creates the file in home directory.
        We find it, move it to a temp directory, and return the temp path.

        Args:
            project_name: Name of the project to backup

        Returns:
            Dictionary with backup path and status
        """
        try:
            # Check if project exists
            if project_name not in bd.projects:
                raise ValueError(f"Project '{project_name}' does not exist")

            logger.info(f"Creating backup for project '{project_name}'...")

            import glob
            import shutil
            import tempfile
            from pathlib import Path

            # Create backup (creates file in home directory)
            # Returns just the project name, not the path
            backup_project_directory(project_name)

            # Find the backup file that was just created
            # Format: brightway2-project-{project}-backup.{timestamp}.tar.gz
            home_dir = Path.home()
            pattern = str(home_dir / f"brightway2-project-{project_name}-backup.*.tar.gz")

            # Find the most recently created backup file
            backup_files = glob.glob(pattern)
            if not backup_files:
                raise FileNotFoundError(f"Backup file not found. Searched pattern: {pattern}")

            # Get the most recent file (in case multiple exist)
            backup_file = max(backup_files, key=lambda x: Path(x).stat().st_mtime)
            backup_file_path = Path(backup_file)

            # Move to temp directory
            temp_dir = tempfile.mkdtemp(prefix="brightway_backup_")
            temp_backup_path = Path(temp_dir) / backup_file_path.name
            shutil.move(str(backup_file_path), str(temp_backup_path))

            backup_path_str = str(temp_backup_path.absolute())
            logger.info(f"Backup created at: {backup_path_str}")

            return {"success": True, "backup_path": backup_path_str}
        except Exception as e:
            logger.error(f"Failed to backup project '{project_name}': {e}")
            raise

    def restore_project(
        self, backup_path: str, project_name: Optional[str] = None, overwrite: bool = False
    ) -> Dict:
        """
        Restore a brightway project from a .tar.gz backup file.

        Args:
            backup_path: Path to the backup .tar.gz file
            project_name: Optional name for the restored project
            overwrite: Whether to overwrite existing project with same name

        Returns:
            Dictionary with success status and project information
        """
        try:
            logger.info(f"Restoring project from backup: {backup_path}")

            # Restore the project
            restored_name = restore_project_directory(
                backup_path, project_name=project_name, overwrite_existing=overwrite
            )

            # Switch to the restored project to get metadata
            bd.projects.set_current(restored_name)
            num_databases = len(bd.databases)
            databases = list(bd.databases.keys())

            logger.info(
                f"Restored project '{restored_name}' from backup with {num_databases} databases"
            )

            return {
                "success": True,
                "project": restored_name,
                "num_databases": num_databases,
                "databases": databases,
            }
        except Exception as e:
            logger.error(f"Failed to restore project from backup: {e}")
            raise
