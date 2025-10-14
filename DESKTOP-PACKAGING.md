# Desktop Application Packaging Guide

## Overview

This guide explains how to package the Web Activity Browser as a standalone desktop application using Electron. The desktop app bundles the React frontend, FastAPI backend, and Python runtime into a single executable for Windows, macOS, and Linux.

**Key Features:**
- 🖥️ Native desktop application (no browser required)
- 📦 Self-contained (includes Python runtime and dependencies)
- 🔒 No Redis dependency (single-user mode only)
- 🎯 Same UI as web version (shared React codebase)
- 🚀 Auto-start backend on application launch

---

## Architecture

### Desktop Mode Architecture

```
┌─────────────────────────────────────────────────────┐
│           Electron Application                      │
│                                                     │
│  ┌──────────────────────────────────────────────┐ │
│  │         Main Process (Node.js)               │ │
│  │  - Window management                         │ │
│  │  - Python subprocess spawn                   │ │
│  │  - Application menu                          │ │
│  └────────────┬─────────────────────────────────┘ │
│               │                                     │
│               │ IPC                                 │
│               │                                     │
│  ┌────────────▼─────────────────────────────────┐ │
│  │      Renderer Process (Chromium)             │ │
│  │      React App (localhost:PORT)              │ │
│  └────────────┬─────────────────────────────────┘ │
│               │                                     │
│               │ HTTP                                │
│               │                                     │
│  ┌────────────▼─────────────────────────────────┐ │
│  │     Python Subprocess                        │ │
│  │     FastAPI Server (DESKTOP_MODE=true)       │ │
│  │     BrightwayService (direct access)         │ │
│  └──────────────────────────────────────────────┘ │
│                                                     │
└─────────────────────────────────────────────────────┘
```

### File Structure

```
desktop/
├── electron/
│   ├── main.js                      # Electron main process
│   ├── preload.js                   # Preload script (security)
│   ├── menu.js                      # Application menu
│   └── backend-manager.js           # Python backend lifecycle
├── assets/
│   ├── icon.png                     # Application icon (1024x1024)
│   ├── icon.icns                    # macOS icon
│   ├── icon.ico                     # Windows icon
│   └── icon-256x256.png             # Linux icon
├── build/
│   ├── entitlements.mac.plist       # macOS code signing
│   └── notarize.js                  # macOS notarization script
├── package.json                     # Electron dependencies
├── forge.config.js                  # Electron Forge configuration
└── README.md                        # Desktop-specific docs
```

---

## Implementation

### Step 1: Project Setup

**Create desktop directory:**

```bash
cd /home/hfinger/code/sentier/web-act-browser
mkdir -p desktop/electron desktop/assets desktop/build
```

**Initialize Electron project:**

```bash
cd desktop
npm init -y
npm install --save-dev electron @electron-forge/cli
npx electron-forge import
```

**Install dependencies:**

```bash
npm install --save axios
npm install --save-dev \
  @electron-forge/maker-squirrel \
  @electron-forge/maker-dmg \
  @electron-forge/maker-deb \
  @electron-forge/maker-zip
```

### Step 2: Electron Main Process

**File: `desktop/electron/main.js`**

```javascript
const { app, BrowserWindow, ipcMain } = require('electron')
const path = require('path')
const isDev = process.env.NODE_ENV === 'development'

const BackendManager = require('./backend-manager')
const { createMenu } = require('./menu')

let mainWindow = null
let backendManager = null

// ============================================================================
// Window Management
// ============================================================================

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    icon: path.join(__dirname, '../assets/icon.png'),
    title: 'Web Activity Browser',
    show: false  // Don't show until ready
  })

  // Load React app
  if (isDev) {
    // Development: Use Vite dev server
    await mainWindow.loadURL('http://localhost:5174')
    mainWindow.webContents.openDevTools()
  } else {
    // Production: Load built files
    const frontendPath = path.join(__dirname, '../../frontend/dist/index.html')
    await mainWindow.loadFile(frontendPath)
  }

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
  })

  // Create application menu
  createMenu(mainWindow)

  // Handle window close
  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

// ============================================================================
// Application Lifecycle
// ============================================================================

app.whenReady().then(async () => {
  console.log('🚀 Application starting...')

  try {
    // Start Python backend
    backendManager = new BackendManager(isDev)
    await backendManager.start()
    console.log('✅ Backend ready')

    // Create Electron window
    await createWindow()
    console.log('✅ Window created')

  } catch (error) {
    console.error('❌ Failed to start application:', error)
    app.quit()
  }
})

app.on('activate', async () => {
  // macOS: Re-create window when dock icon clicked
  if (BrowserWindow.getAllWindows().length === 0) {
    await createWindow()
  }
})

app.on('window-all-closed', () => {
  // Keep app running on macOS when windows closed
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', async () => {
  console.log('🛑 Shutting down...')

  // Stop Python backend
  if (backendManager) {
    await backendManager.stop()
  }
})

// ============================================================================
// IPC Handlers
// ============================================================================

ipcMain.handle('get-backend-url', () => {
  return backendManager ? backendManager.getUrl() : null
})

ipcMain.handle('get-backend-health', async () => {
  return backendManager ? await backendManager.checkHealth() : false
})
```

