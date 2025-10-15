# Web Activity Browser - Comprehensive Implementation Plan v2.0

## Executive Summary

This plan provides a **pragmatic, incremental approach** to building a web-based Activity Browser for Brightway LCA. We start with a **functional single-user MVP** that can be deployed and used immediately, then progressively enhance it to support multiple users, advanced features, and production-scale deployment.

**Timeline**: 12 weeks to production-ready multi-user system
**Approach**: Build → Test → Deploy → Iterate

---

## Phase 0: Project Setup & Foundation (Week 1)

### Goals
- Get a working development environment
- Make first deployment to local Docker
- Establish development workflow

### Backend Setup

#### 1. Initialize Backend Project
```bash
mkdir -p backend/app/{api,core,models,services,workers}
cd backend

# Create Python virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install fastapi==0.109.0 \
            uvicorn[standard]==0.27.0 \
            pydantic==2.6.0 \
            python-multipart==0.0.9 \
            python-jose[cryptography]==3.3.0 \
            redis==5.0.1 \
            brightway2==2.4.7 \
            bw2data \
            bw2io \
            bw2calc

# Save requirements
pip freeze > requirements.txt
```

#### 2. Create Basic FastAPI Application
**File: `backend/app/main.py`**
```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="Web Activity Browser API",
    version="0.1.0",
    description="REST API for Brightway LCA Activity Browser"
)

# CORS configuration for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
async def health_check():
    return {"status": "healthy", "version": "0.1.0"}

@app.get("/")
async def root():
    return {"message": "Web Activity Browser API"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
```

#### 3. Create Configuration Management
**File: `backend/app/core/config.py`**
```python
from pydantic_settings import BaseSettings
from functools import lru_cache
import os

class Settings(BaseSettings):
    # API Settings
    API_V1_STR: str = "/api/v1"
    PROJECT_NAME: str = "Web Activity Browser"

    # CORS
    BACKEND_CORS_ORIGINS: list = ["http://localhost:5173", "http://localhost:3000"]

    # Brightway Settings
    BRIGHTWAY2_DIR: str = os.path.expanduser("~/.local/share/Brightway3")

    # Redis (for multi-user support later)
    REDIS_URL: str = "redis://localhost:6379"

    # Auth (JWT)
    SECRET_KEY: str = "CHANGE_THIS_IN_PRODUCTION_USE_OPENSSL_RAND"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # Process Management
    MAX_WORKER_PROCESSES: int = 10
    WORKER_IDLE_TIMEOUT: int = 3600  # 1 hour

    class Config:
        case_sensitive = True
        env_file = ".env"

@lru_cache()
def get_settings() -> Settings:
    return Settings()
```

### Frontend Setup

#### 1. Initialize React + Vite Project
```bash
# Create React app with TypeScript
npm create vite@latest frontend -- --template react-ts
cd frontend
npm install

# Install core dependencies
npm install @tanstack/react-router \
            @tanstack/react-query \
            axios \
            zustand \
            @radix-ui/react-*

# Install Tailwind CSS
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p

# Install shadcn/ui
npx shadcn-ui@latest init
npx shadcn-ui@latest add button card table input select badge \
                                separator dialog sheet tabs \
                                dropdown-menu toast alert

# Install development tools
npm install -D @playwright/test
npx playwright install

# Install utility libraries
npm install lucide-react clsx tailwind-merge date-fns
```

#### 2. Configure TypeScript
**File: `frontend/tsconfig.json`** (update paths)
```json
{
  "compilerOptions": {
    "target": "ES2020",
    "useDefineForClassFields": true,
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"]
    }
  },
  "include": ["src"],
  "references": [{ "path": "./tsconfig.node.json" }]
}
```

#### 3. Setup Development Environment
**File: `docker-compose.dev.yml`**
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
      interval: 10s
      timeout: 5s
      retries: 5

  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile.dev
    ports:
      - "8000:8000"
    volumes:
      - ./backend:/app
      - brightway_data:/home/brightway/.local/share/Brightway3
    environment:
      - REDIS_URL=redis://redis:6379
      - BRIGHTWAY2_DIR=/home/brightway/.local/share/Brightway3
    depends_on:
      redis:
        condition: service_healthy
    command: uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile.dev
    ports:
      - "5173:5173"
    volumes:
      - ./frontend:/app
      - /app/node_modules
    environment:
      - VITE_API_URL=http://localhost:8000
    command: npm run dev -- --host

