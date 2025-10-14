"""Core Brightway service for LCA operations (single-user mode)."""
import bw2data as bd
from typing import List, Dict, Optional
import logging

logger = logging.getLogger(__name__)


class BrightwayService:
    """Core service for brightway operations in single-user mode."""

    def __init__(self):
        """Initialize the service."""
        self._current_project: Optional[str] = None

    def initialize(self) -> None:
        """Initialize brightway environment."""
        try:
            # Check if brightway is set up
            projects = list(bd.projects)
            if not projects:
                logger.warning("No brightway projects found")
            else:
                # Set first project as current if none is set
                if not bd.projects.current:
                    bd.projects.set_current(projects[0].name)
                self._current_project = bd.projects.current
                logger.info(f"Initialized with project: {self._current_project}")
        except Exception as e:
            logger.error(f"Failed to initialize brightway: {e}")
            raise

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

    def switch_project(self, project_name: str) -> Dict:
        """Switch to a different project."""
        try:
            bd.projects.set_current(project_name)
            self._current_project = project_name
            logger.info(f"Switched to project: {project_name}")
            return {
                "success": True,
                "project": project_name,
                "num_databases": len(bd.databases)
            }
        except Exception as e:
            logger.error(f"Failed to switch to project {project_name}: {e}")
            raise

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

    def get_activities(
        self,
        database_name: str,
        offset: int = 0,
        limit: int = 100,
        search_term: Optional[str] = None
    ) -> Dict:
        """Get paginated activities from database."""
        try:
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
        except Exception as e:
            logger.error(f"Error getting activities from {database_name}: {e}")
            raise

    def get_activity_detail(self, database: str, code: str) -> Dict:
        """Get detailed activity information."""
        try:
            logger.info(f"Getting activity detail for {database}::{code}")
            activity = bd.get_activity((database, code))
            logger.info(f"Found activity: {activity.get('name', 'Unknown')}")

            # Group exchanges by type
            exchanges_by_type = {
                "production": [],
                "technosphere": [],
                "biosphere": []
            }

            exchange_count = 0
            for exc in activity.exchanges():
                exchange_count += 1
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
                logger.debug(f"Exchange {exchange_count}: type={exc_type}, amount={exchange_data['amount']}, input_key={exchange_data['input_key']}")

            logger.info(f"Total exchanges found: {exchange_count}")
            logger.info(f"Exchange breakdown: production={len(exchanges_by_type['production'])}, technosphere={len(exchanges_by_type['technosphere'])}, biosphere={len(exchanges_by_type['biosphere'])}")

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
        except Exception as e:
            logger.error(f"Error getting activity detail for ({database}, {code}): {e}")
            raise

    def add_exchange(
        self,
        database: str,
        code: str,
        input_database: str,
        input_code: str,
        amount: float,
        exchange_type: str,
        unit: Optional[str] = None,
        formula: Optional[str] = None,
        uncertainty_type: int = 0
    ) -> Dict:
        """Add a new exchange to an activity."""
        try:
            activity = bd.get_activity((database, code))
            input_activity = bd.get_activity((input_database, input_code))

            # Create exchange data
            exchange_data = {
                "input": input_activity.key,
                "amount": amount,
                "type": exchange_type,
                "uncertainty type": uncertainty_type
            }

            if unit:
                exchange_data["unit"] = unit
            else:
                exchange_data["unit"] = input_activity.get("unit", "")

            if formula:
                exchange_data["formula"] = formula

            # Create the exchange
            activity.new_exchange(**exchange_data).save()
            activity.save()

            logger.info(f"Added exchange to activity ({database}, {code}): {input_activity.key}")

            # Return updated activity detail
            return self.get_activity_detail(database, code)

        except Exception as e:
            logger.error(f"Error adding exchange to ({database}, {code}): {e}")
            raise

    def delete_exchange(
        self,
        database: str,
        code: str,
        input_database: str,
        input_code: str
    ) -> Dict:
        """Delete an exchange from an activity."""
        try:
            activity = bd.get_activity((database, code))
            target_key = (input_database, input_code)

            # Find and delete the exchange
            deleted = False
            for exc in activity.exchanges():
                if exc.input.key == target_key:
                    exc.delete()
                    deleted = True
                    break

            if not deleted:
                raise ValueError(f"Exchange with input {target_key} not found")

            activity.save()

            # Count remaining exchanges
            exchanges_remaining = len(list(activity.exchanges()))

            logger.info(f"Deleted exchange from activity ({database}, {code}): {target_key}")

            return {
                "success": True,
                "message": f"Exchange deleted successfully",
                "exchanges_remaining": exchanges_remaining
            }

        except Exception as e:
            logger.error(f"Error deleting exchange from ({database}, {code}): {e}")
            raise

    def update_exchange(
        self,
        database: str,
        code: str,
        input_database: str,
        input_code: str,
        amount: Optional[float] = None,
        formula: Optional[str] = None,
        uncertainty_type: Optional[int] = None
    ) -> Dict:
        """Update an existing exchange."""
        try:
            activity = bd.get_activity((database, code))
            target_key = (input_database, input_code)

            # Find and update the exchange
            updated = False
            for exc in activity.exchanges():
                if exc.input.key == target_key:
                    if amount is not None:
                        exc["amount"] = amount
                    if formula is not None:
                        exc["formula"] = formula
                    if uncertainty_type is not None:
                        exc["uncertainty type"] = uncertainty_type
                    exc.save()
                    updated = True
                    break

            if not updated:
                raise ValueError(f"Exchange with input {target_key} not found")

            activity.save()

            logger.info(f"Updated exchange in activity ({database}, {code}): {target_key}")

            # Return updated activity detail
            return self.get_activity_detail(database, code)

        except Exception as e:
            logger.error(f"Error updating exchange in ({database}, {code}): {e}")
            raise

    def search_activities_for_exchange(
        self,
        search_term: str,
        limit: int = 50
    ) -> List[Dict]:
        """Search activities across all databases for adding as exchanges."""
        try:
            results = []
            count = 0

            # Search across all databases in current project
            for db_name in bd.databases:
                if count >= limit:
                    break

                try:
                    db = bd.Database(db_name)
                    for activity in db:
                        if count >= limit:
                            break

                        name = activity.get("name", "").lower()
                        code = activity.get("code", "").lower()

                        if search_term.lower() in name or search_term.lower() in code:
                            results.append({
                                "key": activity.key,
                                "name": activity.get("name", ""),
                                "code": activity.get("code", ""),
                                "unit": activity.get("unit", ""),
                                "location": activity.get("location", ""),
                                "database": db_name
                            })
                            count += 1
                except Exception as db_error:
                    logger.error(f"Error searching database {db_name}: {db_error}")
                    continue

            return results

        except Exception as e:
            logger.error(f"Error searching activities: {e}")
            raise

    def get_consumers(
        self,
        database: str,
        code: str,
        limit: int = 50
    ) -> List[Dict]:
        """
        Find activities that consume this activity (downstream consumers).

        Searches for activities that have technosphere exchanges where the input
        is the specified activity.
        """
        try:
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

        except Exception as e:
            logger.error(f"Error finding consumers for ({database}, {code}): {e}")
            raise


# Global service instance for single-user mode
brightway_service = BrightwayService()
