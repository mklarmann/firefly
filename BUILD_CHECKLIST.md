# Build Checklist & Troubleshooting Guide

This document provides guidelines for preventing and finding build errors before CI deployment.

## Quick Validation

**Before every build or commit affecting build configuration:**

```bash
./validate_build.sh
```

This automated script checks:
- ✅ Required tools (Node.js, npm, uv, cargo, PyInstaller)
- ✅ Tauri configuration (paths, binary names, permissions)
- ✅ Binary existence and naming
- ✅ PyInstaller spec file correctness
- ✅ Build script configuration
- ✅ Dependencies (frontend & backend)
- ✅ CI configuration

**Exit codes:**
- `0` = All checks passed or warnings only
- `1` = Errors found - fix before building

---

## Common Build Issues & Solutions

### 1. **Binary Not Found During Tauri Build**

**Error:**
```
resource path `brightway_firefly_backend-{arch}` doesn't exist
```

**Root Causes:**
1. Binary path in `tauri.conf.json` is incorrect
2. Binary doesn't exist at expected location
3. Binary name doesn't match config

**Solutions:**

✅ **Check `frontend/src-tauri/tauri.conf.json`:**
```json
{
  "bundle": {
    "externalBin": [
      "binaries/brightway_firefly_backend"  // Path relative to src-tauri/
    ]
  }
}
```

✅ **Verify binary exists:**
```bash
# Detect your platform's target triple
# macOS ARM: aarch64-apple-darwin
# macOS Intel: x86_64-apple-darwin
# Windows: x86_64-pc-windows-msvc
# Linux: x86_64-unknown-linux-gnu

ls -lh frontend/src-tauri/binaries/brightway_firefly_backend-{target-triple}
```

✅ **Build backend binary if missing:**
```bash
cd backend
./build_sidecar.sh  # macOS/Linux
# or
.\build_sidecar.ps1  # Windows
```

✅ **Verify shell permission matches:**
```json
{
  "app": {
    "security": {
      "capabilities": [{
        "permissions": [{
          "identifier": "shell:allow-execute",
          "allow": [{
            "name": "binaries/brightway_firefly_backend",  // Must match externalBin
            "sidecar": true
          }]
        }]
      }]
    }
  }
}
```

---

### 2. **Windows PyInstaller Crash**

**Error:**
```
SubprocessDiedError: Child process died calling discover_hook_directories()
Exit code: 3221225477 (0xC0000005 - Access Violation)
```

**Root Cause:**
NumPy built with MINGW-W64 on Windows is experimental and crashes when PyInstaller tries to analyze it in isolated subprocesses during hook discovery and module collection.

**Solution (FOUR fixes required):**

✅ **1. Use sitecustomize.py to patch PyInstaller BEFORE it starts:**

Create `backend/sitecustomize.py` that monkey-patches PyInstaller's isolated mode:

```python
# sitecustomize.py - automatically loaded by Python at startup
from PyInstaller.isolated import _parent

def non_isolated_call(function, *args, **kwargs):
    """Execute function directly without subprocess isolation"""
    return function(*args, **kwargs)

_parent.call = non_isolated_call
print("[sitecustomize] PyInstaller isolated mode DISABLED")
```

Then add it to PYTHONPATH in build scripts:

**PowerShell (`build_sidecar.ps1`):**
```powershell
$env:PYTHONPATH = "$PWD" + [IO.Path]::PathSeparator + $env:PYTHONPATH
uv run pyinstaller activity_browser_backend.spec --clean
```

**Bash (`build_sidecar.sh`):**
```bash
export PYTHONPATH="$(pwd):$PYTHONPATH"
uv run pyinstaller activity_browser_backend.spec --clean
```

**Why this works:** Python automatically loads `sitecustomize.py` from PYTHONPATH at startup,
BEFORE PyInstaller runs. This patches the isolated module early enough to prevent crashes.

✅ **2. Use `module_collection_mode` for NumPy/SciPy/Pandas:**
```python
a = Analysis(
    ['app/main.py'],
    # ... other parameters
    module_collection_mode={
        'numpy': 'py',   # Collect as python files, don't analyze in subprocess
        'scipy': 'py',
        'pandas': 'py',
    },
)
```

✅ **3. Use manual imports instead of `collect_submodules()`:**
```python
# ❌ DON'T DO THIS (causes Windows crash):
from PyInstaller.utils.hooks import collect_submodules
hidden_imports = collect_submodules('bw2data')

# ✅ DO THIS (explicit imports):
hidden_imports = [
    'numpy',
    'numpy.core',
    'numpy.core._multiarray_umath',
    'scipy',
    'bw2data',
    'bw2data.backends',
    'bw2data.backends.peewee',
    # ... explicit list
]
```

✅ **4. Wrap `collect_data_files()` in try-catch:**
```python
brightway_datas = []
try:
    brightway_datas += collect_data_files('bw2data')
except Exception as e:
    print(f"Warning: Could not collect bw2data data files: {e}")
```

