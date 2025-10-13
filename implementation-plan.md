# Web Activity Browser - Implementation Plan

## Phase 1: Core Foundation (MVP)

### Goal
Create a basic web-based activity browser that can display projects, databases, and activities with their basic properties.

### Backend Implementation (Week 1-2)

#### Setup and Core Infrastructure
1. **Project Initialization**
   ```bash
   # Create backend structure
   mkdir -p backend/app/{core,api,models,services}
   cd backend
   pip install fastapi uvicorn brightway2 bw2data bw2io pydantic python-multipart
   ```

2. **Core Configuration** (`backend/app/core/config.py`)
   - Environment variables management
   - CORS settings for frontend
   - Brightway directory configuration

3. **Brightway Service** (`backend/app/services/brightway_service.py`)
   - Initialize brightway environment
   - Project management utilities
   - Database connection handling

#### API Endpoints - Phase 1
1. **Projects API** (`backend/app/api/projects.py`)
   - `GET /api/projects` - List all brightway projects
   - `GET /api/projects/{name}` - Get project details
   - `POST /api/projects/{name}/switch` - Switch active project

2. **Databases API** (`backend/app/api/databases.py`)
   - `GET /api/databases` - List databases in current project
   - `GET /api/databases/{name}` - Get database metadata
   - `GET /api/databases/{name}/stats` - Get database statistics

3. **Activities API** (`backend/app/api/activities.py`)
   - `GET /api/databases/{db_name}/activities` - Paginated activities list
   - `GET /api/activities/{key}` - Get single activity details
   - `GET /api/activities/search` - Search activities by name/code

#### Data Models
1. **Project Model** (`backend/app/models/project.py`)
   ```python
   class Project(BaseModel):
       name: str
       current: bool
       num_databases: int
       created: Optional[datetime]
   ```

2. **Database Model** (`backend/app/models/database.py`)
   ```python
   class Database(BaseModel):
       name: str
       num_activities: int
       depends: List[str]
       backend: str
   ```

3. **Activity Model** (`backend/app/models/activity.py`)
   ```python
   class ActivityBasic(BaseModel):
       key: Tuple[str, str]  # (database, code)
       name: str
       unit: str
       location: Optional[str]

   class ActivityDetail(ActivityBasic):
       exchanges: List[Exchange]
       parameters: Dict[str, Any]
   ```

### Frontend Implementation (Week 2-3)

#### Setup and Core Infrastructure
1. **Project Initialization**
   ```bash
   # Create frontend with Vite + React + TypeScript
   npm create vite@latest frontend -- --template react-ts
   cd frontend
   npm install @radix-ui/react-* lucide-react tailwindcss
   npx shadcn-ui@latest init
   ```

2. **UI Components Setup**
   ```bash
   # Install core shadcn components
   npx shadcn-ui@latest add button card table input
   npx shadcn-ui@latest add select badge separator
   ```

#### Core Components
1. **Layout Components**
   - `AppLayout.tsx` - Main application layout
   - `Sidebar.tsx` - Navigation sidebar
   - `Header.tsx` - Top header with project switcher

2. **Data Display Components**
   - `ProjectsTable.tsx` - Projects list and switcher
   - `DatabasesTable.tsx` - Databases overview table
   - `ActivitiesTable.tsx` - Activities list with pagination
   - `ActivityCard.tsx` - Activity summary card

#### Pages
1. **ProjectsPage.tsx** - Project management interface
2. **DatabasesPage.tsx** - Database browser
3. **ActivitiesPage.tsx** - Activities browser with search/filter
4. **ActivityDetailPage.tsx** - Single activity detailed view

#### State Management
1. **Project Store** (`src/store/projectStore.ts`)
   ```typescript
   interface ProjectStore {
     projects: Project[]
     currentProject: Project | null
     fetchProjects: () => Promise<void>
     switchProject: (name: string) => Promise<void>
   }
   ```

2. **API Services** (`src/services/`)
   - HTTP client with error handling
   - API endpoints matching backend
   - TypeScript types for all responses

### Testing Setup (Week 3)

#### Playwright E2E Tests
1. **Basic User Flows**
   - View projects list
   - Switch between projects
   - Browse databases
   - View activities list
   - Search activities
   - View activity details

