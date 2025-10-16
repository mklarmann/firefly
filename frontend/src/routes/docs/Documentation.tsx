/**
 * Documentation Page
 *
 * Displays comprehensive project documentation
 */

import { useState } from 'react'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Book,
  Search,
  ChevronRight,
  Home,
  Rocket,
  Code,
  FileText,
  HelpCircle,
  Wrench
} from 'lucide-react'

export function Documentation() {
  const [activeSection, setActiveSection] = useState('introduction')
  const [searchQuery, setSearchQuery] = useState('')

  const sections = [
    { id: 'introduction', title: 'Introduction', icon: Home },
    { id: 'motivation', title: 'Project Motivation', icon: Rocket },
    { id: 'history', title: 'Project History', icon: FileText },
    { id: 'architecture', title: 'Architecture Overview', icon: Code },
    { id: 'features', title: 'Feature Set', icon: Book },
    { id: 'getting-started', title: 'Getting Started', icon: Rocket },
    { id: 'tutorials', title: 'Usage Tutorials', icon: Book },
    { id: 'api', title: 'API Reference', icon: Code },
    { id: 'development', title: 'Development Guide', icon: Wrench },
    { id: 'deployment', title: 'Deployment', icon: Rocket },
    { id: 'troubleshooting', title: 'Troubleshooting', icon: HelpCircle },
  ]

  const filteredSections = sections.filter(section =>
    section.title.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="h-full flex gap-6">
      {/* Sidebar Navigation */}
      <div className="w-64 bg-card border rounded-lg p-4 space-y-4">
        <div className="flex items-center gap-2 mb-4">
          <Book className="h-5 w-5 text-primary" />
          <h2 className="font-semibold text-lg">Documentation</h2>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search topics..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8"
          />
        </div>

        {/* Navigation */}
        <ScrollArea className="h-[calc(100vh-16rem)]">
          <nav className="space-y-1">
            {filteredSections.map((section) => {
              const Icon = section.icon
              return (
                <button
                  key={section.id}
                  onClick={() => setActiveSection(section.id)}
                  className={`
                    w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm
                    transition-colors
                    ${
                      activeSection === section.id
                        ? 'bg-primary text-primary-foreground'
                        : 'hover:bg-muted'
                    }
                  `}
                >
                  <Icon className="h-4 w-4" />
                  <span className="flex-1 text-left">{section.title}</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              )
            })}
          </nav>
        </ScrollArea>
      </div>

      {/* Content Area */}
      <div className="flex-1 bg-card border rounded-lg">
        <ScrollArea className="h-[calc(100vh-8rem)] p-8">
          <div className="max-w-4xl mx-auto prose prose-slate dark:prose-invert">
            {activeSection === 'introduction' && <IntroductionSection />}
            {activeSection === 'motivation' && <MotivationSection />}
            {activeSection === 'history' && <HistorySection />}
            {activeSection === 'architecture' && <ArchitectureSection />}
            {activeSection === 'features' && <FeaturesSection />}
            {activeSection === 'getting-started' && <GettingStartedSection />}
            {activeSection === 'tutorials' && <TutorialsSection />}
            {activeSection === 'api' && <ApiSection />}
            {activeSection === 'development' && <DevelopmentSection />}
            {activeSection === 'deployment' && <DeploymentSection />}
            {activeSection === 'troubleshooting' && <TroubleshootingSection />}
          </div>
        </ScrollArea>
      </div>
    </div>
  )
}

// Section Components

function IntroductionSection() {
  return (
    <div>
      <h1>Introduction</h1>
      <p className="lead">
        The <strong>Web Activity Browser</strong> is a modern, web-based interface for exploring
        and managing Life Cycle Assessment (LCA) data using the Brightway2 framework.
      </p>

      <h2>What is Brightway?</h2>
      <p>
        Brightway is a Python framework for Life Cycle Assessment calculations. It provides a
        powerful command-line interface for managing LCA projects, databases, and activities.
      </p>

      <h2>Why Web Activity Browser?</h2>
      <ul>
        <li><strong>Accessibility</strong>: Access your LCA data from any device with a web browser</li>
        <li><strong>Modern UI</strong>: Clean, responsive interface built with React and Tailwind CSS</li>
        <li><strong>Fast</strong>: Client-side pagination and fuzzy search for instant results</li>
        <li><strong>Multi-User Ready</strong>: Architecture designed to support multiple concurrent users</li>
        <li><strong>Open Source</strong>: MIT licensed, free to use and modify</li>
      </ul>

      <div className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg p-4 my-4">
        <h3 className="text-blue-900 dark:text-blue-100 mt-0">Current Status</h3>
        <p className="mb-0">
          <strong>Phase 3.3 Complete</strong> - Production-ready single-user application with 29
          automated tests, full activity browsing, LCA calculations, and exchange management.
        </p>
      </div>
    </div>
  )
}

