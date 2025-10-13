# Multi-User Brightway Architecture Analysis

## Problem Statement

Brightway2 has a fundamental limitation: **only one project can be active per Python process**. This creates several challenges for a multi-user web application:

1. **Global State**: `bw2data.projects.current` is process-global
2. **Project Switching Cost**: Switching projects involves database connections and can take 2-5 seconds
3. **Concurrent Users**: Multiple users working on different projects would constantly interfere with each other
4. **Session Isolation**: No way to isolate user sessions in a single process

## Current Brightway Limitations

```python
# This affects the entire Python process
import bw2data as bd
bd.projects.set_current("project_a")  # Global change
bd.projects.current  # Returns "project_a" for EVERYONE

# Later, another user switches
bd.projects.set_current("project_b")  # Affects all users!
```

## Solution Options Analysis

### Option 1: Process Per User Session (Recommended)

**Architecture**: Spawn dedicated Python worker processes for each active user session.

#### Advantages
✅ **Complete Isolation**: Each user gets their own brightway environment
✅ **No Context Switching**: No expensive project switches
✅ **Parallel Processing**: True concurrent access to different projects
✅ **Memory Isolation**: Crashes in one session don't affect others
✅ **Scalability**: Can distribute processes across multiple machines

#### Implementation Details

```python
# Main FastAPI app (coordinator)
class ProcessManager:
    def __init__(self):
        self.user_processes: Dict[str, BrightwayProcess] = {}
        self.process_pool = ProcessPoolExecutor(max_workers=20)

    async def get_or_create_process(self, user_id: str, project_name: str):
        session_key = f"{user_id}:{project_name}"

        if session_key not in self.user_processes:
            process = await self.spawn_brightway_process(project_name)
            self.user_processes[session_key] = process

        return self.user_processes[session_key]

# Worker process (brightway operations)
class BrightwayWorker:
    def __init__(self, project_name: str):
        bd.projects.set_current(project_name)
        self.project = project_name

    def get_activities(self, database_name: str, offset: int, limit: int):
        db = bd.Database(database_name)
        # Process-local operations, no interference
        return list(db)[offset:offset+limit]
```

### Option 2: Process Pool with Project Affinity

**Architecture**: Maintain a pool of processes, each dedicated to specific projects.

#### Advantages
✅ **Resource Efficiency**: Reuse processes across users
✅ **Predictable Performance**: No spawn overhead during requests
✅ **Project Caching**: Keep frequently used projects loaded

#### Disadvantages
❌ **Complex Scheduling**: Need to route users to correct processes
❌ **Limited Concurrency**: Multiple users on same project still conflict
❌ **Memory Overhead**: Keep all active projects in memory

### Option 3: Docker Containers Per Session

**Architecture**: Spawn Docker containers for each user session.

#### Advantages
✅ **Complete Isolation**: OS-level isolation
✅ **Resource Limits**: Control memory/CPU per user
✅ **Security**: Strong isolation between users

#### Disadvantages
❌ **High Overhead**: Container startup time (5-10 seconds)
❌ **Resource Usage**: Higher memory footprint
❌ **Complexity**: Container orchestration complexity

### Option 4: Async Queue with Single Process (Not Recommended)

**Architecture**: Queue operations and process sequentially.

#### Disadvantages
❌ **No True Concurrency**: Users wait for each other
❌ **Project Switch Overhead**: Still need to switch between projects
❌ **Poor UX**: Slow response times under load

## Recommended Architecture: Process Per Session

### High-Level Design

```
                    ┌─────────────────┐
                    │   Frontend      │
                    │   (React App)   │
                    └─────────┬───────┘
                              │ HTTP/WebSocket
                              │
                    ┌─────────▼───────┐
                    │   FastAPI       │
                    │   Coordinator   │
                    │                 │
                    │ ProcessManager  │
                    └─────────┬───────┘
                              │ IPC/gRPC
                    ┌─────────▼───────┐
                    │   Process Pool  │
                    └─────────────────┘
                              │
            ┌─────────────────┼─────────────────┐
            │                 │                 │
    ┌───────▼────────┐ ┌─────▼─────┐ ┌────────▼────┐
    │ BW Worker 1    │ │BW Worker 2│ │ BW Worker N │
    │ User: alice    │ │User: bob  │ │ User: ...   │
    │ Project: eco3  │ │Proj: test │ │ Proj: ...   │
    └────────────────┘ └───────────┘ └─────────────┘
```

### Implementation Components

