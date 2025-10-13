# Web Activity Browser - Frontend

React + TypeScript + Vite frontend for browsing Brightway LCA activities.

## Tech Stack

- **React 19** - UI framework
- **TypeScript** - Type safety
- **Vite** - Build tool and dev server
- **Tailwind CSS** - Utility-first CSS framework
- **Zustand** - State management
- **Axios** - HTTP client

## Quick Start

### Prerequisites

- Node.js 18+ and npm/yarn/pnpm
- Backend API running on http://localhost:8000 (see backend/README.md)

### Installation

```bash
# Install dependencies
npm install

# Copy environment configuration
cp .env.example .env

# Start development server
npm run dev
```

The application will be available at http://localhost:5173

## Configuration

Edit `.env` to configure the backend API URL:

```
VITE_API_URL=http://localhost:8000
```

## Development

```bash
# Start dev server with hot reload
npm run dev

# Type check
npm run type-check

# Lint
npm run lint

# Build for production
npm run build

# Preview production build
npm run preview
```

## Project Structure

```
src/
├── components/     # Reusable UI components
├── pages/          # Page-level components
├── services/       # API client and external services
│   └── api.ts      # Backend API client
├── stores/         # Zustand state management
│   └── appStore.ts # Global application state
├── types/          # TypeScript type definitions
│   └── api.ts      # API response types
├── hooks/          # Custom React hooks
├── lib/            # Utility functions
│   └── utils.ts    # Tailwind className merging
├── App.tsx         # Main application component
└── main.tsx        # Application entry point
```

## Features

### Current (Phase 1 - Single User MVP)

- Browse Brightway projects
- View databases in current project
- List activities with pagination and search
- Display activity details (name, code, location, unit)

### Planned (Phase 2 - Multi-User)

- User authentication
- Project switching UI
- Activity detail modal with exchanges
- Advanced filtering and sorting
- Export functionality

## API Integration

The frontend communicates with the FastAPI backend via the `api` service in `src/services/api.ts`:

- `GET /api/v1/projects/` - List all projects
- `POST /api/v1/projects/{name}/switch` - Switch active project
- `GET /api/v1/databases/` - List databases in current project
- `GET /api/v1/activities/database/{name}` - List activities with pagination/search
- `GET /api/v1/activities/{database}/{code}` - Get activity details

## State Management

Global state is managed with Zustand in `src/stores/appStore.ts`:

```typescript
const { projects, currentProject, databases, fetchProjects, isLoading, error } = useAppStore()
```

## Testing

All interactive elements include `data-testid` attributes for E2E testing:

- `project-item`, `project-name` - Project cards
- `database-row`, `database-name` - Database selection
- `activities-table`, `activity-row`, `activity-name` - Activities table
- `activities-search-input` - Search input

## Troubleshooting

**Backend connection fails**
- Ensure backend is running on http://localhost:8000
- Check VITE_API_URL in .env matches backend URL
- Verify CORS is enabled in backend

**Type errors**
- Run `npm run type-check` to see all type errors
- Ensure types in `src/types/api.ts` match backend Pydantic models

**Build fails**
- Clear cache: `rm -rf node_modules/.vite`
- Reinstall: `rm -rf node_modules && npm install`