function MotivationSection() {
  return (
    <div>
      <h1>Project Motivation</h1>

      <h2>The Problem</h2>
      <p>
        The original Activity Browser is a powerful desktop application, but it has limitations:
      </p>
      <ul>
        <li><strong>Desktop-Only</strong>: Requires installation on each user's machine</li>
        <li><strong>Single-User</strong>: No support for collaborative work</li>
        <li><strong>PyQt Dependency</strong>: Complex GUI framework with steep learning curve</li>
        <li><strong>Limited Web Access</strong>: No remote access capability</li>
      </ul>

      <h2>The Solution</h2>
      <p>The Web Activity Browser addresses these limitations by providing:</p>
      <ul>
        <li><strong>Web-Based</strong>: Access from anywhere via browser - no installation required</li>
        <li><strong>Modern Stack</strong>: React + FastAPI = fast, maintainable, and developer-friendly</li>
        <li><strong>Multi-User Architecture</strong>: Designed from the ground up to support concurrent users</li>
        <li><strong>RESTful API</strong>: Enables integration with other tools and custom workflows</li>
        <li><strong>Progressive Enhancement</strong>: Start simple, add features incrementally</li>
      </ul>

      <h2>Design Philosophy</h2>
      <ol>
        <li><strong>Start with MVP</strong>: Build a working single-user version first</li>
        <li><strong>Iterate Based on Feedback</strong>: Add features users actually need</li>
        <li><strong>Performance Matters</strong>: Sub-second response times for common operations</li>
        <li><strong>Type Safety</strong>: TypeScript + Pydantic = fewer runtime errors</li>
        <li><strong>Test Everything</strong>: 29 automated tests ensure reliability</li>
      </ol>
    </div>
  )
}

function HistorySection() {
  return (
    <div>
      <h1>Project History</h1>

      <div className="space-y-6">
        <div className="border-l-4 border-green-500 pl-4">
          <h2 className="text-green-700 dark:text-green-400">✅ Phase 0: Foundation (Week 1)</h2>
          <p>Project structure, Docker, FastAPI + React skeleton</p>
        </div>

        <div className="border-l-4 border-green-500 pl-4">
          <h2 className="text-green-700 dark:text-green-400">✅ Phase 1: Single-User MVP (Weeks 2-4)</h2>
          <p>Brightway integration, RESTful API, pagination, search, 11 backend tests</p>
        </div>

        <div className="border-l-4 border-green-500 pl-4">
          <h2 className="text-green-700 dark:text-green-400">✅ Phase 1.5: Enhanced UX (Weeks 5-6)</h2>
          <p>Project switching, fuzzy search, activity modal, 18 E2E tests, shadcn/ui</p>
        </div>

        <div className="border-l-4 border-green-500 pl-4">
          <h2 className="text-green-700 dark:text-green-400">✅ Phase 3.1: LCA Calculations (Week 7)</h2>
          <p>LCIA methods, bw2calc integration, contribution analysis, results visualization</p>
        </div>

        <div className="border-l-4 border-green-500 pl-4">
          <h2 className="text-green-700 dark:text-green-400">✅ Phase 3.3: Exchange Management (Week 8)</h2>
          <p>Add/delete exchanges, cross-database search, real-time search, edit mode</p>
        </div>

        <div className="border-l-4 border-blue-500 pl-4">
          <h2 className="text-blue-700 dark:text-blue-400">📋 Phase 3.2: Results Visualization (Next)</h2>
          <p>Charts, export to CSV/Excel, comparison views, saved configurations</p>
        </div>

        <div className="border-l-4 border-gray-400 pl-4">
          <h2 className="text-gray-700 dark:text-gray-400">⏳ Phase 2: Multi-User (Future)</h2>
          <p>Process Manager, JWT auth, worker processes, Redis sessions</p>
        </div>
      </div>
    </div>
  )
}

