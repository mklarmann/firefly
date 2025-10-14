# Multi-User & Desktop Brightway Architecture (Revised)

## Executive Summary

This architecture supports **three deployment modes** with a shared UI codebase:

1. **Single-User Desktop App** (Electron) - No Redis, single local process
2. **Single-User Web** - Simple FastAPI + single brightway process
3. **Multi-User Web** - FastAPI coordinator + worker processes per project + Redis

**Key Design Principles:**
- **One UI codebase** works for all three modes
- **Process-per-project** (not per-user) for efficient resource sharing
- **Optional Redis** via environment flag (only for multi-user mode)
- **Real-time collaboration** when multiple users work in same project
- **API forwarding** from FastAPI coordinator to worker processes

---

## Problem Statement

### Brightway2's Fundamental Limitation

```python
import bw2data as bd

# This is GLOBAL to the entire Python process
bd.projects.set_current("project_a")
bd.projects.current  # Returns "project_a" for EVERYONE in this process

# Another user switches - affects ALL users!
bd.projects.set_current("project_b")
```

**Consequences:**
- Only one project active per Python process
- Project switching takes 2-5 seconds (database connections)
- No way to isolate different users' work
- Concurrent access to different projects requires separate processes

---

## Architecture Overview

### Deployment Mode Comparison

| Feature | Desktop (Electron) | Single-User Web | Multi-User Web |
|---------|-------------------|-----------------|----------------|
| **UI** | React app (same) | React app (same) | React app (same) |
| **Backend** | FastAPI embedded | FastAPI server | FastAPI coordinator |
| **Workers** | 1 process (current project) | 1 process (current project) | Multiple processes (1 per project) |
| **Redis** | ❌ Not needed | ❌ Not needed | ✅ Required |
| **Auth** | ❌ No auth | ❌ Optional | ✅ JWT required |
| **Real-time** | ❌ Not needed | ❌ Not needed | ✅ WebSocket notifications |
| **Users** | 1 local user | 1 remote user | Many concurrent users |

### High-Level Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                          Frontend (React)                        │
│                     Shared UI for all modes                      │
│              TanStack Router + Query + Zustand                   │
└────────────┬────────────────────────────────┬───────────────────┘
             │                                │
    ┌────────▼────────┐            ┌─────────▼──────────┐
    │ Desktop Mode    │            │   Web Mode         │
    │ (Electron)      │            │   (Browser)        │
    └────────┬────────┘            └─────────┬──────────┘
             │                               │
    ┌────────▼────────┐            ┌─────────▼──────────┐
    │ Embedded FastAPI│            │  FastAPI Server    │
    │ (localhost)     │            │  (remote/local)    │
    └────────┬────────┘            └─────────┬──────────┘
             │                               │
             │                    ┌──────────▼──────────┐
             │                    │  Mode Detection     │
             │                    │  MULTI_USER=false   │
             │                    │  MULTI_USER=true    │
             │                    └──────────┬──────────┘
             │                               │
    ┌────────▼────────┐            ┌─────────▼──────────┐
    │ Single Worker   │            │ Process Manager    │
    │ (Current Proj)  │            │ (Project Pool)     │
    └─────────────────┘            └─────────┬──────────┘
                                             │
                        ┌────────────────────┼────────────────────┐
                        │                    │                    │
                ┌───────▼────────┐  ┌────────▼────────┐  ┌───────▼────────┐
                │ Worker: eco39  │  │ Worker: testproj│  │ Worker: custom │
                │ Users: A, C    │  │ Users: B        │  │ Users: D, E    │
                └────────────────┘  └─────────────────┘  └────────────────┘
