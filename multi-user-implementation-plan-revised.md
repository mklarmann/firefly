# Multi-User & Desktop Implementation Plan (Revised)

## Overview

This plan implements a **unified architecture** that supports three deployment modes:
1. **Desktop App** (Electron) - Single-user, no Redis
2. **Single-User Web** - Simple FastAPI, no Redis
3. **Multi-User Web** - Process-per-project, with Redis

**Key Principles:**
- ✅ Same UI codebase for all modes
- ✅ Same API endpoints (behavior changes based on `MULTI_USER` flag)
- ✅ Process-per-project (not per-user) for efficient resource usage
- ✅ Real-time collaboration via WebSocket
- ✅ Redis optional (only for multi-user mode)

---

## Phase 1: Multi-User Backend Foundation (Weeks 1-3)

### Goal
Implement multi-user backend architecture with process-per-project workers while keeping single-user mode working.

### 1.1 Project Structure Updates

**New Files:**
```
backend/app/
├── core/
│   ├── config.py                    # Environment-based configuration
│   ├── process_manager.py           # Process-per-project management
│   ├── session_manager.py           # User session tracking (Redis)
│   └── mode_detector.py             # Detect single/multi-user mode
├── workers/
│   ├── brightway_worker.py          # Worker process main loop
│   └── operations.py                # Brightway operation handlers
├── api/
│   ├── auth.py                      # JWT authentication (multi-user only)
│   ├── websocket.py                 # Real-time notifications (multi-user)
│   └── dependencies.py              # FastAPI dependencies
└── services/
    └── brightway_service.py         # Existing (single-user mode)
```

### 1.2 Configuration System

**File: `backend/app/core/config.py`**

```python
import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    # Deployment mode
    MULTI_USER: bool = os.getenv("MULTI_USER", "false").lower() == "true"
    DESKTOP_MODE: bool = os.getenv("DESKTOP_MODE", "false").lower() == "true"

    # Redis (required only for multi-user)
    REDIS_ENABLED: bool = os.getenv("REDIS_ENABLED", "false").lower() == "true"
    REDIS_URL: str = os.getenv("REDIS_URL", "redis://localhost:6379")

    # Authentication (multi-user only)
    JWT_SECRET: str = os.getenv("JWT_SECRET", "dev-secret-change-in-production")
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRATION: int = 3600  # 1 hour

    # Worker management
    WORKER_IDLE_TIMEOUT: int = 3600  # Terminate idle workers after 1 hour
    WORKER_HEALTH_CHECK_INTERVAL: int = 60  # Health check every minute
    WORKER_CLEANUP_INTERVAL: int = 300  # Cleanup check every 5 minutes

    class Config:
        env_file = ".env"

    def validate_config(self):
        """Validate configuration"""
        if self.MULTI_USER and not self.REDIS_ENABLED:
            raise ValueError("Multi-user mode requires Redis (set REDIS_ENABLED=true)")

        if self.DESKTOP_MODE and self.MULTI_USER:
            raise ValueError("Cannot enable both DESKTOP_MODE and MULTI_USER")

settings = Settings()
settings.validate_config()
```

### 1.3 Process Manager (Process-Per-Project)

**File: `backend/app/core/process_manager.py`**

Key features:
- One worker per **project** (not per user+project)
- Multiple users can share same worker
- Real-time notification to users in same project
- Health monitoring and auto-restart
- Idle worker cleanup