function ArchitectureSection() {
  return (
    <div>
      <h1>Architecture Overview</h1>

      <h2>Technology Stack</h2>

      <h3>Backend</h3>
      <ul>
        <li><strong>FastAPI 0.109.0</strong> - Modern async web framework</li>
        <li><strong>Brightway2 2.4.7</strong> - LCA framework (stable, production-ready)</li>
        <li><strong>Pydantic 2.10+</strong> - Data validation and serialization</li>
        <li><strong>Python 3.10+</strong> - Programming language (3.13 recommended)</li>
      </ul>

      <h3>Frontend</h3>
      <ul>
        <li><strong>React 19</strong> - UI library with hooks</li>
        <li><strong>TypeScript</strong> - Type-safe JavaScript</li>
        <li><strong>Vite 7</strong> - Fast build tool</li>
        <li><strong>Tailwind CSS 4</strong> - Utility-first CSS</li>
        <li><strong>Zustand 5</strong> - Lightweight state management</li>
        <li><strong>Fuse.js 7</strong> - Fuzzy search library</li>
        <li><strong>shadcn/ui</strong> - Accessible UI components</li>
      </ul>

      <h2>Current Architecture (Single-User)</h2>
      <p>The current implementation uses a simple architecture where:</p>
      <ul>
        <li>Backend runs as a single FastAPI process</li>
        <li>Brightway operates in the same process with global state</li>
        <li>No authentication required (development/single-user mode)</li>
        <li>Fast response times (&lt;100ms for data)</li>
      </ul>

      <div className="bg-yellow-50 dark:bg-yellow-950 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4 my-4">
        <h3 className="text-yellow-900 dark:text-yellow-100 mt-0">Multi-User Architecture (Planned)</h3>
        <p className="mb-0">
          Phase 2 will introduce dedicated worker processes per user+project, Redis session
          management, and JWT authentication for true concurrent access.
        </p>
      </div>
    </div>
  )
}

function FeaturesSection() {
  return (
    <div>
      <h1>Feature Set</h1>

      <h2>✅ Completed Features</h2>

      <h3>Project Management</h3>
      <ul>
        <li>List projects with database counts</li>
        <li>Switch between projects</li>
        <li>Create new projects</li>
        <li>Backup projects (.tar.gz)</li>
      </ul>

      <h3>Activity Browsing</h3>
      <ul>
        <li>Paginated lists (50 per page)</li>
        <li>Full pagination controls (First/Previous/Next/Last)</li>
        <li>Activity metadata display</li>
        <li>Fast navigation (&lt;1 second page transitions)</li>
      </ul>

      <h3>Fuzzy Search</h3>
      <ul>
        <li>Typo-tolerant search (find "electricity" even if you type "electrcity")</li>
        <li>Partial matching on names and codes</li>
        <li>Real-time results</li>
        <li>Powered by Fuse.js</li>
      </ul>

      <h3>Activity Details</h3>
      <ul>
        <li>Side panel modal</li>
        <li>Grouped exchanges (Production/Technosphere/Biosphere)</li>
        <li>Color-coded exchange types</li>
        <li>Complete activity metadata</li>
      </ul>

      <h3>LCA Calculations</h3>
      <ul>
        <li>Select from all available LCIA methods</li>
        <li>Choose functional unit (activity + amount)</li>
        <li>Calculate environmental impacts</li>
        <li>Contribution analysis (top 10 activities)</li>
        <li>Scientific notation support</li>
      </ul>

      <h3>Exchange Management</h3>
      <ul>
        <li>Add exchanges with cross-database search</li>
        <li>Delete exchanges with confirmation</li>
        <li>Edit mode toggle</li>
        <li>Real-time search with debouncing</li>
        <li>Persistent changes to Brightway database</li>
      </ul>

      <h2>📋 Coming Soon</h2>
      <ul>
        <li>Results visualization (charts, export)</li>
        <li>Edit exchange amounts inline</li>
        <li>Formula and uncertainty support</li>
        <li>Bulk operations</li>
        <li>Create and duplicate activities</li>
      </ul>
    </div>
  )
}

function GettingStartedSection() {
  return (
    <div>
      <h1>Getting Started</h1>

      <h2>Installation Options</h2>

      <h3>Option 1: Desktop Application (Easiest)</h3>
      <p>Download pre-built installers from the Releases page:</p>
      <ul>
        <li><strong>macOS</strong>: .dmg installer (Apple Silicon + Intel)</li>
        <li><strong>Windows</strong>: .msi installer</li>
        <li><strong>Linux</strong>: .deb package (Debian/Ubuntu)</li>
      </ul>

      <h3>Option 2: Docker (Recommended for Development)</h3>
      <pre><code>{`# Clone the repository
git clone <repository-url>
cd web-activity-browser

# Start with Docker Compose
docker-compose up -d

# Create test data
docker-compose exec backend python tests/fixtures/create_test_project.py

# Visit http://localhost:5174`}</code></pre>

      <h3>Option 3: Local Development</h3>
      <pre><code>{`# Backend (using uv)
cd backend
uv sync
uv run python tests/fixtures/create_test_project.py
uv run python app/main.py

# Frontend (in new terminal)
cd frontend
nvm use
npm install
cp .env.example .env
npm run dev`}</code></pre>

      <div className="bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded-lg p-4 my-4">
        <h3 className="text-green-900 dark:text-green-100 mt-0">✅ Success!</h3>
        <p className="mb-0">
          Visit <strong>http://localhost:5174</strong> to use the application!
        </p>
      </div>

      <p>
        For detailed setup instructions, see <strong>QUICKSTART.md</strong>
      </p>
    </div>
  )
}