```

---

## Detailed Architecture

### Mode 1: Desktop Application (Electron)

**Use Case:** Individual user working locally, no network required.

```
┌─────────────────────────────────────────────────────┐
│              Electron Main Process                  │
│  ┌──────────────────────────────────────────────┐  │
│  │         BrowserWindow (Renderer)             │  │
│  │              React App                       │  │
│  │      http://localhost:PORT                   │  │
│  └──────────────────────────────────────────────┘  │
│                                                     │
│  ┌──────────────────────────────────────────────┐  │
│  │        Embedded FastAPI Server               │  │
│  │     (Python subprocess or IPC)               │  │
│  │                                              │  │
│  │  BrightwayService (direct access)            │  │
│  │  - bd.projects.set_current(project)          │  │
│  │  - Synchronous operations                    │  │
│  └──────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────┘
```

**Key Characteristics:**
- **No Redis** - All state in memory
- **No authentication** - Single local user
- **Direct brightway access** - No process forwarding needed
- **Project switching** - Acceptable (2-5s) since only one user
- **Auto-start backend** - Electron spawns FastAPI on startup
- **Native menus** - File, Edit, View, Help (Electron APIs)

**Implementation:**
```javascript
// electron/main.js
const { app, BrowserWindow } = require('electron')
const { spawn } = require('child_process')
const path = require('path')

let pythonProcess = null
let mainWindow = null

function startBackend() {
  // Spawn embedded Python backend
  pythonProcess = spawn('python', [
    path.join(__dirname, '../backend/app/main.py'),
    '--mode=desktop',
    '--port=18273'  // Random high port
  ])

  pythonProcess.stdout.on('data', (data) => {
    console.log(`Backend: ${data}`)
  })
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  })

  // Load React app pointing to embedded backend
  mainWindow.loadURL('http://localhost:18273')
}

app.whenReady().then(() => {
  startBackend()

  // Wait for backend to be ready
  setTimeout(() => {
    createWindow()
  }, 2000)
})

app.on('before-quit', () => {
  if (pythonProcess) {
    pythonProcess.kill()
  }
})
```

**Backend Configuration:**
```python
# backend/app/main.py
import os
from fastapi import FastAPI
from app.services.brightway_service import BrightwayService

app = FastAPI()

# Desktop mode: Direct brightway access
DESKTOP_MODE = os.getenv("DESKTOP_MODE", "false").lower() == "true"

if DESKTOP_MODE:
    # Single BrightwayService instance
    bw_service = BrightwayService()

    @app.get("/api/v1/projects/")
    async def get_projects():
        return bw_service.get_projects()

    @app.post("/api/v1/projects/{name}/switch")
    async def switch_project(name: str):
        bw_service.switch_project(name)
        return {"status": "success", "project": name}
```

---

### Mode 2: Single-User Web

**Use Case:** Single user accessing web interface, simpler deployment.

Same architecture as Desktop mode, but:
- FastAPI runs as standalone server (not embedded)
- Accessed via browser (not Electron)
- Still no Redis or multi-user features
- Useful for personal deployment or testing

**Configuration:**
```bash
# .env
MULTI_USER=false
REDIS_ENABLED=false
```

---

### Mode 3: Multi-User Web

**Use Case:** Multiple concurrent users, each potentially working in different projects.

#### Key Innovation: Process-Per-Project (Not Per-User)

**Old Approach (per-user+project):**
```
Session Key: "user_a:eco39"  → Worker Process 1 (eco39)
Session Key: "user_b:eco39"  → Worker Process 2 (eco39)  ❌ Duplicate!
Session Key: "user_c:test"   → Worker Process 3 (test)
```

**New Approach (per-project):**
```
Project: "eco39"     → Worker Process 1 (Users: A, B share this)
Project: "test"      → Worker Process 2 (User: C)
Project: "custom"    → Worker Process 3 (Users: D, E share this)
```

**Benefits:**
- ✅ Efficient resource usage (one worker per project, not per user)
- ✅ Multiple users can work in same project simultaneously
- ✅ Automatic real-time collaboration (shared process state)
- ✅ Reduces memory footprint (100 users in 10 projects = 10 processes)

#### Architecture Components

**1. FastAPI Coordinator** (`backend/app/main.py`)

```python
from fastapi import FastAPI, HTTPException, Depends, WebSocket
from app.core.process_manager import ProcessManager
from app.core.session_manager import SessionManager
from app.api.auth import get_current_user
import os

app = FastAPI()

# Multi-user mode configuration
MULTI_USER = os.getenv("MULTI_USER", "false").lower() == "true"
REDIS_ENABLED = os.getenv("REDIS_ENABLED", "false").lower() == "true"

if MULTI_USER:
    if not REDIS_ENABLED:
        raise RuntimeError("Multi-user mode requires Redis (set REDIS_ENABLED=true)")

    process_manager = ProcessManager()
    session_manager = SessionManager()
