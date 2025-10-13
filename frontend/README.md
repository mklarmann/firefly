# Web Activity Browser - Frontend

React + TypeScript + Vite frontend for browsing Brightway LCA activities.

## Tech Stack

- **React 19** - UI framework
- **TypeScript** - Type safety
- **Vite 7** - Build tool and dev server
- **Tailwind CSS 4** - Utility-first CSS framework
- **Zustand 5** - State management
- **Axios** - HTTP client
- **Fuse.js** - Fuzzy search
- **Playwright** - E2E testing

## Prerequisites

- **Node.js 18 or later** (Node.js 20 LTS recommended)
  - Check version: `node --version`
  - Download: https://nodejs.org/
- **npm** (comes with Node.js)
  - Check version: `npm --version`
- **Backend API** running on http://localhost:8000
  - See `backend/README.md` for setup instructions

## Quick Start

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

# Type check (TypeScript compilation)
tsc -b

# Lint
npm run lint

# Build for production
npm run build

# Preview production build
npm run preview
```

## Testing

### E2E Tests with Playwright

```bash
# First time only: Install Playwright browsers
npx playwright install

# Run E2E tests (headless mode)
npm run test:e2e

# Run with interactive UI (recommended for development)
npm run test:e2e:ui

# Run with visible browsers
npm run test:e2e:headed

# View last test report
npm run test:e2e:report
```

**Note:** Backend must be running on port 8000 for E2E tests to work.

See `e2e/README.md` for detailed testing documentation.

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

### Implemented (Phase 1.5)

- ✅ Browse and switch between Brightway projects
- ✅ View databases in current project
- ✅ List activities with client-side pagination (50 per page)
- ✅ Fuzzy search with typo tolerance (Fuse.js)
- ✅ Activity detail modal with color-coded exchanges
- ✅ Full pagination controls (First, Previous, Next, Last)
- ✅ Responsive design
- ✅ Real-time search filtering
- ✅ Exchange grouping (Production, Technosphere, Biosphere)

### Planned (Phase 2 - Multi-User)

- User authentication and JWT tokens
- Advanced filtering and sorting
- Export functionality
- Calculation/LCA computation
- Background workers for long-running tasks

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
