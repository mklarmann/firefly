# Tauri Backend Bundling with PyInstaller

This document explains how the Python backend (FastAPI + Brightway2) is bundled into the Tauri desktop application using PyInstaller as a sidecar.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    Tauri Desktop App                         │
│  ┌────────────────┐              ┌──────────────────────┐   │
│  │                │              │                       │   │
│  │  React Frontend│◄────HTTP────►│  Python Backend      │   │
│  │  (Vite)        │              │  (FastAPI + Brightway)│   │
│  │                │              │  PyInstaller Sidecar │   │
│  └────────────────┘              └──────────────────────┘   │
│                                            ▲                 │
│                                            │                 │
│                                   Spawned by Rust on startup │
└─────────────────────────────────────────────────────────────┘
```

## Why PyInstaller Sidecar?

We chose the **PyInstaller sidecar approach** for several reasons:

1. **Production-Ready**: Most common approach for bundling Python with Tauri
2. **Complete Isolation**: Backend runs as a separate process with its own Python interpreter
3. **Full Dependency Support**: Works with complex dependencies like Brightway, NumPy, SciPy
4. **Cross-Platform**: Generates platform-specific executables (macOS, Windows, Linux)
5. **Easy Distribution**: Single executable contains all Python dependencies

### Alternative Approaches Considered

| Approach | Pros | Cons | Decision |
|----------|------|------|----------|
| **PyInstaller Sidecar** ✅ | Production-ready, full dependency support | Larger binary size (88MB) | **SELECTED** |
| tauri-plugin-python | Smaller size, native integration | Limited dependency support, may not work with Brightway | ❌ Rejected |
| PyOxidizer | Smallest binaries, static linking | Complex setup, dependency issues | ❌ Rejected |

## File Structure

```
├── backend/
│   ├── activity_browser_backend.spec   # PyInstaller configuration
│   ├── build_sidecar.sh                # Build script for current platform
│   ├── app/
│   │   └── main.py                     # FastAPI app (detects bundled mode)
│   ├── build/                          # Build artifacts (gitignored)
│   └── dist/                           # Compiled binaries (gitignored)
│
└── frontend/
    └── src-tauri/
        ├── binaries/                    # Platform-specific sidecar binaries (gitignored)
        │   └── activity_browser_backend-aarch64-apple-darwin
        ├── src/main.rs                  # Rust code to launch sidecar
        ├── tauri.conf.json              # Tauri configuration with externalBin
        └── .tauriignore                 # Files to ignore during build
```

## Build Process

### 1. Backend Preparation (`activity_browser_backend.spec`)

PyInstaller spec file configures:
- **Entry point**: `app/main.py`
- **Data files**: Brightway data files and configuration
- **Hidden imports**: All Brightway modules, FastAPI dependencies
- **Binary type**: Single-file executable (`onefile`)

### 2. Build Script (`build_sidecar.sh`)

The build script:
1. Detects the current platform (macOS, Linux, Windows)
2. Cleans previous builds
3. Runs PyInstaller with the spec file
4. Renames the output with Tauri's expected platform suffix
5. Places it in `frontend/src-tauri/binaries/`

**Platform-specific naming:**
- macOS arm64: `activity_browser_backend-aarch64-apple-darwin`
- macOS x86: `activity_browser_backend-x86_64-apple-darwin`
- Linux: `activity_browser_backend-x86_64-unknown-linux-gnu`
- Windows: `activity_browser_backend-x86_64-pc-windows-msvc.exe`

### 3. Tauri Configuration (`tauri.conf.json`)

```json
{
  "bundle": {
    "externalBin": [
      "binaries/activity_browser_backend"
    ]
  },
  "app": {
    "security": {
      "capabilities": [
        {
          "permissions": [
            {
              "identifier": "shell:allow-execute",
              "allow": [
                {
                  "name": "binaries/activity_browser_backend",
                  "sidecar": true
                }
              ]
            }
          ]
        }
      ]
    }
  }
}
```

### 4. Rust Sidecar Launch (`src/main.rs`)

In production mode (`#[cfg(not(debug_assertions))]`):

```rust
let sidecar_command = app.shell()
    .sidecar("binaries/activity_browser_backend")
    .expect("Failed to create sidecar command");

match sidecar_command.spawn() {
    Ok((mut rx, mut child)) => {
        // Handle backend output in background thread
        std::thread::spawn(move || {
            while let Some(event) = rx.recv().blocking() {
                match event {
                    CommandEvent::Stdout(line) => println!("[Backend] {}", ...),
                    CommandEvent::Stderr(line) => eprintln!("[Backend] {}", ...),
                    ...
                }
            }
        });
    }
    Err(e) => eprintln!("Failed to spawn backend sidecar: {}", e),
}
```

In development mode (`#[cfg(debug_assertions)]]`):
- Uses `uv run python app/main.py` for fast iteration
- No need to rebuild sidecar for every backend change

## Development Workflow

### Building the Backend Sidecar

```bash
cd backend
./build_sidecar.sh
```

This creates the platform-specific binary in `frontend/src-tauri/binaries/`.

**When to rebuild:**
- After changing backend code (for production/testing builds)
- After adding/removing Python dependencies
- When building for distribution

**Not needed for:**
- Frontend-only changes
- Development mode (uses `uv run` instead)

### Running in Development Mode

