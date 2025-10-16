# Multi-User Implementation Plan

## Executive Summary

This document provides a **comprehensive, production-ready plan** for implementing multi-user support in the Web Activity Browser. The architecture uses a **single shared BRIGHTWAY2_DIR** with a dedicated SQLite database for user permissions and session management.

**Key Design Decisions:**
- ✅ **Single BRIGHTWAY2_DIR** - All users share one Brightway data directory
- ✅ **SQLite permissions database** - Stores users and their project permissions (read/write/owner)
- ✅ **Process-per-project** - One worker process per Brightway project (not per user)
- ✅ **Permission-based access control** - Users can only access projects they have permissions for
- ✅ **Real-time collaboration** - Multiple users can work in the same project simultaneously
- ✅ **Redis for session management** - Tracks active user sessions and websocket connections

---

## Architecture Overview

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     Frontend (React)                             │
│              TanStack Router + Query + Zustand                   │
└────────────────────────────┬────────────────────────────────────┘
                             │ HTTP/WebSocket
                             │
┌────────────────────────────▼────────────────────────────────────┐
│                    FastAPI Coordinator                           │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  JWT Auth → Permission Check → Route to Worker           │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ┌─────────────┐  ┌──────────────┐  ┌────────────────────┐   │
│  │  SQLite DB  │  │  Redis       │  │  Process Manager   │   │
│  │  Users &    │  │  Sessions    │  │  (Project Workers) │   │
│  │  Permissions│  │  WebSockets  │  │                    │   │
│  └─────────────┘  └──────────────┘  └────────────────────┘   │
└─────────────────────────────┬───────────────────────────────────┘
                              │ IPC (Queue)
        ┌─────────────────────┼─────────────────────┐
        │                     │                     │
┌───────▼────────┐    ┌───────▼────────┐    ┌──────▼─────────┐
│ Worker:        │    │ Worker:        │    │ Worker:        │
│ project_eco39  │    │ project_test   │    │ project_custom │
│                │    │                │    │                │
│ BRIGHTWAY2_DIR  │    │ BRIGHTWAY2_DIR  │    │ BRIGHTWAY2_DIR  │
│ (shared)       │    │ (shared)       │    │ (shared)       │
│                │    │                │    │                │
│ Users: A, C    │    │ Users: B       │    │ Users: D, E    │
└────────────────┘    └────────────────┘    └────────────────┘
```

### Core Concepts

1. **Single BRIGHTWAY2_DIR**: All Brightway projects live in one shared directory
2. **SQLite Permissions DB**: Separate database at `{BRIGHTWAY2_DIR}/permissions.db`
3. **Process-Per-Project**: Each Brightway project has one dedicated worker process
4. **User Permissions**: Each user has read/write/owner permissions per project
5. **Session Management**: Redis tracks which user is in which project
6. **Real-Time Collaboration**: WebSocket notifications when users modify shared data

---

## Database Schema

### SQLite Permissions Database

**Location**: `{BRIGHTWAY2_DIR}/permissions.db`

**Schema**:

```sql
-- Users table
CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,  -- bcrypt hash
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT 1,
    is_admin BOOLEAN DEFAULT 0
);

-- Project permissions table
CREATE TABLE project_permissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    project_name TEXT NOT NULL,
    permission TEXT NOT NULL,  -- 'read', 'write', 'owner'
    granted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    granted_by INTEGER,  -- user_id of granter

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (granted_by) REFERENCES users(id) ON DELETE SET NULL,
    UNIQUE(user_id, project_name)
);