### Step 3: Backend Manager

**File: `desktop/electron/backend-manager.js`**

```javascript
const { spawn } = require('child_process')
const path = require('path')
const fs = require('fs')
const axios = require('axios')

class BackendManager {
  constructor(isDev = false) {
    this.isDev = isDev
    this.process = null
    this.port = 18273  // High port to avoid conflicts
    this.maxStartupAttempts = 30
  }

  /**
   * Start Python backend
   */
  async start() {
    console.log('Starting Python backend...')

    const pythonExe = this._findPythonExecutable()
    const backendScript = this._getBackendScriptPath()

    console.log(`Python: ${pythonExe}`)
    console.log(`Script: ${backendScript}`)

    // Spawn Python process
    this.process = spawn(pythonExe, [backendScript], {
      env: {
        ...process.env,
        DESKTOP_MODE: 'true',
        MULTI_USER: 'false',
        REDIS_ENABLED: 'false',
        PORT: this.port.toString(),
        PYTHONUNBUFFERED: '1'  // Ensure immediate output
      },
      stdio: ['ignore', 'pipe', 'pipe']
    })

    // Log output
    this.process.stdout.on('data', (data) => {
      console.log(`[Backend] ${data.toString().trim()}`)
    })

    this.process.stderr.on('data', (data) => {
      console.error(`[Backend Error] ${data.toString().trim()}`)
    })

    this.process.on('error', (error) => {
      console.error('[Backend] Process error:', error)
    })

    this.process.on('close', (code) => {
      console.log(`[Backend] Process exited with code ${code}`)
      this.process = null
    })

    // Wait for backend to be ready
    await this._waitForBackend()
  }

  /**
   * Stop Python backend
   */
  async stop() {
    if (!this.process) {
      return
    }

    console.log('Stopping Python backend...')

    // Try graceful shutdown first
    this.process.kill('SIGTERM')

    // Wait up to 5 seconds
    await new Promise((resolve) => {
      const timeout = setTimeout(() => {
        // Force kill if still running
        if (this.process) {
          console.log('Force killing backend...')
          this.process.kill('SIGKILL')
        }
        resolve()
      }, 5000)

      this.process.on('close', () => {
        clearTimeout(timeout)
        resolve()
      })
    })

    this.process = null
  }

  /**
   * Get backend URL
   */
  getUrl() {
    return `http://localhost:${this.port}`
  }

  /**
   * Check backend health
   */
  async checkHealth() {
    try {
      const response = await axios.get(`${this.getUrl()}/health`, {
        timeout: 5000
      })
      return response.status === 200
    } catch (error) {
      return false
    }
  }

  /**
   * Find Python executable
   */
  _findPythonExecutable() {
    if (this.isDev) {
      // Development: Use system Python
      return process.platform === 'win32' ? 'python' : 'python3'
    } else {
      // Production: Use bundled Python
      const resourcePath = process.resourcesPath
      let pythonPath

      if (process.platform === 'win32') {
        pythonPath = path.join(resourcePath, 'python', 'python.exe')
      } else if (process.platform === 'darwin') {
        pythonPath = path.join(resourcePath, 'python', 'bin', 'python3')
      } else {
        pythonPath = path.join(resourcePath, 'python', 'bin', 'python3')
      }

      if (fs.existsSync(pythonPath)) {
        return pythonPath
      }

      // Fallback to system Python
      console.warn('Bundled Python not found, using system Python')
      return process.platform === 'win32' ? 'python' : 'python3'
    }
  }

  /**
   * Get backend script path
   */
  _getBackendScriptPath() {
    if (this.isDev) {
      // Development: Use source code
      return path.join(__dirname, '../../backend/app/main.py')
    } else {
      // Production: Use bundled backend
      return path.join(process.resourcesPath, 'backend', 'app', 'main.py')
    }
  }

  /**
   * Wait for backend to be ready
   */
  async _waitForBackend() {
    console.log('Waiting for backend to be ready...')

    for (let i = 0; i < this.maxStartupAttempts; i++) {
      try {
        const response = await axios.get(`${this.getUrl()}/health`, {
          timeout: 2000
        })

        if (response.status === 200) {
          console.log(`✅ Backend ready after ${i + 1} attempts`)
          return
        }
      } catch (error) {
        // Backend not ready yet
        console.log(`Attempt ${i + 1}/${this.maxStartupAttempts}...`)
        await new Promise(resolve => setTimeout(resolve, 1000))
      }
    }

    throw new Error('Backend failed to start within timeout period')
  }
}