```bash
# Terminal 1: Backend (optional - for hot reload)
cd backend && uv run python app/main.py

# Terminal 2: Tauri app (launches backend automatically)
cd frontend && npm run tauri dev
```

**Development mode behavior:**
- Uses `uv run python app/main.py` to launch backend
- No sidecar needed - faster iteration
- Backend can be run separately for hot-reload

### Building for Production

```bash
# 1. Build the backend sidecar
cd backend && ./build_sidecar.sh

# 2. Build the Tauri app (includes sidecar)
cd frontend && npm run tauri build
```

This creates distributable packages in `frontend/src-tauri/target/release/bundle/`:
- macOS: `.dmg` and `.app`
- Windows: `.msi` and `.exe`
- Linux: `.deb` and `.AppImage`

## Backend Detection of Bundled Mode

The Python backend (`app/main.py`) detects if it's running as a PyInstaller bundle:

```python
import sys

# Check if we're running from PyInstaller bundle
is_bundled = getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS")

if __name__ == "__main__":
    uvicorn.run(
        "app.main:app" if not is_bundled else app,
        host="127.0.0.1",  # Use localhost for sidecar mode
        port=8000,
        reload=False if is_bundled else True,  # No reload in production
        log_level="info",
    )
```

## Cross-Platform Building

To build for other platforms, you need to run the build on that platform:

### macOS → macOS
```bash
cd backend && ./build_sidecar.sh
```

### Linux → Linux
```bash
cd backend && chmod +x build_sidecar.sh && ./build_sidecar.sh
```

### Windows → Windows
```bash
cd backend
# Convert build script to PowerShell or use WSL
# Then run: pyinstaller activity_browser_backend.spec
```

**Note**: Cross-compilation (e.g., building Windows binaries on macOS) is not supported by PyInstaller. You must build on the target platform.

## CI/CD Pipeline (Future)

For automated builds across platforms:

1. Use GitHub Actions or GitLab CI
2. Run builds on multiple runners (macOS, Linux, Windows)
3. Upload artifacts for each platform
4. Create releases with all platform bundles

Example GitHub Actions workflow:

```yaml
name: Build Tauri App
on: [push, pull_request]

jobs:
  build:
    strategy:
      matrix:
        os: [macos-latest, ubuntu-latest, windows-latest]
    runs-on: ${{ matrix.os }}

    steps:
      - uses: actions/checkout@v3
      - uses: astral-sh/setup-uv@v1
      - name: Build backend sidecar
        run: |
          cd backend
          ./build_sidecar.sh
      - name: Build Tauri app
        run: |
          cd frontend
          npm install
          npm run tauri build
      - name: Upload artifacts
        uses: actions/upload-artifact@v3
        with:
          name: app-${{ matrix.os }}
          path: frontend/src-tauri/target/release/bundle/
```

## Troubleshooting

### "Failed to spawn backend sidecar"

**Cause**: Binary not found or not executable

**Solutions**:
1. Rebuild the sidecar: `cd backend && ./build_sidecar.sh`
2. Check binary exists: `ls -lh frontend/src-tauri/binaries/`
3. Verify permissions: `chmod +x frontend/src-tauri/binaries/*`

### "ModuleNotFoundError" in bundled app

**Cause**: PyInstaller didn't include a required module

**Solutions**:
1. Add to `hiddenimports` in `activity_browser_backend.spec`
2. Add to `datas` if it's a data file
3. Rebuild: `cd backend && ./build_sidecar.sh`

### Large binary size (>100MB)

**Cause**: PyInstaller bundles all dependencies

**Solutions**:
1. Normal for complex apps with Brightway (expected: 80-120MB)
2. Use `upx=True` in spec file for compression (already enabled)
3. Consider PyOxidizer for smaller binaries (more complex setup)

### Backend doesn't start in production

**Cause**: Port conflict or missing Brightway data

**Solutions**:
1. Check if port 8000 is available
2. Verify Brightway directory is accessible
3. Check console output for errors
4. Test sidecar manually: `./frontend/src-tauri/binaries/activity_browser_backend-*`

## Security Considerations

1. **Localhost Only**: Backend binds to `127.0.0.1` (not `0.0.0.0`)
2. **Sidecar Permissions**: Explicitly allowed in Tauri capabilities
3. **No External Access**: Backend only accessible from the app
4. **Signed Binaries**: Consider code signing for production releases

## Performance

- **Binary Size**: ~88MB (includes Python 3.13 + all dependencies)
- **Startup Time**: ~3-5 seconds (first launch with Brightway init)
- **Memory Usage**: ~150MB (backend) + ~100MB (frontend)
- **Distribution Size**: ~50-70MB (compressed in .dmg/.msi)

## Future Improvements

1. **Reduce Binary Size**: Investigate PyOxidizer or custom bundling
2. **Multi-Platform CI**: Automated builds for all platforms
3. **Update Mechanism**: Auto-update for backend sidecar
4. **Plugin System**: Allow loading Brightway plugins from sidecar
5. **Performance**: Pre-compile Python bytecode for faster startup

## References

- [Tauri Sidecar Documentation](https://v2.tauri.app/develop/sidecar/)
- [PyInstaller Documentation](https://pyinstaller.org/)
- [Example: Tauri + Python FastAPI](https://github.com/dieharders/example-tauri-v2-python-server-sidecar)
- [Brightway Documentation](https://docs.brightway.dev/)
