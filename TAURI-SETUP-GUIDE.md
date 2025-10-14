# Tauri Desktop App Setup Guide

This guide shows how to convert the Web Activity Browser into a native desktop application using Tauri with the Python/FastAPI backend bundled as a sidecar.

## Overview

**Architecture:**
```
┌─────────────────────────────────────────┐
│  Tauri Desktop App (Rust Shell)        │
│  ┌───────────────────────────────────┐ │
│  │   React Frontend (Native WebView) │ │
│  └───────────────────────────────────┘ │
│                 ↓ HTTP (localhost)      │
│  ┌───────────────────────────────────┐ │
│  │  FastAPI Backend (Python Sidecar) │ │
│  │  - Brightway2 LCA calculations    │ │
│  │  - Bundled with PyInstaller       │ │
│  └───────────────────────────────────┘ │
└─────────────────────────────────────────┘
```

## Prerequisites

- ✅ Node.js (already installed)
- ✅ Rust toolchain (install with: `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh`)
- ✅ Python + PyInstaller (install with: `pip install pyinstaller`)
- ✅ Platform-specific dependencies:
  - **macOS**: Xcode Command Line Tools
  - **Linux**: `libwebkit2gtk-4.1-dev`, `build-essential`, `curl`, `wget`, `file`, `libxdo-dev`, `libssl-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`
  - **Windows**: Microsoft C++ Build Tools

## Step 1: Initialize Tauri

```bash
cd frontend
npm run tauri init
```

When prompted:
- **App name**: `Activity Browser`
- **Window title**: `Activity Browser`
- **Web assets location**: `../dist`
- **Dev server URL**: `http://localhost:5173`
- **Frontend dev command**: `npm run dev`
- **Frontend build command**: `npm run build`

This creates:
- `frontend/src-tauri/` - Rust project directory
- `frontend/src-tauri/tauri.conf.json` - Tauri configuration
- `frontend/src-tauri/src/main.rs` - Rust entry point
- `frontend/src-tauri/Cargo.toml` - Rust dependencies

## Step 2: Create PyInstaller Build Script for Backend

Create `backend/build_backend.py`:

```python
"""
Build script to create a standalone Python executable for the FastAPI backend
including all Brightway2 dependencies.
"""
import PyInstaller.__main__
import sys
import os

# Get the backend directory
backend_dir = os.path.dirname(os.path.abspath(__file__))
app_dir = os.path.join(backend_dir, 'app')

# PyInstaller arguments
args = [
    'app/main.py',  # Entry point
    '--onefile',  # Single executable
    '--name=activity-browser-backend',  # Output name
    '--clean',  # Clean cache

    # Hidden imports (packages not auto-detected)
    '--hidden-import=bw2data',
    '--hidden-import=bw2calc',
    '--hidden-import=bw2io',
    '--hidden-import=bw_processing',
    '--hidden-import=fastapi',
    '--hidden-import=uvicorn',
    '--hidden-import=uvicorn.logging',
    '--hidden-import=uvicorn.loops',
    '--hidden-import=uvicorn.loops.auto',
    '--hidden-import=uvicorn.protocols',
    '--hidden-import=uvicorn.protocols.http',
    '--hidden-import=uvicorn.protocols.http.auto',
    '--hidden-import=uvicorn.protocols.websockets',
    '--hidden-import=uvicorn.protocols.websockets.auto',
    '--hidden-import=uvicorn.lifespan',
    '--hidden-import=uvicorn.lifespan.on',
    '--hidden-import=pydantic',
    '--hidden-import=sqlalchemy',
    '--hidden-import=numpy',
    '--hidden-import=scipy',
    '--hidden-import=pandas',

    # Console app (not windowed)
    '--console',

    # Add data files if needed
    # '--add-data=path/to/data:destination',

    # Output directory
    '--distpath=dist',
    '--workpath=build',
    '--specpath=.',
]

if __name__ == '__main__':
    PyInstaller.__main__.run(args)
```

Build the backend executable:

```bash
cd backend
python build_backend.py
```

This creates:
- `backend/dist/activity-browser-backend` (macOS/Linux)
- `backend/dist/activity-browser-backend.exe` (Windows)

## Step 3: Move Backend Executable to Tauri

```bash
# Create binaries directory
mkdir -p frontend/src-tauri/binaries

# Copy backend executable (macOS example)
cp backend/dist/activity-browser-backend frontend/src-tauri/binaries/activity-browser-backend-x86_64-apple-darwin

# For other platforms, use appropriate naming:
# - macOS Intel: activity-browser-backend-x86_64-apple-darwin
# - macOS ARM:   activity-browser-backend-aarch64-apple-darwin
# - Linux:       activity-browser-backend-x86_64-unknown-linux-gnu
# - Windows:     activity-browser-backend-x86_64-pc-windows-msvc.exe
```

## Step 4: Configure Tauri

Edit `frontend/src-tauri/tauri.conf.json`:

```json
{
  "productName": "Activity Browser",
  "version": "0.1.0",
  "identifier": "dev.brightway.activity-browser",
  "build": {
    "beforeDevCommand": "npm run dev",
    "beforeBuildCommand": "npm run build",
    "devUrl": "http://localhost:5173",
    "frontendDist": "../dist"
  },
  "bundle": {
    "active": true,
    "targets": ["dmg", "msi", "deb", "appimage"],
    "icon": [
      "icons/32x32.png",
      "icons/128x128.png",
      "icons/128x128@2x.png",
      "icons/icon.icns",
      "icons/icon.ico"
    ],
    "externalBin": [
      "binaries/activity-browser-backend"
    ]
  },
  "app": {
    "windows": [
      {
        "title": "Activity Browser",
        "width": 1400,
        "height": 900,
        "resizable": true,
        "fullscreen": false
      }
    ],
    "security": {
      "csp": null
    }
  }
}
```