module.exports = BackendManager
```

### Step 4: Application Menu

**File: `desktop/electron/menu.js`**

```javascript
const { Menu, shell, dialog } = require('electron')

function createMenu(mainWindow) {
  const isMac = process.platform === 'darwin'

  const template = [
    // App menu (macOS only)
    ...(isMac ? [{
      label: 'Web Activity Browser',
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' }
      ]
    }] : []),

    // File menu
    {
      label: 'File',
      submenu: [
        {
          label: 'Switch Project',
          accelerator: 'CmdOrCtrl+P',
          click: () => {
            mainWindow.webContents.send('menu-action', 'switch-project')
          }
        },
        {
          label: 'Import Database',
          accelerator: 'CmdOrCtrl+I',
          click: () => {
            mainWindow.webContents.send('menu-action', 'import-database')
          }
        },
        { type: 'separator' },
        {
          label: 'Preferences',
          accelerator: 'CmdOrCtrl+,',
          click: () => {
            mainWindow.webContents.send('menu-action', 'preferences')
          }
        },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' }
      ]
    },

    // Edit menu
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        ...(isMac ? [
          { role: 'pasteAndMatchStyle' },
          { role: 'delete' },
          { role: 'selectAll' },
          { type: 'separator' },
          {
            label: 'Speech',
            submenu: [
              { role: 'startSpeaking' },
              { role: 'stopSpeaking' }
            ]
          }
        ] : [
          { role: 'delete' },
          { type: 'separator' },
          { role: 'selectAll' }
        ])
      ]
    },

    // View menu
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },

    // Window menu
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        ...(isMac ? [
          { type: 'separator' },
          { role: 'front' },
          { type: 'separator' },
          { role: 'window' }
        ] : [
          { role: 'close' }
        ])
      ]
    },

    // Help menu
    {
      role: 'help',
      submenu: [
        {
          label: 'Documentation',
          click: async () => {
            await shell.openExternal('https://github.com/your-repo/docs')
          }
        },
        {
          label: 'Report Issue',
          click: async () => {
            await shell.openExternal('https://github.com/your-repo/issues')
          }
        },
        { type: 'separator' },
        {
          label: 'About',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'About Web Activity Browser',
              message: 'Web Activity Browser',
              detail: 'Version 1.0.0\n\nA desktop application for browsing Brightway2 LCA activities.',
              buttons: ['OK']
            })
          }
        }
      ]
    }
  ]

  const menu = Menu.buildFromTemplate(template)
  Menu.setApplicationMenu(menu)
}

module.exports = { createMenu }
```

### Step 5: Preload Script (Security)

**File: `desktop/electron/preload.js`**

```javascript
const { contextBridge, ipcRenderer } = require('electron')