function TutorialsSection() {
  return (
    <div>
      <h1>Usage Tutorials</h1>

      <div className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg p-4 my-4">
        <p className="mb-0">
          <strong>Pro Tip:</strong> Follow these tutorials in order to get familiar with the application.
          Each builds on the previous one.
        </p>
      </div>

      <h2>Available Tutorials</h2>
      <ol>
        <li><strong>Browse Your First Project</strong> - Explore projects, databases, and activities</li>
        <li><strong>Search for Activities</strong> - Use fuzzy search to find activities quickly</li>
        <li><strong>View Activity Details</strong> - Explore exchanges and metadata</li>
        <li><strong>Calculate Environmental Impacts</strong> - Perform LCA with LCIA methods</li>
        <li><strong>Add Exchanges to Activities</strong> - Edit activity inventories</li>
        <li><strong>Delete Exchanges</strong> - Remove unwanted flows</li>
        <li><strong>Switch Between Projects</strong> - Work with multiple projects</li>
        <li><strong>Create a New Project</strong> - Start fresh projects</li>
        <li><strong>Backup a Project</strong> - Download project backups</li>
        <li><strong>Use the Graph Browser</strong> - Visualize relationships</li>
      </ol>

      <h2>Example: Search for Activities</h2>
      <ol>
        <li>Open a database with activities</li>
        <li>Type in the search box at the top of the activities table</li>
        <li>Try typing with a typo: "electrcity" (missing 'i')</li>
        <li>The search will still find "electricity" activities</li>
        <li>Clear the search to see all activities again</li>
      </ol>

      <p>
        For complete step-by-step instructions, see the <strong>DOCUMENTATION.md</strong> file
        in the project root.
      </p>
    </div>
  )
}

function ApiSection() {
  return (
    <div>
      <h1>API Reference</h1>

      <h2>Base URL</h2>
      <pre><code>http://localhost:8000/api/v1</code></pre>

      <h2>Core Endpoints</h2>

      <h3>Projects</h3>
      <ul>
        <li><code>GET /api/v1/projects/</code> - List all projects</li>
        <li><code>POST /api/v1/projects/{'{name}'}/switch</code> - Switch to project</li>
      </ul>

      <h3>Databases</h3>
      <ul>
        <li><code>GET /api/v1/databases/</code> - List databases in current project</li>
      </ul>

      <h3>Activities</h3>
      <ul>
        <li><code>GET /api/v1/activities/database/{'{db_name}'}</code> - List activities (paginated)</li>
        <li><code>GET /api/v1/activities/{'{database}'}/{'{code}'}</code> - Get activity details</li>
        <li><code>GET /api/v1/activities/search</code> - Search activities</li>
        <li><code>POST /api/v1/activities/{'{db}'}/{'{code}'}/exchanges</code> - Add exchange</li>
        <li><code>DELETE /api/v1/activities/{'{db}'}/{'{code}'}/exchanges/{'{input_db}'}/{'{input_code}'}</code> - Delete exchange</li>
      </ul>

      <h3>Calculations</h3>
      <ul>
        <li><code>GET /api/v1/calculations/methods</code> - List LCIA methods</li>
        <li><code>POST /api/v1/calculations/lca</code> - Calculate environmental impacts</li>
      </ul>

      <div className="bg-purple-50 dark:bg-purple-950 border border-purple-200 dark:border-purple-800 rounded-lg p-4 my-4">
        <h3 className="text-purple-900 dark:text-purple-100 mt-0">Interactive API Documentation</h3>
        <p className="mb-0">
          Visit <strong>http://localhost:8000/docs</strong> for interactive Swagger UI with
          request/response examples and a "Try it out" feature.
        </p>
      </div>
    </div>
  )
}