2. **Test Structure**
   ```typescript
   // tests/e2e/projects.spec.ts
   test('should display projects list', async ({ page }) => {
     await page.goto('/projects');
     await expect(page.getByTestId('projects-table')).toBeVisible();
   });
   ```

#### Visual Tests
- Screenshot comparisons for key pages
- Component visual regression tests

### Deployment (Week 4)

#### Docker Setup
1. **Backend Dockerfile**
   - Python environment with brightway
   - FastAPI server configuration

2. **Frontend Dockerfile**
   - Node.js build environment
   - Nginx for serving static files

3. **Docker Compose**
   - Development environment
   - Hot reload for both backend/frontend

## Phase 2: Enhanced Data Management (Weeks 5-8)

### Activity Exchange Management
1. **Exchange Types Display**
   - Product exchanges (outputs)
   - Technosphere exchanges (inputs)
   - Biosphere exchanges (environmental flows)

2. **Exchange Details**
   - Amounts and units
   - Uncertainty information
   - Formula display (if applicable)

### Enhanced Search and Filtering
1. **Advanced Search**
   - Multi-field search (name, code, location)
   - Category filtering
   - Database-specific filters

2. **Data Tables Improvements**
   - Sorting by multiple columns
   - Export functionality (CSV/Excel)
   - Bulk selection operations

### Activity Editing (Basic)
1. **Form Components**
   - Activity metadata editing
   - Exchange amount editing
   - Validation and error handling

## Phase 3: Advanced Features (Weeks 9-12)

### LCA Calculations
1. **Calculation Setup**
   - Method selection interface
   - Functional unit specification
   - Impact categories selection

2. **Results Display**
   - Results tables with sorting/filtering
   - Basic visualization (charts)
   - Export results functionality

### Import/Export
1. **Database Import**
   - File upload interface
   - Progress indicators for long operations
   - Import validation and error reporting

2. **Data Export**
   - Activity/database export
   - Multiple format support
   - Batch operations

### Performance Optimization
1. **Frontend Optimization**
   - Virtual scrolling for large lists
   - Lazy loading of activity details
   - Debounced search inputs

2. **Backend Optimization**
   - Database query optimization
   - Response caching
   - Background task processing

## Technical Considerations

### Error Handling
- Comprehensive error boundaries in React
- API error responses with useful messages
- User-friendly error notifications
- Graceful degradation for missing data

### Performance
- Pagination for large datasets
- Efficient state management
- Optimistic UI updates
- Progressive loading strategies

### Accessibility
- WCAG 2.1 AA compliance
- Keyboard navigation support
- Screen reader compatibility
- High contrast mode support

### Security
- Input validation on both client/server
- SQL injection prevention
- CORS configuration
- Rate limiting for API endpoints

## Success Metrics

### Phase 1 Success Criteria
- [ ] Can browse and switch between projects
- [ ] Can view databases and their basic information
- [ ] Can browse activities with search functionality
- [ ] Can view activity details including basic exchanges
- [ ] All core functionality covered by E2E tests
- [ ] Visual regression tests passing
- [ ] Response times < 500ms for basic operations

### Phase 2 Success Criteria
- [ ] Complete exchange management (view/edit)
- [ ] Advanced search and filtering working
- [ ] Data export functionality
- [ ] Performance acceptable with large datasets (1000+ activities)

### Phase 3 Success Criteria
- [ ] Basic LCA calculations working
- [ ] Database import/export functional
- [ ] Production-ready deployment
- [ ] Comprehensive test coverage (>90%)

## Risk Mitigation

### Technical Risks
1. **Brightway Integration Complexity**
   - Mitigation: Start with read-only operations, comprehensive error handling

2. **Performance with Large Datasets**
   - Mitigation: Implement pagination early, profile regularly

3. **Frontend State Complexity**
   - Mitigation: Use proven state management, keep stores simple

### Timeline Risks
1. **Underestimating Brightway Learning Curve**
   - Mitigation: Allocate extra time for Phase 1, focus on core features first

2. **Testing Setup Complexity**
   - Mitigation: Set up basic tests early, iterate on coverage