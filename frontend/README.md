# Brightway Firefly - Frontend

React + TypeScript + Vite frontend for browsing Brightway LCA activities. Available as both a web application and a desktop app powered by Tauri.

## Tech Stack

- **React 19** - UI framework
- **TypeScript** - Type safety
- **Vite 7** - Build tool and dev server
- **Tauri 2.1** - Desktop application framework
- **Tailwind CSS 4** - Utility-first CSS framework (using @tailwindcss/postcss)
- **shadcn/ui** - Accessible UI component library
- **TanStack Router** - Type-safe routing
- **TanStack Query** - Server state caching
- **Zustand 5** - Client state management
- **Axios** - HTTP client (with Tauri HTTP plugin for desktop)
- **Fuse.js** - Fuzzy search
- **Playwright** - E2E testing

## Prerequisites

- **Node.js 24.10 or later** (specified in `.nvmrc` and `package.json` engines)
  - Check version: `node --version`
  - Use nvm: `nvm use` (reads from `.nvmrc`)
  - Download: https://nodejs.org/
- **npm** (comes with Node.js)
  - Check version: `npm --version`
- **Rust** (for Tauri desktop app development)
  - Install: `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh`
  - Check: `rustc --version`
- **Backend API** running on http://localhost:8000
  - See `backend/README.md` for setup instructions

## Quick Start

### Production Deployment

**The application is live at:** [http://brightway.eaternity.ch](http://brightway.eaternity.ch)

Scan the QR code (in the root directory `qr-code.svg`) with your mobile device to access the production app.

### Web Application (Local Development)

```bash
# Install dependencies
npm install

# Copy environment configuration (if needed)
cp .env.example .env

# Start development server
npm run dev
```

The web application will be available at http://localhost:5173

### Desktop Application (Tauri)

```bash
# Install dependencies (if not already done)
npm install

# Run Tauri in development mode
npm run tauri:dev
```

The desktop app will launch with the backend bundled as a sidecar process.

## Configuration

Edit `.env` to configure the backend API URL:

```
VITE_API_URL=http://localhost:8000
```

## Development

### Web Development

```bash
# Start dev server with hot reload
npm run dev

# Type check (TypeScript compilation)
npm run type-check

# Lint (auto-fixes many issues)
npm run lint

# Build for production
npm run build

# Preview production build
npm run preview
```

### Desktop App Development (Tauri)

```bash
# Run Tauri in development mode (with hot reload)
npm run tauri:dev

# Build desktop app for production
npm run tauri:build

# Generate app icon from PNG source
npm run tauri:icon

# Initialize Tauri (already done)
npm run tauri:init
```

### Code Quality

**IMPORTANT:** Always run linters DURING development, not just before commit!

```bash
# Format and lint frequently while coding
npm run lint

# Type check
npm run type-check

# Build to verify everything works
npm run build
```

**Pre-Commit Checklist:**
1. Run `npm run lint` (fixes most issues automatically)
2. Run `npm run type-check` (catches type errors)
3. Run `npm run build` (ensures production build works)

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
├── components/       # Reusable UI components
│   └── ui/          # shadcn/ui components (button, dialog, table, etc.)
├── routes/          # Route-based page components
│   ├── browser/     # Activity browser views (v1-v4, fwe-simple)
│   ├── graph/       # Activity graph visualization
│   ├── permissions/ # Project permissions management
│   └── docs/        # Documentation pages
├── services/        # API client and external services
│   └── api.ts       # Backend API client (with Tauri HTTP adapter)
├── stores/          # Zustand state management
│   └── appStore.ts  # Global application state
├── contexts/        # React contexts
│   ├── SearchContext.tsx  # Global search state
│   └── UIContext.tsx      # UI mode (classic/modern)
├── types/           # TypeScript type definitions
│   └── api.ts       # API response types
├── hooks/           # Custom React hooks
│   └── use-mobile.ts # Mobile detection hook
├── lib/             # Utility functions
│   └── utils.ts     # Tailwind className merging
├── router.tsx       # TanStack Router configuration
├── App.tsx          # Main application component
└── main.tsx         # Application entry point
```

## UI Components with shadcn/ui

This project uses [shadcn/ui](https://ui.shadcn.com/) for accessible, customizable UI components.

**IMPORTANT: Always use the shadcn CLI to add components:**

```bash
# Add a single component
npx shadcn@latest add button

# Add multiple components at once
npx shadcn@latest add dropdown-menu command popover

# List all available components
npx shadcn@latest add
```

**Why use the CLI?**
- Ensures correct file paths (uses `components.json` configuration)
- Installs proper dependencies automatically
- Components match your project's configuration (style, colors, etc.)
- TypeScript types are correct

**Never:**
- ❌ Fetch components directly from the web or GitHub
- ❌ Copy/paste component code manually
- ❌ Create a literal `@` directory

**Customization:**
- Components are in `src/components/ui/`
- Modify them directly (they're just React components with Tailwind CSS)
- Use Tailwind classes for styling
- Extend with additional props or functionality

See https://ui.shadcn.com/docs/components for the full component list.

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

### Web Application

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

### Desktop Application (Tauri)

**Tauri dev mode fails to start**
- Ensure Rust is installed: `rustc --version`
- Check Node.js version: `node --version` (must be 24.10+)
- Try: `npm run tauri:dev` instead of `npm run tauri dev`

**Backend sidecar not found**
- Ensure backend binary exists in `src-tauri/binaries/`
- Check `externalBin` configuration in `src-tauri/tauri.conf.json`
- Verify binary name matches: `brightway_firefly_backend`

**HTTP requests fail in Tauri**
- The app uses `@tauri-apps/plugin-http` for HTTP requests
- Check `src/services/api.ts` for the Tauri HTTP adapter
- Verify HTTP permissions in `src-tauri/tauri.conf.json` under `capabilities`

**Build errors during tauri:build**
- Ensure all dependencies are installed: `npm install`
- Check that backend binary is built first
- Try cleaning Rust cache: `cd src-tauri && cargo clean`

### Common Issues

**Port 5173 already in use**
- Kill existing Vite process: `lsof -ti:5173 | xargs kill`
- Or change port in `vite.config.ts`

**ESLint warnings**
- Most warnings are informational (e.g., react-refresh/only-export-components)
- Errors must be fixed: `npm run lint` auto-fixes many issues
- See CLAUDE.md for code quality guidelines
