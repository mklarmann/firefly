# Brightway Firefly

A modern web-based interface for browsing and managing Brightway Life Cycle Assessment (LCA) data.

![Version](https://img.shields.io/badge/version-0.1.0-blue)
![License](https://img.shields.io/badge/license-MIT-green)
![Python](https://img.shields.io/badge/python-3.10%2B-blue)
![Node](https://img.shields.io/badge/node-24.10%2B-green)

## Overview

The Brightway Firefly provides an intuitive interface for exploring Brightway projects, databases, and activities. Built with modern technologies, it offers fast, responsive browsing of LCA data with advanced search and filtering capabilities.

### Key Features

- 🗂️ **Project Management** - Browse and switch between Brightway projects
- 💾 **Database Explorer** - View all databases in your current project
- 🔍 **Fuzzy Search** - Find activities with typo-tolerant search
- 📊 **Activity Details** - View comprehensive activity information and exchanges
- 🧮 **LCA Calculations** - Calculate environmental impacts with LCIA methods (IPCC, ReCiPe, etc.)
- 📈 **Contribution Analysis** - Identify top contributing activities to total impact
- ✏️ **Exchange Management** - Add, edit, and delete exchanges (flows) to/from activities
- 🔗 **Activity Search** - Search across all databases to find activities for exchanges
- 🎨 **Modern UI** - Clean, responsive design with Tailwind CSS and shadcn/ui
- ⚡ **Fast Performance** - Client-side pagination and filtering
- 🧪 **Well Tested** - 29 automated tests (11 backend + 18 E2E)

## Quick Start

Get up and running in 5 minutes!

### Production Deployment

**The application is live at:** [http://brightway.eaternity.ch](http://brightway.eaternity.ch)

<div align="center">
  <img src="qr-code.svg" alt="QR Code for http://brightway.eaternity.ch" width="300" height="300" />
  <p><em>Scan with your mobile device to access the app</em></p>
</div>

### Desktop Application (macOS, Windows, Linux)

Download pre-built installers from the [Releases page](../../releases):

- **macOS**: `.dmg` installer (Apple Silicon + Intel) - [See macOS installation guide](MACOS_INSTALLATION.md)
- **Windows**: `.msi` installer
- **Linux**: `.deb` package (Debian/Ubuntu)

**Note for macOS users**: The app is not yet signed with an Apple Developer certificate. See [MACOS_INSTALLATION.md](MACOS_INSTALLATION.md) for a simple workaround to bypass the "damaged app" security warning.

### Option 1: Docker (Recommended for Development)

The easiest way to run the application from source:

```bash
# Clone the repository
git clone <repository-url>
cd web-activity-browser

# Start with Docker Compose
docker-compose up -d

# Create test data
docker-compose exec backend python tests/fixtures/create_test_project.py

# Visit http://localhost:5174
```

See **[DOCKER.md](DOCKER.md)** for complete Docker documentation.

### Option 2: Local Development

See **[QUICKSTART.md](QUICKSTART.md)** for detailed setup instructions.

**Prerequisites:**
- Python 3.10+ (3.13 recommended)
- Node.js 24.10+ (specified in `.nvmrc`)
- Rust (for Tauri desktop builds)
- Git (optional)

**Installation:**

```bash
# Backend (using uv - recommended)
cd backend
uv sync  # Installs dependencies and creates virtual environment
uv run python tests/fixtures/create_test_project.py  # Create test data
uv run python app/main.py  # Start backend server

# Alternative: Traditional venv approach
# python3 -m venv venv
# source venv/bin/activate  # or venv\Scripts\activate on Windows
# pip install -r requirements.txt

# Frontend (in a new terminal)
cd frontend
nvm use  # Use Node.js 24.10.0 (reads from .nvmrc)
npm install
cp .env.example .env
npm run dev  # Starts on http://localhost:5173
```

Visit **http://localhost:5174** to use the application!

## Documentation

### Installation & Setup
- **[MACOS_INSTALLATION.md](MACOS_INSTALLATION.md)** - macOS installation guide with security workaround
- **[QUICKSTART.md](QUICKSTART.md)** - Local setup guide with troubleshooting (uses uv)
- **[DOCKER.md](DOCKER.md)** - Docker deployment guide (recommended for production)

### Implementation & Development
- **[EXCHANGE_MANAGEMENT_IMPLEMENTATION.md](EXCHANGE_MANAGEMENT_IMPLEMENTATION.md)** - Complete guide to exchange CRUD operations
- **[IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md)** - Current project status and roadmap
- **[backend/README.md](backend/README.md)** - Backend API documentation
- **[backend/UV_MIGRATION.md](backend/UV_MIGRATION.md)** - Guide for migrating to uv package manager
- **[frontend/README.md](frontend/README.md)** - Frontend development guide
- **[frontend/e2e/README.md](frontend/e2e/README.md)** - E2E testing guide

## Architecture

### Backend (FastAPI + Brightway)

- **Framework**: FastAPI with async support
- **LCA Integration**: Brightway2 2.4.7
- **Validation**: Pydantic v2
- **API Documentation**: Auto-generated OpenAPI/Swagger docs
- **Testing**: Pytest with 11 integration tests

**API Endpoints:**
- `GET /api/v1/projects/` - List all projects
- `POST /api/v1/projects/{name}/switch` - Switch active project
- `GET /api/v1/databases/` - List databases in current project
- `GET /api/v1/activities/database/{name}` - List activities (with pagination & search)
- `GET /api/v1/activities/{database}/{code}` - Get activity details
- `GET /api/v1/calculations/methods` - List available LCIA methods
- `POST /api/v1/calculations/lca` - Calculate environmental impacts
- `GET /api/v1/calculations/activities/{db}/{code}/exchanges-summary` - Get exchange summary
- **Exchange Management (NEW):**
  - `POST /api/v1/activities/{db}/{code}/exchanges` - Add exchange to activity
  - `DELETE /api/v1/activities/{db}/{code}/exchanges/{input_db}/{input_code}` - Delete exchange
  - `PUT /api/v1/activities/{db}/{code}/exchanges/{input_db}/{input_code}` - Update exchange
  - `GET /api/v1/activities/search?q={term}` - Search activities across all databases

### Frontend (React + TypeScript)

- **Framework**: React 19 with TypeScript (strict mode)
- **Build Tool**: Vite 7 with hot module reload
- **Desktop Framework**: Tauri 2.1 (cross-platform native apps)
- **Styling**: Tailwind CSS 4
- **UI Components**: shadcn/ui (accessible, customizable)
- **Routing**: TanStack Router (type-safe)
- **Server State**: TanStack Query (caching, mutations)
- **Client State**: Zustand 5
- **Search**: Fuse.js (fuzzy matching)
- **HTTP Client**: Axios (with Tauri HTTP plugin for desktop)
- **Testing**: Playwright (18 E2E tests)

## Screenshots

### Main Interface
The three-column layout shows projects, databases, and activities:

```
┌─────────────┬──────────────┬───────────────────┐
│  Projects   │  Databases   │    Activities     │
│             │              │                   │
│ • Project A │ • Database 1 │ ┌───────────────┐ │
│ • Project B │ • Database 2 │ │ Activity 1    │ │
│   (Current) │ • Database 3 │ │ Activity 2    │ │
│ • Project C │              │ │ Activity 3    │ │
│             │              │ └───────────────┘ │
│             │              │  [Search: _____]  │
│             │              │  [< 1 2 3 4 5 >]  │
└─────────────┴──────────────┴───────────────────┘
```

### Features in Action

- **Project Switching**: Click any project to switch - databases and activities update automatically
- **Fuzzy Search**: Type "electrcity" (typo) and still find "electricity" activities
- **Activity Modal**: Click any activity to see detailed exchanges grouped by type
- **LCA Calculations**: Open activity details → Click "Calculate LCA" → Select method → View impact scores and top contributors
- **Pagination**: Navigate large datasets with First/Previous/Next/Last controls

## Technology Stack

| Component | Technology | Version |
|-----------|-----------|---------|
| Backend Framework | FastAPI | 0.109.0 |
| LCA Framework | Brightway2 | 2.4.7 |
| Validation | Pydantic | 2.10+ |
| Frontend Framework | React | 19.1.1 |
| Desktop Framework | Tauri | 2.1.0 |
| Build Tool | Vite | 7.1.7 |
| Styling | Tailwind CSS | 4.1.14 |
| UI Components | shadcn/ui | Latest |
| Routing | TanStack Router | 1.93.2 |
| Server State | TanStack Query | 5.67.0 |
| Client State | Zustand | 5.0.8 |
| Search | Fuse.js | 7.0.0 |
| Testing (Backend) | Pytest | 7.0+ |
| Testing (Frontend) | Playwright | 1.56.0 |

## Development

### Daily Workflow

```bash
# Terminal 1: Backend (with uv)
cd backend && uv run python app/main.py

# OR: Traditional approach
# cd backend && source venv/bin/activate && python app/main.py

# Terminal 2: Frontend
cd frontend && npm run dev

# Access at http://localhost:5173

# Optional: Run Tauri desktop app instead
# cd frontend && npm run tauri:dev
```

### Running Tests

```bash
# Backend tests
cd backend && pytest tests/ -v

# Frontend E2E tests (backend must be running)
cd frontend && npm run test:e2e
```

### Code Quality

```bash
# Backend
cd backend
black app/  # Format
flake8 app/  # Lint

# Frontend
cd frontend
npm run build  # Type check
npm run lint  # ESLint
```

## Project Structure

```
web-activity-browser/
├── backend/                 # Python FastAPI backend
│   ├── app/
│   │   ├── api/            # API endpoints
│   │   ├── core/           # Configuration
│   │   ├── models/         # Pydantic models
│   │   └── services/       # Brightway integration
│   ├── tests/              # Backend tests
│   └── requirements.txt
├── frontend/               # React TypeScript frontend
│   ├── src/
│   │   ├── services/      # API client
│   │   ├── stores/        # State management
│   │   └── types/         # TypeScript types
│   ├── e2e/               # Playwright E2E tests
│   └── package.json
├── QUICKSTART.md          # Setup guide
├── IMPLEMENTATION_STATUS.md  # Project status
└── README.md              # This file
```

## Current Status (Phase 3.3 Complete) ✅

✅ **Completed Features:**
- Single-user MVP with full CRUD operations
- Project browsing and switching
- Database listing and selection
- Activity browsing with pagination (up to 50,000 items)
- Fuzzy search with Fuse.js
- Activity detail sheet (side panel) with color-coded exchanges
- **LCA Calculations** - Full Life Cycle Impact Assessment
  - Select functional unit (activity + amount)
  - Choose from available LCIA methods (IPCC 2021, ReCiPe, etc.)
  - Calculate environmental impacts with bw2calc
  - View total impact scores with scientific notation
  - Analyze top 10 contributing activities with percentages
- **Exchange Management** - Inventory Editing (Phase 3.3)
  - Add new exchanges to activities with real-time search
  - Delete exchanges with confirmation dialogs
  - Update exchange amounts and parameters
  - Search activities across all databases
  - Edit mode toggle in Materials Flow section
  - Optimistic UI updates with loading states
- Comprehensive test coverage (29 tests)
- **Docker Compose deployment** (development + production)
- Production-ready documentation
- **Modern UI with shadcn/ui** components

📋 **Next Phase (Phase 3.2 - Results Visualization):**
- Bar and pie charts for contribution analysis
- Export results to CSV/Excel
- Comparison views for multiple calculations
- Save calculation configurations

See [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) and [EXCHANGE_MANAGEMENT_IMPLEMENTATION.md](EXCHANGE_MANAGEMENT_IMPLEMENTATION.md) for detailed documentation.

## API Documentation

Once the backend is running, visit **http://localhost:8000/docs** for interactive API documentation powered by FastAPI's built-in Swagger UI.

## Testing

### Backend (11 tests)
- Database listing
- Activity pagination and search
- Activity detail with exchanges
- Project management

```bash
cd backend
pytest tests/integration/ -v
```

### Frontend (18 E2E tests)
- Project display and switching
- Database selection
- Activities table with pagination
- Fuzzy search functionality
- Activity detail modal
- Responsive design
- Error handling

```bash
cd frontend
npm run test:e2e:ui  # Interactive mode
```

## Deployment

### Development
Both backend and frontend run locally with hot reload enabled.

### Production

**Backend:**
```bash
pip install gunicorn
gunicorn app.main:app -w 4 -k uvicorn.workers.UvicornWorker
```

**Frontend:**
```bash
npm run build
# Serve dist/ directory with nginx or similar
```

**Security Notes:**
- Change `SECRET_KEY` in backend config
- Enable HTTPS
- Set up proper authentication
- Configure firewall rules
- Use environment variables for secrets

## Contributing

### Development Setup
1. Fork and clone the repository
2. Follow QUICKSTART.md for setup
3. Create a feature branch
4. Make your changes with tests
5. Run all tests before committing
6. Submit a pull request

### Code Style
- **Backend**: PEP 8 (use `black` for formatting)
- **Frontend**: ESLint configuration provided
- **Commits**: Use conventional commit messages

## Troubleshooting

Common issues and solutions:

**Backend won't start:**
- Ensure virtual environment is activated: `source venv/bin/activate`
- Check Python version: `python --version` (need 3.10+)
- Reinstall dependencies: `pip install -r requirements.txt`

**Frontend connection errors:**
- Verify backend is running: `curl http://localhost:8000/health`
- Check `.env` has correct API URL: `VITE_API_URL=http://localhost:8000`
- Look for CORS errors in browser console (F12)

**Tests failing:**
- Backend: Ensure test project exists: `python tests/fixtures/create_test_project.py`
- Frontend: Install Playwright browsers: `npx playwright install`
- Both servers must be running for E2E tests

See [QUICKSTART.md](QUICKSTART.md) for comprehensive troubleshooting.

## Use Cases

### For LCA Practitioners
- Browse and explore existing Brightway databases
- Search for specific activities across projects
- View activity exchanges and relationships
- **Calculate environmental impacts with multiple LCIA methods**
- **Identify environmental hotspots through contribution analysis**
- Compare data across different databases

### For Developers
- Learn modern web development with Python and React
- Understand Brightway data structure programmatically
- Build custom LCA tools on top of the API
- Extend with new features (calculations, visualizations, etc.)

### For Researchers
- Quickly navigate large LCA databases
- **Perform Life Cycle Impact Assessments with standardized methods**
- **Analyze contribution of activities to total environmental impact**
- Export and analyze activity data
- Integrate with other research tools
- Build custom workflows

## Requirements

### System Requirements
- **OS**: macOS, Linux, Windows 10/11
- **RAM**: 2GB minimum, 4GB recommended
- **Disk**: 500MB + Brightway database storage

### Software Requirements
- **Python**: 3.10, 3.11, 3.12, or 3.13
- **Node.js**: 24.10 or later (specified in `.nvmrc`)
- **Rust**: Latest stable (for Tauri desktop builds)
- **Browser**: Modern browser (Chrome, Firefox, Safari, Edge)

## License

MIT License - see LICENSE file for details

## Support

- **Documentation**: See docs linked above
- **Issues**: Check QUICKSTART.md troubleshooting section
- **API Reference**: http://localhost:8000/docs (when running)
- **Test Examples**: See `backend/tests/` and `frontend/e2e/` for usage examples

## Acknowledgments

Built with:
- [Brightway2](https://brightway.dev/) - The LCA framework
- [FastAPI](https://fastapi.tiangolo.com/) - Modern Python web framework
- [React](https://react.dev/) - UI library
- [Vite](https://vitejs.dev/) - Build tool
- [Tailwind CSS](https://tailwindcss.com/) - CSS framework
- [Playwright](https://playwright.dev/) - E2E testing

## Roadmap

**Phase 1 (✅ Complete)** - Single-user MVP
- Basic browsing of projects, databases, activities
- Search and pagination
- Activity detail view

**Phase 1.5 (✅ Complete)** - Enhanced UX
- Project switching
- Fuzzy search
- Activity modal with exchanges
- Comprehensive E2E tests
- Docker deployment

**Phase 3.1 (✅ Complete)** - LCA Calculations
- List available LCIA methods
- Calculate environmental impacts
- Contribution analysis (top 10 activities)
- Scientific notation support for results

**Phase 3.2 (🔜 Next)** - Results Visualization
- Bar and pie charts
- Export to CSV/Excel
- Comparison views
- Save configurations

**Phase 3.3 (✅ Complete)** - Inventory Management
- ✅ Add exchanges to activities with search
- ✅ Delete exchanges with confirmation
- ✅ Update exchange parameters
- ✅ Search activities across databases
- 📋 Future: Create/edit/duplicate activities
- 📋 Future: Bulk exchange operations

**Phase 2 (✅ Complete)** - Multi-user
- ✅ JWT authentication and authorization
- ✅ User sessions with Redis
- ✅ Background worker processes
- ✅ Process Manager for session isolation
- ✅ IPC via multiprocessing Queues

---

**Happy exploring! 🌍📊**

For questions or contributions, please refer to the documentation or create an issue.
