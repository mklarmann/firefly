# Brightway Firefly - Complete Documentation

**Version**: 0.1.0
**Last Updated**: January 2025
**Status**: Phase 3.3 Complete - Production Ready

---

## Table of Contents

1. [Introduction](#introduction)
2. [Project Motivation](#project-motivation)
3. [Project History](#project-history)
4. [Architecture Overview](#architecture-overview)
5. [Feature Set](#feature-set)
6. [Getting Started](#getting-started)
7. [Usage Tutorials](#usage-tutorials)
8. [API Reference](#api-reference)
9. [Development Guide](#development-guide)
10. [Deployment](#deployment)
11. [Troubleshooting](#troubleshooting)
12. [Contributing](#contributing)

---

## Introduction

The **Brightway Firefly** is a modern, web-based interface for exploring and managing Life Cycle Assessment (LCA) data using the [Brightway2 framework](https://brightway.dev/). It provides researchers, practitioners, and students with an intuitive, fast, and accessible way to browse activities, analyze environmental impacts, and edit inventory data—all through a web browser.

### What is Brightway?

Brightway is a Python framework for Life Cycle Assessment calculations. It provides a powerful command-line interface for managing LCA projects, databases, and activities. The Brightway Firefly extends Brightway with a graphical user interface that makes it accessible to users who prefer visual tools over command-line interfaces.

### Why Brightway Firefly?

- **Accessibility**: Access your LCA data from any device with a web browser
- **Modern UI**: Clean, responsive interface built with React and Tailwind CSS
- **Fast**: Client-side pagination and fuzzy search for instant results
- **Multi-User Ready**: Architecture designed to support multiple concurrent users (Phase 2)
- **Open Source**: MIT licensed, free to use and modify

---

## Project Motivation

### The Problem

The original [Activity Browser](https://github.com/LCA-ActivityBrowser/activity-browser) is a powerful desktop application, but it has limitations:

1. **Desktop-Only**: Requires installation on each user's machine
2. **Single-User**: No support for collaborative work
3. **PyQt Dependency**: Complex GUI framework with steep learning curve
4. **Limited Web Access**: No remote access capability

### The Solution

The Brightway Firefly addresses these limitations by providing:

- **Web-Based**: Access from anywhere via browser - no installation required
- **Modern Stack**: React + FastAPI = fast, maintainable, and developer-friendly
- **Multi-User Architecture**: Designed from the ground up to support concurrent users
- **RESTful API**: Enables integration with other tools and custom workflows
- **Progressive Enhancement**: Start simple, add features incrementally

### Design Philosophy

1. **Start with MVP**: Build a working single-user version first
2. **Iterate Based on Feedback**: Add features users actually need
3. **Performance Matters**: Sub-second response times for common operations
4. **Type Safety**: TypeScript + Pydantic = fewer runtime errors
5. **Test Everything**: 29 automated tests ensure reliability

---

## Project History

### Phase 0: Foundation (Week 1 - December 2024)

- ✅ Project structure initialized
- ✅ Docker Compose configuration
- ✅ FastAPI backend with health check
- ✅ React + Vite frontend skeleton
- ✅ Development workflow established

**Outcome**: Basic "Hello World" running in Docker

### Phase 1: Single-User MVP (Weeks 2-4 - December 2024)

- ✅ Brightway integration (projects, databases, activities)
- ✅ RESTful API with 5 core endpoints
- ✅ Pagination and search
- ✅ Activity detail view
- ✅ 11 backend integration tests

**Outcome**: Functional single-user application ready for testing

### Phase 1.5: Enhanced UX (Weeks 5-6 - January 2025)

- ✅ Project switching functionality
- ✅ Fuzzy search with Fuse.js (typo-tolerant)
- ✅ Activity detail modal with color-coded exchanges
- ✅ Client-side pagination (50 items per page)
- ✅ Full pagination controls (First/Previous/Next/Last)
- ✅ 18 Playwright E2E tests
- ✅ Modern UI with shadcn/ui components

**Outcome**: Polished user experience with comprehensive testing

### Phase 3.1: LCA Calculations (Week 7 - January 2025)

- ✅ List LCIA methods endpoint
- ✅ Calculate LCA with bw2calc
- ✅ Contribution analysis (top 10 contributors)
- ✅ Results display with scientific notation
- ✅ Method selection dialog
- ✅ Results visualization component

**Outcome**: Full Life Cycle Impact Assessment capability

### Phase 3.3: Exchange Management (Week 8 - January 2025)

- ✅ Add exchanges to activities with cross-database search
- ✅ Delete exchanges with confirmation dialogs
- ✅ Real-time activity search with 300ms debouncing
- ✅ Edit mode toggle in Materials Flow section
- ✅ Optimistic UI updates with loading states
- ✅ Full CRUD operations on exchanges

**Outcome**: Complete inventory editing functionality

### Current Status (January 2025)

**Phase 3.3 Complete** - Production-ready single-user application with:
- 29 automated tests (11 backend + 18 E2E)
- 12 API endpoints
- Full activity browsing and editing
- LCA calculations with contribution analysis
- Docker deployment (development + production)

---

## Architecture Overview

### High-Level Design

```
┌─────────────────────────────────────────────────────────────┐
│                        Web Browser                          │
│  ┌──────────────────────────────────────────────────────┐  │
│  │    React Frontend (TypeScript)                       │  │
│  │  • Components (UI)                                   │  │
│  │  • Zustand (State)                                   │  │
│  │  • Axios (HTTP)                                      │  │
│  │  • Fuse.js (Search)                                  │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                            ↕ REST API
┌─────────────────────────────────────────────────────────────┐
│                   FastAPI Backend (Python)                  │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  API Layer (FastAPI)                                 │  │
│  │    • Projects, Databases, Activities endpoints       │  │
│  │    • Calculations, Exchange management endpoints     │  │
│  └──────────────────────────────────────────────────────┘  │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  Service Layer                                       │  │
│  │    • brightway_service.py                           │  │
│  │    • lca_service.py                                 │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                            ↕
┌─────────────────────────────────────────────────────────────┐
│              Brightway2 2.4.7 (LCA Framework)              │
│  • Projects Management                                      │
│  • Database Access                                          │
│  • Activity & Exchange CRUD                                 │
│  • LCA Calculations (bw2calc)                               │
│  • Impact Assessment                                        │
└─────────────────────────────────────────────────────────────┘
                            ↕
┌─────────────────────────────────────────────────────────────┐
│            Brightway Data Directory                         │
│    ~/.local/share/Brightway3/                               │
│      ├── default.db (Projects metadata)                     │
│      └── project_name/                                      │
│          ├── project.db (Activities, Exchanges)             │
│          └── ...                                            │
└─────────────────────────────────────────────────────────────┘
```

### Technology Stack

#### Backend
- **FastAPI 0.109.0** - Modern async web framework with auto-documentation
- **Brightway2 2.4.7** - LCA framework (stable, production-ready)
- **Pydantic 2.10+** - Data validation and serialization
- **Uvicorn 0.27.0** - ASGI server
- **Python 3.10+** - Programming language (3.13 recommended)

#### Frontend
- **React 19** - UI library with hooks and concurrent features
- **TypeScript** - Type-safe JavaScript
- **Vite 7** - Fast build tool with hot module reload
- **Tailwind CSS 4** - Utility-first CSS framework
- **Zustand 5** - Lightweight state management
- **Fuse.js 7** - Fuzzy search library
- **Axios** - HTTP client
- **shadcn/ui** - Accessible, customizable UI components

#### Testing & Quality
- **Pytest** - Backend testing framework
- **Playwright 1.56** - E2E browser testing
- **Black** - Python code formatter
- **ESLint** - JavaScript/TypeScript linter

#### Deployment
- **Docker & Docker Compose** - Containerization
- **Nginx** - Production web server (for frontend)
- **Gunicorn** - Production WSGI server (for backend)

### Single-User Architecture (Current)

The current implementation uses a **single-user architecture** where:

1. **Backend** runs as a single FastAPI process
2. **Brightway** operates in the same process with global state
3. **Project switching** works by calling `bd.projects.set_current(project_name)`
4. **No authentication** required (development/single-user mode)

**Characteristics:**
- Simple to deploy and debug
- Fast response times (<100ms for data)
- Perfect for desktop/local use
- Suitable for single-user deployments

### Multi-User Architecture (✅ Implemented)

The multi-user architecture is fully implemented and uses:

1. **Process Manager** (`backend/app/core/process_manager.py`) - Spawns dedicated worker processes per user+project
2. **Worker Processes** (`backend/app/workers/brightway_worker.py`) - Each has its own `bd.projects.current` context
3. **Redis** - Session management and inter-process communication
4. **JWT Authentication** (`backend/app/api/auth.py`) - Token-based user authentication
5. **Request Routing** - Coordinator routes requests to appropriate worker

**Benefits:**
- True concurrent access to different projects
- Complete isolation between users
- No expensive project switching
- Scales to 100+ concurrent users

**Implementation Details:**
- Session key format: `user_id:project_name`
- IPC via multiprocessing Queues (request/response pattern)
- Health checks and auto-restart for worker processes
- Idle session cleanup (default: 1 hour timeout)
- Background task checks sessions every 5 minutes

---

## Feature Set

### Core Features (✅ Complete)

#### 1. Project Management
- **List Projects**: View all Brightway projects with database counts
- **Switch Projects**: Click to switch between projects
- **Current Project Indicator**: Clear visual indication of active project
- **Create New Projects**: Dialog for creating new projects
- **Backup Projects**: Download project backups as .tar.gz files

#### 2. Database Browsing
- **List Databases**: View all databases in current project
- **Database Metadata**: See activity count, dependencies, backend type
- **Quick Selection**: Click to browse activities in database

#### 3. Activity Browsing
- **Paginated Lists**: Browse activities with client-side pagination (50 per page)
- **Full Pagination Controls**: First, Previous, Next, Last buttons
- **Activity Metadata**: Name, code, location, unit displayed
- **Fast Navigation**: Sub-second page transitions
- **Activity Count**: Shows total activities and current page range

#### 4. Fuzzy Search
- **Typo-Tolerant**: Find "electricity" even if you type "electrcity"
- **Partial Matching**: Match on activity names and codes
- **Real-Time**: Results update as you type
- **Threshold-Based**: Configurable match threshold (default: 0.4)
- **Powered by Fuse.js**: Industry-standard fuzzy matching

#### 5. Activity Details
- **Side Panel Modal**: View activity details without losing context
- **Comprehensive Info**: Name, code, location, unit, comment
- **Grouped Exchanges**: Production, Technosphere, Biosphere tabs
- **Color-Coded**: Visual distinction between exchange types
- **Exchange Details**: Amount, unit, input activity, location
- **Metadata Display**: All activity attributes accessible

#### 6. LCA Calculations
- **Method Selection**: Choose from all available LCIA methods
  - IPCC 2021 (climate change)
  - ReCiPe 2016 (multiple impact categories)
  - CML 2001 (classic methods)
  - And more based on installed impact methods
- **Functional Unit**: Select activity and amount
- **Impact Calculation**: Uses bw2calc for accurate results
- **Scientific Notation**: Proper formatting for very small/large values
- **Contribution Analysis**: Top 10 contributing activities with percentages
- **Visual Indicators**: Color-coded contribution bars

#### 7. Exchange Management
- **Add Exchanges**: Add new flows to activities
  - Cross-database search
  - Real-time search with debouncing (300ms)
  - Exchange type selection (technosphere/biosphere/production)
  - Amount input with unit display
- **Delete Exchanges**: Remove flows from activities
  - Confirmation dialog
  - Loading states
  - Optimistic UI updates
- **Edit Mode**: Toggle button for edit/view modes
- **Activity Search**: Search across all databases for activities
- **Persistent Changes**: All modifications saved to Brightway database

### UI/UX Features

#### Modern Interface
- **Responsive Design**: Works on desktop, tablet, and mobile
- **Dark Mode Compatible**: Styling supports dark mode themes
- **Accessible**: ARIA labels, keyboard navigation, screen reader support
- **Loading States**: Clear feedback during operations
- **Error Handling**: User-friendly error messages
- **Confirmation Dialogs**: Prevent accidental destructive actions

#### Performance
- **Sub-Second Response**: <100ms for data retrieval
- **Client-Side Pagination**: Instant page transitions
- **Debounced Search**: Reduces API calls during typing
- **Optimistic Updates**: UI updates before API confirmation
- **Caching**: React Query caches data for faster navigation

---

## Getting Started

### Prerequisites

#### System Requirements
- **Operating System**: macOS, Linux, or Windows 10/11
- **RAM**: 2GB minimum, 4GB recommended
- **Disk Space**: 500MB for dependencies + Brightway database storage

#### Software Requirements
- **Python 3.10+** (3.13 recommended)
  - Check: `python3 --version` or `python --version`
  - Download: https://www.python.org/downloads/
- **Node.js 18+** (24.10+ recommended)
  - Check: `node --version`
  - Download: https://nodejs.org/
- **Git** (optional, for cloning)
  - Check: `git --version`
  - Download: https://git-scm.com/downloads

### Installation Methods

#### Option 1: Desktop Application (Easiest)

Download pre-built installers from the [GitLab Releases page](https://gitlab.com/eaternity/brightcon/web-activity-browser/-/releases/permalink/latest):

**Official Download Links (Latest Release):**

- **macOS** (Apple Silicon + Intel universal binary):
  - [Download latest macOS installer (.dmg)](https://gitlab.com/eaternity/brightcon/web-activity-browser/-/releases/permalink/latest/downloads/binaries/Activity-Browser-macos-universal.dmg)
  - **Important**: See [MACOS_INSTALLATION.md](MACOS_INSTALLATION.md) for security workaround (right-click → Open first time)

- **Windows** (x64):
  - [Download latest Windows installer (.msi)](https://gitlab.com/eaternity/brightcon/web-activity-browser/-/releases/permalink/latest/downloads/binaries/Activity-Browser-windows-x64.msi)

- **Linux** (Debian/Ubuntu x64):
  - [Download latest Linux package (.deb)](https://gitlab.com/eaternity/brightcon/web-activity-browser/-/releases/permalink/latest/downloads/binaries/activity-browser_amd64.deb)
  - Install with: `sudo dpkg -i activity-browser_*_amd64.deb`

**Web Application** (No installation required):

Alternatively, access the application directly in your browser at: **[http://brightway.eaternity.ch](http://brightway.eaternity.ch)**

> **Note**: The download links above always point to the latest release. For specific versions, visit the [Releases page](https://gitlab.com/eaternity/brightcon/web-activity-browser/-/releases).

#### Option 2: Docker (Recommended for Development)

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

See [DOCKER.md](DOCKER.md) for complete Docker documentation.

#### Option 3: Local Development

See [QUICKSTART.md](QUICKSTART.md) for detailed setup instructions.

**Quick Setup:**

```bash
# Backend (using uv - recommended)
cd backend
uv sync  # Installs dependencies and creates virtual environment
uv run python tests/fixtures/create_test_project.py  # Create test data
uv run python app/main.py  # Start backend server

# Frontend (in a new terminal)
cd frontend
nvm use  # Use Node.js 24.10+ (reads from .nvmrc)
npm install
cp .env.example .env
npm run dev
```

Visit **http://localhost:5174** to use the application!

---

## Usage Tutorials

### Tutorial 1: Browse Your First Project

**Goal**: Explore a Brightway project and view activities

1. **Launch the Application**
   - Open http://localhost:5174 in your browser
   - The main interface has a sidebar and main content area

2. **Select a Project**
   - In the sidebar, find the **"Project"** section
   - Click the dropdown showing your current project
   - Select "test_web_browser" (or any project you have)
   - The page reloads with the new project active

3. **Browse Databases**
   - In the navigation sidebar, expand **"Activity Browser"**
   - Click on **"Browser v1"**
   - You'll see a table of all databases in the project

4. **View Activities**
   - Click on the "test_energy" database
   - A table of activities appears showing:
     - Name (e.g., "electricity, coal")
     - Code (internal identifier)
     - Location (geographic location)
     - Unit (e.g., "kWh")

5. **Paginate Through Activities**
   - If there are more than 50 activities, use pagination controls at the bottom:
     - "First" - Jump to first page
     - "Previous" - Go back one page
     - "Next" - Go forward one page
     - "Last" - Jump to last page
   - Page info shows "Showing 1-50 of 150" etc.

**✅ Success**: You can now browse projects, databases, and activities!

---

### Tutorial 2: Search for Activities

**Goal**: Use fuzzy search to find specific activities

1. **Open a Database**
   - Follow Tutorial 1 to open a database with activities
   - You should see the activities table

2. **Use the Search Box**
   - At the top of the activities table, find the search input
   - Type "solar" (or any keyword from your data)
   - Results filter in real-time as you type

3. **Try Fuzzy Search**
   - Try typing with a typo: "electrcity" (missing 'i')
   - The search will still find "electricity" activities
   - This works because of Fuse.js fuzzy matching

4. **Clear the Search**
   - Click the X in the search box (or delete the text)
   - All activities reappear

5. **Search by Code**
   - Search also works on activity codes
   - Try typing a code fragment like "coal"
   - Activities with that code fragment are shown

**💡 Tips**:
- Fuzzy search has a threshold of 0.4 (0 = exact, 1 = anything)
- Searches both name and code fields
- Not case-sensitive
- Works on the current page of activities (50 items)

**✅ Success**: You can now find activities quickly even with typos!

---

### Tutorial 3: View Activity Details

**Goal**: Explore activity details and exchanges

1. **Find an Activity**
   - Follow Tutorial 1 or 2 to get to the activities table
   - Pick any activity (e.g., "electricity, coal")

2. **Open Activity Detail**
   - Click on the activity row
   - A side panel slides in from the right showing activity details
   - Header shows: Name, Location, Unit

3. **View Basic Information**
   - **Comment**: Description of the activity
   - **Code**: Internal identifier
   - **Database**: Source database name
   - **Location**: Geographic location

4. **Explore Exchanges (Materials Flow)**
   - Click the **"Materials Flow"** tab
   - Exchanges are grouped into three categories:

   **Production Exchanges** (Green):
   - What this activity produces
   - Usually one exchange with amount 1.0
   - Example: "electricity, coal" produces 1 kWh

   **Technosphere Exchanges** (Blue):
   - Inputs from other economic activities
   - Example: "transport, freight train" (0.05 tkm)
   - Shows: Name, Amount, Unit, Database, Location

   **Biosphere Exchanges** (Orange):
   - Inputs/outputs to/from environment
   - Example: "Carbon dioxide, fossil" (0.95 kg)
   - Shows: Name, Amount, Unit

5. **Close the Detail Panel**
   - Click the X in the top-right corner
   - Or click outside the panel
   - Returns to activities table

**✅ Success**: You can now view detailed activity information and exchanges!

---

### Tutorial 4: Calculate Environmental Impacts

**Goal**: Perform a Life Cycle Impact Assessment (LCA)

**Prerequisites**: Your project must have impact methods installed (e.g., IPCC 2021, ReCiPe). The test project doesn't have these, so use a real project like one with ecoinvent data.

1. **Open an Activity**
   - Follow Tutorial 3 to open activity details
   - Choose an activity you want to assess (e.g., "electricity production, coal")

2. **Start LCA Calculation**
   - In the activity detail panel header, find the **"Calculate LCA"** button
   - Click it to open the calculation dialog

3. **Configure the Calculation**
   - **Functional Unit**: Pre-filled with current activity
   - **Amount**: Enter amount (default 1.0)
     - Example: Enter "10" to calculate impact of 10 kWh
   - **Impact Method**: Click the dropdown
     - Browse available methods (e.g., "IPCC 2021 - climate change")
     - Select your desired method
   - Click **"Calculate"**

4. **View Results**
   - A loading spinner appears (calculation takes 1-5 seconds)
   - Results dialog opens showing:

   **Total Impact**:
   - Large number with unit (e.g., "3.45e-4 kg CO2 eq")
   - Method name reminder

   **Top Contributors**:
   - Table of top 10 contributing activities
   - Columns: Activity Name, Impact, Percentage
   - Visual bars show relative contribution
   - Example:
     ```
     1. Coal extraction         1.23e-4 kg CO2 eq (35.6%) ████████
     2. Electricity production  9.87e-5 kg CO2 eq (28.6%) ███████
     3. Transport, coal         4.56e-5 kg CO2 eq (13.2%) ███
     ```

5. **Interpret Results**
   - **Total Impact**: Overall environmental burden
   - **Contributors**: Which activities cause the most impact
   - **Percentages**: Relative importance of each contributor
   - **Use Case**: Identify hotspots for improvement

6. **Close Results**
   - Click **"Close"** button
   - Returns to activity detail panel

**💡 Tips**:
- Different methods assess different impacts (climate, toxicity, etc.)
- Larger amounts = proportionally larger impacts
- Top contributors help identify where to focus improvements
- Save results by taking screenshots (export feature coming in Phase 3.2)

**✅ Success**: You can now calculate environmental impacts and identify hotspots!

---

### Tutorial 5: Add Exchanges to Activities

**Goal**: Edit an activity's inventory by adding new exchanges

**⚠️ Warning**: This modifies your Brightway database. Only edit activities you own!

1. **Open an Activity**
   - Follow Tutorial 3 to open activity details
   - Navigate to the **"Materials Flow"** section

2. **Enter Edit Mode**
   - In the Materials Flow header, find the **"Edit"** button
   - Click it to enable edit mode
   - Button changes to **"Done"** with an X icon
   - Delete buttons (trash icons) appear next to exchanges
   - **"Add Exchange"** button appears

3. **Start Adding an Exchange**
   - Click the **"Add Exchange"** button
   - A drawer slides up from the bottom

4. **Search for an Activity**
   - In the search box, type an activity name (e.g., "transport")
   - Wait 300ms for debounced search
   - Results appear in a scrollable list showing:
     - Activity name
     - Database name
     - Location
   - **Note**: Searches across all databases in current project

5. **Select an Activity**
   - Click on the desired activity from search results
   - Selected activity appears in a blue highlight box

6. **Configure the Exchange**
   - **Exchange Type**: Choose from dropdown:
     - **Technosphere**: Input from another economic activity
     - **Biosphere**: Input/output to/from environment
     - **Production**: What this activity produces (rare)
   - **Amount**: Enter quantity (e.g., 1.5)
   - **Unit**: Automatically filled from selected activity

7. **Add the Exchange**
   - Click **"Add Exchange"** button
   - Loading spinner appears
   - API saves exchange to Brightway database
   - Drawer closes automatically
   - Activity detail reloads with new exchange visible

8. **Verify the Addition**
   - Scroll to the appropriate section (Technosphere/Biosphere/Production)
   - Find your new exchange in the list
   - Check amount, unit, and input activity name

9. **Exit Edit Mode**
   - Click **"Done"** button to disable edit mode
   - Delete buttons disappear
   - "Add Exchange" button disappears
   - Section returns to read-only view

**💡 Tips**:
- Search is fuzzy - works with typos
- If no results, check spelling or try a shorter search term
- Amount can have decimals (e.g., 0.05, 1.5)
- Changes are permanent - there's no undo yet
- Verify your changes before exiting edit mode

**✅ Success**: You can now add exchanges to activities!

---

### Tutorial 6: Delete Exchanges from Activities

**Goal**: Remove unwanted exchanges from an activity's inventory

**⚠️ Warning**: Deletion is permanent! Confirm you want to remove the exchange.

1. **Open an Activity and Enter Edit Mode**
   - Follow Tutorial 5 steps 1-2 to open activity and enable edit mode
   - Red trash icons appear next to each exchange

2. **Identify the Exchange to Delete**
   - Scroll through Production, Technosphere, and Biosphere sections
   - Find the exchange you want to remove
   - Note: You should not delete production exchanges unless you know what you're doing

3. **Delete the Exchange**
   - Click the red trash icon next to the exchange
   - A confirmation dialog appears:
     ```
     Delete exchange 'transport, freight train'?
     ```
   - Click **"OK"** to confirm deletion
   - Or **"Cancel"** to abort

4. **Wait for Deletion**
   - Trash icon changes to a loading spinner
   - API removes exchange from Brightway database (typically 100-500ms)
   - Activity detail reloads
   - Exchange disappears from the list

5. **Verify the Deletion**
   - Check that the exchange is no longer visible
   - Remaining exchanges are still present

6. **Exit Edit Mode**
   - Click **"Done"** button
   - Section returns to read-only view

**💡 Tips**:
- Be careful with production exchanges - usually shouldn't delete
- Confirmation dialog prevents accidental deletions
- If you delete by mistake, you'll need to re-add manually (no undo yet)
- Consider backing up your project before bulk deletions

**✅ Success**: You can now remove exchanges from activities!

---

### Tutorial 7: Switch Between Projects

**Goal**: Work with multiple Brightway projects

1. **Access Project Selector**
   - In the sidebar, find the **"Project"** section
   - You'll see your current project name in a dropdown button

2. **Open the Project List**
   - Click the project dropdown button
   - A searchable list of projects appears

3. **Search for a Project** (optional)
   - If you have many projects, use the search box at the top
   - Type part of the project name
   - List filters in real-time

4. **Select a New Project**
   - Click on the desired project name
   - A checkmark appears next to the current project
   - Click to switch to a different project

5. **Wait for Switch**
   - A loading indicator appears
   - Backend switches Brightway context (typically 1-2 seconds)
   - Page updates automatically

6. **Verify the Switch**
   - Dropdown button shows the new project name
   - Databases list updates to show databases in the new project
   - If viewing activities, they'll be from the new project's databases

**💡 Tips**:
- Switching projects refreshes all data
- Any unsaved work in edit mode will be lost
- Projects are independent - databases don't share between them
- Current project is saved in browser state (persists across refreshes)

**✅ Success**: You can now work with multiple projects!

---

### Tutorial 8: Create a New Project

**Goal**: Create a new Brightway project through the UI

1. **Access Project Controls**
   - In the sidebar **"Project"** section
   - Below the project dropdown, find the **"New Project"** button

2. **Open Creation Dialog**
   - Click **"New Project"**
   - A dialog appears with a form

3. **Name Your Project**
   - **Project Name**: Enter a unique name (e.g., "my_research_project")
   - **Rules**:
     - No spaces (use underscores or hyphens)
     - Letters, numbers, underscores, hyphens only
     - Must be unique across all projects

4. **Create the Project**
   - Click **"Create Project"** button
   - Backend creates the project in Brightway
   - Dialog closes automatically
   - New project appears in the project list

5. **Verify Creation**
   - Open the project dropdown
   - Your new project is in the list
   - Switch to it if desired
   - It will be empty (no databases yet)

**💡 Tips**:
- Empty projects are useful for:
  - Importing new databases
  - Testing modifications
  - Separating different research topics
- Project names cannot be changed after creation
- Projects can be deleted via Brightway CLI if needed

**✅ Success**: You can now create new projects!

---

### Tutorial 9: Backup a Project

**Goal**: Download a backup of your project data

1. **Select Project to Backup**
   - Ensure the project you want to backup is currently active
   - Check the project dropdown in the sidebar

2. **Access Backup Function**
   - In the **"Project"** section of sidebar
   - Find the **"Backup Project"** button (with download icon)

3. **Start Backup**
   - Click **"Backup Project"**
   - Button text changes to "Backing up..."
   - Backend creates a .tar.gz archive of the project

4. **Download the Backup**
   - After 1-10 seconds (depends on project size)
   - Browser automatically downloads the file
   - Filename format: `{project_name}_backup_{date}.tar.gz`
   - Example: `test_web_browser_backup_2025-01-15.tar.gz`

5. **Store the Backup Safely**
   - Save the file to a secure location
   - Consider cloud storage or external drive
   - Keep backups before major changes

**💡 Tips**:
- Backups include:
  - All databases in the project
  - Activities and exchanges
  - Project metadata
- Backups do NOT include:
  - Other projects
  - Calculated results (those are generated on-the-fly)
- Restore backups using Brightway CLI: `bw2 project restore <file>`

**✅ Success**: You can now backup your projects!

---

### Tutorial 10: Use the Graph Browser

**Goal**: Visualize activity relationships as an interactive graph

1. **Access Graph Browser**
   - In the sidebar, expand **"Activity Browser"**
   - Click on **"Graph Browser"**

2. **Navigate the Interface**
   - The graph browser shows an interactive canvas
   - Activities are represented as nodes
   - Exchanges are shown as edges connecting nodes

3. **Explore the Graph**
   - **Pan**: Click and drag on empty canvas space
   - **Zoom**: Use mouse wheel or pinch gestures
   - **Select Activity**: Click on a node
   - **View Details**: Selected activity info appears in side panel

4. **Use Graph Features**
   - Visualize supply chains and dependencies
   - Identify key supplier activities
   - Understand complex relationships

**💡 Note**: Graph Browser is in development. Features may vary.

**✅ Success**: You can now visualize activity relationships!

---

## API Reference

### Base URL

```
http://localhost:8000/api/v1
```

### Authentication

Currently no authentication required (single-user mode).
Phase 2 will add JWT token authentication.

### Endpoints

#### Projects

##### `GET /api/v1/projects/`

List all Brightway projects.

**Response:**
```json
[
  {
    "name": "test_web_browser",
    "current": true,
    "num_databases": 1,
    "databases": ["test_energy"]
  }
]
```

##### `POST /api/v1/projects/{name}/switch`

Switch to a different project.

**Parameters:**
- `name` (path) - Project name

**Response:**
```json
{
  "success": true,
  "project": "test_web_browser",
  "num_databases": 1
}
```

#### Databases

##### `GET /api/v1/databases/`

List databases in current project.

**Response:**
```json
[
  {
    "name": "test_energy",
    "num_activities": 3,
    "depends": [],
    "backend": "sqlite"
  }
]
```

#### Activities

##### `GET /api/v1/activities/database/{database_name}`

List activities in a database with pagination and search.

**Parameters:**
- `database_name` (path) - Database name
- `offset` (query, optional) - Pagination offset (default: 0)
- `limit` (query, optional) - Items per page (default: 100, max: 1000)
- `search` (query, optional) - Search term for name/code

**Response:**
```json
{
  "activities": [
    {
      "key": ["test_energy", "electricity_coal"],
      "name": "electricity, coal",
      "code": "electricity_coal",
      "unit": "kWh",
      "location": "US",
      "database": "test_energy"
    }
  ],
  "pagination": {
    "offset": 0,
    "limit": 100,
    "total": 3,
    "has_more": false
  }
}
```

##### `GET /api/v1/activities/{database}/{code}`

Get detailed activity information including exchanges.

**Parameters:**
- `database` (path) - Database name
- `code` (path) - Activity code

**Response:**
```json
{
  "key": ["test_energy", "electricity_coal"],
  "name": "electricity, coal",
  "code": "electricity_coal",
  "unit": "kWh",
  "location": "US",
  "comment": "Coal-fired electricity production",
  "database": "test_energy",
  "exchanges": {
    "production": [
      {
        "amount": 1.0,
        "unit": "kWh",
        "input_key": ["test_energy", "electricity_coal"],
        "input_name": "electricity, coal",
        "input_database": "test_energy",
        "input_location": "US",
        "formula": "",
        "uncertainty_type": 0
      }
    ],
    "technosphere": [],
    "biosphere": [
      {
        "amount": 0.95,
        "unit": "kg",
        "input_key": ["biosphere3", "CO2"],
        "input_name": "Carbon dioxide, fossil",
        "input_database": "biosphere3",
        "input_location": "",
        "formula": "",
        "uncertainty_type": 0
      }
    ]
  },
  "metadata": {}
}
```

##### `GET /api/v1/activities/search`

Search for activities across all databases.

**Parameters:**
- `q` (query) - Search term
- `limit` (query, optional) - Max results (default: 50)

**Response:**
```json
[
  {
    "key": ["test_energy", "electricity_solar"],
    "name": "electricity, solar PV",
    "code": "electricity_solar",
    "unit": "kWh",
    "location": "US",
    "database": "test_energy"
  }
]
```

##### `POST /api/v1/activities/{database}/{code}/exchanges`

Add a new exchange to an activity.

**Parameters:**
- `database` (path) - Database name
- `code` (path) - Activity code

**Request Body:**
```json
{
  "input_database": "test_energy",
  "input_code": "electricity_solar",
  "amount": 0.5,
  "type": "technosphere",
  "unit": "kWh",
  "formula": "",
  "uncertainty_type": 0
}
```

**Response:** Updated `ActivityDetail` object

##### `DELETE /api/v1/activities/{database}/{code}/exchanges/{input_database}/{input_code}`

Delete an exchange from an activity.

**Parameters:**
- `database` (path) - Activity's database name
- `code` (path) - Activity code
- `input_database` (path) - Exchange input's database name
- `input_code` (path) - Exchange input's code

**Response:**
```json
{
  "success": true,
  "message": "Exchange deleted successfully",
  "exchanges_remaining": 5
}
```

##### `PUT /api/v1/activities/{database}/{code}/exchanges/{input_database}/{input_code}`

Update an exchange's parameters.

**Parameters:**
- Same as DELETE endpoint

**Request Body:**
```json
{
  "amount": 1.2,
  "formula": "",
  "uncertainty_type": 0
}
```

**Response:** Updated `ActivityDetail` object

#### Calculations

##### `GET /api/v1/calculations/methods`

List available LCIA methods.

**Response:**
```json
[
  {
    "name": ["IPCC 2021", "climate change", "GWP 100"],
    "unit": "kg CO2 eq",
    "description": "Global Warming Potential"
  }
]
```

##### `POST /api/v1/calculations/lca`

Calculate environmental impacts using LCIA.

**Request Body:**
```json
{
  "functional_unit": {
    "database": "test_energy",
    "code": "electricity_coal",
    "amount": 1.0
  },
  "method": ["IPCC 2021", "climate change", "GWP 100"]
}
```

**Response:**
```json
{
  "total_impact": 3.45e-4,
  "unit": "kg CO2 eq",
  "method": ["IPCC 2021", "climate change", "GWP 100"],
  "functional_unit": {
    "name": "electricity, coal",
    "amount": 1.0,
    "unit": "kWh"
  },
  "top_contributors": [
    {
      "activity_name": "Coal extraction",
      "database": "ecoinvent",
      "location": "US",
      "impact": 1.23e-4,
      "percentage": 35.6
    }
  ]
}
```

##### `GET /api/v1/calculations/activities/{database}/{code}/exchanges-summary`

Get exchange summary for an activity (used for LCA setup).

**Parameters:**
- `database` (path) - Database name
- `code` (path) - Activity code

**Response:**
```json
{
  "activity": {
    "name": "electricity, coal",
    "unit": "kWh"
  },
  "production_amount": 1.0,
  "num_technosphere": 5,
  "num_biosphere": 12
}
```

---

## Development Guide

### Prerequisites

- Python 3.10+ (3.13 recommended)
- Node.js 18+ (24.10+ recommended)
- uv (Python package manager)
- Git

### Setting Up Development Environment

```bash
# Clone repository
git clone <repository-url>
cd web-activity-browser

# Backend setup
cd backend
uv sync
uv run python tests/fixtures/create_test_project.py

# Frontend setup (in new terminal)
cd frontend
nvm use  # Ensure correct Node version
npm install
cp .env.example .env
```

### Running Development Servers

```bash
# Terminal 1: Backend with auto-reload
cd backend
uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Terminal 2: Frontend with hot module reload
cd frontend
npm run dev
```

### Code Quality Tools

#### Backend

```bash
cd backend

# Format code (run frequently!)
uv run black app/

# Lint
uv run flake8 app/

# Type check
uv run mypy app/

# Run tests
uv run pytest tests/ -v

# Test coverage
uv run pytest tests/ -v --cov=app --cov-report=html
```

#### Frontend

```bash
cd frontend

# Lint and auto-fix
npm run lint

# Type check
npm run type-check

# Build (verifies no errors)
npm run build

# E2E tests
npm run test:e2e         # Headless
npm run test:e2e:ui      # Interactive
npm run test:e2e:headed  # With visible browser
```

### Pre-Commit Checklist

**Backend:**
1. ✅ Run `black app/` - **MOST IMPORTANT**
2. ✅ Run `flake8 app/` - Check for lint errors
3. ✅ Run `pytest tests/integration/ -v` - All tests pass
4. ✅ Run `mypy app/` - Optional but recommended

**Frontend:**
1. ✅ Run `npm run lint` - Auto-fixes many issues
2. ✅ Run `npm run type-check` - No TypeScript errors
3. ✅ Run `npm run build` - Build succeeds

**Why This Matters:**
- GitLab CI will fail if formatting is wrong
- Formatting **during** development is easier than fixing 100 errors before commit
- Line length is 100 characters for Python (`.flake8` config)

### Project Structure

```
web-activity-browser/
├── backend/
│   ├── app/
│   │   ├── api/              # FastAPI endpoints
│   │   │   ├── projects.py
│   │   │   ├── databases.py
│   │   │   ├── activities.py
│   │   │   └── calculations.py
│   │   ├── core/             # Config & settings
│   │   │   └── config.py
│   │   ├── models/           # Pydantic models
│   │   │   ├── project.py
│   │   │   ├── database.py
│   │   │   ├── activity.py
│   │   │   └── lca.py
│   │   ├── services/         # Business logic
│   │   │   ├── brightway_service.py
│   │   │   └── lca_service.py
│   │   └── main.py           # FastAPI app
│   ├── tests/
│   │   ├── fixtures/         # Test data
│   │   ├── integration/      # Integration tests
│   │   └── conftest.py       # Pytest config
│   ├── pyproject.toml        # Dependencies (uv)
│   └── README.md
├── frontend/
│   ├── src/
│   │   ├── components/       # React components
│   │   │   ├── layout/
│   │   │   ├── tables/
│   │   │   └── ui/           # shadcn/ui components
│   │   ├── routes/           # Route pages
│   │   │   └── browser/
│   │   │       ├── v1/       # Main browser
│   │   │       ├── v2/       # Alternative UI
│   │   │       └── v4/       # Designer UI
│   │   ├── stores/           # Zustand state
│   │   │   └── appStore.ts
│   │   ├── services/         # API client
│   │   │   └── api.ts
│   │   ├── types/            # TypeScript types
│   │   │   └── api.ts
│   │   ├── lib/              # Utilities
│   │   │   └── utils.ts
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── e2e/                  # Playwright tests
│   │   ├── app.spec.ts
│   │   └── README.md
│   ├── package.json
│   └── README.md
├── CLAUDE.md                 # Claude Code instructions
├── DOCUMENTATION.md          # This file
├── QUICKSTART.md             # Setup guide
├── IMPLEMENTATION_STATUS.md  # Current status
├── docker-compose.yml        # Docker config
└── README.md                 # Project overview
```

### Adding shadcn/ui Components

**IMPORTANT**: Always use the CLI to add components!

```bash
cd frontend

# Add a single component
npx shadcn@latest add button

# Add multiple components
npx shadcn@latest add dropdown-menu command popover

# List available components
npx shadcn@latest add
```

**Never fetch components from GitHub directly** - the CLI ensures:
- Correct file paths
- Proper dependencies
- Matching project configuration
- Correct TypeScript types

### Dependency Management

#### Backend (uv)

```bash
# Add dependency
uv add package-name

# Add dev dependency
uv add --dev package-name

# Update all dependencies
uv sync --upgrade

# Remove dependency
uv remove package-name

# Show installed packages
uv pip list
```

#### Frontend (npm)

```bash
# Add dependency
npm install package-name

# Add dev dependency
npm install -D package-name

# Update dependencies
npm update

# Remove dependency
npm uninstall package-name

# Check for outdated packages
npm outdated
```

---

## Deployment

### Development Deployment

```bash
# Docker Compose (recommended)
docker-compose up -d

# Or manual:
# Terminal 1: Backend
cd backend && uv run python app/main.py

# Terminal 2: Frontend
cd frontend && npm run dev
```

**Access**:
- Frontend: http://localhost:5174
- Backend: http://localhost:8000
- API Docs: http://localhost:8000/docs

### Production Deployment

See [DOCKER.md](DOCKER.md) for complete production deployment guide.

**Quick Production Setup:**

```bash
# Build production images
docker-compose -f docker-compose.prod.yml build

# Start production services
docker-compose -f docker-compose.prod.yml up -d

# Check status
docker-compose -f docker-compose.prod.yml ps

# View logs
docker-compose -f docker-compose.prod.yml logs -f
```

**Production Configuration:**

- Frontend served by Nginx
- Backend runs with Gunicorn + Uvicorn workers
- Environment variables for configuration
- Volume mounts for Brightway data persistence
- Health checks enabled

### Security Considerations

**Before deploying to production:**

1. **Change SECRET_KEY** in `backend/app/core/config.py`
2. **Enable HTTPS** - Use Let's Encrypt or other SSL certificate
3. **Set up authentication** - JWT tokens (Phase 2)
4. **Configure firewall** - Only expose necessary ports
5. **Use environment variables** - Don't commit secrets
6. **Enable rate limiting** - Prevent abuse
7. **Regular backups** - Automated backup schedule

---

## Troubleshooting

### Backend Issues

#### Issue: `python3: command not found`

**Solution:** Try `python` instead of `python3`:
```bash
python --version
python -m venv venv
```

#### Issue: `No module named 'bw2data'`

**Solution:** Ensure virtual environment is activated and dependencies installed:
```bash
cd backend
source .venv/bin/activate  # macOS/Linux
# or
.venv\Scripts\activate  # Windows

uv sync  # or pip install -r requirements.txt
```

#### Issue: Port 8000 already in use

**Solution:** Find and kill the process or use a different port:
```bash
# macOS/Linux
lsof -ti:8000 | xargs kill

# Or change port
uvicorn app.main:app --port 8001
```

#### Issue: Permission denied for Brightway directory

**Solution:** Ensure directory exists and is writable:
```bash
mkdir -p ~/.local/share/Brightway3
chmod 755 ~/.local/share/Brightway3
```

### Frontend Issues

#### Issue: `npm: command not found`

**Solution:** Install Node.js from https://nodejs.org/ and restart terminal

#### Issue: Port 5174 already in use

**Solution:** Vite will automatically try the next port (5175, 5176, etc.)
Check the output for the actual port:
```
➜  Local:   http://localhost:5175/
```

#### Issue: CORS errors in browser console

**Solution:** Check backend CORS configuration:
1. Ensure backend is running
2. Check frontend port matches `BACKEND_CORS_ORIGINS` in `backend/app/core/config.py`
3. Restart backend after config changes

#### Issue: "Failed to fetch" or "Network Error"

**Solution:**
1. Check backend is running: `curl http://localhost:8000/health`
2. Verify `VITE_API_URL` in `frontend/.env`:
   ```
   VITE_API_URL=http://localhost:8000
   ```
3. Restart frontend: `npm run dev`

#### Issue: Blank page or React errors

**Solution:** Clear caches and rebuild:
```bash
cd frontend
rm -rf node_modules/.vite
npm run dev
```

### Testing Issues

#### Issue: E2E tests fail with timeout

**Solution:**
1. Ensure both backend and frontend are running
2. Increase timeout in `playwright.config.ts`:
   ```typescript
   timeout: 30000  // 30 seconds
   ```
3. Run in headed mode to see what's happening:
   ```bash
   npm run test:e2e:headed
   ```

#### Issue: Backend tests fail with "No module named..."

**Solution:** Install test dependencies:
```bash
cd backend
uv sync  # Installs dev dependencies from pyproject.toml
```

### Data Issues

#### Issue: No projects visible

**Solution:**
1. Check Brightway directory exists:
   ```bash
   ls ~/.local/share/Brightway3/
   ```
2. Create test project:
   ```bash
   cd backend
   uv run python tests/fixtures/create_test_project.py
   ```

#### Issue: Activities not loading

**Solution:**
1. Check database exists and has activities
2. Check browser console (F12) for errors
3. Check backend logs for errors
4. Try switching to a different database

---

## Contributing

### How to Contribute

1. **Fork the repository**
2. **Create a feature branch**: `git checkout -b feature/my-feature`
3. **Make changes** and commit with descriptive messages
4. **Run tests**: Ensure all tests pass
5. **Format code**: Run black (backend) and eslint (frontend)
6. **Submit a pull request**

### Code Style

#### Backend (Python)
- **PEP 8** compliant
- **Line length**: 100 characters (configured in `.flake8`)
- **Format**: Use `black app/` before committing
- **Docstrings**: For public functions and classes
- **Type hints**: Required for all function parameters and returns

#### Frontend (TypeScript)
- **ESLint**: Configuration provided in `.eslintrc.cjs`
- **No `any` types**: Proper TypeScript types required
- **data-testid**: Add to all interactive elements
- **Naming**: kebab-case for testids, camelCase for variables

### Commit Messages

Use conventional commit format:

```
feat: Add exchange deletion functionality
fix: Resolve CORS issue on port 5174
docs: Update installation instructions
test: Add E2E tests for project switching
refactor: Extract search logic to custom hook
```

### Pull Request Process

1. Update CHANGELOG.md with changes
2. Ensure all tests pass
3. Update documentation if needed
4. Request review from maintainers
5. Address review feedback
6. Maintainer merges when approved

---

## Roadmap

### Current: Phase 3.3 (✅ Complete)

- ✅ Single-user MVP with full CRUD operations
- ✅ Exchange management (add/delete)
- ✅ LCA calculations with contribution analysis
- ✅ 29 automated tests
- ✅ Docker deployment

### Next: Phase 3.2 (Results Visualization)

- Bar and pie charts for contributions
- Export results to CSV/Excel
- Multiple calculations comparison
- Save calculation configurations

### Already Implemented: Multi-User Architecture ✅

- ✅ Process Manager for dedicated workers (`process_manager.py`)
- ✅ JWT authentication (`auth.py`)
- ✅ User sessions with Redis
- ✅ Background worker processes (`brightway_worker.py`)
- ✅ Redis session management
- ✅ IPC via multiprocessing Queues
- ✅ Health checks and auto-restart
- ✅ Idle session cleanup

### Long-term: Phase 4 (Production)

- Kubernetes deployment
- Monitoring (Prometheus/Grafana)
- Security hardening
- Auto-scaling
- Performance optimization

---

## Support & Resources

### Documentation

- **Project Overview**: [README.md](README.md)
- **Quick Setup**: [QUICKSTART.md](QUICKSTART.md)
- **Current Status**: [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md)
- **Docker Deployment**: [DOCKER.md](DOCKER.md)
- **Exchange Management**: [EXCHANGE_MANAGEMENT_IMPLEMENTATION.md](EXCHANGE_MANAGEMENT_IMPLEMENTATION.md)
- **Backend Guide**: [backend/README.md](backend/README.md)
- **Frontend Guide**: [frontend/README.md](frontend/README.md)
- **E2E Testing**: [frontend/e2e/README.md](frontend/e2e/README.md)

### External Resources

- **Brightway Documentation**: https://docs.brightway.dev/
- **FastAPI Documentation**: https://fastapi.tiangolo.com/
- **React Documentation**: https://react.dev/
- **shadcn/ui Components**: https://ui.shadcn.com/
- **Tailwind CSS**: https://tailwindcss.com/

### Getting Help

1. **Check troubleshooting section** above
2. **Review documentation** in the docs/ directory
3. **Check browser console** (F12) for frontend errors
4. **Check backend logs** in terminal for backend errors
5. **Create an issue** on GitHub (if applicable)

### Reporting Issues

When reporting issues, please include:

- Operating system and version
- Python version (`python --version`)
- Node.js version (`node --version`)
- Error messages (full stack trace)
- Steps to reproduce
- Expected vs actual behavior
- Screenshots (if UI-related)

---

## License

MIT License - see [LICENSE](LICENSE) file for details.

---

## Acknowledgments

Built with:

- **Brightway2** - The LCA framework that powers everything
- **FastAPI** - Modern Python web framework
- **React** - UI library
- **Vite** - Lightning-fast build tool
- **Tailwind CSS** - Utility-first CSS framework
- **shadcn/ui** - Beautiful accessible components
- **Playwright** - Reliable E2E testing
- **uv** - Fast Python package manager

Special thanks to the Brightway community and all contributors!

---

**Last Updated**: January 2025
**Version**: 0.1.0
**Status**: Production Ready (Single-User)

For the latest updates, check [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md)

**Happy exploring! 🌍📊**
