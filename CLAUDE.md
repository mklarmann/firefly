# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Brightway Firefly is a web-based interface for **Brightway2 Life Cycle Assessment (LCA)** framework. It provides a modern, multi-user alternative to the desktop Activity Browser application.

**Brightway Version**: Uses Brightway2 2.4.7 (stable, production-ready). Not using Brightway 2.5 as it's still in beta with potential breaking changes.

**Key Challenge**: Brightway2 has a fundamental limitation where only one project can be active per Python process (`bw2data.projects.current` is process-global). The architecture solves this by spawning dedicated worker processes for each user session.

## Architecture

### High-Level Design

```
Frontend (React/Vite) ←→ FastAPI Coordinator ←→ Brightway Worker Processes
                                                ├── User A: Project Ecoinvent
                                                ├── User B: Project Test
                                                └── User C: Project Custom
```

### Backend Architecture

**Three-Tier Structure:**

1. **FastAPI Coordinator** (`backend/app/main.py`)
   - HTTP API endpoints
   - JWT authentication
   - Request routing to worker processes

2. **Process Manager** (`backend/app/core/process_manager.py`)
   - Spawns/manages dedicated Python worker processes
   - One process per user+project combination (session key: `user_id:project_name`)
   - IPC via multiprocessing Queues
   - Health checks and auto-restart
   - Idle session cleanup (default: 1 hour timeout)

3. **Brightway Workers** (`backend/app/workers/brightway_worker.py`)
   - Isolated Python processes
   - Each worker has its own `bw2data.projects.current` context
   - Handles all brightway operations for a session

**Why This Architecture?**
- Avoids expensive project switching (2-5 seconds per switch)
- Complete isolation between users
- True concurrent access to different projects
- Worker crashes don't affect other users

### Frontend Architecture

**Stack:**
- React 19 + TypeScript
- Vite 7 for build
- Tauri 2.1 (desktop application framework)
- TanStack Router (type-safe routing)
- TanStack Query (server state caching)
- Zustand (client state management)
- Tailwind CSS 4 (using @tailwindcss/postcss)
- shadcn/ui (accessible UI component library)
- Axios (HTTP client with Tauri HTTP plugin for desktop)

**State Management:**
- **Zustand stores** (`frontend/src/stores/`) for global state (current project, user session)
- **TanStack Query** for server state (activities, databases, projects)
- Local component state for UI-only state

## Development Commands

### Backend

```bash
# Setup (using uv - fast Python package manager)
cd backend
uv sync  # Creates .venv and installs all dependencies from pyproject.toml

# Run development server
# IMPORTANT: Use 'uv run' to automatically use the virtual environment
# Or activate .venv manually with: source .venv/bin/activate
uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Run tests
uv run pytest tests/unit/ -v --cov=app            # Unit tests
uv run pytest tests/integration/ -v               # Integration tests
uv run pytest tests/integration/test_projects.py::test_name  # Single test
uv run pytest -k "process_manager" -v             # Tests matching pattern

# Lint and format
uv run black app/                                 # Format
uv run flake8 app/                                # Lint
uv run mypy app/                                  # Type check

# Dependency management
uv add package-name                               # Add dependency
uv add --dev package-name                         # Add dev dependency
uv remove package-name                            # Remove dependency
uv sync --upgrade                                 # Update all dependencies
```

### Frontend

```bash
# Setup
cd frontend

# IMPORTANT: Use the correct Node.js version
# The project requires Node.js 24.10+ (specified in .nvmrc and package.json engines)
nvm use  # This reads .nvmrc and switches to Node 24.10.0

npm install

# Development
npm run dev                                        # Start dev server (localhost:5173)
npm run tauri:dev                                  # Start Tauri desktop app (with backend sidecar)

# Testing
npm run test:e2e                                   # E2E tests with Playwright
npm run test:e2e:headed                           # With browser UI
npm run test:e2e:ui                               # Interactive UI mode
npx playwright test e2e/app.spec.ts               # Single test file

# Build
npm run build                                      # Production build
npm run preview                                    # Preview production build
npm run tauri:build                                # Build Tauri desktop app

# Lint
npm run lint                                       # ESLint
npm run type-check                                # TypeScript check

# Adding shadcn/ui components
npx shadcn@latest add component-name              # Add a specific component
npx shadcn@latest add button dialog table         # Add multiple components
```

### shadcn/ui Components

**IMPORTANT: Always use shadcn/ui components for UI elements**

