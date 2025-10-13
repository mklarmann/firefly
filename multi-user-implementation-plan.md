# Multi-User Brightway Implementation Plan

## Updated Architecture Overview

The multi-user challenge fundamentally changes our backend architecture. Instead of a single FastAPI application managing brightway directly, we need a **process coordinator** that spawns and manages dedicated brightway worker processes for each user session.

```
Frontend (React) ←→ FastAPI Coordinator ←→ Brightway Worker Processes
                                        ├── User A: Project Ecoinvent
                                        ├── User B: Project Test
                                        └── User C: Project Custom
```

## Phase 1: Core Process Management (Weeks 1-3)

### 1.1 Basic Process Architecture

#### Backend Structure Update
```
backend/
├── app/
│   ├── main.py                    # FastAPI coordinator
│   ├── core/
│   │   ├── process_manager.py     # Process lifecycle management
│   │   ├── session_manager.py     # User session tracking
│   │   └── communication.py       # IPC protocols
│   ├── workers/
│   │   ├── brightway_worker.py    # Worker process main
│   │   ├── operations.py          # Brightway operation handlers
│   │   └── protocol.py            # Request/response protocol
│   ├── api/
│   │   ├── auth.py               # JWT authentication
│   │   ├── projects.py           # Project management (updated)
│   │   └── proxy.py              # Operation proxying to workers
│   └── models/
│       ├── session.py            # Session models
│       └── ipc.py               # IPC message models
├── requirements.txt
└── docker-compose.yml            # Redis + backend services
```

### 1.2 Core Components Implementation

#### Process Manager (`app/core/process_manager.py`)
```python
import asyncio
import uuid
from multiprocessing import Process, Queue
from typing import Dict, Optional
import redis
import logging

logger = logging.getLogger(__name__)

class ProcessManager:
    def __init__(self, redis_url: str = "redis://localhost:6379"):
        self.processes: Dict[str, Process] = {}
        self.request_queues: Dict[str, Queue] = {}
        self.response_queues: Dict[str, Queue] = {}
        self.redis = redis.from_url(redis_url)
        self.cleanup_task = None

    async def start(self):
        """Start the process manager"""
        # Start cleanup task
        self.cleanup_task = asyncio.create_task(self._cleanup_loop())
        logger.info("Process manager started")

    async def stop(self):
        """Stop all processes and cleanup"""
        if self.cleanup_task:
            self.cleanup_task.cancel()

        for session_key in list(self.processes.keys()):
            await self.terminate_session(session_key)

        logger.info("Process manager stopped")

    async def get_or_create_session(self, user_id: str, project_name: str) -> str:
        """Get existing session or create new one"""
        session_key = f"{user_id}:{project_name}"

        if session_key not in self.processes:
            await self._spawn_worker(session_key, project_name)

        # Update last accessed time
        self.redis.hset(f"session:{session_key}", "last_access", time.time())

        return session_key

    async def execute_operation(self, session_key: str, operation: dict, timeout: int = 30):
        """Execute operation in worker process"""
        if session_key not in self.processes:
            raise ValueError(f"Session not found: {session_key}")

        request_id = str(uuid.uuid4())
        request = {
            "id": request_id,
            "operation": operation["type"],
            "params": operation.get("params", {})
        }

        try:
            # Send request to worker
            self.request_queues[session_key].put(request, timeout=5)

            # Wait for response
            response = await asyncio.get_event_loop().run_in_executor(
                None,
                lambda: self.response_queues[session_key].get(timeout=timeout)
            )

            if response["id"] != request_id:
                raise Exception("Response ID mismatch")

            if response["status"] == "error":
                raise Exception(response["error"])

            return response["data"]

        except Exception as e:
            logger.error(f"Operation failed for session {session_key}: {e}")
            # If process seems dead, restart it
            if not self.processes[session_key].is_alive():
                await self._restart_session(session_key)
            raise

    async def _spawn_worker(self, session_key: str, project_name: str):
        """Spawn new brightway worker process"""
        from .workers.brightway_worker import worker_main

        request_queue = Queue()
        response_queue = Queue()

        process = Process(
            target=worker_main,
            args=(session_key, project_name, request_queue, response_queue),
            daemon=True
        )
        process.start()

        # Store process references
        self.processes[session_key] = process
        self.request_queues[session_key] = request_queue
        self.response_queues[session_key] = response_queue

        # Store session metadata in Redis
        self.redis.hset(f"session:{session_key}", {
            "project": project_name,
            "pid": process.pid,
            "created": time.time(),
            "last_access": time.time()
        })

        logger.info(f"Spawned worker for session {session_key} (PID: {process.pid})")

    async def _cleanup_loop(self):
        """Cleanup idle sessions periodically"""
        while True:
            try:
                await asyncio.sleep(300)  # Check every 5 minutes
                await self._cleanup_idle_sessions()
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Cleanup error: {e}")

    async def _cleanup_idle_sessions(self):
        """Remove sessions idle for more than 1 hour"""
        current_time = time.time()
        idle_threshold = 3600  # 1 hour

        for session_key in list(self.processes.keys()):
            session_info = self.redis.hgetall(f"session:{session_key}")
            if not session_info:
                continue

            last_access = float(session_info.get(b"last_access", 0))

            if current_time - last_access > idle_threshold:
                logger.info(f"Terminating idle session: {session_key}")
                await self.terminate_session(session_key)

    async def terminate_session(self, session_key: str):
        """Terminate a worker session"""
        if session_key in self.processes:
            process = self.processes[session_key]
            process.terminate()
            process.join(timeout=5)

            if process.is_alive():
                process.kill()
                logger.warning(f"Had to kill process for session {session_key}")

            # Cleanup
            del self.processes[session_key]
            del self.request_queues[session_key]
            del self.response_queues[session_key]
            self.redis.delete(f"session:{session_key}")

            logger.info(f"Terminated session: {session_key}")
```