volumes:
  redis_data:
  brightway_data:
```

### Week 1 Deliverables
- [ ] Backend responds to health check at `http://localhost:8000/health`
- [ ] Frontend displays "Hello World" at `http://localhost:5173`
- [ ] Docker Compose brings up all services
- [ ] Git repository with proper `.gitignore`
- [ ] Development workflow documented in README.md

---

## Phase 1: Single-User MVP (Weeks 2-4)

### Goal
Create a **functional, single-user** activity browser that can:
- Browse brightway projects
- View databases and activities
- Display activity details and exchanges
- Basic search functionality

**Why Single-User First?**
- Get feedback faster
- Validate brightway integration
- Establish UI/UX patterns
- Avoid premature complexity

### Week 2: Core Brightway Integration

#### Backend: Brightway Service Layer

**File: `backend/app/services/brightway_service.py`**
```python
import bw2data as bd
from typing import List, Dict, Optional, Tuple
import logging

logger = logging.getLogger(__name__)

class BrightwayService:
    """Core service for brightway operations in single-user mode."""

    def __init__(self):
        self._current_project: Optional[str] = None

    def initialize(self):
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
```

#### Backend: API Endpoints

**File: `backend/app/api/projects.py`**
```python
from fastapi import APIRouter, HTTPException
from typing import List
from ..models.project import Project, ProjectSwitch
from ..services.brightway_service import brightway_service

router = APIRouter(prefix="/api/v1/projects", tags=["projects"])

@router.get("/", response_model=List[Project])
async def list_projects():
    """List all brightway projects."""
    try:
        projects = brightway_service.get_projects()
        return projects
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get projects: {str(e)}")

@router.post("/{project_name}/switch", response_model=ProjectSwitch)
async def switch_project(project_name: str):
    """Switch to a different project."""
    try:
        result = brightway_service.switch_project(project_name)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to switch project: {str(e)}")
```

**File: `backend/app/api/databases.py`**
```python
from fastapi import APIRouter, HTTPException
from typing import List
from ..models.database import Database
from ..services.brightway_service import brightway_service

router = APIRouter(prefix="/api/v1/databases", tags=["databases"])

@router.get("/", response_model=List[Database])
async def list_databases():
    """List databases in current project."""
    try:
        databases = brightway_service.get_databases()
        return databases
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get databases: {str(e)}")
```

**File: `backend/app/api/activities.py`**
```python
from fastapi import APIRouter, HTTPException, Query
from typing import Optional
from ..models.activity import ActivityList, ActivityDetail
from ..services.brightway_service import brightway_service

router = APIRouter(prefix="/api/v1/activities", tags=["activities"])

@router.get("/database/{database_name}", response_model=ActivityList)
async def list_activities(
    database_name: str,
    offset: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    search: Optional[str] = Query(None)
):
    """List activities in database with pagination and search."""
    try:
        result = brightway_service.get_activities(
            database_name, offset, limit, search
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get activities: {str(e)}")

@router.get("/{database}/{code}", response_model=ActivityDetail)
async def get_activity(database: str, code: str):
    """Get detailed activity information."""
    try:
        activity = brightway_service.get_activity_detail(database, code)
        return activity
    except Exception as e:
        raise HTTPException(status_code=404, detail=f"Activity not found: {str(e)}")
```

#### Frontend: API Client & Types

**File: `frontend/src/types/api.ts`**
```typescript
export interface Project {
  name: string
  current: boolean
  num_databases: number
  databases: string[]
}

export interface Database {
  name: string
  num_activities: number
  depends: string[]
  backend: string
}

export interface Activity {
  key: [string, string]  // [database, code]
  name: string
  code: string
  unit: string
  location: string
  database: string
}

export interface Exchange {
  amount: number
  unit: string
  input_key: [string, string] | null
  input_name: string
  input_database: string
  input_location: string
  formula: string
  uncertainty_type: number
}

export interface ActivityDetail extends Activity {
  comment: string
  exchanges: {
    production: Exchange[]
    technosphere: Exchange[]
    biosphere: Exchange[]
  }
  metadata: Record<string, string>
}

export interface ActivityList {
  activities: Activity[]
  pagination: {
    offset: number
    limit: number
    total: number
    has_more: boolean
  }
}

export interface ApiError {
  detail: string
}
```