else:
    # Single-user mode: Direct brightway access
    from app.services.brightway_service import BrightwayService
    bw_service = BrightwayService()

@app.on_event("startup")
async def startup():
    if MULTI_USER:
        await process_manager.start()

@app.on_event("shutdown")
async def shutdown():
    if MULTI_USER:
        await process_manager.stop()

# ============================================================================
# API Endpoints - Same interface for both modes
# ============================================================================

@app.get("/api/v1/projects/")
async def get_projects(user_id: str = Depends(get_current_user_optional)):
    if MULTI_USER:
        # Forward to user's current project worker
        project_name = await session_manager.get_current_project(user_id)
        if not project_name:
            # Use any worker to get projects list
            project_name = await process_manager.get_any_active_project()

        return await process_manager.execute_operation(
            project_name,
            {"type": "get_projects"}
        )
    else:
        # Direct access
        return bw_service.get_projects()

@app.post("/api/v1/projects/{project_name}/switch")
async def switch_project(project_name: str, user_id: str = Depends(get_current_user_optional)):
    if MULTI_USER:
        # Ensure worker exists for this project
        await process_manager.get_or_create_worker(project_name)

        # Update user's current project in Redis
        await session_manager.set_current_project(user_id, project_name)

        return {"status": "success", "project": project_name}
    else:
        # Direct switch
        bw_service.switch_project(project_name)
        return {"status": "success", "project": project_name}

@app.get("/api/v1/databases/")
async def get_databases(user_id: str = Depends(get_current_user_optional)):
    if MULTI_USER:
        project_name = await session_manager.get_current_project(user_id)
        if not project_name:
            raise HTTPException(400, "No active project. Please switch to a project first.")

        return await process_manager.execute_operation(
            project_name,
            {"type": "get_databases"}
        )
    else:
        return bw_service.get_databases()

@app.get("/api/v1/activities/database/{db_name}")
async def get_activities(
    db_name: str,
    offset: int = 0,
    limit: int = 100,
    search: str = None,
    user_id: str = Depends(get_current_user_optional)
):
    if MULTI_USER:
        project_name = await session_manager.get_current_project(user_id)
        if not project_name:
            raise HTTPException(400, "No active project.")

        return await process_manager.execute_operation(
            project_name,
            {
                "type": "get_activities",
                "params": {
                    "database_name": db_name,
                    "offset": offset,
                    "limit": limit,
                    "search_term": search
                }
            }
        )
    else:
        return bw_service.get_activities(db_name, offset, limit, search)

# ============================================================================
# WebSocket for Real-Time Collaboration (Multi-User Only)
# ============================================================================

@app.websocket("/ws/{user_id}")
async def websocket_endpoint(websocket: WebSocket, user_id: str):
    """WebSocket for real-time notifications when other users modify data"""
    if not MULTI_USER:
        await websocket.close(code=1008, reason="WebSocket only available in multi-user mode")
        return

    await websocket.accept()

    try:
        # Get user's current project
        project_name = await session_manager.get_current_project(user_id)
        if not project_name:
            await websocket.send_json({"error": "No active project"})
            return

        # Subscribe to project events
        await process_manager.subscribe_to_project_events(project_name, user_id, websocket)

        # Keep connection alive
        while True:
            data = await websocket.receive_text()
            # Handle incoming messages if needed

    except Exception as e:
        print(f"WebSocket error: {e}")
    finally:
        if project_name:
            await process_manager.unsubscribe_from_project_events(project_name, user_id)
```

**2. Process Manager** (`backend/app/core/process_manager.py`)

```python
import asyncio
import uuid
import time
import logging
from multiprocessing import Process, Queue
from typing import Dict, Optional, Set
import redis
from fastapi import WebSocket

logger = logging.getLogger(__name__)