// Expose safe API to renderer process
contextBridge.exposeInMainWorld('electronAPI', {
  // Get backend URL
  getBackendUrl: () => ipcRenderer.invoke('get-backend-url'),

  // Check backend health
  getBackendHealth: () => ipcRenderer.invoke('get-backend-health'),

  // Listen to menu actions
  onMenuAction: (callback) => {
    ipcRenderer.on('menu-action', (event, action) => callback(action))
  }
})
```

### Step 6: Package Configuration

**File: `desktop/package.json`**

```json
{
  "name": "web-activity-browser-desktop",
  "productName": "Web Activity Browser",
  "version": "1.0.0",
  "description": "Desktop application for browsing Brightway2 LCA activities",
  "main": "electron/main.js",
  "author": "Your Name <your.email@example.com>",
  "license": "MIT",
  "scripts": {
    "start": "NODE_ENV=development electron .",
    "package": "electron-forge package",
    "make": "electron-forge make",
    "publish": "electron-forge publish"
  },
  "dependencies": {
    "axios": "^1.6.0"
  },
  "devDependencies": {
    "@electron-forge/cli": "^7.2.0",
    "@electron-forge/maker-deb": "^7.2.0",
    "@electron-forge/maker-dmg": "^7.2.0",
    "@electron-forge/maker-squirrel": "^7.2.0",
    "@electron-forge/maker-zip": "^7.2.0",
    "electron": "^28.0.0"
  }
}
```

**File: `desktop/forge.config.js`**

```javascript
const path = require('path')

module.exports = {
  packagerConfig: {
    name: 'Web Activity Browser',
    executableName: 'web-activity-browser',
    icon: path.join(__dirname, 'assets', 'icon'),
    appBundleId: 'com.yourorg.web-activity-browser',
    appCategoryType: 'public.app-category.productivity',

    // Bundle backend and frontend
    extraResource: [
      {
        from: path.join(__dirname, '../backend'),
        to: 'backend',
        filter: ['**/*', '!**/__pycache__', '!**/*.pyc', '!**/venv', '!**/.venv']
      },
      {
        from: path.join(__dirname, '../frontend/dist'),
        to: 'frontend/dist'
      }
    ],

    // Platform-specific options
    osxSign: {
      identity: process.env.APPLE_IDENTITY,
      'hardened-runtime': true,
      'gatekeeper-assess': false,
      entitlements: path.join(__dirname, 'build', 'entitlements.mac.plist'),
      'entitlements-inherit': path.join(__dirname, 'build', 'entitlements.mac.plist')
    },
    osxNotarize: {
      tool: 'notarytool',
      appleId: process.env.APPLE_ID,
      appleIdPassword: process.env.APPLE_PASSWORD,
      teamId: process.env.APPLE_TEAM_ID
    }
  },

  makers: [
    // Windows installer
    {
      name: '@electron-forge/maker-squirrel',
      config: {
        name: 'WebActivityBrowser',
        authors: 'Your Organization',
        description: 'Desktop application for browsing Brightway2 LCA activities',
        iconUrl: 'https://example.com/icon.ico',
        setupIcon: path.join(__dirname, 'assets', 'icon.ico'),
        loadingGif: path.join(__dirname, 'assets', 'installing.gif')
      }
    },

    // macOS DMG
    {
      name: '@electron-forge/maker-dmg',
      config: {
        format: 'ULFO',
        icon: path.join(__dirname, 'assets', 'icon.icns'),
        background: path.join(__dirname, 'assets', 'dmg-background.png'),
        name: 'Web Activity Browser'
      }
    },

    // Linux DEB
    {
      name: '@electron-forge/maker-deb',
      config: {
        options: {
          maintainer: 'Your Name',
          homepage: 'https://github.com/your-repo',
          icon: path.join(__dirname, 'assets', 'icon-256x256.png'),
          categories: ['Science', 'Education']
        }
      }
    },

    // ZIP (all platforms)
    {
      name: '@electron-forge/maker-zip',
      platforms: ['darwin', 'linux', 'win32']
    }
  ]
}
```

---

## Building & Distribution

### Development Mode

```bash
cd desktop

# Start in development mode (uses local backend/frontend)
npm start
```

**Requirements:**
- Backend running: `cd ../backend && uv run uvicorn app.main:app --reload`
- Frontend dev server: `cd ../frontend && npm run dev`

### Production Build

**Step 1: Build Frontend**

```bash
cd frontend
npm run build
# Creates frontend/dist/
```

**Step 2: Package Application**

```bash
cd desktop

# Package for current platform
npm run package

# Build installers for current platform
npm run make

