"""SQLite database for user permissions."""

import sqlite3
import os
from typing import Optional, List, Dict
from contextlib import contextmanager
import bcrypt
import logging

logger = logging.getLogger(__name__)


class PermissionsDB:
    """Manages user permissions in SQLite database."""

    def __init__(self, brightway_dir: str):
        """Initialize permissions database.

        Args:
            brightway_dir: Path to BRIGHTWAY2_DIR (shared across all users)
        """
        self.db_path = os.path.join(brightway_dir, "permissions.db")
        self._init_database()

    @contextmanager
    def get_connection(self):
        """Get database connection context manager."""
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        # Enable foreign key constraints
        conn.execute("PRAGMA foreign_keys = ON")
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def _init_database(self):
        """Initialize database schema if it doesn't exist."""
        with self.get_connection() as conn:
            cursor = conn.cursor()

            # Users table
            cursor.execute(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT UNIQUE NOT NULL,
                    email TEXT UNIQUE NOT NULL,
                    password_hash TEXT NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    is_active BOOLEAN DEFAULT 1,
                    is_admin BOOLEAN DEFAULT 0
                )
            """
            )

            # Project permissions table
            cursor.execute(
                """
                CREATE TABLE IF NOT EXISTS project_permissions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    project_name TEXT NOT NULL,
                    permission TEXT NOT NULL CHECK(permission IN ('read', 'write', 'owner')),
                    granted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    granted_by INTEGER,

                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                    FOREIGN KEY (granted_by) REFERENCES users(id) ON DELETE SET NULL,
                    UNIQUE(user_id, project_name)
                )
            """
            )

            # Audit log table
            cursor.execute(
                """
                CREATE TABLE IF NOT EXISTS audit_log (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER,
                    action TEXT NOT NULL,
                    project_name TEXT,
                    database_name TEXT,
                    activity_code TEXT,
                    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    details TEXT,

                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
                )
            """
            )

            # Worker sessions table (replaces Redis worker metadata)
            cursor.execute(
                """
                CREATE TABLE IF NOT EXISTS worker_sessions (
                    project_name TEXT PRIMARY KEY,
                    pid INTEGER NOT NULL,
                    created_at REAL NOT NULL,
                    last_access REAL NOT NULL
                )
            """
            )

            # User sessions table (replaces Redis user:current_project)
            cursor.execute(
                """
                CREATE TABLE IF NOT EXISTS user_sessions (
                    user_id INTEGER PRIMARY KEY,
                    current_project TEXT,
                    last_access REAL NOT NULL,
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                )
            """
            )

            # Active users per project table (replaces Redis project:active_users set)
            cursor.execute(
                """
                CREATE TABLE IF NOT EXISTS project_active_users (
                    project_name TEXT NOT NULL,
                    user_id INTEGER NOT NULL,
                    connected_at REAL NOT NULL,
                    PRIMARY KEY (project_name, user_id),
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                )
            """
            )

            # Create indexes
            cursor.execute(
                """CREATE INDEX IF NOT EXISTS idx_project_permissions_user
                ON project_permissions(user_id)"""
            )
            cursor.execute(
                """CREATE INDEX IF NOT EXISTS idx_project_permissions_project
                ON project_permissions(project_name)"""
            )
            cursor.execute(
                "CREATE INDEX IF NOT EXISTS idx_audit_log_user ON audit_log(user_id)"
            )
            cursor.execute(
                """CREATE INDEX IF NOT EXISTS idx_audit_log_project
                ON audit_log(project_name)"""
            )
            cursor.execute(
                """CREATE INDEX IF NOT EXISTS idx_audit_log_timestamp
                ON audit_log(timestamp)"""
            )
            cursor.execute(
                """CREATE INDEX IF NOT EXISTS idx_worker_sessions_last_access
                ON worker_sessions(last_access)"""
            )
            cursor.execute(
                """CREATE INDEX IF NOT EXISTS idx_user_sessions_last_access
                ON user_sessions(last_access)"""
            )
            cursor.execute(
                """CREATE INDEX IF NOT EXISTS idx_project_active_users_project
                ON project_active_users(project_name)"""
            )

            logger.info(f"Permissions database initialized at {self.db_path}")

    # ============================================================================
    # User Management
    # ============================================================================

    def create_user(self, username: str, email: str, password: str, is_admin: bool = False) -> int:
        """Create a new user.

        Returns:
            user_id of created user
        """
        password_hash = bcrypt.hashpw(password.encode(), bcrypt.gensalt())

        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "INSERT INTO users (username, email, password_hash, is_admin) VALUES (?, ?, ?, ?)",
                (username, email, password_hash, is_admin),
            )
            user_id = cursor.lastrowid
            logger.info(f"Created user: {username} (id={user_id})")
            return user_id

    def authenticate_user(self, username: str, password: str) -> Optional[Dict]:
        """Authenticate user with username/password.

        Returns:
            User dict if authenticated, None otherwise
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM users WHERE username = ? AND is_active = 1", (username,))
            row = cursor.fetchone()

            if not row:
                return None

            # Verify password
            if bcrypt.checkpw(password.encode(), row["password_hash"]):
                return dict(row)

            return None

    def get_user(self, user_id: int) -> Optional[Dict]:
        """Get user by ID."""
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))
            row = cursor.fetchone()
            return dict(row) if row else None

    def get_user_by_username(self, username: str) -> Optional[Dict]:
        """Get user by username."""
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM users WHERE username = ?", (username,))
            row = cursor.fetchone()
            return dict(row) if row else None

    # ============================================================================
    # Permission Management
    # ============================================================================

    def grant_permission(
        self, user_id: int, project_name: str, permission: str, granted_by: Optional[int] = None
    ):
        """Grant permission to user for a project.

        Args:
            user_id: User to grant permission to
            project_name: Brightway project name
            permission: 'read', 'write', or 'owner'
            granted_by: User ID of the granter (for audit)
        """
        if permission not in ("read", "write", "owner"):
            raise ValueError(f"Invalid permission: {permission}")

        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                """
                INSERT INTO project_permissions (user_id, project_name, permission, granted_by)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(user_id, project_name) DO UPDATE SET
                    permission = excluded.permission,
                    granted_at = CURRENT_TIMESTAMP,
                    granted_by = excluded.granted_by
            """,
                (user_id, project_name, permission, granted_by),
            )

            logger.info(
                f"Granted {permission} permission to user {user_id} for project {project_name}"
            )

    def revoke_permission(self, user_id: int, project_name: str):
        """Revoke user's permission for a project."""
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "DELETE FROM project_permissions WHERE user_id = ? AND project_name = ?",
                (user_id, project_name),
            )
            logger.info(f"Revoked permission for user {user_id} on project {project_name}")

    def get_user_permission(self, user_id: int, project_name: str) -> Optional[str]:
        """Get user's permission level for a project.

        Returns:
            'read', 'write', 'owner', or None if no permission
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "SELECT permission FROM project_permissions WHERE user_id = ? AND project_name = ?",
                (user_id, project_name),
            )
            row = cursor.fetchone()
            return row["permission"] if row else None

    def get_user_projects(self, user_id: int) -> List[Dict]:
        """Get all projects user has access to.

        Returns:
            List of dicts with project_name and permission
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                """
                SELECT project_name, permission, granted_at
                FROM project_permissions
                WHERE user_id = ?
                ORDER BY project_name
            """,
                (user_id,),
            )

            return [dict(row) for row in cursor.fetchall()]

    def get_project_users(self, project_name: str) -> List[Dict]:
        """Get all users with access to a project.

        Returns:
            List of dicts with user info and permission
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                """
                SELECT u.id, u.username, u.email, p.permission, p.granted_at
                FROM project_permissions p
                JOIN users u ON p.user_id = u.id
                WHERE p.project_name = ?
                ORDER BY p.permission DESC, u.username
            """,
                (project_name,),
            )

            return [dict(row) for row in cursor.fetchall()]

    def check_permission(self, user_id: int, project_name: str, required: str) -> bool:
        """Check if user has required permission level for project.

        Args:
            user_id: User ID
            project_name: Project name
            required: Required permission level ('read', 'write', or 'owner')

        Returns:
            True if user has sufficient permission
        """
        permission = self.get_user_permission(user_id, project_name)
        if not permission:
            return False

        # Permission hierarchy: owner > write > read
        hierarchy = {"read": 1, "write": 2, "owner": 3}
        return hierarchy.get(permission, 0) >= hierarchy.get(required, 99)

    # ============================================================================
    # Audit Logging
    # ============================================================================

    def log_action(
        self,
        user_id: int,
        action: str,
        project_name: Optional[str] = None,
        database_name: Optional[str] = None,
        activity_code: Optional[str] = None,
        details: Optional[str] = None,
    ):
        """Log user action for audit trail."""
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                """
                INSERT INTO audit_log
                (user_id, action, project_name, database_name, activity_code, details)
                VALUES (?, ?, ?, ?, ?, ?)
            """,
                (user_id, action, project_name, database_name, activity_code, details),
            )

    def get_audit_log(
        self, user_id: Optional[int] = None, project_name: Optional[str] = None, limit: int = 100
    ) -> List[Dict]:
        """Get audit log entries.

        Args:
            user_id: Filter by user (optional)
            project_name: Filter by project (optional)
            limit: Maximum number of entries

        Returns:
            List of audit log entries
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()

            query = "SELECT * FROM audit_log WHERE 1=1"
            params = []

            if user_id:
                query += " AND user_id = ?"
                params.append(user_id)

            if project_name:
                query += " AND project_name = ?"
                params.append(project_name)

            query += " ORDER BY timestamp DESC LIMIT ?"
            params.append(limit)

            cursor.execute(query, params)
            return [dict(row) for row in cursor.fetchall()]

    # ============================================================================
    # Session Management (replaces Redis)
    # ============================================================================

    def create_worker_session(self, project_name: str, pid: int, timestamp: float):
        """Create or update worker session metadata.

        Args:
            project_name: Project name
            pid: Process ID
            timestamp: Current timestamp
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                """
                INSERT INTO worker_sessions (project_name, pid, created_at, last_access)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(project_name) DO UPDATE SET
                    pid = excluded.pid,
                    last_access = excluded.last_access
            """,
                (project_name, pid, timestamp, timestamp),
            )
            logger.debug(f"Created/updated worker session for project {project_name} (PID: {pid})")

    def update_worker_last_access(self, project_name: str, timestamp: float):
        """Update worker's last access time.

        Args:
            project_name: Project name
            timestamp: Current timestamp
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "UPDATE worker_sessions SET last_access = ? WHERE project_name = ?",
                (timestamp, project_name),
            )

    def get_worker_session(self, project_name: str) -> Optional[Dict]:
        """Get worker session metadata.

        Args:
            project_name: Project name

        Returns:
            Dict with pid, created_at, last_access or None
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM worker_sessions WHERE project_name = ?", (project_name,))
            row = cursor.fetchone()
            return dict(row) if row else None

    def get_idle_workers(self, idle_timeout: float, current_time: float) -> List[str]:
        """Get list of idle worker project names.

        Args:
            idle_timeout: Timeout in seconds
            current_time: Current timestamp

        Returns:
            List of project names with idle workers
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cutoff_time = current_time - idle_timeout
            cursor.execute(
                "SELECT project_name FROM worker_sessions WHERE last_access < ?", (cutoff_time,)
            )
            return [row["project_name"] for row in cursor.fetchall()]

    def delete_worker_session(self, project_name: str):
        """Delete worker session.

        Args:
            project_name: Project name
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("DELETE FROM worker_sessions WHERE project_name = ?", (project_name,))
            logger.debug(f"Deleted worker session for project {project_name}")

    def set_user_current_project(self, user_id: int, project_name: str, timestamp: float):
        """Set user's current project.

        Args:
            user_id: User ID
            project_name: Project name
            timestamp: Current timestamp
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                """
                INSERT INTO user_sessions (user_id, current_project, last_access)
                VALUES (?, ?, ?)
                ON CONFLICT(user_id) DO UPDATE SET
                    current_project = excluded.current_project,
                    last_access = excluded.last_access
            """,
                (user_id, project_name, timestamp),
            )
            logger.debug(f"Set current project for user {user_id}: {project_name}")

    def get_user_current_project(self, user_id: int) -> Optional[str]:
        """Get user's current project.

        Args:
            user_id: User ID

        Returns:
            Project name or None
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "SELECT current_project FROM user_sessions WHERE user_id = ?", (user_id,)
            )
            row = cursor.fetchone()
            return row["current_project"] if row else None

    def cleanup_expired_user_sessions(self, expiry_seconds: float, current_time: float):
        """Clean up expired user sessions (implements TTL).

        Args:
            expiry_seconds: Session expiry time in seconds
            current_time: Current timestamp
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cutoff_time = current_time - expiry_seconds
            cursor.execute("DELETE FROM user_sessions WHERE last_access < ?", (cutoff_time,))
            deleted_count = cursor.rowcount
            if deleted_count > 0:
                logger.info(f"Cleaned up {deleted_count} expired user sessions")

    def add_active_user(self, project_name: str, user_id: int, timestamp: float):
        """Add user to active users for a project.

        Args:
            project_name: Project name
            user_id: User ID
            timestamp: Current timestamp
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                """
                INSERT INTO project_active_users (project_name, user_id, connected_at)
                VALUES (?, ?, ?)
                ON CONFLICT(project_name, user_id) DO UPDATE SET
                    connected_at = excluded.connected_at
            """,
                (project_name, user_id, timestamp),
            )
            logger.debug(f"Added active user {user_id} to project {project_name}")

    def remove_active_user(self, project_name: str, user_id: int):
        """Remove user from active users for a project.

        Args:
            project_name: Project name
            user_id: User ID
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "DELETE FROM project_active_users WHERE project_name = ? AND user_id = ?",
                (project_name, user_id),
            )
            logger.debug(f"Removed active user {user_id} from project {project_name}")

    def get_active_users(self, project_name: str) -> List[int]:
        """Get list of active user IDs for a project.

        Args:
            project_name: Project name

        Returns:
            List of user IDs
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "SELECT user_id FROM project_active_users WHERE project_name = ?", (project_name,)
            )
            return [row["user_id"] for row in cursor.fetchall()]