class ProcessManager:
    """Manages worker processes - one per project (not per user!)"""

    def __init__(self, redis_url: str = "redis://localhost:6379"):
        # Workers indexed by PROJECT NAME (not user+project)
        self.workers: Dict[str, Process] = {}
        self.request_queues: Dict[str, Queue] = {}
        self.response_queues: Dict[str, Queue] = {}

        # Track users connected to each project (for notifications)
        self.project_subscribers: Dict[str, Set[str]] = {}  # project -> set of user_ids
        self.user_websockets: Dict[str, WebSocket] = {}  # user_id -> WebSocket

        self.redis = redis.from_url(redis_url)
        self.cleanup_task = None
        self.health_check_task = None

    async def start(self):
        """Start process manager"""
        self.cleanup_task = asyncio.create_task(self._cleanup_loop())
        self.health_check_task = asyncio.create_task(self._health_check_loop())
        logger.info("Process manager started")

    async def stop(self):
        """Stop all workers"""
        if self.cleanup_task:
            self.cleanup_task.cancel()
        if self.health_check_task:
            self.health_check_task.cancel()

        for project_name in list(self.workers.keys()):
            await self.terminate_worker(project_name)

        logger.info("Process manager stopped")

    async def get_or_create_worker(self, project_name: str) -> str:
        """Get existing worker or create new one for project"""
        if project_name not in self.workers:
            await self._spawn_worker(project_name)

        # Update last access time
        self.redis.hset(f"worker:{project_name}", "last_access", str(time.time()))

        return project_name

    async def execute_operation(self, project_name: str, operation: dict, timeout: int = 30):
        """Forward operation to project worker"""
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

            # If operation modified data, notify other users in this project
            if operation["type"] in ["update_activity", "create_activity", "delete_activity"]:
                await self._notify_project_users(project_name, {
                    "type": "data_changed",
                    "operation": operation["type"],
                    "data": response.get("data")
                })

            return response["data"]

        except Exception as e:
            logger.error(f"Operation failed for project {project_name}: {e}")

            # Restart dead worker
            if not self.workers[project_name].is_alive():
                await self._restart_worker(project_name)
            raise

    async def get_any_active_project(self) -> str:
        """Get any active project (for operations like listing all projects)"""
        if self.workers:
            return list(self.workers.keys())[0]

        # No workers yet, create default one
        default_project = self.redis.get("default_project")
        if not default_project:
            # Get first available project from any worker
            await self._spawn_worker("_temp_")
            return "_temp_"

        return default_project.decode()

    async def subscribe_to_project_events(self, project_name: str, user_id: str, websocket: WebSocket):
        """Subscribe user to real-time events for a project"""
        if project_name not in self.project_subscribers:
            self.project_subscribers[project_name] = set()

        self.project_subscribers[project_name].add(user_id)
        self.user_websockets[user_id] = websocket

        logger.info(f"User {user_id} subscribed to project {project_name}")

    async def unsubscribe_from_project_events(self, project_name: str, user_id: str):
        """Unsubscribe user from project events"""
        if project_name in self.project_subscribers:
            self.project_subscribers[project_name].discard(user_id)

        if user_id in self.user_websockets:
            del self.user_websockets[user_id]

        logger.info(f"User {user_id} unsubscribed from project {project_name}")

    async def _notify_project_users(self, project_name: str, notification: dict):
        """Notify all users working in this project"""
        if project_name not in self.project_subscribers:
            return

        for user_id in self.project_subscribers[project_name]:
            if user_id in self.user_websockets:
                try:
                    await self.user_websockets[user_id].send_json(notification)
                except Exception as e:
                    logger.error(f"Failed to notify user {user_id}: {e}")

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

        # Store worker metadata
        self.redis.hset(f"worker:{project_name}", {
            "pid": process.pid,
            "created": str(time.time()),
            "last_access": str(time.time()),
            "active_users": 0
        })

        logger.info(f"Spawned worker for project {project_name} (PID: {process.pid})")

    async def _cleanup_loop(self):
        """Clean up idle workers"""
        while True:
            try:
                await asyncio.sleep(300)  # Check every 5 minutes
                await self._cleanup_idle_workers()
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Cleanup error: {e}")

    async def _cleanup_idle_workers(self):
        """Terminate workers idle for more than 1 hour with no active users"""
        current_time = time.time()
        idle_threshold = 3600  # 1 hour

        for project_name in list(self.workers.keys()):
            worker_info = self.redis.hgetall(f"worker:{project_name}")
            if not worker_info:
                continue

            last_access = float(worker_info.get(b"last_access", 0))
            active_users = self.project_subscribers.get(project_name, set())

            # Don't terminate if users are connected
            if len(active_users) > 0:
                continue

            if current_time - last_access > idle_threshold:
                logger.info(f"Terminating idle worker: {project_name}")
                await self.terminate_worker(project_name)

    async def _health_check_loop(self):
        """Monitor worker health"""
        while True:
            try:
                await asyncio.sleep(60)  # Check every minute

                for project_name, process in list(self.workers.items()):
                    if not process.is_alive():
                        logger.warning(f"Worker {project_name} died, restarting")
                        await self._restart_worker(project_name)

            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Health check error: {e}")

    async def _restart_worker(self, project_name: str):
        """Restart a dead worker"""
        await self.terminate_worker(project_name)
        await self._spawn_worker(project_name)

    async def terminate_worker(self, project_name: str):
        """Terminate a worker process"""
        if project_name in self.workers:
            process = self.workers[project_name]
            process.terminate()
            process.join(timeout=5)

            if process.is_alive():
                process.kill()
                logger.warning(f"Had to kill worker for project {project_name}")

            # Cleanup
            del self.workers[project_name]
            del self.request_queues[project_name]
            del self.response_queues[project_name]
            self.redis.delete(f"worker:{project_name}")

            logger.info(f"Terminated worker: {project_name}")
