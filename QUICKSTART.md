# Web Activity Browser - Quick Start Guide

This guide will help you set up and run the Web Activity Browser on any machine from scratch.

## Prerequisites

Before you begin, ensure you have the following installed:

### Required Software

1. **Python 3.10 or later** (Python 3.13 recommended)
   ```bash
   # Check your Python version
   python3 --version
   # or
   python --version
   ```
   - Download from: https://www.python.org/downloads/
   - Make sure `pip` is included (usually installed automatically)

2. **Node.js 18 or later**
   ```bash
   # Check your Node.js version
   node --version
   npm --version
   ```
   - Download from: https://nodejs.org/
   - LTS version recommended

3. **Git** (optional, for cloning)
   ```bash
   # Check if Git is installed
   git --version
   ```
   - Download from: https://git-scm.com/downloads

### System Requirements

- **OS**: macOS, Linux, or Windows 10/11
- **RAM**: 2GB minimum, 4GB recommended
- **Disk Space**: ~500MB for dependencies + your Brightway database storage

## Installation Steps

### Step 1: Get the Code

If you cloned the repository:
```bash
cd web-activity-browser
```

If you extracted from a zip file, navigate to the project directory.

### Step 2: Set Up the Backend

#### Option A: Using uv (Recommended - Faster!)