## Step 5: Update Tauri Rust Code to Launch Backend

Edit `frontend/src-tauri/src/main.rs`:

```rust
// Prevents additional console window on Windows in release
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::Manager;
use tauri_plugin_shell::ShellExt;
use std::sync::Mutex;
use std::process::Child;

// State to hold the backend process
struct BackendProcess(Mutex<Option<Child>>);

// Command to get backend status (optional)
#[tauri::command]
fn backend_status() -> String {
    "Backend is running".to_string()
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            // Get the sidecar command
            let sidecar_command = app.shell().sidecar("activity-browser-backend")?;

            // Spawn the backend process
            let (mut rx, child) = sidecar_command
                .spawn()
                .expect("Failed to spawn backend sidecar");

            // Store the child process for cleanup on exit
            app.manage(BackendProcess(Mutex::new(Some(child))));

            // Log backend output in development
            #[cfg(debug_assertions)]
            tauri::async_runtime::spawn(async move {
                use tauri_plugin_shell::process::CommandEvent;
                while let Some(event) = rx.recv().await {
                    match event {
                        CommandEvent::Stdout(line) => {
                            println!("[Backend stdout] {}", String::from_utf8_lossy(&line));
                        }
                        CommandEvent::Stderr(line) => {
                            eprintln!("[Backend stderr] {}", String::from_utf8_lossy(&line));
                        }
                        CommandEvent::Terminated(status) => {
                            println!("[Backend] Process terminated with status: {:?}", status);
                            break;
                        }
                        _ => {}
                    }
                }
            });

            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                // Cleanup: kill backend process when window closes
                let app_handle = window.app_handle();
                if let Some(backend) = app_handle.try_state::<BackendProcess>() {
                    if let Ok(mut process) = backend.0.lock() {
                        if let Some(mut child) = process.take() {
                            let _ = child.kill();
                        }
                    }
                }
            }
        })
        .invoke_handler(tauri::generate_handler![backend_status])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

Add dependencies to `frontend/src-tauri/Cargo.toml`:

```toml
[dependencies]
tauri = { version = "2.0.0-rc", features = ["shell-sidecar"] }
tauri-plugin-shell = "2.0.0-rc"
serde = { version = "1", features = ["derive"] }
serde_json = "1"
```

## Step 6: Update Backend to Support Sidecar Mode

The backend needs to handle being run as a sidecar. Edit `backend/app/main.py`:

```python
import sys
import uvicorn
from app.main import app

if __name__ == "__main__":
    # When run as a sidecar, use a fixed port
    # and disable auto-reload
    uvicorn.run(
        app,
        host="127.0.0.1",
        port=8000,
        log_level="info",
        reload=False,  # Important: no reload in production
    )
```

## Step 7: Build and Run

### Development Mode

Run both frontend and backend together:

```bash
cd frontend
npm run tauri:dev
```

This will:
1. Start your Vite dev server (frontend)
2. Launch the Tauri window
3. Automatically start the Python backend sidecar
4. Hot-reload the frontend on changes

### Production Build

Build the desktop app:

```bash
cd frontend
npm run tauri:build
```

This creates platform-specific installers in:
- `frontend/src-tauri/target/release/bundle/`

Output files:
- **macOS**: `.dmg` installer
- **Windows**: `.msi` installer
- **Linux**: `.deb`, `.AppImage`

## Benefits

✅ **Single Executable** - Users install one app, no Python/Node required
✅ **Offline First** - All data stays local, no internet needed
✅ **Native Performance** - Uses system WebView, ~3MB binary
✅ **Cross-Platform** - Build for Windows, macOS, Linux from one codebase
✅ **Brightway Bundled** - All LCA capabilities included
✅ **Auto-Updates** - Can add Tauri's updater plugin later

## Troubleshooting

### PyInstaller Missing Modules

If you get import errors, add more `--hidden-import` flags:

```python
'--hidden-import=missing_module',
```

### Backend Won't Start

Check logs in development mode - they appear in the Tauri console.

### Brightway Data Directory

Make sure `BRIGHTWAY2_DIR` environment variable is set correctly in the backend.

### Large Binary Size

The backend exe will be ~100-200MB due to Brightway dependencies. This is normal.

To reduce size:
- Use `upx` compression: `upx --best activity-browser-backend`
- Exclude unnecessary packages in PyInstaller spec

## Next Steps

1. **Icons**: Create app icons and place in `frontend/src-tauri/icons/`
2. **Auto-Updates**: Add `tauri-plugin-updater` for automatic updates
3. **System Tray**: Add `tauri-plugin-system-tray` for background mode
4. **File Dialogs**: Use `tauri-plugin-dialog` for native file pickers
5. **Notifications**: Add `tauri-plugin-notification` for system notifications

## Resources

- [Tauri Documentation](https://tauri.app/)
- [Sidecar Guide](https://v2.tauri.app/develop/sidecar/)
- [PyInstaller Manual](https://pyinstaller.org/en/stable/)
- [Example: Tauri + FastAPI](https://github.com/AlanSynn/vue-tauri-fastapi-sidecar-template)