```python
import asyncio
import uuid
import time
import logging
from multiprocessing import Process, Queue
from typing import Dict, Optional, Set, Any
from fastapi import WebSocket

logger = logging.getLogger(__name__)

class ProcessManager:
    """
    Manages worker processes - ONE PROCESS PER PROJECT.
    Multiple users working in same project share the same worker.
    """

    def __init__(self, redis_client=None):
        # Workers indexed by PROJECT NAME (not user!)
        self.workers: Dict[str, Process] = {}
        self.request_queues: Dict[str, Queue] = {}
        self.response_queues: Dict[str, Queue] = {}

        # Real-time collaboration tracking
        self.project_subscribers: Dict[str, Set[str]] = {}  # project -> {user_ids}
        self.user_websockets: Dict[str, WebSocket] = {}  # user_id -> WebSocket

        self.redis = redis_client
        self.cleanup_task = None
        self.health_check_task = None

    async def start(self):
        """Start process manager background tasks"""
        from app.core.config import settings

        self.cleanup_task = asyncio.create_task(self._cleanup_loop())
        self.health_check_task = asyncio.create_task(self._health_check_loop())

        logger.info("Process manager started")
        logger.info(f"Worker idle timeout: {settings.WORKER_IDLE_TIMEOUT}s")

    async def stop(self):
        """Stop all workers gracefully"""
        if self.cleanup_task:
            self.cleanup_task.cancel()

        if self.health_check_task:
            self.health_check_task.cancel()

        for project_name in list(self.workers.keys()):
            await self.terminate_worker(project_name)

        logger.info("Process manager stopped")

    async def get_or_create_worker(self, project_name: str) -> str:
        """
        Get existing worker for project or create new one.
        Returns: project_name (used as worker key)
        """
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
        operation: dict,
        timeout: int = 30
    ) -> Any:
        """
        Forward operation to project worker.

        Args:
            project_name: Project to execute operation in
            operation: {"type": "get_activities", "params": {...}}
            timeout: Operation timeout in seconds

        Returns:
            Operation result
        """
        if project_name not in self.workers:
            raise ValueError(f"Worker not found for project: {project_name}")

        request_id = str(uuid.uuid4())
        request = {
            "id": request_id,
            "operation": operation["type"],
            "params": operation.get("params", {})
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

    async def get_any_active_project(self) -> Optional[str]:
        """
        Get any active project (for operations like listing all projects).
        Creates a temporary worker if none exist.
        """
        if self.workers:
            return list(self.workers.keys())[0]

        # No workers exist - need to create temporary one
        # Get first available project from brightway
        import bw2data as bd
        if bd.projects:
            first_project = list(bd.projects)[0].name
            await self._spawn_worker(first_project)
            return first_project

        return None

    async def subscribe_to_project_events(
        self,
        project_name: str,
        user_id: str,
        websocket: WebSocket
    ):
        """Subscribe user to real-time events for a project"""
        if project_name not in self.project_subscribers:
            self.project_subscribers[project_name] = set()

        self.project_subscribers[project_name].add(user_id)
        self.user_websockets[user_id] = websocket

        # Update Redis
        if self.redis:
            self.redis.sadd(f"project:{project_name}:active_users", user_id)

        logger.info(f"User {user_id} subscribed to project {project_name}")

    async def unsubscribe_from_project_events(
        self,
        project_name: str,
        user_id: str
    ):
        """Unsubscribe user from project events"""
        if project_name in self.project_subscribers:
            self.project_subscribers[project_name].discard(user_id)

        if user_id in self.user_websockets:
            del self.user_websockets[user_id]

        # Update Redis
        if self.redis:
            self.redis.srem(f"project:{project_name}:active_users", user_id)

        logger.info(f"User {user_id} unsubscribed from project {project_name}")

    async def _handle_data_change(
        self,
        project_name: str,
        operation: dict,
        response: dict
    ):
        """Notify users when data changes"""
        # Operations that modify data
        write_operations = [
            "create_activity",
            "update_activity",
            "delete_activity",
            "import_database",
            "delete_database"
        ]

        if operation["type"] not in write_operations:
            return

        # Notify all users in this project
        await self._notify_project_users(project_name, {
            "type": "data_changed",
            "operation": operation["type"],
            "timestamp": time.time(),
            "data": response.get("data", {})
        })

    async def _notify_project_users(self, project_name: str, notification: dict):
        """Send notification to all users working in this project"""
        if project_name not in self.project_subscribers:
            return

        for user_id in list(self.project_subscribers[project_name]):
            if user_id in self.user_websockets:
                try:
                    await self.user_websockets[user_id].send_json(notification)
                    logger.debug(f"Notified user {user_id} in project {project_name}")
                except Exception as e:
                    logger.error(f"Failed to notify user {user_id}: {e}")
                    # Remove dead websocket
                    await self.unsubscribe_from_project_events(project_name, user_id)

    async def _spawn_worker(self, project_name: str):
        """Spawn new worker process for project"""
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

    async def _cleanup_loop(self):
        """Periodically clean up idle workers"""
        from app.core.config import settings

        while True:
            try:
                await asyncio.sleep(settings.WORKER_CLEANUP_INTERVAL)
                await self._cleanup_idle_workers()
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Cleanup error: {e}")

    async def _cleanup_idle_workers(self):
        """Terminate workers that are idle and have no active users"""
        from app.core.config import settings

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
        """Monitor worker health and restart dead workers"""
        from app.core.config import settings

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
        """Restart a dead worker"""
        logger.info(f"Restarting worker: {project_name}")
        await self.terminate_worker(project_name)
        await self._spawn_worker(project_name)

    async def terminate_worker(self, project_name: str):
        """Terminate a worker process"""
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

### 1.4 Session Manager

**File: `backend/app/core/session_manager.py`**

```python
import redis
import time
from typing import Optional, List

