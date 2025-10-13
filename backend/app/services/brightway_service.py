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
        except Exception as e:
            logger.error(f"Error getting activity detail for ({database}, {code}): {e}")
            raise


# Global service instance for single-user mode
brightway_service = BrightwayService()