**File: `frontend/src/services/api.ts`**
```typescript
import axios, { AxiosError } from 'axios'
import type { Project, Database, ActivityList, ActivityDetail } from '@/types/api'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const apiClient = axios.create({
  baseURL: `${API_BASE_URL}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Error handling interceptor
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    console.error('API Error:', error.response?.data || error.message)
    return Promise.reject(error)
  }
)

export const api = {
  // Projects
  async getProjects(): Promise<Project[]> {
    const response = await apiClient.get<Project[]>('/projects/')
    return response.data
  },

  async switchProject(projectName: string): Promise<void> {
    await apiClient.post(`/projects/${projectName}/switch`)
  },

  // Databases
  async getDatabases(): Promise<Database[]> {
    const response = await apiClient.get<Database[]>('/databases/')
    return response.data
  },

  // Activities
  async getActivities(
    databaseName: string,
    offset: number = 0,
    limit: number = 100,
    search?: string
  ): Promise<ActivityList> {
    const params = new URLSearchParams()
    params.append('offset', offset.toString())
    params.append('limit', limit.toString())
    if (search) params.append('search', search)

    const response = await apiClient.get<ActivityList>(
      `/activities/database/${databaseName}?${params}`
    )
    return response.data
  },

  async getActivity(database: string, code: string): Promise<ActivityDetail> {
    const response = await apiClient.get<ActivityDetail>(
      `/activities/${database}/${code}`
    )
    return response.data
  },
}
```

### Week 3: Frontend UI Components

#### State Management with Zustand

**File: `frontend/src/stores/appStore.ts`**
```typescript
import { create } from 'zustand'
import { api } from '@/services/api'
import type { Project, Database } from '@/types/api'

interface AppState {
  // State
  projects: Project[]
  currentProject: Project | null
  databases: Database[]
  isLoading: boolean
  error: string | null

  // Actions
  fetchProjects: () => Promise<void>
  switchProject: (projectName: string) => Promise<void>
  fetchDatabases: () => Promise<void>
}

export const useAppStore = create<AppState>((set, get) => ({
  projects: [],
  currentProject: null,
  databases: [],
  isLoading: false,
  error: null,

  fetchProjects: async () => {
    set({ isLoading: true, error: null })
    try {
      const projects = await api.getProjects()
      const current = projects.find(p => p.current) || null
      set({ projects, currentProject: current, isLoading: false })

      // Auto-fetch databases for current project
      if (current) {
        get().fetchDatabases()
      }
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to fetch projects',
        isLoading: false
      })
    }
  },

  switchProject: async (projectName: string) => {
    set({ isLoading: true, error: null })
    try {
      await api.switchProject(projectName)
      await get().fetchProjects()
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to switch project',
        isLoading: false
      })
    }
  },

  fetchDatabases: async () => {
    set({ isLoading: true, error: null })
    try {
      const databases = await api.getDatabases()
      set({ databases, isLoading: false })
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to fetch databases',
        isLoading: false
      })
    }
  },
}))
```

#### Core UI Components

**File: `frontend/src/components/layout/AppLayout.tsx`**
```typescript
import { useEffect } from 'react'
import { Outlet } from '@tanstack/react-router'
import { useAppStore } from '@/stores/appStore'
import { Sidebar } from './Sidebar'
import { Header } from './Header'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { AlertCircle } from 'lucide-react'