# Output:
# - out/make/squirrel.windows/x64/  (Windows installer)
# - out/make/dmg/x64/              (macOS DMG)
# - out/make/deb/x64/              (Linux DEB)
```

### Platform-Specific Builds

**Windows (from Windows or Linux with Wine):**
```bash
npm run make -- --platform=win32 --arch=x64
```

**macOS (from macOS only):**
```bash
# Requires Apple Developer account for code signing
export APPLE_ID="your-apple-id@example.com"
export APPLE_PASSWORD="app-specific-password"
export APPLE_TEAM_ID="YOUR_TEAM_ID"
export APPLE_IDENTITY="Developer ID Application: Your Name (TEAM_ID)"

npm run make -- --platform=darwin --arch=x64,arm64
```

**Linux:**
```bash
npm run make -- --platform=linux --arch=x64
```

### Bundle Python Runtime

For production, bundle Python with the app:

**Option 1: PyInstaller (Recommended)**

```bash
cd backend

# Create standalone Python executable
pip install pyinstaller
pyinstaller --onefile \
  --name backend \
  --add-data "app:app" \
  --hidden-import "bw2data" \
  --hidden-import "fastapi" \
  app/main.py

# Copy to desktop/python/
cp dist/backend ../desktop/python/
```

**Option 2: Portable Python**

Download portable Python:
- Windows: https://www.python.org/downloads/windows/
- macOS: Use `python3` framework
- Linux: Use system Python

**Option 3: Use uv (Simplest)**

```bash
# Backend already uses uv for dependency management
# Just bundle the .venv directory
cd backend
uv sync --frozen

# Copy to desktop resources
cp -r .venv ../desktop/python-env/
```

Update `backend-manager.js`:
```javascript
_findPythonExecutable() {
  if (!this.isDev) {
    // Use bundled uv environment
    const venvPath = path.join(process.resourcesPath, 'python-env')
    return path.join(venvPath, 'bin', 'python3')
  }
  return 'python3'
}
```

---

## Testing

### Manual Testing

```bash
# 1. Start in dev mode
cd desktop
npm start

# 2. Test features:
# - Window opens correctly
# - Backend starts automatically
# - Can switch projects
# - Can browse activities
# - Application menu works
# - Quit gracefully closes backend

# 3. Test production build
npm run package
# Run the built app from out/
```

### Automated Testing

**File: `desktop/test/app.spec.js`**

```javascript
const { test, expect, _electron: electron } = require('@playwright/test')

test.describe('Desktop App', () => {
  let app, window

  test.beforeAll(async () => {
    app = await electron.launch({
      args: ['electron/main.js'],
      env: {
        NODE_ENV: 'development'
      }
    })

    window = await app.firstWindow()
  })

  test.afterAll(async () => {
    await app.close()
  })

  test('should open window', async () => {
    expect(await window.title()).toBe('Web Activity Browser')
  })

  test('should start backend', async () => {
    // Wait for backend to be ready
    await window.waitForTimeout(5000)

    const health = await window.evaluate(() => {
      return window.electronAPI.getBackendHealth()
    })

    expect(health).toBe(true)
  })

  test('should load frontend', async () => {
    // Check if React app loaded
    const heading = await window.locator('h1').first()
    expect(await heading.textContent()).toContain('Activity Browser')
  })
})
```

**Run tests:**
```bash
npm install --save-dev @playwright/test
npx playwright test
```

---

## Distribution

### GitHub Releases

**File: `.github/workflows/build-desktop.yml`**

```yaml
name: Build Desktop App

on:
  push:
    tags:
      - 'v*'