class SessionManager:
    """Manages user sessions and tracks which project each user is working in"""

    def __init__(self, redis_client: redis.Redis):
        self.redis = redis_client

    async def get_current_project(self, user_id: str) -> Optional[str]:
        """Get user's currently active project"""
        project_bytes = self.redis.get(f"user:{user_id}:current_project")
        return project_bytes.decode() if project_bytes else None

    async def set_current_project(self, user_id: str, project_name: str):
        """Set user's current project"""
        self.redis.set(
            f"user:{user_id}:current_project",
            project_name,
            ex=3600  # Expire after 1 hour
        )

        # Track user in project
        self.redis.sadd(f"project:{project_name}:users", user_id)

    async def get_project_users(self, project_name: str) -> List[str]:
        """Get all users currently working in a project"""
        users = self.redis.smembers(f"project:{project_name}:users")
        return [u.decode() for u in users]

    async def clear_user_session(self, user_id: str):
        """Clear user's session data"""
        # Get current project
        project = await self.get_current_project(user_id)

        # Remove from project users
        if project:
            self.redis.srem(f"project:{project}:users", user_id)

        # Delete session
        self.redis.delete(f"user:{user_id}:current_project")
```

### 1.5 Updated FastAPI Main App

**File: `backend/app/main.py`**

```python
import os
import redis
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.api import projects, databases, activities

# Import multi-user components conditionally
if settings.MULTI_USER:
    from app.core.process_manager import ProcessManager
    from app.core.session_manager import SessionManager
    from app.api import auth, websocket

    redis_client = redis.from_url(settings.REDIS_URL)
    process_manager = ProcessManager(redis_client)
    session_manager = SessionManager(redis_client)
else:
    # Single-user mode: Direct brightway service
    from app.services.brightway_service import BrightwayService
    bw_service = BrightwayService()

# Create FastAPI app
app = FastAPI(
    title="Web Activity Browser",
    description="Multi-user Brightway2 activity browser",
    version="2.0.0"
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5174", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Lifecycle
@app.on_event("startup")
async def startup():
    print(f"Starting in {'MULTI-USER' if settings.MULTI_USER else 'SINGLE-USER'} mode")

    if settings.MULTI_USER:
        await process_manager.start()
        print("Process manager started")

@app.on_event("shutdown")
async def shutdown():
    if settings.MULTI_USER:
        await process_manager.stop()
        print("Process manager stopped")

# Health check
@app.get("/health")
async def health():
    return {
        "status": "healthy",
        "mode": "multi-user" if settings.MULTI_USER else "single-user",
        "redis": settings.REDIS_ENABLED
    }

# Include routers
if settings.MULTI_USER:
    # Multi-user mode: Include auth and websocket
    app.include_router(auth.router, prefix="/api/v1", tags=["auth"])
    app.include_router(websocket.router, prefix="/ws", tags=["websocket"])

app.include_router(projects.router, prefix="/api/v1", tags=["projects"])
app.include_router(databases.router, prefix="/api/v1", tags=["databases"])
app.include_router(activities.router, prefix="/api/v1", tags=["activities"])

# Make global objects available to routers
if settings.MULTI_USER:
    app.state.process_manager = process_manager
    app.state.session_manager = session_manager
else:
    app.state.bw_service = bw_service

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        app,
        host="0.0.0.0",
        port=8000,
        log_level="info"
    )
```

### 1.6 Dual-Mode API Endpoints

**File: `backend/app/api/projects.py`**

```python
from fastapi import APIRouter, HTTPException, Depends, Request
from typing import List, Optional
from app.models.project import Project
from app.api.dependencies import get_current_user_optional

router = APIRouter()

