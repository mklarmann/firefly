# Dual-Mode Backend Configuration

The Activity Browser desktop application supports two backend modes to serve different use cases:

## Mode 1: Local Backend (Standalone Desktop App)

**Use Case**: Single-user, offline-first, one-click install

**How it works:**
- Python backend with Brightway2 is bundled as a sidecar executable
- Backend automatically starts when the app launches
- Backend automatically terminates when the app closes
- No server setup required - fully offline capable
- Data stored locally on user's machine

**Target Users:**
- Individual researchers
- Students
- Offline work scenarios
- Local data analysis

**Architecture:**
```
┌─────────────────────────────────────────┐
│  Tauri Desktop App                      │
│  ┌───────────────────────────────────┐ │
│  │   React Frontend (WebView)        │ │
│  └─────────────┬─────────────────────┘ │
│                ↓ http://localhost:8000  │
│  ┌───────────────────────────────────┐ │
│  │  Bundled Python Backend           │ │
│  │  • FastAPI                        │ │
│  │  • Brightway2 LCA Engine          │ │
│  │  • PyInstaller Executable         │ │
│  │  • ~100-200MB                     │ │
│  └───────────────────────────────────┘ │
└─────────────────────────────────────────┘
```

## Mode 2: Remote Backend (Multi-User Server)

**Use Case**: Team collaboration, centralized data, multi-user access

**How it works:**
- Frontend connects to external Brightway server
- Multiple users share same data/projects
- Server can be on local network or cloud
- Supports authentication and user management
- Scales to many concurrent users

**Target Users:**
- Research teams
- Organizations
- Multi-user scenarios
- Centralized data management

**Architecture:**
```
┌─────────────────────┐
│  Desktop App 1      │
│  (React Frontend)   │───┐
└─────────────────────┘   │
                          ↓ https://brightway.example.com
┌─────────────────────┐   │
│  Desktop App 2      │───┤
│  (React Frontend)   │   │
└─────────────────────┘   ↓
                      ┌────────────────────────┐
┌─────────────────────┐│   Remote Server      │
│  Desktop App 3      │││  • FastAPI Backend   │
│  (React Frontend)   │││  • Brightway2        │
└─────────────────────┘││  • PostgreSQL        │
                       ││  • Redis             │
                       │└────────────────────────┘
                       └─────────────────────────┘
```

## Implementation Details

### Backend Configuration Structure

```rust
struct BackendConfig {
    mode: "local" | "remote",
    remote_url: String,       // e.g. "https://brightway.example.com"
    local_port: u16,          // e.g. 8000
}
```

### Tauri Commands (Rust ← → Frontend)

```typescript
// Get current backend configuration
const config = await invoke('get_backend_config')
// { mode: "local", remote_url: "http://...", local_port: 8000 }

// Set backend configuration
await invoke('set_backend_config', { config: { mode: "remote", ... } })

// Get the current backend URL
const url = await invoke('get_backend_url', { config })
// Returns: "http://localhost:8000" or "https://brightway.example.com"
```

### Backend Startup Logic (main.rs:58-120)

```rust
fn main() {
    let config = get_backend_config();

    if config.mode == "local" {
        #[cfg(not(debug_assertions))]  // Production mode
        {
            // Look for bundled sidecar binary
            let sidecar = app.shell().sidecar("activity-browser-backend");

            // Spawn backend process
            let (rx, child) = sidecar.spawn();

            // Monitor backend output
            // Cleanup on app exit (automatic)
        }

        #[cfg(debug_assertions)]  // Development mode
        {
            // Expect external backend running manually
            println!("Start backend: cd backend && uv run python app/main.py");
        }
    } else {
        // Remote mode - just connect to configured URL
        println!("Using remote backend: {}", config.remote_url);
    }
}
```

### Production Build Process

When building the desktop installer:

```bash
# 1. Build Python backend with PyInstaller
cd backend
python build_backend.py
# Creates: backend/dist/activity-browser-backend

# 2. Copy backend to Tauri binaries
cd frontend
mkdir -p src-tauri/binaries
cp ../backend/dist/activity-browser-backend \
   src-tauri/binaries/activity-browser-backend-aarch64-apple-darwin
# (Platform-specific naming: x86_64-unknown-linux-gnu, x86_64-pc-windows-msvc, etc.)

# 3. Build Tauri desktop app
npm run tauri build

# Creates:
# - macOS: Activity Browser.dmg (~200MB with bundled backend)
# - Linux: activity-browser.deb, activity-browser.AppImage
# - Windows: Activity Browser.msi
```

Automated via: `./build-desktop.sh`

### Frontend API Client Integration

The frontend API client needs to dynamically determine the backend URL:

```typescript
// src/services/api.ts
import { invoke } from '@tauri-apps/api/core'

async function getApiBaseUrl(): Promise<string> {
  if (window.__TAURI__) {
    // Running in Tauri - ask Rust for backend URL
    const config = await invoke('get_backend_config')
    return await invoke('get_backend_url', { config })
  } else {
    // Running in browser (development) - use env var
    return import.meta.env.VITE_API_URL || 'http://localhost:8000'
  }
}

const API_BASE_URL = await getApiBaseUrl()
```