[uv](https://github.com/astral-sh/uv) is a fast Python package manager that simplifies dependency management.

```bash
# Navigate to the backend directory
cd backend

# Install uv if you haven't already (one-time setup)
# macOS/Linux:
curl -LsSf https://astral.sh/uv/install.sh | sh

# Windows (PowerShell):
# irm https://astral.sh/uv/install.ps1 | iex

# Install dependencies and create virtual environment (all in one step!)
uv sync

# That's it! uv automatically creates and manages the virtual environment.
```

**Expected output:** uv will create `.venv` and install all packages quickly.

#### Option B: Traditional venv Approach

```bash
# Navigate to the backend directory
cd backend

# Create a Python virtual environment
python3 -m venv venv

# Activate the virtual environment
# On macOS/Linux:
source venv/bin/activate

# On Windows (Command Prompt):
venv\Scripts\activate.bat

# On Windows (PowerShell):
venv\Scripts\Activate.ps1

# Upgrade pip (recommended)
pip install --upgrade pip

# Install all Python dependencies
pip install -r requirements.txt
```

**Expected output:** You should see packages being installed, including `bw2data`, `fastapi`, `uvicorn`, etc.

**Create test data:**
```bash
# If using uv:
uv run python tests/fixtures/create_test_project.py

# If using traditional venv (make sure it's activated first):
python tests/fixtures/create_test_project.py
```

**Expected output:**
```
Created test project: test_web_browser
Created 3 biosphere flows
Created 3 technosphere activities
Test project 'test_web_browser' created successfully!
```

**Start the backend server:**
```bash
# If using uv:
uv run python app/main.py

# If using traditional venv (make sure it's activated first):
python app/main.py
```

**Expected output:**
```
INFO:     Starting Web Activity Browser v0.1.0
INFO:     Brightway directory: /Users/<your-username>/.local/share/Brightway3
INFO:     Initialized with project: default
INFO:     Uvicorn running on http://0.0.0.0:8000 (Press CTRL+C to quit)
```

✅ **Backend is now running!** Keep this terminal window open.

**Test the backend** (optional, in a new terminal):
```bash
# Simple health check
curl http://localhost:8000/health

# Should return: {"status":"healthy","version":"0.1.0"}
```

You can also visit **http://localhost:8000/docs** in your browser to see the interactive API documentation.

### Step 3: Set Up the Frontend

Open a **NEW terminal window or tab** (keep the backend running in the first one).

```bash
# Navigate to the frontend directory from the project root
cd frontend

# Use the correct Node.js version (24.10+)
# If you have nvm installed:
nvm use  # Reads from .nvmrc file

# Install Node.js dependencies
npm install
```

**Expected output:** npm will install ~260 packages. This may take 1-2 minutes.

**Create environment configuration:**
```bash
# Copy the example environment file
cp .env.example .env

# The default settings should work, but you can edit .env if needed
# It should contain: VITE_API_URL=http://localhost:8000
```

**Start the frontend development server:**
```bash
npm run dev
```

**Expected output:**
```
  VITE v7.x.x  ready in xxx ms

  ➜  Local:   http://localhost:5174/
  ➜  Network: use --host to expose
  ➜  press h + enter to show help
```

✅ **Frontend is now running!**

### Step 4: Access the Application

1. Open your web browser
2. Navigate to: **http://localhost:5174**

You should see the Web Activity Browser with three main sections:

1. **Projects** - Shows Brightway projects (you'll see "test_web_browser" and possibly others)
2. **Databases** - Shows databases in the current project
3. **Activities** - Click a database to see its activities

## Verifying Everything Works

### Test the UI

1. In the **Projects** section, you should see "test_web_browser" with a "Current" badge
2. In the **Databases** section, click on "test_energy"
3. The **Activities** section should show 3 energy activities:
   - electricity, coal
   - electricity, natural gas
   - electricity, solar PV

4. **Try the search**: Type "solar" in the search box - it should filter to show only the solar activity
5. **Click an activity**: Click on any activity row to open a detailed modal showing exchanges

If all of this works, **congratulations! Your setup is complete!** 🎉

## Common Issues and Solutions

### Backend Issues

#### Issue: `python3: command not found`
**Solution:** Try `python` instead of `python3`:
```bash
python --version  # Check if this works
python -m venv venv  # Use this to create venv
```

#### Issue: `No module named 'bw2data'` or other import errors
**Solution:** Make sure you:
1. Activated the virtual environment (you should see `(venv)` in your prompt)
2. Installed requirements: `pip install -r requirements.txt`

```bash
# Re-activate if needed
source venv/bin/activate  # macOS/Linux
venv\Scripts\activate  # Windows

# Re-install if needed
pip install -r requirements.txt
```

#### Issue: `pydantic` or `pytest` version conflicts
**Solution:** The requirements.txt specifies versions that work with Python 3.13. If you have issues:
```bash
# Install with no cache
pip install --no-cache-dir -r requirements.txt

# Or upgrade specific packages
pip install --upgrade pydantic pytest-asyncio
```

#### Issue: Permission denied when creating Brightway directory
**Solution:** The app creates `~/.local/share/Brightway3` by default. Ensure you have permissions:
```bash
# Create the directory manually
mkdir -p ~/.local/share/Brightway3

# Or on Windows:
mkdir %USERPROFILE%\.local\share\Brightway3
```

#### Issue: Port 8000 already in use
**Solution:** Another application is using port 8000. Either stop it or change the port:
```bash
# Find what's using port 8000 (macOS/Linux)
lsof -ti:8000

# Kill it (if safe to do so)
kill $(lsof -ti:8000)

# Or run backend on different port
uvicorn app.main:app --host 0.0.0.0 --port 8001
```

#### Issue: Test project creation fails
**Solution:** If the test project already exists:
```bash
# This is actually fine - just start the server
python app/main.py

# Or delete and recreate
# You'll need to delete the Brightway project manually through Brightway
```

### Frontend Issues

#### Issue: `npm: command not found`
**Solution:** Node.js is not installed or not in PATH
- Install from https://nodejs.org/
- Restart your terminal after installation
- On Windows, you may need to restart your computer

#### Issue: `EACCES` permission errors during `npm install`
**Solution:** npm permissions issue. Don't use `sudo`! Instead:
```bash
# Option 1: Use Node Version Manager (recommended)
# On macOS/Linux:
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
nvm install 18
nvm use 18

# On Windows: Download nvm-windows from
# https://github.com/coreybutler/nvm-windows/releases

# Option 2: Fix npm permissions
mkdir ~/.npm-global
npm config set prefix '~/.npm-global'
echo 'export PATH=~/.npm-global/bin:$PATH' >> ~/.bashrc
source ~/.bashrc
```

#### Issue: Port 5174 already in use
**Solution:** Vite will automatically try the next port (5175, 5176, etc.). Check the output:
```
➜  Local:   http://localhost:5175/  # Note the different port!
```
Just use whatever port Vite selects.

#### Issue: CORS errors in browser console
**Problem:** You see errors like "blocked by CORS policy"

**Solution:** Check backend CORS configuration:
1. Ensure backend is running
2. Backend should already be configured for ports 5173, 5174, and 5175
3. If you're on a different port, edit `backend/app/core/config.py`:
   ```python
   BACKEND_CORS_ORIGINS: list = [
       "http://localhost:5173",
       "http://localhost:5174",
       "http://localhost:5175",
       "http://localhost:5176",  # Add your port if needed
   ]
   ```
4. Restart the backend server (it will auto-reload if using `--reload` flag)

#### Issue: "Failed to fetch" or "Network Error"
**Solution:**
1. **Check backend is running:** Visit http://localhost:8000/health
2. **Check .env file:** Ensure `frontend/.env` contains:
   ```
   VITE_API_URL=http://localhost:8000
   ```
3. **Restart frontend:** After changing `.env`, restart with `npm run dev`

#### Issue: Blank page or React errors
**Solution:** Clear caches and rebuild:
```bash
# Stop the dev server (Ctrl+C)
# Clear caches
rm -rf node_modules/.vite

# On Windows:
rmdir /s node_modules\.vite

# Restart
npm run dev
```

### Platform-Specific Issues

#### macOS: SSL Certificate Errors
```bash
# Install Python SSL certificates
/Applications/Python\ 3.*/Install\ Certificates.command
```

#### Windows: PowerShell Script Execution
If you get "running scripts is disabled":
```powershell
# Run PowerShell as Administrator
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

#### Windows: Long path names
If npm install fails with path length errors:
```cmd
# Run as Administrator
git config --system core.longpaths true
```

#### Linux: Missing Development Tools
```bash
# Ubuntu/Debian
sudo apt-get update
sudo apt-get install build-essential python3-dev python3-venv

# Fedora/RHEL
sudo dnf install gcc gcc-c++ python3-devel

# Arch Linux
sudo pacman -S base-devel python
```

## Running Tests

### Backend Integration Tests

```bash
cd backend
source venv/bin/activate  # or venv\Scripts\activate on Windows
pytest tests/integration/ -v
```

**Expected:** 11 tests should pass

### Frontend E2E Tests

```bash
cd frontend

# First time: Install Playwright browsers (one-time setup)
npx playwright install

# Make sure backend is running, then:
npm run test:e2e
```

**Expected:** 18 tests should pass

For interactive testing:
```bash
npm run test:e2e:ui
```

## Next Steps

### Explore the Application

1. **Switch Projects**: Click on different projects to switch between them
2. **Browse Databases**: Each project can have multiple databases
3. **Search Activities**: Use fuzzy search (works with typos!)
4. **View Details**: Click activities to see their exchanges
5. **Pagination**: Navigate through large datasets with pagination controls

### Use Your Own Brightway Data

The application automatically uses your Brightway installation at:
- **macOS/Linux**: `~/.local/share/Brightway3`
- **Windows**: `%USERPROFILE%\.local\share\Brightway3`

Any existing Brightway projects will automatically appear in the Projects list.

To use a different Brightway directory:
```bash
cd backend
echo "BRIGHTWAY2_DIR=/path/to/your/brightway/data" > .env
```
Then restart the backend.

### Development

When making changes:
- **Backend changes**: Server auto-reloads (hot reload enabled)
- **Frontend changes**: Browser updates instantly (Vite HMR)

### Read More Documentation

- **Backend API**: Visit http://localhost:8000/docs
- **Backend Details**: See `backend/README.md`
- **Frontend Details**: See `frontend/README.md`
- **E2E Testing**: See `frontend/e2e/README.md`
- **Project Status**: See `IMPLEMENTATION_STATUS.md`

## Stopping the Application

To shut down:

1. **Frontend terminal**: Press `Ctrl+C`
2. **Backend terminal**: Press `Ctrl+C`
3. **Deactivate venv** (optional): Type `deactivate` in backend terminal

## Daily Development Workflow

Once set up, to start working each day:

```bash
# Terminal 1: Start backend

# If using uv:
cd backend
uv run python app/main.py

# OR if using traditional venv:
cd backend
source venv/bin/activate  # or venv\Scripts\activate on Windows
python app/main.py

# Terminal 2: Start frontend
cd frontend
npm run dev

# Open browser to http://localhost:5173 (or whatever port Vite shows)
```

## Production Deployment

For production deployment, see the respective READMEs:
- Backend: Use Gunicorn + Uvicorn workers
- Frontend: Build static files with `npm run build`
- Security: Change SECRET_KEY, enable HTTPS, set up authentication

## Getting Help

### First Steps
1. Check the error message carefully
2. Look in this troubleshooting section
3. Check browser console (F12 → Console)
4. Check browser network tab (F12 → Network)
5. Check backend terminal output

### Documentation
- **Backend API Docs**: http://localhost:8000/docs (interactive!)
- **Backend README**: `backend/README.md`
- **Frontend README**: `frontend/README.md`
- **Testing Guide**: `frontend/e2e/README.md`

### Common Error Patterns
- **Import errors**: Virtual environment not activated
- **Connection errors**: Backend not running or wrong URL
- **CORS errors**: Port mismatch between frontend and backend config
- **Permission errors**: Don't use `sudo` with npm

## Project Structure

```
web-activity-browser/
├── backend/                      # Python FastAPI backend
│   ├── app/
│   │   ├── api/                 # API endpoints
│   │   ├── core/                # Configuration
│   │   ├── models/              # Pydantic models
│   │   ├── services/            # Brightway integration
│   │   └── main.py             # Application entry point
│   ├── tests/
│   │   ├── fixtures/            # Test data generators
│   │   └── integration/         # Integration tests
│   ├── requirements.txt         # Python dependencies
│   └── README.md
├── frontend/                     # React TypeScript frontend
│   ├── src/
│   │   ├── services/            # API client
│   │   ├── stores/              # Zustand state management
│   │   ├── types/               # TypeScript types
│   │   └── App.tsx             # Main component
│   ├── e2e/                     # Playwright E2E tests
│   ├── package.json             # Node dependencies
│   └── README.md
├── QUICKSTART.md                 # This file
├── IMPLEMENTATION_STATUS.md      # Project status and features
└── README.md                     # Project overview
```

---

**You're all set!** Enjoy exploring your Brightway LCA data with the Web Activity Browser! 🎉🌍