#### Brightway Worker (`app/workers/brightway_worker.py`)
```python
import sys
import time
import traceback
from queue import Empty, Queue
import logging

# Import brightway after process spawn to avoid conflicts
import bw2data as bd

logger = logging.getLogger(__name__)

def worker_main(session_key: str, project_name: str,
               request_queue: Queue, response_queue: Queue):
    """Main entry point for brightway worker process"""
    try:
        # Initialize brightway in this process
        bd.projects.set_current(project_name)
        logger.info(f"Worker {session_key} initialized with project {project_name}")

        # Create worker instance
        worker = BrightwayWorker(project_name)

        # Process requests
        while True:
            try:
                # Wait for request (5 min timeout)
                request = request_queue.get(timeout=300)
                logger.debug(f"Processing request: {request['operation']}")

                response = {
                    "id": request["id"],
                    "status": "success",
                    "data": None,
                    "error": None
                }

                try:
                    # Execute operation
                    result = worker.handle_operation(
                        request["operation"],
                        request["params"]
                    )
                    response["data"] = result

                except Exception as e:
                    response["status"] = "error"
                    response["error"] = str(e)
                    logger.error(f"Operation error: {e}")
                    traceback.print_exc()

                # Send response
                response_queue.put(response)

            except Empty:
                # Queue timeout - process is idle
                logger.debug(f"Worker {session_key} idle timeout")
                continue

            except Exception as e:
                logger.error(f"Worker {session_key} error: {e}")
                break

    except Exception as e:
        logger.error(f"Worker {session_key} initialization failed: {e}")
        sys.exit(1)

class BrightwayWorker:
    """Handles brightway operations in worker process"""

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
            "get_exchanges": self.get_exchanges,
        }

        if operation not in handlers:
            raise ValueError(f"Unknown operation: {operation}")

        return handlers[operation](**params)

    def get_projects(self):
        """Get all available projects"""
        projects = []
        current = bd.projects.current

        for project in bd.projects:
            projects.append({
                "name": project.name,
                "current": project.name == current,
                "num_databases": len(project.metadata.get("databases", {}))
            })

        return projects

    def get_databases(self):
        """Get databases in current project"""
        databases = []

        for db_name in bd.databases:
            db = bd.Database(db_name)
            databases.append({
                "name": db_name,
                "num_activities": len(db),
                "depends": list(db.metadata.get("depends", [])),
                "backend": db.metadata.get("backend", "SingleFileDatabase")
            })

        return databases

    def get_activities(self, database_name: str, offset: int = 0, limit: int = 100,
                      search_term: str = None):
        """Get paginated activities from database"""
        db = bd.Database(database_name)
        activities_iter = iter(db)

        # Skip to offset
        for _ in range(offset):
            try:
                next(activities_iter)
            except StopIteration:
                break

        # Collect activities
        activities = []
        count = 0

        for activity in activities_iter:
            if count >= limit:
                break

            # Apply search filter
            if search_term:
                name = activity.get("name", "").lower()
                code = activity.get("code", "").lower()
                if search_term.lower() not in name and search_term.lower() not in code:
                    continue

            activities.append({
                "key": activity.key,
                "name": activity.get("name", ""),
                "code": activity.get("code", ""),
                "unit": activity.get("unit", ""),
                "location": activity.get("location", ""),
                "database": activity.key[0]
            })
            count += 1

        # Get total count for pagination
        total = len(db)

        return {
            "activities": activities,
            "pagination": {
                "offset": offset,
                "limit": limit,
                "total": total,
                "has_more": offset + len(activities) < total
            }
        }

    def get_activity_detail(self, activity_key: tuple):
        """Get detailed activity information"""
        activity = bd.get_activity(activity_key)

        # Get exchanges grouped by type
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
                "amount": exc.get("amount", 0),
                "unit": exc.get("unit", ""),
                "input_key": exc.input.key if exc.input else None,
                "input_name": exc.input.get("name", "") if exc.input else "",
                "input_database": exc.input.key[0] if exc.input else "",
                "formula": exc.get("formula", ""),
                "uncertainty": exc.get("uncertainty type", 0)
            }

            exchanges_by_type[exc_type].append(exchange_data)

        return {
            "key": activity.key,
            "name": activity.get("name", ""),
            "code": activity.get("code", ""),
            "unit": activity.get("unit", ""),
            "location": activity.get("location", ""),
            "comment": activity.get("comment", ""),
            "exchanges": exchanges_by_type,
            "metadata": {k: v for k, v in activity.data.items()
                        if k not in ["name", "code", "unit", "location", "comment"]}
        }

    def search_activities(self, query: str, databases: list = None, limit: int = 50):
        """Search activities across databases"""
        if databases is None:
            databases = list(bd.databases.keys())

        results = []
        query_lower = query.lower()

        for db_name in databases:
            if len(results) >= limit:
                break

            db = bd.Database(db_name)
            for activity in db:
                if len(results) >= limit:
                    break

                name = activity.get("name", "").lower()
                code = activity.get("code", "").lower()

                if query_lower in name or query_lower in code:
                    results.append({
                        "key": activity.key,
                        "name": activity.get("name", ""),
                        "code": activity.get("code", ""),
                        "database": db_name,
                        "unit": activity.get("unit", ""),
                        "location": activity.get("location", "")
                    })

        return results
```

