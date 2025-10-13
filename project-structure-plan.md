# Web Activity Browser - Project Structure Plan

## Repository Structure
```
web-act-browser/
├── backend/                    # Python FastAPI backend
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py            # FastAPI application entry point
│   │   ├── core/              # Core configuration and utilities
│   │   │   ├── config.py
│   │   │   ├── database.py    # Brightway connection management
│   │   │   └── exceptions.py
│   │   ├── api/               # API routes
│   │   │   ├── __init__.py
│   │   │   ├── projects.py    # Project management endpoints
│   │   │   ├── databases.py   # Database management endpoints
│   │   │   ├── activities.py  # Activity management endpoints
│   │   │   └── exchanges.py   # Exchange management endpoints
│   │   ├── models/            # Pydantic models for API
│   │   │   ├── __init__.py
│   │   │   ├── project.py
│   │   │   ├── database.py
│   │   │   ├── activity.py
│   │   │   └── exchange.py
│   │   └── services/          # Business logic layer
│   │       ├── __init__.py
│   │       ├── brightway_service.py  # Core brightway operations
│   │       ├── project_service.py
│   │       ├── database_service.py
│   │       └── activity_service.py
│   ├── requirements.txt
│   └── pyproject.toml
├── frontend/                   # React frontend
│   ├── public/
│   ├── src/
│   │   ├── components/        # Reusable UI components
│   │   │   ├── ui/           # shadcn/ui components
│   │   │   ├── layout/       # Layout components
│   │   │   ├── tables/       # Data table components
│   │   │   └── forms/        # Form components
│   │   ├── pages/            # Page components
│   │   │   ├── ProjectsPage.tsx
│   │   │   ├── DatabasesPage.tsx
│   │   │   ├── ActivitiesPage.tsx
│   │   │   └── ActivityDetailPage.tsx
│   │   ├── hooks/            # Custom React hooks
│   │   │   ├── useProjects.ts
│   │   │   ├── useDatabases.ts
│   │   │   └── useActivities.ts
│   │   ├── store/            # State management (Zustand)
│   │   │   ├── index.ts
│   │   │   ├── projectStore.ts
│   │   │   └── activityStore.ts
│   │   ├── services/         # API client
│   │   │   ├── api.ts
│   │   │   ├── projects.ts
│   │   │   ├── databases.ts
│   │   │   └── activities.ts
│   │   ├── types/            # TypeScript types
│   │   │   ├── project.ts
│   │   │   ├── database.ts
│   │   │   ├── activity.ts
│   │   │   └── api.ts
│   │   ├── utils/            # Utility functions
│   │   └── App.tsx
│   ├── package.json
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   ├── playwright.config.ts
│   └── tests/                # Playwright tests
│       ├── e2e/
│       └── fixtures/
├── rules.md                   # Development and testing guidelines
├── README.md
└── docker-compose.yml         # For development environment
```

## Technology Stack

### Backend
- **Framework**: FastAPI (async Python web framework)
- **Core Libraries**:
  - `brightway2` - Core LCA framework
  - `bw2data` - Data management
  - `bw2io` - Import/export
  - `bw2calc` - LCA calculations
- **API Documentation**: Automatic OpenAPI/Swagger
- **Validation**: Pydantic models
- **CORS**: For frontend communication

### Frontend
- **Framework**: React 19 with TypeScript
- **Build Tool**: Vite (fast build and dev server)
- **UI Library**: shadcn/ui (modern component library)
- **Styling**: Tailwind CSS
- **State Management**: Zustand (lightweight store)
- **HTTP Client**: Axios
- **Testing**: Playwright (E2E testing)

## API Design

### RESTful Endpoints

#### Projects
- `GET /api/projects` - List all projects
- `POST /api/projects` - Create new project
- `GET /api/projects/{id}` - Get project details
- `PUT /api/projects/{id}` - Update project
- `DELETE /api/projects/{id}` - Delete project
- `POST /api/projects/{id}/switch` - Switch to project

#### Databases
- `GET /api/projects/{project_id}/databases` - List databases in project
- `GET /api/databases/{name}` - Get database details
- `POST /api/databases/{name}/import` - Import database

#### Activities
- `GET /api/databases/{db_name}/activities` - List activities in database
- `GET /api/activities/{key}` - Get activity details
- `PUT /api/activities/{key}` - Update activity
- `GET /api/activities/{key}/exchanges` - Get activity exchanges

#### Exchanges
- `GET /api/activities/{key}/exchanges/{type}` - Get specific exchange type
- `POST /api/activities/{key}/exchanges` - Create new exchange
- `PUT /api/exchanges/{id}` - Update exchange
- `DELETE /api/exchanges/{id}` - Delete exchange

## Development Workflow

### Backend Development
1. Virtual environment setup with brightway libraries
2. FastAPI development server with hot reload
3. Pydantic model validation for all inputs/outputs
4. Comprehensive error handling for brightway operations

### Frontend Development
1. Vite dev server with HMR (Hot Module Replacement)
2. TypeScript for type safety
3. shadcn/ui for consistent, accessible components
4. Tailwind for responsive design

### Testing Strategy
1. **Backend**: pytest for unit tests, FastAPI test client for integration
2. **Frontend**: Playwright for E2E testing
3. **API**: Automated API testing via Playwright
4. **Visual**: Playwright visual comparisons

## Data Flow

### Loading Data
1. Frontend requests projects from backend
2. Backend queries brightway via `bw2data.projects`
3. Backend returns JSON response with project list
4. Frontend updates state and renders UI

### Activity Management
1. User selects project → Frontend switches context
2. User browses databases → Frontend loads database list
3. User views activities → Frontend loads paginated activity list
4. User selects activity → Frontend loads detailed activity data with exchanges

### Real-time Updates
- WebSocket connection for long-running operations (import/export)
- Optimistic updates for quick operations
- Error handling and rollback for failed operations