**Why all four fixes are needed:**
1. `PYINSTALLER_ISOLATED=0` prevents subprocess crashes during hook discovery (the earliest phase)
2. `module_collection_mode` tells PyInstaller to treat NumPy/SciPy/Pandas as pure Python (no binary analysis)
3. Manual imports avoid triggering subprocess analysis of large packages
4. Try-catch prevents failures from stopping the build

---

### 3. **CI Build Fails Even Though Local Build Works**

**Root Causes:**
1. Different execution order in CI vs local
2. `npm ci` cleaning binaries directory after backend build
3. Platform-specific differences

**Solution:**

✅ **Correct CI execution order:**
```yaml
script:
  # 1. Install frontend deps FIRST
  - cd frontend
  - npm ci
  - cd ..

  # 2. Build backend sidecar
  - cd backend
  - uv sync
  - ./build_sidecar.sh

  # 3. Build Tauri app (deps installed, binary exists)
  - cd ../frontend
  - npm run tauri build
```

**Why this matters:** Running `npm ci` after building the backend may clean the `binaries/` directory, losing the sidecar binary.

---

### 4. **Binary Name Mismatch**

**Error:**
```
resource path `old_name-{arch}` doesn't exist
```

**Root Cause:**
Binary naming inconsistency between build scripts and Tauri config.

**Solution:**

✅ **Ensure consistency across all files:**

1. **`frontend/src-tauri/tauri.conf.json`:**
   ```json
   "externalBin": ["binaries/brightway_firefly_backend"]
   ```

2. **`backend/build_sidecar.sh`:**
   ```bash
   BINARY_NAME="brightway_firefly_backend-$TARGET_TRIPLE"
   cp "dist/activity_browser_backend" "$BINARIES_DIR/$BINARY_NAME"
   ```

3. **`backend/build_sidecar.ps1`:**
   ```powershell
   $BINARY_NAME = "brightway_firefly_backend-$TARGET_TRIPLE.exe"
   Copy-Item "dist\activity_browser_backend.exe" "$BINARIES_DIR\$BINARY_NAME"
   ```

4. **`.gitlab-ci.yml` (all platforms):**
   ```yaml
   # macOS ARM
   EXPECTED_BINARY="brightway_firefly_backend-aarch64-apple-darwin"
   # macOS Intel
   EXPECTED_BINARY="brightway_firefly_backend-x86_64-apple-darwin"
   # Windows
   EXPECTED_BINARY="brightway_firefly_backend-x86_64-pc-windows-msvc.exe"
   # Linux
   EXPECTED_BINARY="brightway_firefly_backend-x86_64-unknown-linux-gnu"
   ```

---

### 5. **Redundant Dependency Installation**

**Issue:**
CI runs `uv sync` twice - once explicitly, once inside `build_sidecar.sh`, wasting 30-60 seconds per build.

**Solution:**

✅ **Optimize build scripts to check for existing `.venv`:**

**Bash (`build_sidecar.sh`):**
```bash
if [ ! -d ".venv" ]; then
    echo "Virtual environment not found, creating it..."
    uv sync
else
    echo "Virtual environment found, skipping dependency installation..."
fi
```

**PowerShell (`build_sidecar.ps1`):**
```powershell
if (-not (Test-Path ".venv")) {
    Write-Host "Virtual environment not found, creating it..."
    uv sync
} else {
    Write-Host "Virtual environment found, skipping dependency installation..."
}
```

**CI Configuration:**
```yaml
# Run uv sync once in CI
- cd backend
- uv sync

# Build script will skip uv sync if .venv exists
- ./build_sidecar.sh
```

---

## Platform-Specific Target Triples

Tauri automatically appends target triples to binary names. Here are the standard ones:

| Platform | Architecture | Target Triple |
|----------|-------------|---------------|
| macOS | ARM64 (M1/M2) | `aarch64-apple-darwin` |
| macOS | Intel (x86_64) | `x86_64-apple-darwin` |
| Windows | x86_64 MSVC | `x86_64-pc-windows-msvc` |
| Windows | x86_64 GNU | `x86_64-pc-windows-gnu` |
| Linux | x86_64 | `x86_64-unknown-linux-gnu` |
| Linux | ARM64 | `aarch64-unknown-linux-gnu` |

**Detect current platform:**
```bash
# Bash
rustc -vV | grep 'host:' | awk '{print $2}'

# Or use this logic:
if [[ "$OSTYPE" == "darwin"* ]]; then
    if [[ $(uname -m) == "arm64" ]]; then
        TARGET_TRIPLE="aarch64-apple-darwin"
    else
        TARGET_TRIPLE="x86_64-apple-darwin"
    fi
fi
```

---

## Pre-Commit Checklist

Before committing changes to build configuration:

- [ ] Run `./validate_build.sh` - all checks pass
- [ ] Build backend locally: `cd backend && ./build_sidecar.sh`
- [ ] Verify binary exists: `ls -lh frontend/src-tauri/binaries/`
- [ ] Build Tauri app locally: `cd frontend && npm run tauri build`
- [ ] Check for old binaries: `ls frontend/src-tauri/binaries/` (should only see current platform)
- [ ] Review changes: `git diff`
- [ ] Format code: `cd backend && uv run black app/`
- [ ] Run backend tests: `cd backend && uv run pytest tests/integration/ -v`