### 1.3 Updated FastAPI Coordinator

#### Authentication and Session Management (`app/api/auth.py`)
```python
from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer
import jwt
import time

router = APIRouter()
security = HTTPBearer()

SECRET_KEY = "your-secret-key"  # Use environment variable in production

async def get_current_user(token = Depends(security)) -> str:
    """Extract user ID from JWT token"""
    try:
        payload = jwt.decode(token.credentials, SECRET_KEY, algorithms=["HS256"])
        user_id = payload.get("user_id")
        if not user_id:
            raise HTTPException(401, "Invalid token")
        return user_id
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Invalid token")

@router.post("/auth/login")
async def login(credentials: dict):
    """Simple login endpoint - replace with real auth"""
    user_id = credentials.get("user_id")
    if not user_id:
        raise HTTPException(400, "user_id required")

    token = jwt.encode({
        "user_id": user_id,
        "exp": int(time.time()) + 3600  # 1 hour
    }, SECRET_KEY, algorithm="HS256")

    return {"access_token": token, "token_type": "bearer"}
```

#### Updated Project API (`app/api/projects.py`)
```python
from fastapi import APIRouter, HTTPException, Depends
from ..core.process_manager import ProcessManager
from .auth import get_current_user
import redis

router = APIRouter()

# Global process manager instance
process_manager: ProcessManager = None
redis_client = redis.Redis()

@router.post("/projects/{project_name}/switch")
async def switch_project(project_name: str, user_id: str = Depends(get_current_user)):
    """Switch user to a different project"""
    try:
        # Create or get session for this user-project combination
        session_key = await process_manager.get_or_create_session(user_id, project_name)

        # Store user's current session
        redis_client.set(f"user:{user_id}:current_session", session_key)
        redis_client.expire(f"user:{user_id}:current_session", 3600)

        return {
            "status": "success",
            "project": project_name,
            "session": session_key
        }

    except Exception as e:
        raise HTTPException(500, f"Failed to switch project: {e}")

@router.get("/projects")
async def get_projects(user_id: str = Depends(get_current_user)):
    """Get all available projects"""
    # Use any session or create temporary one to get projects list
    temp_session = await process_manager.get_or_create_session(user_id, "default")

    try:
        result = await process_manager.execute_operation(
            temp_session,
            {"type": "get_projects"}
        )
        return result
    except Exception as e:
        raise HTTPException(500, f"Failed to get projects: {e}")

async def get_user_session(user_id: str) -> str:
    """Get user's current active session"""
    session_key = redis_client.get(f"user:{user_id}:current_session")
    if not session_key:
        raise HTTPException(400, "No active project session. Please switch to a project first.")
    return session_key.decode()
```