#### 1. Process Manager (Main App)

```python
import asyncio
import json
from typing import Dict, Optional
from multiprocessing import Process, Queue, Manager
from fastapi import FastAPI, WebSocket
import redis

class BrightwayProcessManager:
    def __init__(self):
        self.processes: Dict[str, Process] = {}
        self.request_queues: Dict[str, Queue] = {}
        self.response_queues: Dict[str, Queue] = {}
        self.redis = redis.Redis()  # For session management

    async def get_session_process(self, user_id: str, project_name: str) -> str:
        session_key = f"{user_id}:{project_name}"

        if session_key not in self.processes:
            await self.spawn_worker(session_key, project_name)

        return session_key

    async def spawn_worker(self, session_key: str, project_name: str):
        """Spawn a dedicated brightway worker process"""
        request_queue = Queue()
        response_queue = Queue()

        process = Process(
            target=brightway_worker_main,
            args=(session_key, project_name, request_queue, response_queue)
        )
        process.start()

        self.processes[session_key] = process
        self.request_queues[session_key] = request_queue
        self.response_queues[session_key] = response_queue

        # Store session info in Redis for persistence
        self.redis.hset(f"session:{session_key}", {
            "project": project_name,
            "pid": process.pid,
            "created": time.time()
        })

    async def execute_operation(self, session_key: str, operation: dict):
        """Execute brightway operation in dedicated process"""
        request_id = str(uuid.uuid4())
        request = {
            "id": request_id,
            "operation": operation["type"],
            "params": operation.get("params", {})
        }

        # Send request to worker
        self.request_queues[session_key].put(request)

        # Wait for response (with timeout)
        response = await asyncio.get_event_loop().run_in_executor(
            None,
            lambda: self.response_queues[session_key].get(timeout=30)
        )

        if response["id"] != request_id:
            raise Exception("Response ID mismatch")

        if response["status"] == "error":
            raise Exception(response["error"])

        return response["data"]
```

#### 2. Brightway Worker Process

```python
def brightway_worker_main(session_key: str, project_name: str,
                         request_queue: Queue, response_queue: Queue):
    """Main loop for brightway worker process"""

    # Initialize brightway in this process
    import bw2data as bd
    bd.projects.set_current(project_name)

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
                # Route operation to appropriate method
                result = worker.handle_operation(
                    request["operation"],
                    request["params"]
                )
                response["data"] = result

            except Exception as e:
                response["status"] = "error"
                response["error"] = str(e)

            response_queue.put(response)

        except Empty:  # Queue timeout
            # Process idle, could implement cleanup here
            pass
        except Exception as e:
            # Worker error, should restart process
            break

class BrightwayWorker:
    def __init__(self, project_name: str):
        self.project = project_name

    def handle_operation(self, operation: str, params: dict):
        """Route operations to appropriate handlers"""
        handlers = {
            "get_databases": self.get_databases,
            "get_activities": self.get_activities,
            "get_activity_detail": self.get_activity_detail,
            "search_activities": self.search_activities,
            # ... more operations
        }

        if operation not in handlers:
            raise ValueError(f"Unknown operation: {operation}")

        return handlers[operation](**params)

    def get_databases(self):
        """Get all databases in current project"""
        return [
            {
                "name": db_name,
                "num_activities": len(bd.Database(db_name)),
                "depends": list(bd.Database(db_name).metadata.get("depends", []))
            }
            for db_name in bd.databases
        ]

    def get_activities(self, database_name: str, offset: int = 0, limit: int = 100):
        """Get paginated activities from database"""
        db = bd.Database(database_name)
        activities = list(db)[offset:offset + limit]

        return [
            {
                "key": act.key,
                "name": act.get("name", ""),
                "unit": act.get("unit", ""),
                "location": act.get("location", "")
            }
            for act in activities
        ]

    def get_activity_detail(self, activity_key: tuple):
        """Get detailed activity information with exchanges"""
        activity = bd.get_activity(activity_key)

        exchanges = []
        for exc in activity.exchanges():
            exchanges.append({
                "type": exc.get("type", "technosphere"),
                "amount": exc.get("amount", 0),
                "unit": exc.get("unit", ""),
                "name": exc.input.get("name", "") if exc.input else "",
                "input_key": exc.input.key if exc.input else None
            })

        return {
            "key": activity.key,
            "name": activity.get("name", ""),
            "unit": activity.get("unit", ""),
            "location": activity.get("location", ""),
            "exchanges": exchanges
        }
```

