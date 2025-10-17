# Brightway Firefly - Backend

FastAPI backend for Brightway LCA web interface.

## Prerequisites

- **Python 3.10 or later** (Python 3.13 recommended)
  - Check version: `python3 --version` or `python --version`
  - Download: https://www.python.org/downloads/
- **uv** - Fast Python package installer and environment manager
  - Install: `curl -LsSf https://astral.sh/uv/install.sh | sh` (macOS/Linux)
  - Install: `powershell -c "irm https://astral.sh/uv/install.ps1 | iex"` (Windows)
  - Or via pip: `pip install uv`
  - Docs: https://docs.astral.sh/uv/

## Production Deployment

**The application is live at:** [http://brightway.eaternity.ch](http://brightway.eaternity.ch)

The API documentation for the production deployment is available at: [http://brightway.eaternity.ch/docs](http://brightway.eaternity.ch/docs)

## Quick Start

### 1. Install Dependencies with uv

```bash
# uv automatically creates a virtual environment and installs dependencies
# from pyproject.toml
uv sync
```

This will:
- Read `.python-version` and use Python 3.13
- Create a `.venv` virtual environment
- Install all dependencies from `pyproject.toml`
- Generate/update `uv.lock` for reproducible installs

### 2. Activate Virtual Environment (Optional)

uv commands automatically use the virtual environment, but you can activate it manually:

```bash
source .venv/bin/activate  # On macOS/Linux
.venv\Scripts\activate.bat  # On Windows (Command Prompt)
.venv\Scripts\Activate.ps1  # On Windows (PowerShell)
```

### 3. Create Test Project

```bash
uv run python tests/fixtures/create_test_project.py
```

This creates a minimal Brightway project called `test_web_browser` with:
- 3 biosphere flows
- 3 energy activities
- Known exchanges for testing

### 4. Run Development Server

```bash
# Using uv run (recommended - automatically uses virtual environment)
uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Or activate the environment first, then run directly
source .venv/bin/activate
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 5. Test the API

Open http://localhost:8000/docs for interactive API documentation.

Or test with curl:

```bash
# Health check
curl http://localhost:8000/health

# List projects
curl http://localhost:8000/api/v1/projects/

# Switch to test project
curl -X POST http://localhost:8000/api/v1/projects/test_web_browser/switch

# List databases
curl http://localhost:8000/api/v1/databases/

# List activities
curl "http://localhost:8000/api/v1/activities/database/test_energy?limit=10"

# Search activities
curl "http://localhost:8000/api/v1/activities/database/test_energy?search=solar"

# Get activity detail
curl http://localhost:8000/api/v1/activities/test_energy/electricity_coal
```

## Running Tests

```bash
# Run all tests (uv automatically uses dev dependencies)
uv run pytest tests/ -v

# Run with coverage
uv run pytest tests/ -v --cov=app --cov-report=html

# Run specific test
uv run pytest tests/integration/test_brightway_service.py::test_get_databases -v

# Run unit tests only
uv run pytest tests/unit/ -v --cov=app

# Run integration tests only
uv run pytest tests/integration/ -v
```

## Project Structure

```
backend/
├── app/
│   ├── api/              # API endpoints
│   │   ├── projects.py
│   │   ├── databases.py
│   │   └── activities.py
│   ├── core/             # Configuration
│   │   └── config.py
│   ├── models/           # Pydantic models
│   │   ├── project.py
│   │   ├── database.py
│   │   └── activity.py
│   ├── services/         # Business logic
│   │   └── brightway_service.py
│   └── main.py          # FastAPI app
├── tests/
│   ├── fixtures/        # Test data
│   │   └── create_test_project.py
│   ├── integration/     # Integration tests
│   └── api/            # API tests
└── requirements.txt
```

## API Endpoints

### Projects
- `GET /api/v1/projects/` - List all projects
- `POST /api/v1/projects/{name}/switch` - Switch to project

### Databases
- `GET /api/v1/databases/` - List databases in current project

### Activities
- `GET /api/v1/activities/database/{db_name}` - List activities (paginated)
  - Query params: `offset`, `limit`, `search`
- `GET /api/v1/activities/{database}/{code}` - Get activity detail

## Environment Variables

Create a `.env` file in the backend directory:

```bash
# Optional - defaults shown
BRIGHTWAY2_DIR=~/.local/share/Brightway3
API_V1_STR=/api/v1
```

## Development

### Code Quality

```bash
# Format code
uv run black app/

# Lint
uv run flake8 app/

# Type check
uv run mypy app/
```

### Managing Dependencies

```bash
# Add a new dependency
uv add package-name

# Add a dev dependency
uv add --dev package-name

# Update all dependencies
uv sync --upgrade

# Remove a dependency
uv remove package-name

# Show installed packages
uv pip list

# Export requirements.txt (for compatibility)
uv pip freeze > requirements.txt
```

### Switching from pip/venv to uv

If you have an existing `venv/` directory:

```bash
# Remove old virtual environment
rm -rf venv/

# Create new environment with uv
uv sync

# uv will create .venv/ and install from pyproject.toml
```

The `requirements.txt` file is kept for reference but is no longer used. All dependencies are now managed in `pyproject.toml`.