### 1.4 Testing the Multi-Process Architecture

#### Integration Tests (`tests/test_process_manager.py`)
```python
import pytest
import asyncio
from app.core.process_manager import ProcessManager

@pytest.mark.asyncio
async def test_process_creation():
    """Test process creation and basic operation"""
    manager = ProcessManager()
    await manager.start()

    try:
        # Create session
        session_key = await manager.get_or_create_session("test_user", "test_project")
        assert session_key == "test_user:test_project"

        # Test operation
        result = await manager.execute_operation(
            session_key,
            {"type": "get_databases"}
        )
        assert isinstance(result, list)

    finally:
        await manager.stop()

@pytest.mark.asyncio
async def test_multiple_users():
    """Test multiple users with different projects"""
    manager = ProcessManager()
    await manager.start()

    try:
        # Create sessions for different users
        session1 = await manager.get_or_create_session("user1", "project1")
        session2 = await manager.get_or_create_session("user2", "project2")

        # Both operations should work concurrently
        results = await asyncio.gather(
            manager.execute_operation(session1, {"type": "get_databases"}),
            manager.execute_operation(session2, {"type": "get_databases"})
        )

        assert len(results) == 2
        assert isinstance(results[0], list)
        assert isinstance(results[1], list)

    finally:
        await manager.stop()
```

## Phase 2: Production Features (Weeks 4-5)

### 2.1 Error Handling and Recovery

#### Process Health Monitoring
```python
class ProcessManager:
    async def health_check_loop(self):
        """Monitor process health and restart if needed"""
        while True:
            await asyncio.sleep(60)  # Check every minute

            for session_key, process in list(self.processes.items()):
                if not process.is_alive():
                    logger.warning(f"Process {session_key} died, restarting")
                    await self._restart_session(session_key)

    async def _restart_session(self, session_key: str):
        """Restart a dead worker process"""
        # Get session info from Redis
        session_info = self.redis.hgetall(f"session:{session_key}")
        if not session_info:
            return

        project_name = session_info[b"project"].decode()

        # Clean up old process
        await self.terminate_session(session_key)

        # Spawn new process
        await self._spawn_worker(session_key, project_name)
```

