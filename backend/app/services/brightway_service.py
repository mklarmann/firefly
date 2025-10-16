"""Core Brightway service for LCA operations (single-user mode)."""

import os
from typing import List, Dict, Optional
import logging

# IMPORTANT: Set BRIGHTWAY2_DIR environment variable BEFORE importing bw2data
# This must happen before any brightway imports
from app.core.config import get_settings

settings = get_settings()
os.environ["BRIGHTWAY2_DIR"] = settings.BRIGHTWAY2_DIR

import bw2data as bd  # noqa: E402
import bw2calc  # noqa: E402
from bw2io.remote import get_projects as get_remote_projects  # noqa: E402
from bw2io.remote import install_project  # noqa: E402
from bw2io.backup import backup_project_directory, restore_project_directory  # noqa: E402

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

    def create_project(self, project_name: str) -> Dict:
        """Create a new Brightway project."""
        try:
            # Check if project already exists
            if project_name in [p.name for p in bd.projects]:
                raise ValueError(f"Project {project_name} already exists")
                
            # Create the project
            bd.projects.create_project(project_name)
            bd.projects.set_current(project_name)
            self._current_project = project_name
            logger.info(f"Created new project: {project_name}")
            
            return {
                "name": project_name,
                "current": True,
                "num_databases": 0,
                "databases": []
            }
        except Exception as e:
            logger.error(f"Failed to create project {project_name}: {e}")
            raise
            
    def switch_project(self, project_name: str) -> Dict:
        """Switch to a different project."""
        try:
            bd.projects.set_current(project_name)
            self._current_project = project_name
            logger.info(f"Switched to project: {project_name}")
            return {"success": True, "project": project_name, "num_databases": len(bd.databases)}
        except Exception as e:
            logger.error(f"Failed to switch to project {project_name}: {e}")
            raise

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

    def get_activities(
        self,
        database_name: str,
        offset: int = 0,
        limit: int = 100,
        search_term: Optional[str] = None,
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

                activities.append(
                    {
                        "key": activity.key,
                        "name": activity.get("name", ""),
                        "code": activity.get("code", ""),
                        "unit": activity.get("unit", ""),
                        "location": activity.get("location", ""),
                        "database": database_name,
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
        except Exception as e:
            logger.error(f"Error getting activities from {database_name}: {e}")
            raise

    def get_activity_detail(self, database: str, code: str) -> Dict:
        """Get detailed activity information."""
        try:
            activity = bd.get_activity((database, code))

            # Group exchanges by type
            exchanges_by_type = {"production": [], "technosphere": [], "biosphere": []}

            for exc in activity.exchanges():
                exc_type = exc.get("type", "technosphere")
                if exc_type not in exchanges_by_type:
                    exc_type = "technosphere"

                input_name = exc.input.get("name", "") if exc.input else ""
                input_location = exc.input.get("location", "") if exc.input else ""

                exchange_data = {
                    "amount": float(exc.get("amount", 0)),
                    "unit": exc.get("unit", ""),
                    "input_key": exc.input.key if exc.input else None,
                    "input_name": input_name,
                    "name": input_name,  # Alias for convenience
                    "input_database": exc.input.key[0] if exc.input else "",
                    "input_location": input_location,
                    "location": input_location,  # Alias for convenience
                    "input_code": exc.input.key[1] if exc.input else "",
                    "formula": exc.get("formula", ""),
                    "uncertainty_type": exc.get("uncertainty type", 0),
                    "categories": (exc.input.get("categories", []) if exc.input else []),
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
        except Exception as e:
            logger.error(f"Error getting activity detail for ({database}, {code}): {e}")
            raise

    def create_database(self, database_name: str) -> Dict:
        """Create a new empty database."""
        try:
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
        except Exception as e:
            logger.error(f"Failed to create database {database_name}: {e}")
            raise

    def copy_activity(
        self,
        source_database: str,
        source_code: str,
        target_database: str,
        new_code: Optional[str] = None,
        new_name: Optional[str] = None,
    ) -> Dict:
        """Copy an activity from one database to another."""
        try:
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
        except Exception as e:
            logger.error(f"Failed to copy activity: {e}")
            raise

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
        try:
            if database_name not in bd.databases:
                raise ValueError(f"Database '{database_name}' does not exist")

            # Check if activity already exists
            if (database_name, code) in bd.mapping:
                raise ValueError(f"Activity with code '{code}' already exists in '{database_name}'")

            db = bd.Database(database_name)

            # Create the activity using new_activity() method
            # This properly adds a new activity without overwriting existing ones
            activity = db.new_activity(code=code, name=name, unit=unit, location=location)

            # Set required Brightway2 fields
            activity["type"] = "process"
            activity["reference product"] = name

            if comment:
                activity["comment"] = comment

            activity.save()

            # Add production exchange
            activity.new_exchange(
                amount=1.0, type="production", input=activity.key, unit=unit
            ).save()

            logger.info(f"Created new activity: ({database_name}, {code})")

            return {
                "success": True,
                "database": database_name,
                "code": code,
                "message": f"Activity '{name}' created successfully",
            }
        except Exception as e:
            logger.error(f"Failed to create activity: {e}")
            raise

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
        try:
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
        except Exception as e:
            logger.error(f"Failed to add exchange: {e}")
            raise

    def update_exchange_amount(
        self,
        target_database: str,
        target_code: str,
        input_database: str,
        input_code: str,
        new_amount: float,
    ) -> Dict:
        """Update the amount of an existing exchange."""
        try:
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
        except Exception as e:
            logger.error(f"Failed to update exchange amount: {e}")
            raise

    def delete_exchange(
        self, target_database: str, target_code: str, input_database: str, input_code: str
    ) -> Dict:
        """Delete an exchange from an activity."""
        try:
            logger.info(
                f"delete_exchange called with: target=({target_database}, {target_code}), "
                f"input=({input_database}, {input_code})"
            )

            # Get target activity
            target_activity = bd.get_activity((target_database, target_code))
            logger.info(f"Got target activity: {target_activity.key}")

            # Find and delete the exchange
            exchange_found = False
            for exc in target_activity.exchanges():
                if exc.input and exc.input.key == (input_database, input_code):
                    # Don't delete the self-referencing production exchange
                    # (the one where input equals the activity itself)
                    if exc.get("type") == "production" and exc.input.key == target_activity.key:
                        raise ValueError(
                            "Cannot delete the primary production exchange of an activity"
                        )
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
        except Exception as e:
            logger.error(f"Failed to delete exchange: {e}")
            raise

    def search_activities_for_exchange(self, search_term: str, limit: int = 50) -> List[Dict]:
        """
        Search for activities across all databases to add as exchanges.

        Args:
            search_term: Search query for activity name or code
            limit: Maximum number of results to return

        Returns:
            List of activities matching the search term
        """
        try:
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
                            results.append(
                                {
                                    "key": activity.key,
                                    "name": activity.get("name", ""),
                                    "code": activity.get("code", ""),
                                    "unit": activity.get("unit", ""),
                                    "location": activity.get("location", ""),
                                    "database": db_name,
                                }
                            )
                            count += 1

                except Exception as db_error:
                    logger.error(f"Error searching database {db_name}: {db_error}")
                    continue

            logger.info(f"Found {len(results)} activities matching '{search_term}'")
            return results

        except Exception as e:
            logger.error(f"Error searching for activities: {e}")
            raise

    def create_grouped_activity(
        self, database_name: str, name: str, location: str, unit: str, components: List[Dict]
    ) -> Dict:
        """
        Create a new grouped activity with multiple component exchanges.

        Args:
            database_name: Target database for the new activity
            name: Name of the grouped activity
            location: Geographic location
            unit: Unit of measurement
            components: List of dicts with keys: database, code, amount

        Returns:
            Dict with success status and created activity details
        """
        try:
            if database_name not in bd.databases:
                raise ValueError(f"Database '{database_name}' does not exist")

            # Generate unique code
            import time

            code = f"grouped_{int(time.time() * 1000)}"

            # Check if activity already exists (shouldn't happen with timestamp)
            if (database_name, code) in bd.mapping:
                raise ValueError(f"Activity with code '{code}' already exists in '{database_name}'")

            db = bd.Database(database_name)

            # Create the grouped activity
            activity = db.new_activity(code=code, name=name, unit=unit, location=location)

            # Set required Brightway2 fields
            activity["type"] = "process"
            activity["reference product"] = name

            # Add comment to indicate it's a grouped activity
            activity["comment"] = f"Grouped activity composed of {len(components)} components"
            activity.save()

            # Add production exchange
            activity.new_exchange(
                amount=1.0, type="production", input=activity.key, unit=unit
            ).save()

            # Add component exchanges
            for component in components:
                try:
                    comp_database = component.get("database")
                    comp_code = component.get("code")
                    comp_amount = component.get("amount", 1.0)

                    # Get the component activity
                    comp_activity = bd.get_activity((comp_database, comp_code))

                    # Add as technosphere exchange
                    activity.new_exchange(
                        amount=comp_amount,
                        type="technosphere",
                        input=comp_activity.key,
                        unit=comp_activity.get("unit", ""),
                    ).save()

                    logger.info(
                        f"Added component ({comp_database}, {comp_code}) with amount {comp_amount}"
                    )

                except Exception as comp_error:
                    logger.error(f"Failed to add component {component}: {comp_error}")
                    # Continue adding other components even if one fails

            activity.save()

            logger.info(
                f"Created grouped activity: ({database_name}, {code}) "
                f"with {len(components)} components"
            )

            return {
                "success": True,
                "database": database_name,
                "code": code,
                "name": name,
                "num_components": len(components),
                "message": f"Grouped activity '{name}' created successfully",
            }
        except Exception as e:
            logger.error(f"Failed to create grouped activity: {e}")
            raise

    def get_consumers(self, database: str, code: str, limit: int = 50) -> List[Dict]:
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

        except Exception as e:
            logger.error(f"Error finding consumers for ({database}, {code}): {e}")
            raise

    def get_current_project(self) -> Optional[str]:
        """Get the currently active project name."""
        return bd.projects.current

    def get_remote_projects(self) -> List[Dict]:
        """
        Get list of available remote projects that can be installed.

        Returns:
            List of remote projects with their names (excludes broken projects)
        """
        try:
            remote_projects = get_remote_projects()
            # Convert dict to list format, excluding broken projects
            # ecoinvent-3.8 is broken and should not be shown
            return [
                {"name": name} for name in remote_projects.keys() if "ecoinvent-3.8" not in name
            ]
        except Exception as e:
            logger.error(f"Failed to get remote projects: {e}")
            raise

    def create_project(
        self,
        project_name: str,
        remote_seed: Optional[str] = None,
    ) -> Dict:
        """
        Create a new brightway project, optionally seeding from a remote project.

        Args:
            project_name: Name for the new project
            remote_seed: Optional name of remote project to install
                (e.g., 'ecoinvent-3.10-biosphere')

        Returns:
            Dictionary with success status and project information
        """
        try:
            # Check if project already exists
            if project_name in bd.projects:
                raise ValueError(f"Project '{project_name}' already exists")

            if remote_seed:
                # Install from remote project
                logger.info(
                    f"Creating project '{project_name}' with remote seed '{remote_seed}'..."
                )
                install_project(remote_seed, project_name, overwrite_existing=False)
                bd.projects.set_current(project_name)

                # Get project info
                num_databases = len(bd.databases)
                databases = list(bd.databases.keys())

                logger.info(
                    f"Created project '{project_name}' from remote: "
                    f"{num_databases} databases installed"
                )
            else:
                # Create empty project
                logger.info(f"Creating empty project '{project_name}'...")
                bd.projects.set_current(project_name)

                num_databases = 0
                databases = []

            return {
                "success": True,
                "project": project_name,
                "num_databases": num_databases,
                "databases": databases,
                "message": (
                    f"Project '{project_name}' created successfully"
                    + (f" (seeded from {remote_seed})" if remote_seed else " (empty)")
                ),
            }
        except Exception as e:
            logger.error(f"Failed to create project '{project_name}': {e}")
            raise

    def get_lcia_methods(self, limit: Optional[int] = None) -> List[Dict]:
        """
        Get available LCIA methods in the current project.

        Args:
            limit: Optional limit on number of methods to return

        Returns:
            List of LCIA methods with their names
        """
        try:
            methods = list(bd.methods)
            if limit:
                methods = methods[:limit]

            return [{"name": method} for method in methods]
        except Exception as e:
            logger.error(f"Failed to get LCIA methods: {e}")
            raise

    def calculate_lca(
        self,
        database: str,
        code: str,
        method: tuple,
        amount: float = 1.0,
    ) -> Dict:
        """
        Perform LCA calculation for an activity.

        Args:
            database: Database name
            code: Activity code
            method: LCIA method as tuple (e.g., ('IPCC 2013', 'climate change', 'GWP 100a'))
            amount: Functional unit amount (default 1.0)

        Returns:
            Dictionary with LCA score and metadata
        """
        try:
            # Get the activity
            activity = bd.get_activity((database, code))

            # Create functional unit
            functional_unit = {activity: amount}

            # Perform LCA calculation
            lca = bw2calc.LCA(functional_unit, method)
            lca.lci()
            lca.lcia()

            # Get the score
            score = lca.score

            logger.info(f"LCA calculation for ({database}, {code}) with method {method}: {score}")

            return {
                "activity": {"database": database, "code": code, "name": activity.get("name", "")},
                "method": method,
                "amount": amount,
                "score": float(score),
                "unit": activity.get("unit", ""),
            }
        except Exception as e:
            logger.error(f"Failed to calculate LCA for ({database}, {code}): {e}")
            raise

    def backup_project(self, project_name: str) -> str:
        """
        Backup a brightway project to a .tar.gz file.

        Note: bw2io.backup_project_directory creates the file in home directory.
        We find it, move it to a temp directory, and return the temp path.

        Args:
            project_name: Name of the project to backup

        Returns:
            Path to the backup file (in temp directory, should be cleaned up after download)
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

            return backup_path_str
        except Exception as e:
            logger.error(f"Failed to backup project '{project_name}': {e}")
            raise

    def restore_project(
        self, backup_file: str, project_name: Optional[str] = None, overwrite: bool = False
    ) -> Dict:
        """
        Restore a brightway project from a .tar.gz backup file.

        Args:
            backup_file: Path to the backup .tar.gz file
            project_name: Optional name for the restored project
                         (if not provided, uses the original project name)
            overwrite: Whether to overwrite existing project with same name

        Returns:
            Dictionary with success status and project information
        """
        try:
            logger.info(f"Restoring project from backup: {backup_file}")

            # Restore the project
            restored_name = restore_project_directory(
                backup_file, project_name=project_name, overwrite_existing=overwrite
            )

            # Switch to the restored project to get metadata
            bd.projects.set_current(restored_name)
            num_databases = len(bd.databases)
            databases = list(bd.databases.keys())

            logger.info(
                f"Restored project '{restored_name}' from backup " f"with {num_databases} databases"
            )

            return {
                "success": True,
                "project": restored_name,
                "num_databases": num_databases,
                "databases": databases,
                "message": f"Project '{restored_name}' restored successfully from backup",
            }
        except Exception as e:
            logger.error(f"Failed to restore project from backup: {e}")
            raise


# Global service instance for single-user mode
brightway_service = BrightwayService()
