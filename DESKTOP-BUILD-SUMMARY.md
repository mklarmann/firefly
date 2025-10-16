# Desktop Build - Quick Summary

Tauri desktop application setup is now complete! This document provides a quick overview of what was set up.

## What Was Done

### ✅ Frontend Setup
- **Tauri dependencies** installed (`@tauri-apps/cli` and `@tauri-apps/api`)
- **Project structure** created in `frontend/src-tauri/`:
  - `tauri.conf.json` - Tauri configuration
  - `Cargo.toml` - Rust dependencies
  - `src/main.rs` - Rust code to launch Python backend sidecar
  - `build.rs` - Build script
  - `binaries/` - Directory for Python backend executable

### ✅ Backend Setup
- **PyInstaller build script** created at `backend/build_backend.py`
  - Includes all Brightway2 dependencies
  - Configured for single-file executable
- **main.py updated** to detect PyInstaller bundle and disable reload in production

### ✅ Build Automation
- **Automated build script** created at `build-desktop.sh`
  - Builds Python backend with PyInstaller
  - Copies backend to correct Tauri location
  - Builds React frontend
  - Packages everything into desktop installer

## Quick Start

### Development Mode
```bash
# Terminal 1: Start backend manually
cd backend
uv run python app/main.py

# Terminal 2: Start Tauri dev (launches frontend + native window)
cd frontend
npm run tauri:dev
```

### Production Build
```bash
# From project root
./build-desktop.sh
```

This creates platform-specific installers:
- **macOS**: `.dmg` file
- **Linux**: `.deb` and `.AppImage` files
- **Windows**: `.msi` installer

## Key Features

✅ **Single Executable** - Users install one app, no Python/Node required
✅ **Offline First** - All data stays local, no internet needed
✅ **Native Performance** - Uses system WebView (~3MB Tauri + ~100-200MB Python)
✅ **Cross-Platform** - Build for Windows, macOS, Linux
✅ **Brightway Bundled** - All LCA capabilities included
✅ **Auto-Cleanup** - Backend process terminates when window closes

## Architecture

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

## File Structure

```
web-activity-browser/
├── build-desktop.sh              # Automated build script
├── TAURI-SETUP-GUIDE.md         # Detailed setup guide
├── backend/
│   ├── build_backend.py         # PyInstaller build script
│   └── app/main.py              # Updated for sidecar mode
└── frontend/
    ├── package.json             # Added tauri scripts
    └── src-tauri/               # Tauri project
        ├── tauri.conf.json      # Tauri config
        ├── Cargo.toml           # Rust dependencies
        ├── src/main.rs          # Backend launcher
        └── binaries/            # Backend executable location
```

## Next Steps

1. **Build the desktop app**: Run `./build-desktop.sh`
2. **Create icons**: Add app icons to `frontend/src-tauri/icons/`
3. **Test the installer**: Install and test the generated `.dmg`/`.deb`/`.msi`
4. **Add features**:
   - Auto-updates with `tauri-plugin-updater`
   - System tray with `tauri-plugin-system-tray`
   - File dialogs with `tauri-plugin-dialog`

## Documentation

- Full setup guide: [`TAURI-SETUP-GUIDE.md`](./TAURI-SETUP-GUIDE.md)
- Tauri docs: https://tauri.app/
- PyInstaller manual: https://pyinstaller.org/

## Troubleshooting

### Build fails on backend
- Check PyInstaller is installed: `pip install pyinstaller`
- Check all dependencies are in `build_backend.py` hidden imports

### Backend won't start in Tauri
- Check logs in development mode
- Verify binary is in correct location: `frontend/src-tauri/binaries/`
- Verify binary has execute permissions

### Large binary size
- Normal for Brightway (~100-200MB)
- Can compress with `upx --best activity-browser-backend`

---

**Status**: ✅ Setup Complete - Ready to build desktop app