```

**3. Session Manager** (`backend/app/core/session_manager.py`)

```python
import redis
import time
from typing import Optional

class SessionManager:
    """Manages user sessions and their current project"""

    def __init__(self, redis_url: str = "redis://localhost:6379"):
        self.redis = redis.from_url(redis_url)

    async def get_current_project(self, user_id: str) -> Optional[str]:
        """Get user's currently active project"""
        project = self.redis.get(f"user:{user_id}:current_project")
        return project.decode() if project else None

    async def set_current_project(self, user_id: str, project_name: str):
        """Set user's current project"""
        self.redis.set(f"user:{user_id}:current_project", project_name)
        self.redis.expire(f"user:{user_id}:current_project", 3600)  # 1 hour

        # Track user in project
        self.redis.sadd(f"project:{project_name}:users", user_id)
        self.redis.expire(f"project:{project_name}:users", 3600)

    async def get_project_users(self, project_name: str) -> list:
        """Get all users currently working in a project"""
        users = self.redis.smembers(f"project:{project_name}:users")
        return [u.decode() for u in users]
```

**4. Brightway Worker** (`backend/app/workers/brightway_worker.py`)

```python
import sys
import time
import traceback
from queue import Empty, Queue
import logging

import bw2data as bd

logger = logging.getLogger(__name__)

def worker_main(project_name: str, request_queue: Queue, response_queue: Queue):
    """Worker process main loop - one worker per project"""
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
                    logger.error(f"Operation error: {e}")
                    traceback.print_exc()

                response_queue.put(response)

            except Empty:
                # Idle timeout - continue
                continue

            except Exception as e:
                logger.error(f"Worker error: {e}")
                break

    except Exception as e:
        logger.error(f"Worker initialization failed: {e}")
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

    def get_projects(self):
        """Get all projects"""
        projects = []
        current = bd.projects.current

        for project in bd.projects:
            projects.append({
                "name": project.name,
                "current": project.name == current
            })

        return projects

    def get_databases(self):
        """Get databases in current project"""
        databases = []

        for db_name in bd.databases:
            db = bd.Database(db_name)
            databases.append({
                "name": db_name,
                "num_activities": len(db)
            })

        return databases

    def get_activities(self, database_name: str, offset: int = 0,
                       limit: int = 100, search_term: str = None):
        """Get activities from database"""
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
                if search_term.lower() not in name:
                    continue

            activities.append({
                "key": activity.key,
                "name": activity.get("name", ""),
                "unit": activity.get("unit", ""),
                "location": activity.get("location", "")
            })
            count += 1

        return {
            "activities": activities,
            "pagination": {
                "offset": offset,
                "limit": limit,
                "total": len(db)
            }
        }

    def get_activity_detail(self, activity_key: tuple):
        """Get activity detail"""
        activity = bd.get_activity(activity_key)

        exchanges = []
        for exc in activity.exchanges():
            exchanges.append({
                "type": exc.get("type", "technosphere"),
                "amount": exc.get("amount", 0),
                "unit": exc.get("unit", ""),
                "input_name": exc.input.get("name", "") if exc.input else ""
            })

        return {
            "key": activity.key,
            "name": activity.get("name", ""),
            "exchanges": exchanges
        }