-- Audit log (optional, for tracking changes)
CREATE TABLE audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    action TEXT NOT NULL,  -- 'create_activity', 'delete_database', etc.
    project_name TEXT,
    database_name TEXT,
    activity_code TEXT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    details TEXT,  -- JSON details

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- Indexes for performance
CREATE INDEX idx_project_permissions_user ON project_permissions(user_id);
CREATE INDEX idx_project_permissions_project ON project_permissions(project_name);
CREATE INDEX idx_audit_log_user ON audit_log(user_id);
CREATE INDEX idx_audit_log_project ON audit_log(project_name);
CREATE INDEX idx_audit_log_timestamp ON audit_log(timestamp);
```

### Permission Levels

| Permission | Can Read | Can Write/Modify | Can Delete | Can Grant Permissions | Can Delete Project |
|------------|----------|------------------|------------|----------------------|-------------------|
| **read**   | ✅       | ❌               | ❌         | ❌                   | ❌                |
| **write**  | ✅       | ✅               | ✅ (own)   | ❌                   | ❌                |
| **owner**  | ✅       | ✅               | ✅ (all)   | ✅                   | ✅                |

---

## Implementation Phases

### Phase 1: Permissions Database & User Management (Week 1)

**Goal**: Create SQLite permissions database and user management system.

#### 1.1 Database Service

**File**: `backend/app/core/permissions_db.py`

```python
"""SQLite database for user permissions."""
import sqlite3
import os
from typing import Optional, List, Dict
from contextlib import contextmanager
import bcrypt
import logging
from datetime import datetime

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
        try:
            yield conn
            conn.commit()
        except Exception as e:
            conn.rollback()
            raise
        finally:
            conn.close()

    def _init_database(self):
        """Initialize database schema if it doesn't exist."""
        with self.get_connection() as conn:
            cursor = conn.cursor()

            # Users table
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT UNIQUE NOT NULL,
                    email TEXT UNIQUE NOT NULL,
                    password_hash TEXT NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    is_active BOOLEAN DEFAULT 1,
                    is_admin BOOLEAN DEFAULT 0
                )
            """)

            # Project permissions table
            cursor.execute("""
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
            """)

            # Audit log table
            cursor.execute("""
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
            """)

            # Create indexes
            cursor.execute("CREATE INDEX IF NOT EXISTS idx_project_permissions_user ON project_permissions(user_id)")
            cursor.execute("CREATE INDEX IF NOT EXISTS idx_project_permissions_project ON project_permissions(project_name)")
            cursor.execute("CREATE INDEX IF NOT EXISTS idx_audit_log_user ON audit_log(user_id)")
            cursor.execute("CREATE INDEX IF NOT EXISTS idx_audit_log_project ON audit_log(project_name)")
            cursor.execute("CREATE INDEX IF NOT EXISTS idx_audit_log_timestamp ON audit_log(timestamp)")

            logger.info(f"Permissions database initialized at {self.db_path}")

    # ============================================================================
    # User Management
    # ============================================================================

    def create_user(
        self,
        username: str,
        email: str,
        password: str,
        is_admin: bool = False
    ) -> int:
        """Create a new user.

        Returns:
            user_id of created user
        """
        password_hash = bcrypt.hashpw(password.encode(), bcrypt.gensalt())

        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "INSERT INTO users (username, email, password_hash, is_admin) VALUES (?, ?, ?, ?)",
                (username, email, password_hash, is_admin)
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
            cursor.execute(
                "SELECT * FROM users WHERE username = ? AND is_active = 1",
                (username,)
            )
            row = cursor.fetchone()

            if not row:
                return None

            # Verify password
            if bcrypt.checkpw(password.encode(), row['password_hash']):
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
        self,
        user_id: int,
        project_name: str,
        permission: str,
        granted_by: Optional[int] = None
    ):
        """Grant permission to user for a project.

        Args:
            user_id: User to grant permission to
            project_name: Brightway project name
            permission: 'read', 'write', or 'owner'
            granted_by: User ID of the granter (for audit)
        """
        if permission not in ('read', 'write', 'owner'):
            raise ValueError(f"Invalid permission: {permission}")

        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                INSERT INTO project_permissions (user_id, project_name, permission, granted_by)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(user_id, project_name) DO UPDATE SET
                    permission = excluded.permission,
                    granted_at = CURRENT_TIMESTAMP,
                    granted_by = excluded.granted_by
            """, (user_id, project_name, permission, granted_by))

            logger.info(f"Granted {permission} permission to user {user_id} for project {project_name}")

    def revoke_permission(self, user_id: int, project_name: str):
        """Revoke user's permission for a project."""
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "DELETE FROM project_permissions WHERE user_id = ? AND project_name = ?",
                (user_id, project_name)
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
                (user_id, project_name)
            )
            row = cursor.fetchone()
            return row['permission'] if row else None

    def get_user_projects(self, user_id: int) -> List[Dict]:
        """Get all projects user has access to.

        Returns:
            List of dicts with project_name and permission
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                SELECT project_name, permission, granted_at
                FROM project_permissions
                WHERE user_id = ?
                ORDER BY project_name
            """, (user_id,))

            return [dict(row) for row in cursor.fetchall()]

    def get_project_users(self, project_name: str) -> List[Dict]:
        """Get all users with access to a project.

        Returns:
            List of dicts with user info and permission
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                SELECT u.id, u.username, u.email, p.permission, p.granted_at
                FROM project_permissions p
                JOIN users u ON p.user_id = u.id
                WHERE p.project_name = ?
                ORDER BY p.permission DESC, u.username
            """, (project_name,))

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
        hierarchy = {'read': 1, 'write': 2, 'owner': 3}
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
        details: Optional[str] = None
    ):
        """Log user action for audit trail."""
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                INSERT INTO audit_log (user_id, action, project_name, database_name, activity_code, details)
                VALUES (?, ?, ?, ?, ?, ?)
            """, (user_id, action, project_name, database_name, activity_code, details))

    def get_audit_log(
        self,
        user_id: Optional[int] = None,
        project_name: Optional[str] = None,
        limit: int = 100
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
```

#### 1.2 Updated Configuration

**File**: `backend/app/core/config.py` (update existing)

```python
"""Application configuration using Pydantic settings."""
import os
import platform
from functools import lru_cache
from pydantic_settings import BaseSettings


def get_default_brightway_dir() -> str:
    """Get the default Brightway directory based on the operating system."""
    system = platform.system()

    if system == "Darwin":  # macOS
        return os.path.expanduser("~/Library/Application Support/Brightway3")
    elif system == "Windows":
        appdata = os.environ.get("LOCALAPPDATA", os.path.expanduser("~\\AppData\\Local"))
        return os.path.join(appdata, "pylca", "Brightway3")
    else:  # Linux
        xdg_data_home = os.environ.get("XDG_DATA_HOME", os.path.expanduser("~/.local/share"))
        return os.path.join(xdg_data_home, "Brightway3")


class Settings(BaseSettings):
    """Application settings."""

    # API Settings
    API_V1_STR: str = "/api/v1"
    PROJECT_NAME: str = "Web Activity Browser"
    VERSION: str = "2.0.0"

    # CORS
    BACKEND_CORS_ORIGINS: list = [
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:5175",
        "http://localhost:3000"
    ]

    # Brightway Settings - SINGLE SHARED DIRECTORY
    BRIGHTWAY2_DIR: str = get_default_brightway_dir()

    # Multi-User Mode
    MULTI_USER: bool = False  # Set to True to enable multi-user mode

    # Redis (required for multi-user mode)
    REDIS_ENABLED: bool = False
    REDIS_URL: str = "redis://localhost:6379"

    # JWT Authentication
    SECRET_KEY: str = "CHANGE_THIS_IN_PRODUCTION_USE_OPENSSL_RAND_HEX_64"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # Process Management (multi-user mode)
    WORKER_IDLE_TIMEOUT: int = 3600  # 1 hour
    WORKER_HEALTH_CHECK_INTERVAL: int = 60  # 1 minute
    WORKER_CLEANUP_INTERVAL: int = 300  # 5 minutes

    class Config:
        case_sensitive = True
        env_file = ".env"

    def validate_config(self):
        """Validate configuration settings."""
        if self.MULTI_USER and not self.REDIS_ENABLED:
            raise ValueError("Multi-user mode requires Redis (set REDIS_ENABLED=true)")


@lru_cache()
def get_settings() -> Settings:
    """Get cached settings instance."""
    settings = Settings()
    settings.validate_config()
    return settings
```

#### 1.3 Authentication API

**File**: `backend/app/api/auth.py`

```python
"""Authentication endpoints."""
from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthCredentials
from pydantic import BaseModel
import jwt
from datetime import datetime, timedelta
from typing import Optional

from app.core.config import get_settings
from app.core.permissions_db import PermissionsDB

router = APIRouter()
security = HTTPBearer()
settings = get_settings()

# Initialize permissions database
permissions_db = PermissionsDB(settings.BRIGHTWAY2_DIR)


class LoginRequest(BaseModel):
    username: str
    password: str


class RegisterRequest(BaseModel):
    username: str
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: int
    username: str


@router.post("/auth/register", response_model=TokenResponse)
async def register(request: RegisterRequest):
    """Register a new user."""
    try:
        # Check if username exists
        existing = permissions_db.get_user_by_username(request.username)
        if existing:
            raise HTTPException(400, "Username already exists")

        # Create user
        user_id = permissions_db.create_user(
            username=request.username,
            email=request.email,
            password=request.password
        )

        # Create JWT token
        token_data = {
            "user_id": user_id,
            "username": request.username,
            "exp": datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        }
        token = jwt.encode(token_data, settings.SECRET_KEY, algorithm=settings.ALGORITHM)

        return TokenResponse(
            access_token=token,
            user_id=user_id,
            username=request.username
        )

    except Exception as e:
        raise HTTPException(500, f"Registration failed: {e}")


@router.post("/auth/login", response_model=TokenResponse)
async def login(request: LoginRequest):
    """Login with username and password."""
    user = permissions_db.authenticate_user(request.username, request.password)

    if not user:
        raise HTTPException(401, "Invalid username or password")

    # Create JWT token
    token_data = {
        "user_id": user['id'],
        "username": user['username'],
        "is_admin": user['is_admin'],
        "exp": datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    }
    token = jwt.encode(token_data, settings.SECRET_KEY, algorithm=settings.ALGORITHM)

    return TokenResponse(
        access_token=token,
        user_id=user['id'],
        username=user['username']
    )


async def get_current_user(credentials: HTTPAuthCredentials = Depends(security)) -> dict:
    """Dependency to get current authenticated user.

    Returns:
        dict with user_id, username, is_admin
    """
    try:
        payload = jwt.decode(
            credentials.credentials,
            settings.SECRET_KEY,
            algorithms=[settings.ALGORITHM]
        )
        user_id = payload.get("user_id")
        if not user_id:
            raise HTTPException(401, "Invalid token")

        return {
            "user_id": user_id,
            "username": payload.get("username"),
            "is_admin": payload.get("is_admin", False)
        }

    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Invalid token")


async def get_current_user_optional(credentials: Optional[HTTPAuthCredentials] = Depends(security)) -> Optional[dict]:
    """Optional authentication - returns None if no token provided."""
    if not credentials:
        return None
    return await get_current_user(credentials)
```

---

### Phase 2: Process Manager with Permissions (Week 2)

**Goal**: Implement worker process management with permission checks.

#### 2.1 Process Manager

**File**: `backend/app/core/process_manager.py`

```python
"""Process manager for multi-user Brightway worker processes."""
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

    def __init__(self, redis_client, permissions_db: PermissionsDB):
        # Workers indexed by PROJECT NAME
        self.workers: Dict[str, Process] = {}
        self.request_queues: Dict[str, Queue] = {}
        self.response_queues: Dict[str, Queue] = {}

        # Real-time collaboration tracking
        self.project_subscribers: Dict[str, Set[str]] = {}  # project -> {user_ids}
        self.user_websockets: Dict[str, WebSocket] = {}  # user_id -> WebSocket

        self.redis = redis_client
        self.permissions_db = permissions_db
        self.cleanup_task = None
        self.health_check_task = None

    async def start(self):
        """Start process manager background tasks."""
        self.cleanup_task = asyncio.create_task(self._cleanup_loop())
        self.health_check_task = asyncio.create_task(self._health_check_loop())
        logger.info("Process manager started")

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
        if not self.permissions_db.check_permission(user_id, project_name, 'read'):
            raise HTTPException(
                403,
                f"User does not have permission to access project '{project_name}'"
            )

        if project_name not in self.workers:
            await self._spawn_worker(project_name)
        else:
            # Update last access
            if self.redis:
                self.redis.hset(
                    f"worker:{project_name}",
                    "last_access",
                    str(time.time())
                )

        return project_name

    async def execute_operation(
        self,
        project_name: str,
        user_id: int,
        operation: dict,
        timeout: int = 30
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

        if not self.permissions_db.check_permission(user_id, project_name, required_permission):
            raise HTTPException(
                403,
                f"User does not have '{required_permission}' permission for project '{project_name}'"
            )

        if project_name not in self.workers:
            raise ValueError(f"Worker not found for project: {project_name}")

        request_id = str(uuid.uuid4())
        request = {
            "id": request_id,
            "operation": operation_type,
            "params": operation.get("params", {}),
            "user_id": user_id  # Pass user_id to worker for logging
        }

        try:
            # Send to worker
            self.request_queues[project_name].put(request, timeout=5)

            # Wait for response
            response = await asyncio.get_event_loop().run_in_executor(
                None,
                lambda: self.response_queues[project_name].get(timeout=timeout)
            )

            if response["id"] != request_id:
                raise Exception("Response ID mismatch")

            if response["status"] == "error":
                raise Exception(response["error"])

            # Log action to audit log
            self._log_operation(user_id, operation_type, project_name, operation.get("params"))

            # Notify other users if data was modified
            await self._handle_data_change(project_name, operation, response)

            return response["data"]

        except Exception as e:
            logger.error(f"Operation failed for project {project_name}: {e}")

            # Restart dead worker
            if not self.workers[project_name].is_alive():
                logger.warning(f"Worker {project_name} is dead, restarting")
                await self._restart_worker(project_name)

            raise

    def _get_required_permission(self, operation_type: str) -> str:
        """Determine required permission level for an operation."""
        # Write operations require 'write' permission
        write_operations = {
            'create_activity',
            'update_activity',
            'delete_activity',
            'create_database',
            'delete_database',
            'import_database',
            'copy_activity',
            'add_exchange',
            'update_exchange',
            'delete_exchange'
        }

        # Owner-only operations
        owner_operations = {
            'delete_project',
            'grant_permission',
            'revoke_permission'
        }

        if operation_type in owner_operations:
            return 'owner'
        elif operation_type in write_operations:
            return 'write'
        else:
            return 'read'

    def _log_operation(self, user_id: int, operation_type: str, project_name: str, params: dict):
        """Log operation to audit log."""
        try:
            self.permissions_db.log_action(
                user_id=user_id,
                action=operation_type,
                project_name=project_name,
                database_name=params.get('database_name'),
                activity_code=params.get('code'),
                details=str(params) if params else None
            )
        except Exception as e:
            logger.error(f"Failed to log action: {e}")

    async def _spawn_worker(self, project_name: str):
        """Spawn new worker process for project."""
        from app.workers.brightway_worker import worker_main

        request_queue = Queue()
        response_queue = Queue()

        process = Process(
            target=worker_main,
            args=(project_name, request_queue, response_queue),
            daemon=True
        )
        process.start()

        self.workers[project_name] = process
        self.request_queues[project_name] = request_queue
        self.response_queues[project_name] = response_queue

        # Store metadata
        if self.redis:
            self.redis.hset(f"worker:{project_name}", {
                "pid": process.pid,
                "created": str(time.time()),
                "last_access": str(time.time())
            })

        logger.info(f"Spawned worker for project '{project_name}' (PID: {process.pid})")

    async def _handle_data_change(
        self,
        project_name: str,
        operation: dict,
        response: dict
    ):
        """Notify users when data changes."""
        write_operations = [
            "create_activity",
            "update_activity",
            "delete_activity",
            "import_database",
            "delete_database"
        ]

        if operation["type"] not in write_operations:
            return

        await self._notify_project_users(project_name, {
            "type": "data_changed",
            "operation": operation["type"],
            "timestamp": time.time(),
            "data": response.get("data", {})
        })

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
        self,
        project_name: str,
        user_id: str,
        websocket: WebSocket
    ):
        """Subscribe user to real-time events for a project."""
        if project_name not in self.project_subscribers:
            self.project_subscribers[project_name] = set()

        self.project_subscribers[project_name].add(user_id)
        self.user_websockets[user_id] = websocket

        if self.redis:
            self.redis.sadd(f"project:{project_name}:active_users", user_id)

        logger.info(f"User {user_id} subscribed to project {project_name}")

    async def unsubscribe_from_project_events(
        self,
        project_name: str,
        user_id: str
    ):
        """Unsubscribe user from project events."""
        if project_name in self.project_subscribers:
            self.project_subscribers[project_name].discard(user_id)

        if user_id in self.user_websockets:
            del self.user_websockets[user_id]

        if self.redis:
            self.redis.srem(f"project:{project_name}:active_users", user_id)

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
                logger.debug(f"Skipping cleanup for {project_name} - {len(active_users)} users connected")
                continue

            # Check last access time
            if self.redis:
                worker_info = self.redis.hgetall(f"worker:{project_name}")
                if not worker_info:
                    continue

                last_access = float(worker_info.get(b"last_access", 0))

                if current_time - last_access > settings.WORKER_IDLE_TIMEOUT:
                    logger.info(f"Terminating idle worker: {project_name}")
                    await self.terminate_worker(project_name)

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
        del self.request_queues[project_name]
        del self.response_queues[project_name]

        if self.redis:
            self.redis.delete(f"worker:{project_name}")

        logger.info(f"Terminated worker: {project_name}")
```

#### 2.2 Worker Process

**File**: `backend/app/workers/brightway_worker.py`

```python
"""Brightway worker process - handles operations for a single project."""
import sys
import os
import time
import traceback
from queue import Empty, Queue
import logging

# Set BRIGHTWAY2_DIR before importing brightway
from app.core.config import get_settings
settings = get_settings()
os.environ['BRIGHTWAY2_DIR'] = settings.BRIGHTWAY2_DIR

import bw2data as bd

logger = logging.getLogger(__name__)


def worker_main(project_name: str, request_queue: Queue, response_queue: Queue):
    """Worker process main loop - one worker per project."""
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
                # Idle timeout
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
        self.project = project_name

    def handle_operation(self, operation: str, params: dict):
        """Route operations to handlers."""
        handlers = {
            "get_projects": self.get_projects,
            "get_databases": self.get_databases,
            "get_activities": self.get_activities,
            "get_activity_detail": self.get_activity_detail,
            "search_activities": self.search_activities,
            "create_activity": self.create_activity,
            "create_database": self.create_database,
            "copy_activity": self.copy_activity,
        }

        if operation not in handlers:
            raise ValueError(f"Unknown operation: {operation}")

        return handlers[operation](**params)

    # ... (implementations same as in brightway_service.py)
    # Copy all methods from BrightwayService class
```

---

### Phase 3: Frontend Integration (Week 3)

**Goal**: Update frontend to support authentication and multi-user features.

#### 3.1 Authentication Store

**File**: `frontend/src/stores/authStore.ts`

```typescript
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface AuthState {
  token: string | null
  userId: number | null
  username: string | null

  // Actions
  login: (username: string, password: string) => Promise<void>
  register: (username: string, email: string, password: string) => Promise<void>
  logout: () => void
  isAuthenticated: () => boolean
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      userId: null,
      username: null,

      login: async (username: string, password: string) => {
        const response = await fetch('/api/v1/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        })

        if (!response.ok) {
          throw new Error('Login failed')
        }

        const data = await response.json()
        set({
          token: data.access_token,
          userId: data.user_id,
          username: data.username
        })
      },

      register: async (username: string, email: string, password: string) => {
        const response = await fetch('/api/v1/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, email, password })
        })

        if (!response.ok) {
          throw new Error('Registration failed')
        }

        const data = await response.json()
        set({
          token: data.access_token,
          userId: data.user_id,
          username: data.username
        })
      },

      logout: () => {
        set({ token: null, userId: null, username: null })
      },

      isAuthenticated: () => {
        return get().token !== null
      }
    }),
    {
      name: 'auth-storage'
    }
  )
)
```

#### 3.2 API Client with Auth

**File**: `frontend/src/services/api.ts` (update existing)

```typescript
import axios from 'axios'
import { useAuthStore } from '@/stores/authStore'

const api = axios.create({
  baseURL: '/api/v1',
  headers: {
    'Content-Type': 'application/json'
  }
})

// Add auth token to all requests
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Handle 401 errors (token expired)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout()
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export default api
```

---

### Phase 4: Deployment (Week 4)

#### 4.1 Docker Compose

**File**: `docker-compose.yml`

```yaml
version: '3.8'

services:
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 5

  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    ports:
      - "8000:8000"
    environment:
      - MULTI_USER=true
      - REDIS_ENABLED=true
      - REDIS_URL=redis://redis:6379
      - SECRET_KEY=${JWT_SECRET:-dev-secret-change-in-production}
    volumes:
      # SINGLE SHARED BRIGHTWAY2_DIR
      - brightway_data:/app/.local/share/Brightway3
    depends_on:
      redis:
        condition: service_healthy

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
    ports:
      - "80:80"
    depends_on:
      - backend
    environment:
      - VITE_API_URL=http://backend:8000

volumes:
  redis_data:
  # Single shared volume for all Brightway data
  brightway_data:
```

#### 4.2 Environment Setup

**File**: `.env.example`

```bash
# Multi-User Configuration
MULTI_USER=true
REDIS_ENABLED=true
REDIS_URL=redis://localhost:6379

# JWT Secret (CHANGE IN PRODUCTION!)
SECRET_KEY=your-secret-key-here-use-openssl-rand-hex-64

# Brightway Directory (shared across all users)
BRIGHTWAY2_DIR=/app/.local/share/Brightway3

# Process Management
WORKER_IDLE_TIMEOUT=3600
WORKER_HEALTH_CHECK_INTERVAL=60
WORKER_CLEANUP_INTERVAL=300
```

---

## Testing Strategy

### Unit Tests

```python
# tests/test_permissions_db.py
def test_create_user():
    db = PermissionsDB(":memory:")
    user_id = db.create_user("test", "test@example.com", "password123")
    assert user_id > 0

def test_grant_permission():
    db = PermissionsDB(":memory:")
    user_id = db.create_user("test", "test@example.com", "password123")
    db.grant_permission(user_id, "eco39", "write")
    assert db.check_permission(user_id, "eco39", "write")
    assert db.check_permission(user_id, "eco39", "read")
    assert not db.check_permission(user_id, "eco39", "owner")
```

### Integration Tests

```python
# tests/integration/test_multi_user.py
async def test_multiple_users_same_project():
    """Test multiple users accessing same project concurrently."""
    # User A creates activity
    response_a = await client.post(
        "/api/v1/activities/create",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"database": "test", "code": "act1", "name": "Activity 1"}
    )
    assert response_a.status_code == 200

    # User B reads the activity
    response_b = await client.get(
        "/api/v1/activities/test/act1",
        headers={"Authorization": f"Bearer {token_b}"}
    )
    assert response_b.status_code == 200
    assert response_b.json()["name"] == "Activity 1"
```

---

## Migration Guide

### From Single-User to Multi-User

1. **Backup existing data**:
   ```bash
   cp -r ~/.local/share/Brightway3 ~/Brightway3_backup
   ```

2. **Initialize permissions database**:
   ```bash
   cd backend
   python -c "from app.core.permissions_db import PermissionsDB; from app.core.config import get_settings; PermissionsDB(get_settings().BRIGHTWAY2_DIR)"
   ```

3. **Create admin user**:
   ```bash
   python scripts/create_admin.py --username admin --email admin@example.com --password <password>
   ```

4. **Grant admin access to all existing projects**:
   ```bash
   python scripts/grant_all_projects.py --user admin
   ```

5. **Enable multi-user mode**:
   ```bash
   echo "MULTI_USER=true" >> .env
   echo "REDIS_ENABLED=true" >> .env
   docker-compose up -d
   ```

---

## Security Considerations

1. **Password Hashing**: Uses bcrypt for secure password storage
2. **JWT Tokens**: Time-limited access tokens (default: 1 hour)
3. **Permission Checks**: Every operation validates user permissions
4. **Audit Logging**: All write operations logged with user ID and timestamp
5. **SQL Injection Prevention**: Uses parameterized queries
6. **CORS Configuration**: Restricts allowed origins

---

## Performance Considerations

### Expected Resource Usage

| Users | Projects | Workers | Memory (est.) | Disk Space |
|-------|----------|---------|---------------|------------|
| 10    | 5        | 5       | ~5 GB         | Shared     |
| 50    | 10       | 10      | ~10 GB        | Shared     |
| 100   | 20       | 20      | ~20 GB        | Shared     |

**Key Points**:
- All users share the same BRIGHTWAY2_DIR (disk space efficiency)
- One worker per project (memory efficiency)
- SQLite permissions DB is lightweight (<10 MB for 1000s of users)
- Redis memory usage: ~100 MB for session management

---

## Summary

This implementation plan provides:

1. ✅ **Single BRIGHTWAY2_DIR** - All Brightway data in one shared location
2. ✅ **SQLite permissions database** - User authentication and project permissions
3. ✅ **Process-per-project** - Efficient resource usage (one worker per project)
4. ✅ **Permission levels** - Read/Write/Owner access control
5. ✅ **Real-time collaboration** - WebSocket notifications when users modify data
6. ✅ **Audit logging** - Track all user actions for compliance
7. ✅ **Production-ready** - Docker Compose deployment with Redis

**Next Steps**:
1. Implement Phase 1: Permissions database and authentication
2. Implement Phase 2: Process manager with permission checks
3. Implement Phase 3: Frontend authentication and multi-user UI
4. Implement Phase 4: Docker deployment and testing