function DevelopmentSection() {
  return (
    <div>
      <h1>Development Guide</h1>

      <h2>Prerequisites</h2>
      <ul>
        <li>Python 3.10+ (3.13 recommended)</li>
        <li>Node.js 18+ (24.10+ recommended)</li>
        <li>uv (Python package manager)</li>
        <li>Git</li>
      </ul>

      <h2>Running Development Servers</h2>
      <pre><code>{`# Terminal 1: Backend with auto-reload
cd backend
uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Terminal 2: Frontend with hot module reload
cd frontend
npm run dev`}</code></pre>

      <h2>Code Quality Tools</h2>

      <h3>Backend</h3>
      <pre><code>{`cd backend
uv run black app/  # Format code
uv run flake8 app/  # Lint
uv run pytest tests/ -v  # Run tests`}</code></pre>

      <h3>Frontend</h3>
      <pre><code>{`cd frontend
npm run lint  # ESLint
npm run type-check  # TypeScript
npm run build  # Production build
npm run test:e2e:ui  # E2E tests`}</code></pre>

      <h2>Pre-Commit Checklist</h2>
      <ol>
        <li>✅ Run <code>black app/</code> (backend) - MOST IMPORTANT</li>
        <li>✅ Run <code>flake8 app/</code> (backend)</li>
        <li>✅ Run <code>npm run lint</code> (frontend)</li>
        <li>✅ Run tests (backend and/or frontend)</li>
      </ol>

      <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg p-4 my-4">
        <h3 className="text-red-900 dark:text-red-100 mt-0">⚠️ Important</h3>
        <p className="mb-0">
          GitLab CI will fail if code is not formatted. Run <code>black</code> and <code>eslint</code>
          FREQUENTLY during development, not just before commit!
        </p>
      </div>
    </div>
  )
}

function DeploymentSection() {
  return (
    <div>
      <h1>Deployment</h1>

      <h2>Development Deployment</h2>
      <pre><code>{`# Docker Compose (recommended)
docker-compose up -d

# Or manual:
# Terminal 1: Backend
cd backend && uv run python app/main.py

# Terminal 2: Frontend
cd frontend && npm run dev`}</code></pre>

      <h2>Production Deployment</h2>
      <pre><code>{`# Build production images
docker-compose -f docker-compose.prod.yml build

# Start production services
docker-compose -f docker-compose.prod.yml up -d

# Check status
docker-compose -f docker-compose.prod.yml ps`}</code></pre>

      <h2>Security Checklist</h2>
      <ol>
        <li>Change SECRET_KEY in backend config</li>
        <li>Enable HTTPS (Let's Encrypt or similar)</li>
        <li>Set up authentication (JWT tokens - Phase 2)</li>
        <li>Configure firewall rules</li>
        <li>Use environment variables for secrets</li>
        <li>Enable rate limiting</li>
        <li>Set up automated backups</li>
      </ol>

      <p>
        For complete deployment documentation, see <strong>DOCKER.md</strong>
      </p>
    </div>
  )
}

function TroubleshootingSection() {
  return (
    <div>
      <h1>Troubleshooting</h1>

      <h2>Backend Issues</h2>

      <h3>Issue: <code>python3: command not found</code></h3>
      <p><strong>Solution:</strong> Try <code>python</code> instead:</p>
      <pre><code>python --version</code></pre>

      <h3>Issue: <code>No module named 'bw2data'</code></h3>
      <p><strong>Solution:</strong> Activate virtual environment and install dependencies:</p>
      <pre><code>{`cd backend
source .venv/bin/activate
uv sync`}</code></pre>

      <h3>Issue: Port 8000 already in use</h3>
      <p><strong>Solution:</strong> Kill the process or use a different port:</p>
      <pre><code>lsof -ti:8000 | xargs kill</code></pre>

      <h2>Frontend Issues</h2>

      <h3>Issue: CORS errors in browser console</h3>
      <p><strong>Solution:</strong> Check backend CORS configuration and restart backend</p>

      <h3>Issue: "Failed to fetch" or "Network Error"</h3>
      <p><strong>Solution:</strong></p>
      <ol>
        <li>Check backend is running: <code>curl http://localhost:8000/health</code></li>
        <li>Verify <code>VITE_API_URL</code> in <code>frontend/.env</code></li>
        <li>Restart frontend: <code>npm run dev</code></li>
      </ol>

      <h3>Issue: Blank page or React errors</h3>
      <p><strong>Solution:</strong> Clear caches:</p>
      <pre><code>{`cd frontend
rm -rf node_modules/.vite
npm run dev`}</code></pre>

      <div className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg p-4 my-4">
        <h3 className="text-blue-900 dark:text-blue-100 mt-0">💡 Getting Help</h3>
        <p className="mb-0">
          For more detailed troubleshooting, see <strong>QUICKSTART.md</strong> or check the
          project's issue tracker.
        </p>
      </div>
    </div>
  )
}

export default Documentation