@router.get("/projects/", response_model=List[Project])
async def get_projects(
    request: Request,
    user_id: Optional[str] = Depends(get_current_user_optional)
):
    """Get all available projects - works in both single and multi-user mode"""
    from app.core.config import settings

    if settings.MULTI_USER:
        # Multi-user mode: Forward to worker
        process_manager = request.app.state.process_manager

        # Get any active project worker to list projects
        project_name = await process_manager.get_any_active_project()
        if not project_name:
            return []

        return await process_manager.execute_operation(
            project_name,
            {"type": "get_projects"}
        )
    else:
        # Single-user mode: Direct access
        bw_service = request.app.state.bw_service
        return bw_service.get_projects()

@router.post("/projects/{project_name}/switch")
async def switch_project(
    project_name: str,
    request: Request,
    user_id: Optional[str] = Depends(get_current_user_optional)
):
    """Switch to a different project"""
    from app.core.config import settings

    if settings.MULTI_USER:
        # Multi-user mode: Ensure worker exists and update user session
        process_manager = request.app.state.process_manager
        session_manager = request.app.state.session_manager

        # Create worker if needed
        await process_manager.get_or_create_worker(project_name)

        # Update user's current project
        if user_id:
            await session_manager.set_current_project(user_id, project_name)

        return {"status": "success", "project": project_name}
    else:
        # Single-user mode: Direct switch
        bw_service = request.app.state.bw_service
        bw_service.switch_project(project_name)
        return {"status": "success", "project": project_name}
```

**File: `backend/app/api/dependencies.py`**

```python
from fastapi import Header, HTTPException, Depends
from fastapi.security import HTTPBearer
from typing import Optional
import jwt

from app.core.config import settings

security = HTTPBearer(auto_error=False)

async def get_current_user_optional(
    credentials = Depends(security)
) -> Optional[str]:
    """
    Get current user ID from JWT token (multi-user mode only).
    Returns None in single-user mode.
    """
    if not settings.MULTI_USER:
        return None

    if not credentials:
        # In multi-user mode, auth is required
        raise HTTPException(401, "Authentication required")

    try:
        payload = jwt.decode(
            credentials.credentials,
            settings.JWT_SECRET,
            algorithms=[settings.JWT_ALGORITHM]
        )
        user_id = payload.get("user_id")
        if not user_id:
            raise HTTPException(401, "Invalid token")
        return user_id

    except jwt.InvalidTokenError:
        raise HTTPException(401, "Invalid token")
```

### 1.7 Worker Implementation

**File: `backend/app/workers/brightway_worker.py`**

Same as before, but simplified to handle operations only (no user tracking).

```python
import sys
import time
import traceback
from queue import Empty, Queue
import logging

import bw2data as bd

logger = logging.getLogger(__name__)