### 2.2 WebSocket Support for Long Operations

```python
from fastapi import WebSocket
import json

@router.websocket("/ws/{user_id}")
async def websocket_endpoint(websocket: WebSocket, user_id: str):
    """WebSocket endpoint for real-time communication"""
    await websocket.accept()

    try:
        while True:
            # Receive operation request
            data = await websocket.receive_text()
            request = json.loads(data)

            # Get user session
            session_key = redis_client.get(f"user:{user_id}:current_session")
            if not session_key:
                await websocket.send_json({
                    "error": "No active session"
                })
                continue

            # Execute operation
            try:
                result = await process_manager.execute_operation(
                    session_key.decode(),
                    request,
                    timeout=300  # 5 minutes for long operations
                )

                await websocket.send_json({
                    "id": request.get("id"),
                    "result": result
                })

            except Exception as e:
                await websocket.send_json({
                    "id": request.get("id"),
                    "error": str(e)
                })

    except Exception as e:
        logger.error(f"WebSocket error: {e}")
```

## Phase 3: Frontend Integration (Week 6)

### 3.1 Updated Frontend API Service

```typescript
// src/services/api.ts
class ApiService {
  private baseUrl = 'http://localhost:8000/api'
  private wsUrl = 'ws://localhost:8000/ws'
  private token: string | null = null
  private websocket: WebSocket | null = null

  setToken(token: string) {
    this.token = token
  }

  async switchProject(projectName: string): Promise<void> {
    const response = await fetch(`${this.baseUrl}/projects/${projectName}/switch`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.token}`,
        'Content-Type': 'application/json'
      }
    })

    if (!response.ok) {
      throw new Error(`Failed to switch project: ${response.statusText}`)
    }

    return response.json()
  }

  async getDatabases(): Promise<Database[]> {
    const response = await fetch(`${this.baseUrl}/databases`, {
      headers: {
        'Authorization': `Bearer ${this.token}`
      }
    })

    if (!response.ok) {
      throw new Error(`Failed to get databases: ${response.statusText}`)
    }

    return response.json()
  }

  connectWebSocket(userId: string, onMessage: (data: any) => void) {
    this.websocket = new WebSocket(`${this.wsUrl}/${userId}`)

    this.websocket.onmessage = (event) => {
      const data = JSON.parse(event.data)
      onMessage(data)
    }

    this.websocket.onerror = (error) => {
      console.error('WebSocket error:', error)
    }
  }

  sendWebSocketMessage(message: any) {
    if (this.websocket?.readyState === WebSocket.OPEN) {
      this.websocket.send(JSON.stringify(message))
    }
  }
}
```

### 3.2 Updated State Management

```typescript
// src/store/sessionStore.ts
import { create } from 'zustand'

interface SessionState {
  currentProject: string | null
  sessionActive: boolean
  switchProject: (projectName: string) => Promise<void>
  isLoading: boolean
  error: string | null
}

export const useSessionStore = create<SessionState>((set, get) => ({
  currentProject: null,
  sessionActive: false,
  isLoading: false,
  error: null,

  switchProject: async (projectName: string) => {
    set({ isLoading: true, error: null })

    try {
      await apiService.switchProject(projectName)
      set({
        currentProject: projectName,
        sessionActive: true,
        isLoading: false
      })
    } catch (error) {
      set({
        error: error.message,
        isLoading: false
      })
    }
  }
}))
```

## Deployment Considerations

### Docker Compose Setup
```yaml
version: '3.8'
services:
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"

  backend:
    build: ./backend
    ports:
      - "8000:8000"
    depends_on:
      - redis
    environment:
      - REDIS_URL=redis://redis:6379
    volumes:
      - brightway_data:/home/brightway/.local/share/Brightway3

volumes:
  brightway_data:
```

This architecture solves the multi-user problem by giving each user their own brightway process, eliminating context switching overhead and enabling true concurrent access to different projects.