export function AppLayout() {
  const { fetchProjects, error } = useAppStore()

  useEffect(() => {
    fetchProjects()
  }, [fetchProjects])

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      <div className="flex-1 flex flex-col">
        <Header />
        <main className="flex-1 overflow-auto p-6">
          {error && (
            <Alert variant="destructive" className="mb-4" data-testid="error-alert">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
```

### Week 4: Data Display & Testing

#### Activity Table Component

**File: `frontend/src/components/tables/ActivitiesTable.tsx`**
```typescript
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/services/api'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Loader2, Search } from 'lucide-react'
import type { Activity } from '@/types/api'

interface ActivitiesTableProps {
  databaseName: string
  onActivitySelect?: (activity: Activity) => void
}

export function ActivitiesTable({ databaseName, onActivitySelect }: ActivitiesTableProps) {
  const [search, setSearch] = useState('')
  const [offset, setOffset] = useState(0)
  const limit = 100

  const { data, isLoading, error } = useQuery({
    queryKey: ['activities', databaseName, offset, search],
    queryFn: () => api.getActivities(databaseName, offset, limit, search || undefined),
    keepPreviousData: true,
  })

  if (error) {
    return (
      <div data-testid="activities-error" className="text-red-600">
        Error loading activities: {error instanceof Error ? error.message : 'Unknown error'}
      </div>
    )
  }

  return (
    <div className="space-y-4" data-testid="activities-table">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-gray-500" />
          <Input
            data-testid="activities-search-input"
            placeholder="Search activities..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setOffset(0)
            }}
            className="pl-8"
          />
        </div>
      </div>

      {isLoading && (
        <div data-testid="activities-loading" className="flex justify-center p-8">
          <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
        </div>
      )}

      {data && (
        <>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Unit</TableHead>
                  <TableHead className="w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.activities.map((activity) => (
                  <TableRow key={`${activity.key[0]}-${activity.key[1]}`} data-testid="activity-row">
                    <TableCell data-testid="activity-name" className="font-medium">
                      {activity.name}
                    </TableCell>
                    <TableCell className="text-sm text-gray-600">
                      {activity.code}
                    </TableCell>
                    <TableCell>{activity.location}</TableCell>
                    <TableCell>{activity.unit}</TableCell>
                    <TableCell>
                      <Button
                        data-testid="view-activity-button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onActivitySelect?.(activity)}
                      >
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="flex items-center justify-between" data-testid="pagination-controls">
            <div className="text-sm text-gray-600">
              Showing {offset + 1} to {Math.min(offset + limit, data.pagination.total)} of{' '}
              {data.pagination.total} activities
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setOffset(Math.max(0, offset - limit))}
                disabled={offset === 0}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                onClick={() => setOffset(offset + limit)}
                disabled={!data.pagination.has_more}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
```

#### Playwright E2E Tests

**File: `frontend/tests/e2e/basic-flow.spec.ts`**
```typescript
import { test, expect } from '@playwright/test'

test.describe('Basic User Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
  })

  test('should display projects and allow switching', async ({ page }) => {
    // Wait for projects to load
    await expect(page.getByTestId('projects-list')).toBeVisible({ timeout: 10000 })

    // Get project names
    const projects = page.getByTestId('project-item')
    const count = await projects.count()
    expect(count).toBeGreaterThan(0)

    // Switch to first project
    const firstProject = projects.first()
    await firstProject.getByTestId('switch-project-button').click()

    // Verify success notification or current project indicator
    await expect(page.getByTestId('current-project')).toBeVisible()
  })

  test('should display databases for current project', async ({ page }) => {
    await page.goto('/databases')

    // Wait for databases to load
    await expect(page.getByTestId('databases-table')).toBeVisible({ timeout: 10000 })

    // Verify database information is displayed
    const databases = page.getByTestId('database-row')
    const count = await databases.count()
    expect(count).toBeGreaterThan(0)
  })

  test('should search and display activities', async ({ page }) => {
    // Navigate to a database's activities
    await page.goto('/databases')
    const firstDatabase = page.getByTestId('database-row').first()
    await firstDatabase.getByTestId('view-activities-button').click()

    // Wait for activities table
    await expect(page.getByTestId('activities-table')).toBeVisible({ timeout: 10000 })

    // Test search
    await page.getByTestId('activities-search-input').fill('electricity')

    // Wait for search results
    await page.waitForTimeout(500)

    // Verify results contain search term
    const activities = page.getByTestId('activity-row')
    const count = await activities.count()
    if (count > 0) {
      const firstActivityName = await activities.first().getByTestId('activity-name').textContent()
      expect(firstActivityName?.toLowerCase()).toContain('electricity')
    }
  })

  test('should display activity details', async ({ page }) => {
    // Navigate to activities
    await page.goto('/databases')
    const firstDatabase = page.getByTestId('database-row').first()
    await firstDatabase.getByTestId('view-activities-button').click()

    await expect(page.getByTestId('activities-table')).toBeVisible({ timeout: 10000 })

    // Click on first activity
    const firstActivity = page.getByTestId('activity-row').first()
    await firstActivity.getByTestId('view-activity-button').click()

    // Verify activity detail panel
    await expect(page.getByTestId('activity-detail-panel')).toBeVisible()
    await expect(page.getByTestId('activity-name')).toBeVisible()

    // Verify exchanges tabs
    await expect(page.getByRole('tab', { name: /production/i })).toBeVisible()
    await expect(page.getByRole('tab', { name: /technosphere/i })).toBeVisible()
    await expect(page.getByRole('tab', { name: /biosphere/i })).toBeVisible()
  })
})
```

### Phase 1 Success Criteria
- [ ] Backend API responds to all endpoints correctly
- [ ] Frontend displays projects, databases, and activities
- [ ] Search functionality works
- [ ] Pagination works for large activity lists
- [ ] All E2E tests pass
- [ ] Application runs in Docker Compose
- [ ] Load time < 2 seconds for 100 activities

---

## Phase 2: Multi-User Architecture (Weeks 5-7)

### Goal
Transform single-user MVP into production-ready multi-user system without breaking existing functionality.

### Week 5: Process Management Foundation

#### Implement Process Manager

**File: `backend/app/core/process_manager.py`**
```python
import asyncio
import logging
import time
import uuid
from multiprocessing import Process, Queue, Manager
from typing import Dict, Optional
import redis.asyncio as redis

logger = logging.getLogger(__name__)

class ProcessManager:
    """Manages dedicated brightway worker processes for multi-user support."""

    def __init__(self, redis_url: str = "redis://localhost:6379"):
        self.processes: Dict[str, Process] = {}
        self.request_queues: Dict[str, Queue] = {}
        self.response_queues: Dict[str, Queue] = {}
        self.redis = None
        self.redis_url = redis_url
        self.cleanup_task = None
        self.health_check_task = None

    async def start(self):
        """Start the process manager."""
        self.redis = await redis.from_url(self.redis_url, decode_responses=True)

        # Start background tasks
        self.cleanup_task = asyncio.create_task(self._cleanup_loop())
        self.health_check_task = asyncio.create_task(self._health_check_loop())

        logger.info("Process manager started")

    async def stop(self):
        """Stop all processes and cleanup."""
        # Cancel background tasks
        if self.cleanup_task:
            self.cleanup_task.cancel()
        if self.health_check_task:
            self.health_check_task.cancel()

        # Terminate all processes
        for session_key in list(self.processes.keys()):
            await self.terminate_session(session_key)

        # Close Redis connection
        if self.redis:
            await self.redis.close()

        logger.info("Process manager stopped")

    async def get_or_create_session(
        self,
        user_id: str,
        project_name: str
    ) -> str:
        """Get existing session or create new worker process."""
        session_key = f"{user_id}:{project_name}"

        if session_key not in self.processes or not self.processes[session_key].is_alive():
            if session_key in self.processes:
                # Clean up dead process
                await self.terminate_session(session_key)

            # Spawn new worker
            await self._spawn_worker(session_key, project_name)

        # Update last access time
        await self.redis.hset(
            f"session:{session_key}",
            "last_access",
            str(time.time())
        )

        return session_key

    async def execute_operation(
        self,
        session_key: str,
        operation: dict,
        timeout: int = 30
    ):
        """Execute operation in worker process."""
        if session_key not in self.processes:
            raise ValueError(f"Session not found: {session_key}")

        if not self.processes[session_key].is_alive():
            raise ValueError(f"Worker process is not alive: {session_key}")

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

            # Check if process died
            if not self.processes[session_key].is_alive():
                logger.warning(f"Process died during operation: {session_key}")
                await self._restart_session(session_key)

            raise

    async def _spawn_worker(self, session_key: str, project_name: str):
        """Spawn new brightway worker process."""
        from ..workers.brightway_worker import worker_main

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
        await self.redis.hset(f"session:{session_key}", mapping={
            "project": project_name,
            "pid": str(process.pid),
            "created": str(time.time()),
            "last_access": str(time.time())
        })

        logger.info(f"Spawned worker for session {session_key} (PID: {process.pid})")

    async def _restart_session(self, session_key: str):
        """Restart a dead worker process."""
        session_info = await self.redis.hgetall(f"session:{session_key}")
        if not session_info:
            logger.warning(f"No session info found for restart: {session_key}")
            return

        project_name = session_info.get("project")
        if not project_name:
            logger.error(f"No project name in session info: {session_key}")
            return

        # Clean up old process
        await self.terminate_session(session_key)

        # Spawn new process
        await self._spawn_worker(session_key, project_name)

        logger.info(f"Restarted session: {session_key}")

    async def terminate_session(self, session_key: str):
        """Terminate a worker session."""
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
            await self.redis.delete(f"session:{session_key}")

            logger.info(f"Terminated session: {session_key}")

    async def _cleanup_loop(self):
        """Periodically cleanup idle sessions."""
        while True:
            try:
                await asyncio.sleep(300)  # Check every 5 minutes
                await self._cleanup_idle_sessions()
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Cleanup error: {e}")

    async def _cleanup_idle_sessions(self):
        """Remove sessions idle for more than configured timeout."""
        from ..core.config import get_settings
        settings = get_settings()

        current_time = time.time()
        idle_threshold = settings.WORKER_IDLE_TIMEOUT

        for session_key in list(self.processes.keys()):
            try:
                session_info = await self.redis.hgetall(f"session:{session_key}")
                if not session_info:
                    continue

                last_access = float(session_info.get("last_access", 0))

                if current_time - last_access > idle_threshold:
                    logger.info(f"Terminating idle session: {session_key}")
                    await self.terminate_session(session_key)
            except Exception as e:
                logger.error(f"Error checking session {session_key}: {e}")

    async def _health_check_loop(self):
        """Monitor process health and restart if needed."""
        while True:
            try:
                await asyncio.sleep(60)  # Check every minute

                for session_key, process in list(self.processes.items()):
                    if not process.is_alive():
                        logger.warning(f"Process {session_key} died, restarting")
                        await self._restart_session(session_key)
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Health check error: {e}")

# Global instance
process_manager = ProcessManager()
```

### Week 6: Worker Process Implementation

**File: `backend/app/workers/brightway_worker.py`**
```python
import sys
import time
import traceback
from queue import Empty, Queue
import logging

# Import brightway after process spawn
import bw2data as bd

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def worker_main(
    session_key: str,
    project_name: str,
    request_queue: Queue,
    response_queue: Queue
):
    """Main entry point for brightway worker process."""
    try:
        # Initialize brightway in this process
        bd.projects.set_current(project_name)
        logger.info(f"Worker {session_key} initialized with project {project_name}")

        # Create worker instance
        worker = BrightwayWorker(project_name)

        # Process requests
        while True:
            try:
                # Wait for request with timeout
                request = request_queue.get(timeout=300)  # 5 min timeout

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
    """Handles brightway operations in worker process."""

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
        }

        if operation not in handlers:
            raise ValueError(f"Unknown operation: {operation}")

        return handlers[operation](**params)

    # ... (Copy methods from brightway_service.py and adapt for worker)

    def get_projects(self):
        """Get all available projects."""
        projects = []
        current = bd.projects.current

        for project in bd.projects:
            try:
                # Note: Cannot switch projects in worker, only list them
                projects.append({
                    "name": project.name,
                    "current": project.name == current,
                    "num_databases": 0  # Would need to switch to get this
                })
            except Exception as e:
                logger.error(f"Error accessing project {project.name}: {e}")

        return projects

    def get_databases(self):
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
        search_term: str = None
    ):
        """Get paginated activities from database."""
        db = bd.Database(database_name)
        total = len(db)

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

    def get_activity_detail(self, database: str, code: str):
        """Get detailed activity information."""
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
```

### Week 7: Authentication & Migration

#### Simple JWT Authentication

**File: `backend/app/api/auth.py`**
```python
from datetime import datetime, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt
from pydantic import BaseModel
from ..core.config import get_settings

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])
security = HTTPBearer()
settings = get_settings()