---

## CI/CD Guidelines

### Required CI Job Structure

**For each platform (macOS, Windows, Linux):**

```yaml
release:{platform}:
  stage: release
  tags:
    - {platform-runner}
  script:
    # 1. Install frontend dependencies FIRST
    - cd frontend
    - npm ci
    - cd ..

    # 2. Setup Python environment
    - cd backend
    - uv sync  # Creates .venv and installs all deps

    # 3. Build backend sidecar
    - ./build_sidecar.sh  # Skips uv sync if .venv exists

    # 4. Verify binary was created
    - |
      EXPECTED_BINARY="brightway_firefly_backend-{target-triple}"
      if [ -f "../frontend/src-tauri/binaries/$EXPECTED_BINARY" ]; then
        echo "✓ Binary found: $EXPECTED_BINARY"
        ls -lh "../frontend/src-tauri/binaries/$EXPECTED_BINARY"
      else
        echo "✗ Binary not found: $EXPECTED_BINARY"
        exit 1
      fi

    # 5. Build Tauri application
    - cd ../frontend
    - npm run tauri build

    # 6. Upload artifacts
    - |
      # Platform-specific artifact paths
      # macOS: src-tauri/target/release/bundle/dmg/*.dmg
      # Windows: src-tauri/target/release/bundle/msi/*.msi
      # Linux: src-tauri/target/release/bundle/deb/*.deb
```

### Common CI Mistakes to Avoid

❌ **DON'T:**
- Run `npm ci` after building backend sidecar
- Use `npm install` instead of `npm ci` (non-deterministic)
- Skip verification that binary exists before Tauri build
- Hardcode absolute paths (use relative paths)
- Use different binary names across platforms

✅ **DO:**
- Run `npm ci` before backend build
- Verify binary exists in CI script
- Use consistent naming conventions
- Cache `node_modules` and `.venv` (if possible)
- Test locally on the target platform before pushing

---

## Debugging Failed Builds

### Local Debugging Steps

1. **Clean everything:**
   ```bash
   # Backend
   cd backend
   rm -rf .venv build dist
   cd ..

   # Frontend
   cd frontend
   rm -rf node_modules
   rm -rf src-tauri/target
   rm -rf src-tauri/binaries/*  # Keep .gitignore
   ```

2. **Rebuild from scratch:**
   ```bash
   # Backend
   cd backend
   uv sync
   ./build_sidecar.sh
   cd ..

   # Frontend
   cd frontend
   npm ci
   npm run tauri build
   ```

3. **Check each step:**
   ```bash
   # After backend build
   ls -lh frontend/src-tauri/binaries/
   file frontend/src-tauri/binaries/brightway_firefly_backend-*

   # After npm ci
   ls -lh frontend/src-tauri/binaries/  # Should still exist

   # During Tauri build
   # Watch for "resource path doesn't exist" error
   ```

### CI Debugging

1. **Check CI logs for exact error message**
2. **Verify execution order** - look for `npm ci` before `build_sidecar`
3. **Check binary verification step** - does CI report finding the binary?
4. **Compare local vs CI environments:**
   - Node.js version
   - npm version
   - uv version
   - Platform/architecture

---

## Configuration Files Reference

### Critical Files for Build Process

| File | Purpose | Key Requirements |
|------|---------|------------------|
| `frontend/src-tauri/tauri.conf.json` | Tauri app configuration | `externalBin` path must be relative to `src-tauri/` |
| `backend/activity_browser_backend.spec` | PyInstaller build spec | No `collect_submodules()`, manual imports only |
| `backend/build_sidecar.sh` | Backend build script (Unix) | Create binary with correct name, check for `.venv` |
| `backend/build_sidecar.ps1` | Backend build script (Windows) | Same as bash version |
| `.gitlab-ci.yml` | CI/CD pipeline | Correct execution order, verify binaries |
| `validate_build.sh` | Pre-commit validation | Run before every commit affecting builds |

---

## Resources

- **Tauri v2 Documentation**: https://v2.tauri.app/
- **Tauri Sidecar Guide**: https://v2.tauri.app/develop/sidecar/
- **PyInstaller Documentation**: https://pyinstaller.org/
- **uv Package Manager**: https://github.com/astral-sh/uv
- **Brightway2 Documentation**: https://docs.brightway.dev/

---

## Getting Help

If you encounter build issues not covered in this guide:

1. **Run validation first:** `./validate_build.sh`
2. **Check GitLab CI logs** for exact error messages
3. **Search this document** for the error message
4. **Review recent commits** affecting build configuration
5. **Test locally** on the same platform as the failing CI runner

**When asking for help, provide:**
- Full error message from CI or local build
- Output of `./validate_build.sh`
- Platform and architecture
- Recent changes to build configuration