jobs:
  build-windows:
    runs-on: windows-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '20'

      # Build frontend
      - name: Build frontend
        run: |
          cd frontend
          npm ci
          npm run build

      # Build desktop
      - name: Build desktop app
        run: |
          cd desktop
          npm ci
          npm run make -- --platform=win32

      # Upload artifacts
      - uses: actions/upload-artifact@v3
        with:
          name: windows-installer
          path: desktop/out/make/squirrel.windows/**/*.exe

  build-macos:
    runs-on: macos-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '20'

      # Build frontend
      - name: Build frontend
        run: |
          cd frontend
          npm ci
          npm run build

      # Build desktop
      - name: Build desktop app
        env:
          APPLE_ID: ${{ secrets.APPLE_ID }}
          APPLE_PASSWORD: ${{ secrets.APPLE_PASSWORD }}
          APPLE_TEAM_ID: ${{ secrets.APPLE_TEAM_ID }}
        run: |
          cd desktop
          npm ci
          npm run make -- --platform=darwin

      # Upload artifacts
      - uses: actions/upload-artifact@v3
        with:
          name: macos-dmg
          path: desktop/out/make/**/*.dmg

  build-linux:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '20'

      # Build frontend
      - name: Build frontend
        run: |
          cd frontend
          npm ci
          npm run build

      # Build desktop
      - name: Build desktop app
        run: |
          cd desktop
          npm ci
          npm run make -- --platform=linux

      # Upload artifacts
      - uses: actions/upload-artifact@v3
        with:
          name: linux-deb
          path: desktop/out/make/**/*.deb

  release:
    needs: [build-windows, build-macos, build-linux]
    runs-on: ubuntu-latest
    steps:
      - uses: actions/download-artifact@v3

      - name: Create Release
        uses: softprops/action-gh-release@v1
        with:
          files: |
            windows-installer/**/*.exe
            macos-dmg/**/*.dmg
            linux-deb/**/*.deb
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

### Auto-Update (Optional)

Use Electron's auto-updater:

```javascript
// electron/main.js
const { autoUpdater } = require('electron-updater')

app.whenReady().then(() => {
  // Check for updates
  if (!isDev) {
    autoUpdater.checkForUpdatesAndNotify()
  }
})

autoUpdater.on('update-available', () => {
  dialog.showMessageBox({
    type: 'info',
    title: 'Update Available',
    message: 'A new version is available. Download now?',
    buttons: ['Yes', 'No']
  }).then((result) => {
    if (result.response === 0) {
      autoUpdater.downloadUpdate()
    }
  })
})
```

---

## Troubleshooting

### Backend Won't Start

**Problem:** Backend process fails to start in packaged app.

**Solution:**
1. Check Python bundling:
   ```bash
   # Verify Python is in resources
   ls desktop/out/Web\ Activity\ Browser-darwin-x64/Web\ Activity\ Browser.app/Contents/Resources/python/
   ```

2. Check backend files:
   ```bash
   ls desktop/out/Web\ Activity\ Browser-darwin-x64/Web\ Activity\ Browser.app/Contents/Resources/backend/
   ```

3. Add logging to `backend-manager.js`:
   ```javascript
   console.log('Python path:', pythonExe)
   console.log('Backend path:', backendScript)
   console.log('Environment:', this.process.env)
   ```

### Window Shows Blank Screen

**Problem:** Electron window opens but shows blank screen.

**Solution:**
1. Check if frontend was built:
   ```bash
   ls frontend/dist/
   ```

2. Open DevTools in app (View → Toggle DevTools) and check console errors

3. Verify frontend path in `main.js`:
   ```javascript
   console.log('Loading frontend from:', frontendPath)
   ```

### Large App Size

**Problem:** Packaged app is very large (> 500 MB).

**Solution:**
1. Exclude unnecessary files:
   ```javascript
   // forge.config.js
   extraResource: [{
     filter: ['**/*', '!**/__pycache__', '!**/tests', '!**/.git']
   }]
   ```

2. Use asar archive:
   ```javascript
   packagerConfig: {
     asar: true
   }
   ```

3. Strip binaries (Linux/macOS):
   ```bash
   strip out/Web\ Activity\ Browser-linux-x64/web-activity-browser
   ```

---

## Summary

**Key Files:**
- `desktop/electron/main.js` - Main Electron process
- `desktop/electron/backend-manager.js` - Python backend lifecycle
- `desktop/forge.config.js` - Build configuration
- `desktop/package.json` - Dependencies and scripts

**Build Commands:**
- `npm start` - Development mode
- `npm run package` - Create app bundle
- `npm run make` - Create installer
- `npm run publish` - Publish to GitHub releases

**Distribution:**
- Windows: `.exe` installer (Squirrel)
- macOS: `.dmg` disk image
- Linux: `.deb` package

**Next Steps:**
1. Implement Electron main process
2. Create backend manager
3. Test in development mode
4. Build and test production bundle
5. Set up CI/CD for releases
6. Add auto-update functionality