```

---

## Real-Time Collaboration

### WebSocket Notifications

When User A modifies data in Project "eco39", User B (also in "eco39") receives notification:

```typescript
// Frontend: src/hooks/useProjectCollaboration.ts
import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'

export function useProjectCollaboration(userId: string, projectName: string) {
  const queryClient = useQueryClient()

  useEffect(() => {
    const ws = new WebSocket(`ws://localhost:8000/ws/${userId}`)

    ws.onmessage = (event) => {
      const notification = JSON.parse(event.data)

      if (notification.type === 'data_changed') {
        // Invalidate queries to refetch data
        if (notification.operation === 'update_activity') {
          queryClient.invalidateQueries(['activities'])
        }

        // Show toast notification
        toast.info('Another user modified data. Refreshing...')
      }
    }

    return () => ws.close()
  }, [userId, projectName])
}
```

---

## Configuration & Deployment

### Environment Variables

```bash
# .env (Multi-User Web)
MULTI_USER=true
REDIS_ENABLED=true
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-secret-key

# .env (Single-User Web / Desktop)
MULTI_USER=false
REDIS_ENABLED=false
```

### Docker Compose

```yaml
version: '3.8'

services:
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    # Only start if REDIS_ENABLED=true
    profiles:
      - multi-user

  backend:
    build: ./backend
    ports:
      - "8000:8000"
    depends_on:
      - redis
    environment:
      - MULTI_USER=${MULTI_USER:-false}
      - REDIS_ENABLED=${REDIS_ENABLED:-false}
      - REDIS_URL=redis://redis:6379
    volumes:
      - brightway_data:/home/brightway/.local/share/Brightway3

  frontend:
    build: ./frontend
    ports:
      - "5174:5174"
    depends_on:
      - backend

volumes:
  brightway_data:
```

**Usage:**
```bash
# Single-user mode (no Redis)
docker-compose up backend frontend

# Multi-user mode (with Redis)
COMPOSE_PROFILES=multi-user docker-compose up
```

---

## Performance & Scalability

### Resource Usage Estimates

| Users | Projects | Workers | Memory (est.) |
|-------|----------|---------|---------------|
| 10 | 5 | 5 | ~5 GB |
| 50 | 10 | 10 | ~10 GB |
| 100 | 20 | 20 | ~20 GB |
| 500 | 50 | 50 | ~50 GB |

**Memory per worker:** ~500 MB - 1 GB (depends on project size)

### Optimizations

1. **Lazy worker spawning** - Only create workers when users switch to project
2. **Idle worker cleanup** - Terminate workers with no users after 1 hour
3. **Worker pooling** - Reuse workers for same project across users
4. **Connection pooling** - Reuse database connections in workers
5. **Query caching** - Cache frequent queries (project list, database list)

---

## Migration Path

### Phase 1: Desktop App (Current)
- Single-user architecture
- Direct brightway access
- No Redis

### Phase 2: Add Multi-User Backend
- Implement `ProcessManager` with `MULTI_USER` flag
- Keep single-user mode working
- Add optional Redis

### Phase 3: Add Real-Time Collaboration
- WebSocket notifications
- Shared project state
- Conflict detection

### Phase 4: Electron Packaging
- Bundle React app + FastAPI
- Auto-start backend
- Native installers (Windows, macOS, Linux)

---

## Summary

**Key Achievements:**
1. ✅ **Shared UI** - One React codebase for desktop and web
2. ✅ **Flexible Architecture** - Works in single-user or multi-user mode
3. ✅ **Efficient Resource Usage** - One worker per project (not per user)
4. ✅ **Real-Time Collaboration** - Users in same project see each other's changes
5. ✅ **Optional Redis** - Not required for desktop/single-user deployments
6. ✅ **API Forwarding** - FastAPI routes requests to appropriate workers
7. ✅ **Graceful Degradation** - Features disable cleanly in single-user mode

**Next Steps:**
1. Implement `ProcessManager` with project-based workers
2. Add `SessionManager` for user-project tracking
3. Implement WebSocket notifications
4. Add Electron packaging scripts
5. Test all three deployment modes
