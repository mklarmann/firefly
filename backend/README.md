# Web Activity Browser - Backend

FastAPI backend for Brightway LCA web interface.

## Prerequisites

- **Python 3.10 or later** (Python 3.13 recommended)
  - Check version: `python3 --version` or `python --version`
  - Download: https://www.python.org/downloads/
- **pip** (usually included with Python)
- **Virtual environment support** (included in Python 3.3+)

## Quick Start

### 1. Create Virtual Environment

```bash
# Use python3 on macOS/Linux, python on Windows
python3 -m venv venv

# Activate the virtual environment
source venv/bin/activate  # On macOS/Linux
venv\Scripts\activate.bat  # On Windows (Command Prompt)
venv\Scripts\Activate.ps1  # On Windows (PowerShell)
```

You should see `(venv)` in your terminal prompt when activated.

### 2. Install Dependencies

```bash
pip install -r requirements.txt
```

### 3. Create Test Project

```bash
python tests/fixtures/create_test_project.py
```

This creates a minimal Brightway project called `test_web_browser` with:
- 3 biosphere flows
- 3 energy activities
- Known exchanges for testing

### 4. Run Development Server

```bash
python app/main.py
```

Or using uvicorn directly:

```bash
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
# Install test dependencies (if not already installed)
pip install pytest pytest-asyncio pytest-cov httpx

# Run all tests
pytest tests/ -v

# Run with coverage
pytest tests/ -v --cov=app --cov-report=html

# Run specific test
pytest tests/integration/test_brightway_service.py::test_get_databases -v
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
BRIGHTWAY_DIR=~/.local/share/Brightway3
API_V1_STR=/api/v1
```

## Development

```bash
# Format code
black app/

# Lint
flake8 app/

# Type check
mypy app/
```
