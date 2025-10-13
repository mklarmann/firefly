# Web Activity Browser - Quick Start Guide

Get the application running in 5 minutes!

## Prerequisites

- **Python 3.9+** with pip
- **Node.js 22.12+** with npm (use nvm for version management)
- **Git** (for cloning if not already done)
- **nvm** (Node Version Manager) - recommended for managing Node versions

## Step 1: Backend Setup (2 minutes)

```bash
# Navigate to backend directory
cd backend

# Create and activate virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Create test project with sample data
python tests/fixtures/create_test_project.py

# Start the backend server
# IMPORTANT: Use uvicorn, not `python app/main.py`
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

The backend API will be available at **http://localhost:8000**

You can view the API documentation at **http://localhost:8000/docs**

Keep this terminal running and open a new one for the frontend.

## Step 2: Frontend Setup (2 minutes)

```bash
# Navigate to frontend directory (from project root)
cd frontend

# Use the correct Node.js version (nvm will read .nvmrc)
nvm use

# Install dependencies
npm install

# Copy environment configuration
cp .env.example .env

# Start the development server
npm run dev
```

The frontend will be available at **http://localhost:5173**

## Step 3: Use the Application

Open your browser to **http://localhost:5173**

You should see:
1. **Projects Section** - Lists all Brightway projects (test_web_browser will be current)
2. **Databases Section** - Shows databases in the current project
3. **Activities Section** - Click a database to view its activities

### Try These Features:

- **Browse Activities**: Click on "test_energy" database to see 3 activities
- **Search**: Type "coal" or "solar" in the search box to filter activities
- **View Details**: Each activity shows name, code, location, and unit

## Troubleshooting

### Backend Issues

**"No module named 'bw2data'"**
- Make sure you activated the virtual environment
- Run `pip install -r requirements.txt` again

**"Project test_web_browser already exists"**
- This is fine! The test project is already created
- Just start the server with `uvicorn app.main:app --reload --host 0.0.0.0 --port 8000`

**Port 8000 already in use**
- Stop any other process using port 8000
- Or edit `backend/app/core/config.py` to change the port

### Frontend Issues

**"Cannot GET /api/v1/projects/"**
- Make sure the backend is running on http://localhost:8000
- Check that `.env` has `VITE_API_URL=http://localhost:8000`

**Blank page or connection errors**
- Check browser console for errors (F12)
- Verify backend is running and responding at http://localhost:8000/docs

**npm install fails**
- Try clearing npm cache: `npm cache clean --force`
- Delete `node_modules` and try again: `rm -rf node_modules && npm install`

**Node.js version warnings**
- Make sure you have Node.js 22.12+ installed
- Use nvm to install the correct version: `nvm install 22.12`
- The project includes `.nvmrc` file that locks the Node version
- Run `nvm use` in the frontend directory to automatically switch

## What's Next?

Now that the application is running, you can:

1. **Connect Your Own Data**: Edit `backend/app/core/config.py` to point to your Brightway directory
2. **Explore the API**: Visit http://localhost:8000/docs for interactive API documentation
3. **Customize the UI**: Edit files in `frontend/src/` to modify the interface
4. **Run Tests**: In backend directory, run `pytest tests/integration/ -v`

## Project Structure

```
web-activity-browser/
├── backend/          # FastAPI backend with Brightway integration
│   ├── app/         # Application code
│   ├── tests/       # Integration tests
│   └── README.md    # Backend documentation
├── frontend/        # React frontend
│   ├── src/         # Source code
│   └── README.md    # Frontend documentation
├── QUICKSTART.md    # This file
└── IMPLEMENTATION_STATUS.md  # Current status
```

## Getting Help

- **Backend API Documentation**: http://localhost:8000/docs
- **Backend README**: `backend/README.md`
- **Frontend README**: `frontend/README.md`
- **Implementation Status**: `IMPLEMENTATION_STATUS.md`

## Stopping the Application

1. **Frontend**: Press `Ctrl+C` in the terminal running `npm run dev`
2. **Backend**: Press `Ctrl+C` in the terminal running `uvicorn`
3. **Deactivate virtualenv**: Run `deactivate` in the backend terminal

---

**Congratulations!** You now have a working Web Activity Browser for Brightway LCA data! 🎉