class LoginRequest(BaseModel):
    user_id: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"

def create_access_token(user_id: str) -> str:
    """Create JWT access token."""
    expire = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode = {
        "sub": user_id,
        "exp": expire
    }
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)

async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security)
) -> str:
    """Extract and validate user from JWT token."""
    try:
        payload = jwt.decode(
            credentials.credentials,
            settings.SECRET_KEY,
            algorithms=[settings.ALGORITHM]
        )
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token"
            )
        return user_id
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token"
        )

@router.post("/login", response_model=TokenResponse)
async def login(request: LoginRequest):
    """
    Simple login endpoint for development.
    In production, replace with proper authentication.
    """
    token = create_access_token(request.user_id)
    return TokenResponse(access_token=token)
```

### Phase 2 Success Criteria
- [ ] Multiple users can access different projects simultaneously
- [ ] Worker processes start and stop correctly
- [ ] Session management works (idle timeout, cleanup)
- [ ] Health checks restart dead processes
- [ ] Authentication protects endpoints
- [ ] No cross-user data leakage
- [ ] Load test: 10 concurrent users browsing activities

---

## Phase 3: Advanced Features & Polish (Weeks 8-10)

### Week 8: Enhanced Activity Management

#### Features
- Activity editing (basic fields)
- Exchange editing (amounts, formulas)
- Activity duplication
- Bulk operations

#### Implementation Focus
- Form validation
- Optimistic UI updates
- Undo/redo capability
- Error handling for write operations

### Week 9: Import/Export & Calculations

#### Features
- Database import (ecospold2, SimaPro)
- Activity export (Excel, CSV)
- Basic LCA calculations
- Results visualization

#### Implementation Focus
- Long-running operation handling (WebSocket)
- Progress indicators
- Background task management
- Results caching

### Week 10: Performance & UX

#### Optimizations
- Virtual scrolling for large lists
- Response caching (Redis)
- Database query optimization
- Bundle size optimization

#### UX Improvements
- Keyboard shortcuts
- Bulk selection
- Advanced search filters
- Recent items / favorites
- Dark mode support

---

## Phase 4: Production Deployment (Weeks 11-12)

### Week 11: Production Infrastructure

#### Kubernetes Deployment
```yaml
# k8s/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: activity-browser-backend
spec:
  replicas: 3
  selector:
    matchLabels:
      app: activity-browser-backend
  template:
    metadata:
      labels:
        app: activity-browser-backend
    spec:
      containers:
      - name: backend
        image: activity-browser-backend:latest
        ports:
        - containerPort: 8000
        env:
        - name: REDIS_URL
          value: redis://redis-service:6379
        resources:
          limits:
            memory: "2Gi"
            cpu: "1000m"
          requests:
            memory: "512Mi"
            cpu: "250m"
        livenessProbe:
          httpGet:
            path: /health
            port: 8000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health
            port: 8000
          initialDelaySeconds: 5
          periodSeconds: 5