def worker_main(project_name: str, request_queue: Queue, response_queue: Queue):
    """
    Worker process main loop.
    One worker per project - multiple users can send requests to same worker.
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
                # Idle timeout
                continue

            except Exception as e:
                logger.error(f"Worker error in {project_name}: {e}")
                break

    except Exception as e:
        logger.error(f"Worker initialization failed for {project_name}: {e}")
        sys.exit(1)

class BrightwayWorker:
    """Handles brightway operations for a single project"""

    def __init__(self, project_name: str):
        self.project = project_name

    def handle_operation(self, operation: str, params: dict):
        """Route operations to handlers"""
        handlers = {
            "get_projects": self.get_projects,
            "get_databases": self.get_databases,
            "get_activities": self.get_activities,
            "get_activity_detail": self.get_activity_detail,
            "search_activities": self.search_activities,
        }

        if operation not in handlers:
            raise ValueError(f"Unknown operation: {operation}")

        return handlers[operation](**params)

    # ... (same implementation as before)
```

---

## Phase 2: WebSocket Real-Time Collaboration (Week 4)

### Goal
Enable real-time notifications when users in the same project make changes.

### 2.1 WebSocket Endpoint

**File: `backend/app/api/websocket.py`**

```python
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends
import logging

from app.api.dependencies import get_current_user_optional
from app.core.config import settings

router = APIRouter()
logger = logging.getLogger(__name__)

@router.websocket("/{user_id}")
async def websocket_endpoint(websocket: WebSocket, user_id: str):
    """
    WebSocket endpoint for real-time collaboration.
    Users receive notifications when other users modify data in their project.
    """
    if not settings.MULTI_USER:
        await websocket.close(code=1008, reason="WebSocket only available in multi-user mode")
        return

    await websocket.accept()

    # Get dependencies
    from fastapi import Request
    process_manager = websocket.app.state.process_manager
    session_manager = websocket.app.state.session_manager

    try:
        # Get user's current project
        project_name = await session_manager.get_current_project(user_id)
        if not project_name:
            await websocket.send_json({"error": "No active project"})
            await websocket.close()
            return

        # Subscribe to project events
        await process_manager.subscribe_to_project_events(
            project_name,
            user_id,
            websocket
        )

        logger.info(f"WebSocket connected: user={user_id}, project={project_name}")

        # Keep connection alive and handle incoming messages
        while True:
            data = await websocket.receive_text()
            # Could handle ping/pong or other client messages here

    except WebSocketDisconnect:
        logger.info(f"WebSocket disconnected: user={user_id}")

    except Exception as e:
        logger.error(f"WebSocket error for user {user_id}: {e}")

    finally:
        if project_name:
            await process_manager.unsubscribe_from_project_events(
                project_name,
                user_id
            )
```

### 2.2 Frontend WebSocket Hook

**File: `frontend/src/hooks/useProjectCollaboration.ts`**

```typescript
import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

interface ProjectNotification {
  type: 'data_changed'
  operation: string
  timestamp: number
  data?: any
}

export function useProjectCollaboration(
  userId: string | null,
  projectName: string | null,
  enabled: boolean = true
) {
  const queryClient = useQueryClient()
  const wsRef = useRef<WebSocket | null>(null)

  useEffect(() => {
    if (!enabled || !userId || !projectName) {
      return
    }

    // Connect WebSocket
    const ws = new WebSocket(`ws://localhost:8000/ws/${userId}`)

    ws.onopen = () => {
      console.log('WebSocket connected for collaboration')
    }

    ws.onmessage = (event) => {
      const notification: ProjectNotification = JSON.parse(event.data)

      console.log('Received notification:', notification)

      if (notification.type === 'data_changed') {
        // Invalidate relevant queries to refetch data
        switch (notification.operation) {
          case 'create_activity':
          case 'update_activity':
          case 'delete_activity':
            queryClient.invalidateQueries({ queryKey: ['activities'] })
            toast.info('Another user modified activities. Refreshing...')
            break

          case 'import_database':
          case 'delete_database':
            queryClient.invalidateQueries({ queryKey: ['databases'] })
            toast.info('Another user modified databases. Refreshing...')
            break
        }
      }
    }

    ws.onerror = (error) => {
      console.error('WebSocket error:', error)
    }

    ws.onclose = () => {
      console.log('WebSocket disconnected')
    }

    wsRef.current = ws

    return () => {
      ws.close()
      wsRef.current = null
    }
  }, [userId, projectName, enabled, queryClient])

  return {
    isConnected: wsRef.current?.readyState === WebSocket.OPEN
  }
}
```

**Usage in App:**

```typescript
// frontend/src/App.tsx
import { useProjectCollaboration } from './hooks/useProjectCollaboration'
import { useAuthStore } from './stores/authStore'
import { useProjectStore } from './stores/projectStore'

function App() {
  const userId = useAuthStore((state) => state.userId)
  const currentProject = useProjectStore((state) => state.currentProject)

  // Enable collaboration in multi-user mode only
  const { isConnected } = useProjectCollaboration(
    userId,
    currentProject,
    import.meta.env.VITE_MULTI_USER === 'true'
  )

  return (
    <>
      {isConnected && (
        <div className="fixed top-2 right-2 text-xs text-green-600">
          🟢 Collaboration active
        </div>
      )}
      {/* Rest of app */}
    </>
  )
}
```

---

## Phase 3: Electron Desktop App (Weeks 5-6)

### Goal
Package the React app with embedded FastAPI backend as a desktop application.

### 3.1 Project Structure

```
desktop/
├── electron/
│   ├── main.js                   # Electron main process
│   ├── preload.js                # Preload script
│   └── python-backend.js         # Python backend management
├── package.json                  # Electron dependencies
└── forge.config.js               # Electron Forge configuration
```

### 3.2 Electron Main Process

**File: `desktop/electron/main.js`**

```javascript
const { app, BrowserWindow, Menu } = require('electron')
const { spawn } = require('child_process')
const path = require('path')
const fs = require('fs')
const axios = require('axios')

let pythonProcess = null
let mainWindow = null
const BACKEND_PORT = 18273  // Random high port

// ============================================================================
// Python Backend Management
// ============================================================================

function findPythonExecutable() {
  // Check for bundled Python (production)
  const bundledPython = path.join(process.resourcesPath, 'python', 'python')
  if (fs.existsSync(bundledPython)) {
    return bundledPython
  }

  // Development: Use system Python
  return process.platform === 'win32' ? 'python' : 'python3'
}

function startBackend() {
  const pythonExe = findPythonExecutable()
  const backendScript = path.join(__dirname, '../../backend/app/main.py')

  console.log('Starting Python backend:', pythonExe, backendScript)

  pythonProcess = spawn(pythonExe, [
    backendScript
  ], {
    env: {
      ...process.env,
      DESKTOP_MODE: 'true',
      MULTI_USER: 'false',
      REDIS_ENABLED: 'false',
      PORT: BACKEND_PORT.toString()
    }
  })

  pythonProcess.stdout.on('data', (data) => {
    console.log(`[Backend] ${data}`)
  })

  pythonProcess.stderr.on('data', (data) => {
    console.error(`[Backend Error] ${data}`)
  })

  pythonProcess.on('close', (code) => {
    console.log(`Backend exited with code ${code}`)
  })
}

async function waitForBackend(maxAttempts = 30) {
  for (let i = 0; i < maxAttempts; i++) {
    try {
      await axios.get(`http://localhost:${BACKEND_PORT}/health`)
      console.log('Backend is ready')
      return true
    } catch (error) {
      console.log(`Waiting for backend... (${i + 1}/${maxAttempts})`)
      await new Promise(resolve => setTimeout(resolve, 1000))
    }
  }
  throw new Error('Backend failed to start')
}

// ============================================================================
// Electron Window
// ============================================================================

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    title: 'Web Activity Browser'
  })

  // Load React app
  if (process.env.NODE_ENV === 'development') {
    // Development: Use Vite dev server
    mainWindow.loadURL('http://localhost:5174')
    mainWindow.webContents.openDevTools()
  } else {
    // Production: Load built files
    mainWindow.loadFile(path.join(__dirname, '../../frontend/dist/index.html'))
  }

  // Create application menu
  createMenu()
}

function createMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Switch Project',
          accelerator: 'CmdOrCtrl+P',
          click: () => {
            mainWindow.webContents.send('menu-action', 'switch-project')
          }
        },
        { type: 'separator' },
        {
          label: 'Exit',
          accelerator: 'CmdOrCtrl+Q',
          click: () => app.quit()
        }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Documentation',
          click: async () => {
            const { shell } = require('electron')
            await shell.openExternal('https://github.com/your-repo/docs')
          }
        },
        { type: 'separator' },
        {
          label: 'About',
          click: () => {
            mainWindow.webContents.send('menu-action', 'about')
          }
        }
      ]
    }
  ]

  const menu = Menu.buildFromTemplate(template)
  Menu.setApplicationMenu(menu)
}

// ============================================================================
// App Lifecycle
// ============================================================================

app.whenReady().then(async () => {
  startBackend()

  try {
    await waitForBackend()
    createWindow()
  } catch (error) {
    console.error('Failed to start backend:', error)
    app.quit()
  }
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

app.on('before-quit', () => {
  if (pythonProcess) {
    console.log('Stopping Python backend')
    pythonProcess.kill()
  }
})
```

### 3.3 Package Configuration

**File: `desktop/package.json`**

```json
{
  "name": "web-activity-browser-desktop",
  "version": "1.0.0",
  "description": "Desktop version of Web Activity Browser",
  "main": "electron/main.js",
  "scripts": {
    "start": "NODE_ENV=development electron .",
    "package": "electron-forge package",
    "make": "electron-forge make"
  },
  "dependencies": {
    "axios": "^1.6.0"
  },
  "devDependencies": {
    "@electron-forge/cli": "^7.0.0",
    "@electron-forge/maker-deb": "^7.0.0",
    "@electron-forge/maker-dmg": "^7.0.0",
    "@electron-forge/maker-squirrel": "^7.0.0",
    "@electron-forge/maker-zip": "^7.0.0",
    "electron": "^28.0.0"
  }
}
```

**File: `desktop/forge.config.js`**

```javascript
module.exports = {
  packagerConfig: {
    icon: './assets/icon',
    extraResource: [
      // Bundle Python backend
      '../backend',
      // Bundle frontend build
      '../frontend/dist'
    ]
  },
  makers: [
    {
      name: '@electron-forge/maker-squirrel',
      config: {
        // Windows installer
      }
    },
    {
      name: '@electron-forge/maker-dmg',
      config: {
        // macOS DMG
      }
    },
    {
      name: '@electron-forge/maker-deb',
      config: {
        // Linux DEB
      }
    }
  ]
}
```

---

## Phase 4: Deployment & Docker (Week 7)

### 4.1 Docker Compose with Profile-Based Redis

**File: `docker-compose.yml`**

```yaml
version: '3.8'

services:
  # Redis - only runs in multi-user mode
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    profiles:
      - multi-user
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 5

  # Backend
  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    ports:
      - "8000:8000"
    environment:
      - MULTI_USER=${MULTI_USER:-false}
      - REDIS_ENABLED=${REDIS_ENABLED:-false}
      - REDIS_URL=redis://redis:6379
      - JWT_SECRET=${JWT_SECRET:-dev-secret}
    volumes:
      - brightway_data:/home/brightway/.local/share/Brightway3
    depends_on:
      redis:
        condition: service_healthy
        required: false

  # Frontend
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
      - VITE_MULTI_USER=${MULTI_USER:-false}

volumes:
  brightway_data:
```

### 4.2 Usage

```bash
# Single-user mode (no Redis)
MULTI_USER=false docker-compose up

# Multi-user mode (with Redis)
MULTI_USER=true REDIS_ENABLED=true docker-compose --profile multi-user up
```

---

## Testing Strategy

### Unit Tests
- `ProcessManager` logic
- `SessionManager` Redis operations
- Worker operation handlers
- API endpoint responses

### Integration Tests
- Single-user mode end-to-end
- Multi-user mode with multiple simulated users
- Worker spawn/terminate lifecycle
- Real-time notification delivery

### E2E Tests (Playwright)
- All existing tests should pass in both modes
- Add multi-user collaboration tests
- Add desktop app tests (electron runner)

---

## Migration from Phase 1.5 to Phase 2

### Step 1: Add Configuration
```bash
cd backend
# Add new files
touch app/core/config.py
touch app/core/process_manager.py
touch app/core/session_manager.py
touch app/workers/brightway_worker.py

# Update .env
echo "MULTI_USER=false" >> .env
echo "REDIS_ENABLED=false" >> .env
```

### Step 2: Refactor API Endpoints
- Update `app/api/projects.py` to check `settings.MULTI_USER`
- Add conditional routing in `app/main.py`
- Keep existing `BrightwayService` for single-user mode

### Step 3: Test Both Modes
```bash
# Test single-user mode (current behavior)
MULTI_USER=false python app/main.py

# Test multi-user mode
docker-compose --profile multi-user up
```

### Step 4: Add WebSocket Support
```bash
# Add WebSocket endpoint
touch app/api/websocket.py

# Add frontend hook
cd frontend
touch src/hooks/useProjectCollaboration.ts
```

---

## Summary

**Key Achievements:**
1. ✅ **Process-per-project** architecture (efficient resource usage)
2. ✅ **Optional Redis** via Docker Compose profiles
3. ✅ **Dual-mode API** (single-user and multi-user from same codebase)
4. ✅ **Real-time collaboration** via WebSocket notifications
5. ✅ **Electron packaging** for desktop deployment
6. ✅ **Shared UI** for all deployment modes

**Timeline:**
- **Weeks 1-3:** Multi-user backend foundation
- **Week 4:** WebSocket real-time collaboration
- **Weeks 5-6:** Electron desktop app
- **Week 7:** Docker deployment and testing

**Next Actions:**
1. Implement `app/core/config.py` with mode detection
2. Implement `ProcessManager` with project-based workers
3. Refactor existing API endpoints to support both modes
4. Test single-user mode (ensure no regression)
5. Test multi-user mode with Redis
6. Add WebSocket collaboration
7. Package Electron app
