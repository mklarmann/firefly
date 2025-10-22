"""Process manager for multi-user Brightway worker processes.

This module manages worker processes for the multi-user Brightway Firefly.
Key architecture decisions:
- ONE WORKER PER PROJECT (not per user)
- All users share the same BRIGHTWAY2_DIR
- Permission checks before every operation
- Real-time collaboration via WebSocket notifications
"""

import asyncio
import uuid
import time
import logging
from multiprocessing import Process, Queue
from typing import Dict, Optional, Set, Any
from fastapi import WebSocket, HTTPException

from app.core.config import get_settings
from app.core.permissions_db import PermissionsDB

logger = logging.getLogger(__name__)
settings = get_settings()


class ProcessManager:
    """Manages worker processes - ONE PROCESS PER PROJECT."""

    def __init__(self, permissions_db: Optional[PermissionsDB] = None):
        """Initialize process manager.

        Args:
            permissions_db: Permissions database instance (includes session management)
        """
        # Workers indexed by PROJECT NAME
        self.workers: Dict[str, Process] = {}
        self.request_queues: Dict[str, Queue] = {}
        self.response_queues: Dict[str, Queue] = {}

        # Real-time collaboration tracking
        self.project_subscribers: Dict[str, Set[str]] = {}  # project -> {user_ids}
        self.user_websockets: Dict[str, WebSocket] = {}  # user_id -> WebSocket

        # Current project tracking (user_id -> project_name)
        self.user_current_projects: Dict[int, str] = {}

        self.permissions_db = permissions_db or PermissionsDB(settings.get_permissions_db_path())
        self.cleanup_task = None
        self.health_check_task = None

        logger.info("Process manager initialized")

    async def start(self):
        """Start process manager background tasks."""
        if settings.MULTI_USER:
            self.cleanup_task = asyncio.create_task(self._cleanup_loop())
            self.health_check_task = asyncio.create_task(self._health_check_loop())
            logger.info("Process manager background tasks started")
        else:
            logger.info("Process manager running in single-user mode (no background tasks)")

    async def stop(self):
        """Stop all workers gracefully."""
        if self.cleanup_task:
            self.cleanup_task.cancel()
        if self.health_check_task:
            self.health_check_task.cancel()

        for project_name in list(self.workers.keys()):
            await self.terminate_worker(project_name)

        logger.info("Process manager stopped")

    async def get_or_create_worker(self, project_name: str, user_id: int) -> str:
        """Get existing worker for project or create new one.

        Args:
            project_name: Brightway project name
            user_id: User ID requesting access

        Returns:
            project_name (used as worker key)

        Raises:
            HTTPException if user doesn't have permission
        """
        # Check user has permission
        if settings.MULTI_USER and not self.permissions_db.check_permission(
            user_id, project_name, "read"
        ):
            raise HTTPException(
                403, f"User does not have permission to access project '{project_name}'"
            )

        if project_name not in self.workers:
            await self._spawn_worker(project_name)
        else:
            # Update last access
            if settings.MULTI_USER:
                self.permissions_db.update_worker_last_access(project_name, time.time())

        return project_name

    def set_current_project(self, user_id: int, project_name: str):
        """Set user's current project.

        Args:
            user_id: User ID
            project_name: Project name to set as current
        """
        self.user_current_projects[user_id] = project_name
        if settings.MULTI_USER:
            self.permissions_db.set_user_current_project(user_id, project_name, time.time())
        logger.debug(f"Set current project for user {user_id}: {project_name}")

    def get_current_project(self, user_id: int) -> Optional[str]:
        """Get user's current project.

        Args:
            user_id: User ID

        Returns:
            Current project name or None
        """
        # Try database first if in multi-user mode
        if settings.MULTI_USER:
            project_name = self.permissions_db.get_user_current_project(user_id)
            if project_name:
                # Update in-memory cache
                self.user_current_projects[user_id] = project_name
                return project_name

        # Fallback to in-memory
        return self.user_current_projects.get(user_id)

    async def execute_operation(
        self, project_name: str, user_id: int, operation: dict, timeout: int = 30
    ) -> Any:
        """Forward operation to project worker with permission check.

        Args:
            project_name: Project to execute operation in
            user_id: User executing the operation
            operation: {"type": "get_activities", "params": {...}}
            timeout: Operation timeout in seconds

        Returns:
            Operation result
        """
        # Check permissions
        operation_type = operation["type"]
        required_permission = self._get_required_permission(operation_type)

        if settings.MULTI_USER and not self.permissions_db.check_permission(
            user_id, project_name, required_permission
        ):
            raise HTTPException(
                403,
                f"User does not have '{required_permission}' permission "
                f"for project '{project_name}'",
            )

        # Ensure worker exists (create if needed)
        await self.get_or_create_worker(project_name, user_id)

        request_id = str(uuid.uuid4())
        request = {
            "id": request_id,
            "operation": operation_type,
            "params": operation.get("params", {}),
            "user_id": user_id,  # Pass user_id to worker for logging
        }

        try:
            # Send to worker
            self.request_queues[project_name].put(request, timeout=5)

            # Wait for response
            response = await asyncio.get_event_loop().run_in_executor(
                None, lambda: self.response_queues[project_name].get(timeout=timeout)
            )

            if response["id"] != request_id:
                raise Exception("Response ID mismatch")

            if response["status"] == "error":
                raise Exception(response["error"])

            # Log action to audit log
            if settings.MULTI_USER:
                self._log_operation(user_id, operation_type, project_name, operation.get("params"))

            # Notify other users if data was modified
            if settings.MULTI_USER:
                await self._handle_data_change(project_name, operation, response)

            return response["data"]

        except Exception as e:
            # Check if this is a timeout exception (queue.Empty from response queue)
            import queue

            if isinstance(e, queue.Empty):
                logger.warning(
                    f"Request {request_id} ({operation_type}) timed out after {timeout}s "
                    f"for project '{project_name}'. Worker may still be processing in background. "
                    f"For backup operations, orphaned files will be cleaned up automatically."
                )

                raise HTTPException(
                    408,
                    f"Operation timed out after {timeout}s. "
                    f"Background processing may continue.",
                )

            logger.error(f"Operation failed for project {project_name}: {e}")

            # Restart dead worker
            if not self.workers[project_name].is_alive():
                logger.warning(f"Worker {project_name} is dead, restarting")
                await self._restart_worker(project_name)

            raise

    async def create_project(
        self, user_id: int, project_name: str, remote_seed: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Create a new Brightway project and grant user owner permission.

        Args:
            user_id: User creating the project
            project_name: Name for the new project
            remote_seed: Optional remote project to seed from

        Returns:
            Project creation response

        Raises:
            ValueError: If project already exists
            HTTPException: On other errors
        """
        import os
        import bw2data as bd
        from bw2io.remote import install_project

        # Ensure BRIGHTWAY2_DIR is set
        os.environ["BRIGHTWAY2_DIR"] = settings.BRIGHTWAY2_DIR

        try:
            # Check if project already exists
            if project_name in bd.projects:
                raise ValueError(f"Project '{project_name}' already exists")

            if remote_seed:
                # Install from remote project
                logger.info(
                    f"Creating project '{project_name}' with remote seed '{remote_seed}' "
                    f"for user {user_id}..."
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
                logger.info(f"Creating empty project '{project_name}' for user {user_id}...")
                bd.projects.set_current(project_name)

                num_databases = 0
                databases = []

            # Grant user owner permission
            if settings.MULTI_USER:
                self.permissions_db.grant_permission(user_id, project_name, "owner")
                logger.info(f"Granted owner permission on '{project_name}' to user {user_id}")

            return {
                "success": True,
                "project": project_name,
                "num_databases": num_databases,
                "databases": databases,
                "message": (
                    f"Project '{project_name}' created successfully"
                    + (
                        f" with {num_databases} databases from '{remote_seed}'"
                        if remote_seed
                        else ""
                    )
                ),
            }

        except ValueError as e:
            # Project already exists
            logger.error(f"Failed to create project '{project_name}': {e}")
            raise
        except Exception as e:
            logger.error(f"Failed to create project '{project_name}': {e}")
            raise HTTPException(500, f"Failed to create project: {str(e)}")

    async def backup_project(self, user_id: int, project_name: str) -> str:
        """
        Backup a project to a .tar.gz file via worker.

        Args:
            user_id: User requesting backup
            project_name: Name of project to backup

        Returns:
            Path to backup file

        Raises:
            HTTPException: If user lacks permission or backup fails
        """
        try:
            # Execute backup operation via worker
            result = await self.execute_operation(
                project_name,
                user_id,
                {"type": "backup_project", "params": {"project_name": project_name}},
                timeout=360,  # Backup can take up to 6 minutes for large projects
            )

            return result["backup_path"]

        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Failed to backup project '{project_name}': {e}")
            raise HTTPException(500, f"Failed to backup project: {str(e)}")

    async def restore_project(
        self,
        user_id: int,
        backup_path: str,
        project_name: Optional[str] = None,
        overwrite: bool = False,
    ) -> Dict[str, Any]:
        """
        Restore a project from backup via worker and grant user owner permission.

        Args:
            user_id: User requesting restore
            backup_path: Path to backup .tar.gz file
            project_name: Optional name for restored project
            overwrite: Whether to overwrite existing project

        Returns:
            Project restore response

        Raises:
            HTTPException: If restore fails
        """
        try:
            # Create a temporary worker for restore operation
            # (we can't use a project-specific worker since project may not exist yet)
            temp_project = f"temp_restore_{uuid.uuid4().hex[:8]}"

            # Spawn temporary worker
            await self._spawn_worker(temp_project)

            # Grant user owner permission on temporary project for restore operation
            if settings.MULTI_USER:
                self.permissions_db.grant_permission(user_id, temp_project, "owner")

            try:
                # Execute restore via worker
                result = await self.execute_operation(
                    temp_project,
                    user_id,
                    {
                        "type": "restore_project",
                        "params": {
                            "backup_path": backup_path,
                            "project_name": project_name,
                            "overwrite": overwrite,
                        },
                    },
                    timeout=360,  # Restore can take up to 6 minutes for large projects
                )

                restored_name = result["project"]

                # Grant user owner permission on restored project
                if settings.MULTI_USER:
                    self.permissions_db.grant_permission(user_id, restored_name, "owner")
                    logger.info(f"Granted owner permission on '{restored_name}' to user {user_id}")

                return {
                    "success": True,
                    "project": restored_name,
                    "num_databases": result["num_databases"],
                    "databases": result["databases"],
                    "message": f"Project '{restored_name}' restored successfully from backup",
                }

            finally:
                # Clean up temporary worker
                await self.terminate_worker(temp_project)

                # Clean up temporary permission
                if settings.MULTI_USER:
                    self.permissions_db.revoke_permission(user_id, temp_project)

        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Failed to restore project from backup: {e}")
            raise HTTPException(500, f"Failed to restore project: {str(e)}")

    def _get_required_permission(self, operation_type: str) -> str:
        """Determine required permission level for an operation."""
        # Write operations require 'write' permission
        write_operations = {
            "create_activity",
            "update_activity",
            "delete_activity",
            "create_database",
            "delete_database",
            "import_database",
            "copy_activity",
            "add_exchange",
            "update_exchange",
            "delete_exchange",
            "restore_project",  # Creates/modifies projects
        }

        # Owner-only operations
        owner_operations = {"delete_project", "grant_permission", "revoke_permission"}

        if operation_type in owner_operations:
            return "owner"
        elif operation_type in write_operations:
            return "write"
        else:
            return "read"

    def _log_operation(self, user_id: int, operation_type: str, project_name: str, params: dict):
        """Log operation to audit log."""
        try:
            self.permissions_db.log_action(
                user_id=user_id,
                action=operation_type,
                project_name=project_name,
                database_name=params.get("database_name") if params else None,
                activity_code=params.get("code") if params else None,
                details=str(params) if params else None,
            )
        except Exception as e:
            logger.error(f"Failed to log action: {e}")

    async def _spawn_worker(self, project_name: str):
        """Spawn new worker process for project."""
        from app.workers.brightway_worker import worker_main

        request_queue = Queue()
        response_queue = Queue()

        process = Process(
            target=worker_main, args=(project_name, request_queue, response_queue), daemon=True
        )
        process.start()

        self.workers[project_name] = process
        self.request_queues[project_name] = request_queue
        self.response_queues[project_name] = response_queue

        # Store metadata in database
        if settings.MULTI_USER:
            current_time = time.time()
            self.permissions_db.create_worker_session(project_name, process.pid, current_time)

        logger.info(f"Spawned worker for project '{project_name}' (PID: {process.pid})")

    async def _handle_data_change(self, project_name: str, operation: dict, response: dict):
        """Notify users when data changes."""
        write_operations = [
            "create_activity",
            "update_activity",
            "delete_activity",
            "import_database",
            "delete_database",
        ]

        if operation["type"] not in write_operations:
            return

        await self._notify_project_users(
            project_name,
            {
                "type": "data_changed",
                "operation": operation["type"],
                "timestamp": time.time(),
                "data": response.get("data", {}),
            },
        )

    async def _notify_project_users(self, project_name: str, notification: dict):
        """Send notification to all users working in this project."""
        if project_name not in self.project_subscribers:
            return

        for user_id in list(self.project_subscribers[project_name]):
            if user_id in self.user_websockets:
                try:
                    await self.user_websockets[user_id].send_json(notification)
                    logger.debug(f"Notified user {user_id} in project {project_name}")
                except Exception as e:
                    logger.error(f"Failed to notify user {user_id}: {e}")
                    await self.unsubscribe_from_project_events(project_name, user_id)

    async def subscribe_to_project_events(
        self, project_name: str, user_id: str, websocket: WebSocket
    ):
        """Subscribe user to real-time events for a project."""
        if project_name not in self.project_subscribers:
            self.project_subscribers[project_name] = set()

        self.project_subscribers[project_name].add(user_id)
        self.user_websockets[user_id] = websocket

        if settings.MULTI_USER:
            # Convert user_id to int for database storage (only if it's numeric)
            try:
                user_id_int = int(user_id) if isinstance(user_id, str) else user_id
                self.permissions_db.add_active_user(project_name, user_id_int, time.time())
            except (ValueError, TypeError):
                # Skip database update if user_id is not numeric (e.g., in tests)
                pass

        logger.info(f"User {user_id} subscribed to project {project_name}")

    async def unsubscribe_from_project_events(self, project_name: str, user_id: str):
        """Unsubscribe user from project events."""
        if project_name in self.project_subscribers:
            self.project_subscribers[project_name].discard(user_id)

        if user_id in self.user_websockets:
            del self.user_websockets[user_id]

        if settings.MULTI_USER:
            # Convert user_id to int for database storage (only if it's numeric)
            try:
                user_id_int = int(user_id) if isinstance(user_id, str) else user_id
                self.permissions_db.remove_active_user(project_name, user_id_int)
            except (ValueError, TypeError):
                # Skip database update if user_id is not numeric (e.g., in tests)
                pass

        logger.info(f"User {user_id} unsubscribed from project {project_name}")

    async def _cleanup_loop(self):
        """Periodically clean up idle workers."""
        while True:
            try:
                await asyncio.sleep(settings.WORKER_CLEANUP_INTERVAL)
                await self._cleanup_idle_workers()
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Cleanup error: {e}")

    async def _cleanup_idle_workers(self):
        """Terminate workers that are idle and have no active users."""
        current_time = time.time()

        for project_name in list(self.workers.keys()):
            # Check if any users are connected
            active_users = self.project_subscribers.get(project_name, set())
            if len(active_users) > 0:
                logger.debug(
                    f"Skipping cleanup for {project_name} - {len(active_users)} users connected"
                )
                continue

            # Check last access time from database
            worker_info = self.permissions_db.get_worker_session(project_name)
            if not worker_info:
                continue

            last_access = float(worker_info.get("last_access", 0))

            if current_time - last_access > settings.WORKER_IDLE_TIMEOUT:
                logger.info(f"Terminating idle worker: {project_name}")
                await self.terminate_worker(project_name)

        # Also cleanup expired user sessions (implements TTL)
        self.permissions_db.cleanup_expired_user_sessions(3600, current_time)  # 1 hour

    async def _health_check_loop(self):
        """Monitor worker health and restart dead workers."""
        while True:
            try:
                await asyncio.sleep(settings.WORKER_HEALTH_CHECK_INTERVAL)

                for project_name, process in list(self.workers.items()):
                    if not process.is_alive():
                        logger.warning(f"Worker {project_name} died unexpectedly, restarting")
                        await self._restart_worker(project_name)

            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Health check error: {e}")

    async def _restart_worker(self, project_name: str):
        """Restart a dead worker."""
        logger.info(f"Restarting worker: {project_name}")
        await self.terminate_worker(project_name)
        await self._spawn_worker(project_name)

    async def terminate_worker(self, project_name: str):
        """Terminate a worker process."""
        if project_name not in self.workers:
            return

        process = self.workers[project_name]
        process.terminate()
        process.join(timeout=5)

        if process.is_alive():
            logger.warning(f"Force killing worker: {project_name}")
            process.kill()

        # Cleanup
        del self.workers[project_name]

        if project_name in self.request_queues:
            del self.request_queues[project_name]

        if project_name in self.response_queues:
            del self.response_queues[project_name]

        if settings.MULTI_USER:
            self.permissions_db.delete_worker_session(project_name)

        logger.info(f"Terminated worker: {project_name}")


# Global process manager instance
_process_manager: Optional[ProcessManager] = None


def get_process_manager() -> ProcessManager:
    """Get or create global process manager instance."""
    global _process_manager
    if _process_manager is None:
        _process_manager = ProcessManager()
    return _process_manager