---
apiVersion: v1
kind: Service
metadata:
  name: activity-browser-backend
spec:
  selector:
    app: activity-browser-backend
  ports:
  - protocol: TCP
    port: 8000
    targetPort: 8000
  type: LoadBalancer
```

#### Monitoring & Observability
- Prometheus metrics (worker count, request latency)
- Grafana dashboards
- Error tracking (Sentry)
- Log aggregation (ELK stack)

### Week 12: Security & Documentation

#### Security Hardening
- Rate limiting (per-user, per-endpoint)
- Input sanitization
- SQL injection prevention
- HTTPS enforcement
- Secrets management (Vault)

#### Documentation
- API documentation (Swagger/OpenAPI)
- User guide
- Deployment guide
- Architecture documentation
- Contributing guidelines

---

## Testing Strategy

### Unit Tests
```bash
# Backend
cd backend
pytest tests/unit/ -v --cov=app

# Frontend
cd frontend
npm run test:unit
```

### Integration Tests
```bash
# API integration tests
cd backend
pytest tests/integration/ -v

# Component integration tests
cd frontend
npm run test:integration
```

### E2E Tests
```bash
# Full user flow tests
cd frontend
npm run test:e2e

# With specific browser
npm run test:e2e -- --project=chromium
```

### Performance Tests
```bash
# Load testing with k6
k6 run tests/performance/load-test.js