## Configuration Persistence

**Current**: In-memory default (mode: "local", port: 8000)

**Future** (TODO in main.rs:34, 40):
- Save to `~/.config/activity-browser/config.json` (Linux/macOS)
- Save to `%APPDATA%/activity-browser/config.json` (Windows)
- Use `tauri::api::path::config_dir()` for cross-platform config location

```json
{
  "backend": {
    "mode": "remote",
    "remote_url": "https://brightway.company.com",
    "local_port": 8000
  }
}
```

## User Experience Flow

### First Launch (Default: Local Mode)

1. User installs Activity Browser.dmg
2. Double-click to launch
3. Tauri starts bundled Python backend automatically
4. Frontend loads and connects to http://localhost:8000
5. User sees Activity Browser UI immediately
6. ✅ Works offline, no setup required

### Switching to Remote Mode

1. User opens Settings → Backend Configuration
2. Selects "Remote Server" mode
3. Enters server URL: `https://brightway.company.com`
4. Clicks "Save and Restart"
5. App restarts, connects to remote server
6. ✅ Now using shared multi-user backend

### Switching Back to Local Mode

1. User opens Settings → Backend Configuration
2. Selects "Local Backend" mode
3. Clicks "Save and Restart"
4. App restarts, launches bundled backend
5. ✅ Back to offline, single-user mode

## Development vs Production

### Development Mode (npm run tauri dev)

- **Local mode**: Expects backend running externally
  - Terminal 1: `cd backend && uv run python app/main.py`
  - Terminal 2: `cd frontend && npm run tauri dev`
- **Remote mode**: Connects to configured remote URL
- **No sidecar**: Bundled backend not available/needed

### Production Mode (Installed App)

- **Local mode**: Automatically starts bundled backend sidecar
- **Remote mode**: Connects to configured remote URL
- **Sidecar**: Python backend bundled in app package

## Benefits of This Architecture

### For End Users:
- ✅ **Zero setup**: Install and run (local mode)
- ✅ **Offline capable**: No internet required
- ✅ **Flexible**: Can switch to remote server later
- ✅ **Performance**: Local backend = instant response
- ✅ **Native feel**: Desktop app, not web browser

### For Teams:
- ✅ **Centralized data**: Shared projects/databases
- ✅ **Multi-user**: Multiple researchers, same data
- ✅ **Access control**: Authentication and permissions
- ✅ **Scalability**: Server handles many users
- ✅ **Backup**: Centralized data backup

### For Developers:
- ✅ **Single codebase**: Same frontend for both modes
- ✅ **Easy testing**: Switch modes with config
- ✅ **Clear separation**: Frontend ← API → Backend
- ✅ **Future-proof**: Easy to add new backends

## Binary Size Considerations

### Local Mode (with bundled backend):
- Tauri app: ~5MB
- WebView (system): ~0MB (uses system WebView)
- Python backend: ~100-200MB (PyInstaller bundle includes Brightway2)
- **Total**: ~105-205MB

### Remote Mode (no bundled backend):
- Tauri app: ~5MB
- WebView (system): ~0MB
- **Total**: ~5MB

### Comparison:
- **Electron equivalent**: 300-400MB (includes Chromium)
- **Activity Browser Tauri**: 105-205MB (50% smaller)
- **Web-only version**: 0MB (but requires server setup)

## Security Considerations

### Local Mode:
- ✅ All data stays on user's machine
- ✅ No network exposure by default
- ✅ Backend only listens on localhost
- ⚠️ Local file system access (by design)

### Remote Mode:
- ⚠️ Data transmitted over network
- ✅ HTTPS encryption (required for production)
- ✅ Authentication tokens (JWT)
- ✅ Server-side access control
- ✅ Audit logging

## Roadmap

### Phase 1 (Current): Infrastructure ✅
- [x] Tauri sidecar support
- [x] Backend mode configuration
- [x] Rust commands for mode switching
- [x] PyInstaller bundling

### Phase 2 (Next): Frontend Integration
- [ ] Update API client for dynamic URL
- [ ] Settings UI for backend configuration
- [ ] Mode switcher UI component
- [ ] Config persistence to disk

### Phase 3: Testing
- [ ] Test local mode with bundled backend
- [ ] Test remote mode with external server
- [ ] Test mode switching
- [ ] Test production build

### Phase 4: Polish
- [ ] Auto-detect remote server health
- [ ] Connection status indicator
- [ ] Fallback to local if remote fails
- [ ] Better error messages

## Known Limitations

1. **Mode switch requires app restart** (Tauri sidecar can't be stopped/started dynamically)
2. **Local mode limited to single user** (by design)
3. **Backend binary platform-specific** (must build for each OS)
4. **Large initial download** (~200MB with backend vs ~5MB remote-only)

## Related Documentation

- Full Tauri setup: `TAURI-SETUP-GUIDE.md`
- Quick desktop build: `DESKTOP-BUILD-SUMMARY.md`
- Backend bundling: `backend/build_backend.py`
- Build automation: `build-desktop.sh`