#### 3. FastAPI Integration

```python
from fastapi import FastAPI, HTTPException, Depends
from fastapi.security import HTTPBearer
import jwt

app = FastAPI()
process_manager = BrightwayProcessManager()
security = HTTPBearer()

async def get_current_user(token = Depends(security)):
    """Extract user from JWT token"""
    try:
        payload = jwt.decode(token.credentials, SECRET_KEY, algorithms=["HS256"])
        user_id = payload.get("user_id")
        if not user_id:
            raise HTTPException(401, "Invalid token")
        return user_id
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Invalid token")

@app.post("/api/projects/{project_name}/switch")
async def switch_project(project_name: str, user_id: str = Depends(get_current_user)):
    """Switch user to a different project (creates new process if needed)"""
    try:
        session_key = await process_manager.get_session_process(user_id, project_name)
        return {"status": "success", "session": session_key}
    except Exception as e:
        raise HTTPException(500, f"Failed to switch project: {e}")

@app.get("/api/databases")
async def get_databases(user_id: str = Depends(get_current_user)):
    """Get databases for current user session"""
    # Get user's current session
    current_session = await get_user_session(user_id)
    if not current_session:
        raise HTTPException(400, "No active project session")

    try:
        result = await process_manager.execute_operation(
            current_session,
            {"type": "get_databases"}
        )
        return result
    except Exception as e:
        raise HTTPException(500, f"Failed to get databases: {e}")

@app.get("/api/databases/{db_name}/activities")
async def get_activities(
    db_name: str,
    offset: int = 0,
    limit: int = 100,
    user_id: str = Depends(get_current_user)
):
    current_session = await get_user_session(user_id)

    try:
        result = await process_manager.execute_operation(
            current_session,
            {
                "type": "get_activities",
                "params": {
                    "database_name": db_name,
                    "offset": offset,
                    "limit": limit
                }
            }
        )
        return result
    except Exception as e:
        raise HTTPException(500, f"Failed to get activities: {e}")
```

### Session Management

#### Redis Session Store
```python
async def get_user_session(user_id: str) -> Optional[str]:
    """Get user's current active session"""
    session_key = redis.get(f"user:{user_id}:current_session")
    return session_key.decode() if session_key else None

async def set_user_session(user_id: str, session_key: str):
    """Set user's current active session"""
    redis.set(f"user:{user_id}:current_session", session_key)
    redis.expire(f"user:{user_id}:current_session", 3600)  # 1 hour
```

### Process Lifecycle Management

#### Cleanup and Resource Management
```python
class ProcessManager:
    async def cleanup_idle_processes(self):
        """Clean up processes that have been idle too long"""
        current_time = time.time()

        for session_key, process in list(self.processes.items()):
            session_info = self.redis.hgetall(f"session:{session_key}")
            created_time = float(session_info.get("created", 0))

            # Kill processes idle for more than 1 hour
            if current_time - created_time > 3600:
                await self.terminate_process(session_key)

    async def terminate_process(self, session_key: str):
        """Gracefully terminate a worker process"""
        if session_key in self.processes:
            process = self.processes[session_key]
            process.terminate()
            process.join(timeout=5)

            # Cleanup
            del self.processes[session_key]
            del self.request_queues[session_key]
            del self.response_queues[session_key]
            self.redis.delete(f"session:{session_key}")
```

## Performance Considerations

### Process Startup Optimization
- **Prewarming**: Keep a pool of pre-initialized processes
- **Copy-on-Write**: Fork from parent process with common brightway imports
- **Caching**: Cache frequently accessed data structures

### Memory Management
- **Process Limits**: Limit memory per process (Docker/cgroups)
- **Garbage Collection**: Periodic cleanup of unused data
- **Monitoring**: Track memory usage per session

### Scalability
- **Horizontal Scaling**: Distribute processes across multiple machines
- **Load Balancing**: Route users to least loaded servers
- **Database Pooling**: Share database connections where possible

## Implementation Timeline

### Phase 1: Basic Process Management (Week 1-2)
- Process spawning and basic communication
- Simple operation routing
- Session management with Redis

### Phase 2: Production Features (Week 3-4)
- Error handling and recovery
- Process lifecycle management
- Resource monitoring

### Phase 3: Optimization (Week 5-6)
- Process pooling and prewarming
- Performance monitoring
- Auto-scaling based on load

This architecture provides true multi-user support while maintaining the performance benefits of keeping projects loaded in memory.