# Metrics:
# - Response time < 500ms (p95)
# - Throughput > 100 req/s per instance
# - Memory usage < 1GB per worker process
```

---

## Deployment Scenarios

### Local Development
```bash
docker-compose -f docker-compose.dev.yml up
```

### Staging Environment
```bash
# Deploy to staging
kubectl apply -f k8s/staging/

# Run smoke tests
npm run test:e2e -- --config=staging
```

### Production
```bash
# Deploy with zero downtime
kubectl apply -f k8s/production/
kubectl rollout status deployment/activity-browser-backend

# Verify health
curl https://api.activitybrowser.com/health
```

---

## Risk Mitigation

### Technical Risks

| Risk | Mitigation | Priority |
|------|-----------|----------|
| Brightway API changes | Pin versions, automated dependency updates with tests | High |
| Worker process crashes | Health checks, auto-restart, graceful degradation | High |
| Large dataset performance | Pagination, caching, virtual scrolling, indexes | Medium |
| Memory leaks in workers | Process recycling after N operations, monitoring | Medium |
| Redis single point of failure | Redis Sentinel for HA, local fallback | Low |

### Timeline Risks

| Risk | Mitigation | Priority |
|------|-----------|----------|
| Underestimated complexity | Start with MVP, iterate based on feedback | High |
| Dependency delays | Early prototyping, parallel work streams | Medium |
| Scope creep | Strict phase gates, feature freeze periods | Medium |

---

## Success Metrics

### Phase 1 (MVP)
- ✅ Can browse projects, databases, activities
- ✅ Search functionality works
- ✅ All E2E tests pass
- ✅ Load time < 2s for 100 activities

### Phase 2 (Multi-User)
- ✅ 10 concurrent users supported
- ✅ No cross-user interference
- ✅ Process management stable (99.9% uptime)
- ✅ Session cleanup works correctly

### Phase 3 (Advanced Features)
- ✅ Activity editing works
- ✅ Import/export functional
- ✅ LCA calculations complete
- ✅ Performance acceptable (< 500ms p95)

### Phase 4 (Production)
- ✅ Kubernetes deployment successful
- ✅ Monitoring dashboards configured
- ✅ Security audit passed
- ✅ Documentation complete
- ✅ Load test: 100 concurrent users

---

## Development Workflow

### Daily Workflow
1. Pull latest changes
2. Start development environment: `docker-compose up`
3. Make changes
4. Run tests: `npm run test` / `pytest`
5. Commit with descriptive message
6. Push and create PR

### PR Requirements
- [ ] All tests pass
- [ ] Code review approved
- [ ] No decrease in test coverage
- [ ] Documentation updated
- [ ] Changelog entry added

### Release Process
1. Create release branch: `release/v0.1.0`
2. Update version numbers
3. Run full test suite
4. Deploy to staging
5. Run smoke tests
6. Tag release: `git tag v0.1.0`
7. Deploy to production
8. Monitor for issues

---

## Appendix: Technology Decisions

### Backend
- **Framework**: FastAPI (async, fast, auto-documentation)
- **ORM**: None (brightway provides data layer)
- **Validation**: Pydantic (type-safe, fast)
- **Auth**: JWT (stateless, scalable)
- **Cache**: Redis (fast, supports pub/sub for future features)

### Frontend
- **Framework**: React 19 (hooks, concurrent features)
- **Build**: Vite (fast, modern)
- **Routing**: TanStack Router (type-safe)
- **State**: Zustand (simple, fast)
- **Data Fetching**: TanStack Query (caching, revalidation)
- **UI**: shadcn/ui (accessible, customizable)
- **Styling**: Tailwind CSS (utility-first, fast development)
- **Testing**: Playwright (reliable, multi-browser)

### Infrastructure
- **Container**: Docker (standardized, portable)
- **Orchestration**: Kubernetes (scalable, self-healing)
- **Monitoring**: Prometheus + Grafana (industry standard)
- **Logging**: Structured JSON logs → ELK stack

---

## Next Steps

1. **Immediate (Week 1)**
   - Set up development environment
   - Initialize git repository
   - Create project structure
   - Get "Hello World" running

2. **Short-term (Weeks 2-4)**
   - Implement single-user MVP
   - Get feedback from users
   - Iterate on UI/UX

3. **Medium-term (Weeks 5-10)**
   - Add multi-user support
   - Implement advanced features
   - Performance optimization

4. **Long-term (Weeks 11-12)**
   - Production deployment
   - Documentation
   - Launch!

---

## Questions to Answer Before Starting

1. **Brightway Setup**: Do you have existing brightway projects to test with?
2. **Target Users**: How many concurrent users do you expect?
3. **Deployment**: Do you have Kubernetes cluster, or start with Docker?
4. **Authentication**: Use simple dev auth or integrate existing system?
5. **Data Volume**: Typical database size and activity count?
6. **Priority Features**: Which features are must-have for v1.0?

**Ready to start coding? Let's begin with Phase 0! 🚀**