This project uses [shadcn/ui](https://ui.shadcn.com/) as the primary component library. shadcn/ui components are:
- Built on Radix UI primitives (accessible, composable)
- Styled with Tailwind CSS
- Fully customizable (source code is in your project)
- Type-safe with TypeScript

**Adding Components:**

1. **ALWAYS use the shadcn CLI to add components:**
   ```bash
   cd frontend
   npx shadcn@latest add component-name
   ```

2. **NEVER fetch components directly from the web or GitHub** - The CLI ensures:
   - Correct file paths (uses `components.json` configuration)
   - Proper dependencies are installed
   - Components match your project's configuration (style, colors, etc.)
   - TypeScript types are correct

3. **Component Installation Examples:**
   ```bash
   # Single component
   npx shadcn@latest add button

   # Multiple components at once
   npx shadcn@latest add dropdown-menu command popover

   # List all available components
   npx shadcn@latest add
   ```

4. **Path Resolution Fix:**
   - The `components.json` file uses relative paths (`src/components`) instead of TypeScript aliases (`@/`)
   - This prevents the CLI from creating a literal `@` directory
   - Your code still uses `@/` imports (e.g., `import { Button } from '@/components/ui/button'`)
   - The CLI just needs actual filesystem paths to know where to write files

5. **Available Components:** See https://ui.shadcn.com/docs/components for the full list
   - Form controls: button, input, select, checkbox, radio, switch, textarea
   - Layout: card, separator, sheet, dialog, drawer
   - Navigation: tabs, accordion, dropdown-menu, breadcrumb
   - Data display: table, badge, avatar, skeleton
   - Feedback: alert, toast (sonner), progress
   - Advanced: command (searchable combobox), calendar, date-picker

6. **Customization:**
   - Components are in `frontend/src/components/ui/`
   - Modify them directly as needed (they're just React components)
   - Use Tailwind CSS classes for styling
   - Extend with additional props or functionality

**When to Use shadcn/ui:**
- ✅ **Always prefer shadcn/ui** for standard UI elements (buttons, forms, dialogs, etc.)
- ✅ Use shadcn/ui as the base, then customize if needed
- ✅ Check https://ui.shadcn.com/docs/components before building custom components
- ❌ Don't build custom components for things shadcn/ui already provides
- ❌ Don't copy component code from the web - use the CLI

### Tauri Desktop Application

The project now includes Tauri 2.1 for cross-platform desktop builds:

```bash
# Run Tauri in development mode (bundles backend as sidecar)
cd frontend
npm run tauri:dev

# Build desktop application for production
npm run tauri:build

# Generate app icon from PNG source
npm run tauri:icon
```

**Key Features:**
- Backend bundled as sidecar process (no separate backend server needed)
- Uses Tauri HTTP plugin for cross-platform HTTP requests
- Configuration in `frontend/src-tauri/tauri.conf.json`
- Backend binary configured in `externalBin: ["brightway_firefly_backend"]`

## Pre-Commit Checklist

**CRITICAL: ALWAYS format code DURING development, not just before commit!**

### Build Validation (For Build Configuration Changes)

**Before committing any changes to build configuration** (Tauri config, build scripts, PyInstaller spec, CI config):

```bash
./validate_build.sh
```

This automated script validates:
- ✅ Required tools and versions
- ✅ Tauri configuration correctness
- ✅ Binary existence and naming
- ✅ PyInstaller spec file safety
- ✅ Build script configuration
- ✅ Dependencies
- ✅ CI configuration

**Exit codes:** `0` = pass, `1` = errors found

See `BUILD_CHECKLIST.md` for comprehensive troubleshooting guide covering:
- Common build errors and solutions
- Platform-specific target triples
- CI/CD best practices
- Configuration file reference

### Backend Pre-Commit Checks

**Run black FREQUENTLY while coding (not just before commit!):**

```bash
cd backend

# 1. ⚠️ MOST IMPORTANT - Format code with black
# Run this after writing/modifying any Python file!
uv run black app/

# 2. Check for lint errors
uv run flake8 app/

# 3. Type check with mypy (optional but recommended)
uv run mypy app/

# 4. Run tests (before final commit)
uv run pytest tests/integration/ -v
```

**Pro tip:** Run `uv run black app/` every time you finish editing a file. This prevents the "100 lint errors at commit time" problem.

### Frontend Pre-Commit Checks

```bash
cd frontend

# 1. Run ESLint (auto-fixes many issues)
npm run lint

# 2. Type check
npm run type-check

# 3. Verify build works
npm run build
```

**Why This Matters:**
- **GitLab CI will fail if formatting is wrong** - The CI pipeline runs black/flake8/eslint automatically
- **Line length = 100 chars** for Python (configured in `.flake8`)
- Catching errors locally saves time and avoids failed CI runs
- Formatting DURING development is easier than fixing 100 errors before commit
- React hooks dependencies must be complete (see Code Standards section)

**Recommended Workflow:**
1. Write code
2. **Run `black app/` or `npm run lint` immediately** (not at the end!)
3. Continue coding
4. Before commit: Run all checks one final time
5. Fix any remaining errors
6. Commit and push

## Code Standards

### Code Formatting (CRITICAL - Read First!)

**ALWAYS format code WHILE writing, not after!** This prevents lint errors from appearing in GitLab CI.

#### Backend Formatting Rules

1. **Line length: 100 characters maximum**
   - Configured in `backend/.flake8` and `backend/pyproject.toml`
   - Black will automatically format to this limit

2. **Format immediately after writing code:**
   ```bash
   cd backend
   uv run black app/  # Run this frequently, not just before commit!
   ```

3. **Common formatting patterns:**
   - Break long strings across multiple lines using f-strings:
     ```python
     # ❌ BAD - Line too long
     logger.info(f"Copied activity from ({source_db}, {source_code}) to ({target_db}, {new_code})")

     # ✅ GOOD - Split across lines
     logger.info(
         f"Copied activity from ({source_db}, {source_code}) "
         f"to ({target_db}, {new_code})"
     )
     ```

   - Break long function calls:
     ```python
     # ❌ BAD
     raise ValueError(f"Exchange from ({input_db}, {input_code}) not found in ({target_db}, {target_code})")

     # ✅ GOOD
     raise ValueError(
         f"Exchange from ({input_db}, {input_code}) "
         f"not found in ({target_db}, {target_code})"
     )
     ```

4. **Other Python linting rules:**
   - No unused imports - remove them immediately
   - Never use bare `except:` - always use `except Exception:` or specific exception types
   - Imports after environment setup need `# noqa: E402` comment

#### Frontend Formatting Rules

1. **ESLint will catch most issues automatically**

2. **React Hooks dependencies (exhaustive-deps):**
   - When using `useCallback` or `useMemo`, include ALL dependencies
   - If a function is used in a hook dependency, wrap it in `useCallback`:
     ```typescript
     // ❌ BAD - Function not memoized
     const myFunction = () => { /* ... */ }
     useMemo(() => { myFunction() }, [myFunction])  // Warning!

     // ✅ GOOD - Function memoized
     const myFunction = useCallback(() => { /* ... */ }, [deps])
     useMemo(() => { myFunction() }, [myFunction])  // No warning
     ```

3. **Exporting constants with components:**
   - It's OK to export utility functions/constants alongside components
   - The ESLint config allows this with `allowConstantExport: true`
   - Example: `export { Button, buttonVariants }` is allowed

### Backend (Python/FastAPI)

**Required Patterns:**

1. **Type hints everywhere:**
```python
async def get_activities(
    database_name: str,
    offset: int = 0,
    limit: int = 100
) -> Dict[str, Any]:
    """Get paginated activities from database."""
```

2. **Wrap brightway operations in try-catch:**
```python
try:
    db = bd.Database(database_name)
    # ... operations
except Exception as e:
    logger.error(f"Failed to access database {database_name}: {e}")
    raise HTTPException(status_code=500, detail=str(e))
```

3. **Use Pydantic models for API I/O:**
```python
class ActivityList(BaseModel):
    activities: List[Activity]
    pagination: PaginationMeta
```

4. **RESTful API conventions:**
   - Plural nouns: `/api/v1/projects`, `/api/v1/activities`
   - Nested routes: `/api/v1/databases/{name}/activities`
   - Standard HTTP methods: GET, POST, PUT, DELETE

### Frontend (React/TypeScript)

**Required Patterns:**

1. **No `any` types - proper TypeScript:**
```typescript
interface ActivityTableProps {
  activities: Activity[]
  onActivitySelect: (activity: Activity) => void
  loading: boolean
}
```

2. **Add `data-testid` to all interactive elements:**
```typescript
<button data-testid="switch-project-button" onClick={...}>
  Switch Project
</button>
```

3. **Testid naming convention: kebab-case, descriptive**
   - `data-testid="projects-table"`
   - `data-testid="activity-detail-exchanges-tab"`
   - `data-testid="database-import-progress-dialog"`

4. **Error boundaries for major component trees**

5. **Zustand for global state, local state for component-specific data**

## Testing Guidelines

### E2E Test Structure (Playwright)

**Locator Priority Order:**
1. `data-testid` attributes (ALWAYS preferred)
2. Semantic roles (`getByRole`)
3. Text content (`getByText`)
4. Labels (`getByLabel`)
5. ❌ NEVER use CSS selectors or XPath

**Example Test:**
```typescript
test('should display projects and allow switching', async ({ page }) => {
  // Wait for load
  await expect(page.getByTestId('projects-list')).toBeVisible({ timeout: 10000 })

  // Get elements by testid
  const projects = page.getByTestId('project-item')
  expect(await projects.count()).toBeGreaterThan(0)

  // Interact via testid
  await projects.first().getByTestId('switch-project-button').click()

  // Verify via testid
  await expect(page.getByTestId('current-project')).toBeVisible()
})
```

## Important Implementation Details

### Brightway Worker Process Lifecycle

1. **Spawning:** `ProcessManager.get_or_create_session(user_id, project_name)`
   - Creates session key: `f"{user_id}:{project_name}"`
   - Spawns Process with dedicated request/response Queues
   - Worker initializes: `bd.projects.set_current(project_name)`

2. **Request/Response:**
   - Coordinator puts request dict on request_queue
   - Worker processes request, puts response dict on response_queue
   - Request ID ensures response matching

3. **Cleanup:**
   - Background task checks sessions every 5 minutes
   - Terminates sessions idle > 1 hour (configurable via `WORKER_IDLE_TIMEOUT`)
   - Health check restarts dead workers every minute

### Session Management (Redis)

**Keys:**
- `session:{user_id}:{project_name}` - Session metadata (project, pid, created, last_access)
- `user:{user_id}:current_session` - User's active session key (expires after 1 hour)

**Operations:**
```python
# Get user's current session
session_key = await redis.get(f"user:{user_id}:current_session")

# Update last access
await redis.hset(f"session:{session_key}", "last_access", str(time.time()))
```

### Error Handling in Workers

Workers must handle brightway exceptions gracefully:
```python
try:
    result = worker.handle_operation(request["operation"], request["params"])
    response = {"id": request_id, "status": "success", "data": result}
except Exception as e:
    response = {"id": request_id, "status": "error", "error": str(e)}
```

## Common Pitfalls

1. **⚠️ FORMATTING: Run `black app/` immediately after writing code** - Don't wait until commit! Line length is 100 chars (see `.flake8` config). Format frequently to avoid "100 lint errors before commit" syndrome.
2. **Don't switch projects in worker processes** - Each worker is locked to one project
3. **Always update `last_access` time** when executing operations
4. **Check process `.is_alive()` before operations**
5. **Frontend: Always provide `data-testid` for interactive elements**
6. **Never use `project.switch()` in single-user mode** - it affects global state
7. **Pagination required for activities** - Databases can have 10,000+ activities
8. **Frontend port**: Development server runs on **5173** by default (may auto-increment if port is busy)
9. **Backend startup**: Always use `uv run uvicorn` or activate venv first with `source .venv/bin/activate`
10. **Node.js version**: Must use Node.js 24.10+ (specified in .nvmrc) - use `nvm use` to switch versions
11. **React Hooks: Use `useCallback` for functions in dependency arrays** - Prevents exhaustive-deps warnings (see Code Standards section)
12. **Tauri desktop builds**: Requires Rust toolchain - see frontend/README.md for Tauri setup

## API Endpoints

### Core Endpoints (Phase 1 - Single User)

```
GET    /health                              # Health check
GET    /api/v1/projects/                    # List projects
POST   /api/v1/projects/{name}/switch       # Switch project
GET    /api/v1/databases/                   # List databases
GET    /api/v1/activities/database/{name}   # List activities (paginated)
       ?offset=0&limit=100&search=electricity
GET    /api/v1/activities/{db}/{code}       # Activity detail
```

### Multi-User Endpoints (✅ Implemented)

```
POST   /api/v1/auth/login                   # JWT login
       Headers: Authorization: Bearer <token>
```

Authentication is available through JWT tokens. The multi-user architecture with process manager and worker processes is fully implemented.

## Development Phases

**Current Status:** Phase 2 Complete - Multi-user architecture with process manager and worker processes fully implemented.

### Phase 0: Setup ✅ COMPLETE
- Backend/frontend structure initialized
- Health check endpoint working
- Test infrastructure in place

### Phase 1: Single-User MVP ✅ COMPLETE
- Core brightway integration (projects, databases, activities)
- Basic UI (tables, search, pagination)
- REST API with 5 endpoints
- 11 backend integration tests

### Phase 1.5: Enhanced UX ✅ COMPLETE
- Project switching functionality
- Fuzzy search with Fuse.js
- Activity detail modal with exchanges
- Client-side pagination (50 items per page)
- 18 Playwright E2E tests
- Comprehensive documentation

### Phase 2: Multi-User ✅ COMPLETE
- Process Manager implementation (`process_manager.py`)
- Worker processes (`brightway_worker.py`)
- JWT authentication (`auth.py`)
- Session management with Redis
- One worker process per user+project combination
- IPC via multiprocessing Queues
- Health checks and auto-restart
- Idle session cleanup

### Phase 3: Advanced Features (Weeks 8-10)
- Activity editing
- Import/export
- LCA calculations
- Performance optimization

### Phase 4: Production (Weeks 11-12)
- Kubernetes deployment
- Monitoring (Prometheus/Grafana)
- Security hardening
- Documentation

## File Structure

```
backend/app/
├── main.py                      # FastAPI app entry point
├── core/
│   ├── config.py               # Settings (Pydantic)
│   └── process_manager.py      # Multi-user process management
├── api/
│   ├── projects.py             # Project endpoints
│   ├── databases.py            # Database endpoints
│   ├── activities.py           # Activity endpoints
│   └── auth.py                 # JWT authentication
├── models/                     # Pydantic models for API
├── services/
│   └── brightway_service.py    # Single-user brightway operations
└── workers/
    └── brightway_worker.py     # Worker process main loop

frontend/src/
├── components/
│   ├── layout/                 # AppLayout, Header, Sidebar
│   ├── tables/                 # Data tables
│   └── ui/                     # shadcn/ui components
├── pages/                      # Route pages
├── stores/                     # Zustand stores
├── services/
│   └── api.ts                  # HTTP client (axios)
├── types/                      # TypeScript interfaces
└── App.tsx

frontend/e2e/
├── app.spec.ts                 # 18 Playwright E2E tests
└── README.md                   # E2E testing guide
```

## Performance Targets

- Response time: < 500ms (p95)
- Page load: < 2s for 100 activities
- Worker memory: < 1GB per process
- Concurrent users: 10+ (Phase 2), 100+ (Phase 4)

## Deployment

**Development (Current):**
```bash
# Option 1: Web Application (separate backend + frontend)
# Terminal 1: Backend
cd backend && uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Terminal 2: Frontend
cd frontend && npm run dev

# Backend: http://localhost:8000
# Frontend: http://localhost:5173
# API Docs: http://localhost:8000/docs

# Option 2: Desktop Application (bundled backend sidecar)
cd frontend && npm run tauri:dev
```

**Docker Compose (Planned):**
- docker-compose.dev.yml not yet implemented
- Will include backend, frontend, and Redis services

**Production (Future):**
- Kubernetes deployment
- Redis Sentinel for HA
- Prometheus metrics
- Auto-scaling based on worker count

## Additional Resources

- **Quick Start Guide**: `QUICKSTART.md` - Step-by-step setup instructions for new developers
- **Build Validation**: `BUILD_CHECKLIST.md` - Comprehensive build troubleshooting guide and pre-commit validation tool
- **Implementation Status**: `IMPLEMENTATION_STATUS.md` - Current project status and completed phases
- **Full Implementation Plan**: `IMPROVED-IMPLEMENTATION-PLAN.md` - Detailed architecture and roadmap
- **Development Rules**: `rules.md` - Coding standards and testing guidelines
- **Multi-user Implementation**: `MULTI_USER_IMPLEMENTATION.md` - Comprehensive multi-user architecture with single BRIGHTWAY2_DIR and SQLite permissions
- **Backend Documentation**: `backend/README.md` - API details and backend setup
- **Frontend Documentation**: `frontend/README.md` - Component structure and state management
- **E2E Testing Guide**: `frontend/e2e/README.md` - Playwright test documentation
- **Brightway2 Documentation**: https://docs.brightway.dev/

## Getting Started

If this is your first time working with this codebase:

1. **Read `QUICKSTART.md`** - Follow the setup guide to get the application running
2. **Test the application** - Verify both backend and frontend work
3. **Run the tests** - Backend integration tests and frontend E2E tests
4. **Read this file** - Understand the architecture and coding standards
5. **Check `IMPLEMENTATION_STATUS.md`** - See what's done and what's next

**Daily Development Workflow:**
```bash
# Web Application (separate backend + frontend)
# Terminal 1: Backend
cd backend && uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Terminal 2: Frontend
cd frontend && npm run dev

# Access at http://localhost:5173
# API docs at http://localhost:8000/docs

# OR: Desktop Application (bundled backend)
cd frontend && npm run tauri:dev
```
