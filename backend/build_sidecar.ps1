# Build script for Activity Browser Backend sidecar (PowerShell version)
# Compiles Python backend using PyInstaller for Windows

$ErrorActionPreference = "Stop"  # Exit on error

Write-Host "Building Activity Browser Backend sidecar..."

# Get the target triple for the current platform
# This is what Tauri expects for platform-specific binaries
if ($IsWindows -or $env:OS -eq "Windows_NT") {
    # Windows - detect which Rust toolchain is installed (MSVC or GNU)
    # Check for rustc and get the default target
    $rustcAvailable = Get-Command rustc -ErrorAction SilentlyContinue
    if ($rustcAvailable) {
        $rustcOutput = rustc -vV | Select-String "host:"
        $TARGET_TRIPLE = $rustcOutput.ToString().Split()[1].Trim()
        Write-Host "Detected Rust target from rustc: $TARGET_TRIPLE"
    } else {
        # Fallback to MSVC if rustc not found
        $TARGET_TRIPLE = "x86_64-pc-windows-msvc"
        Write-Host "rustc not found, defaulting to: $TARGET_TRIPLE"
    }
} else {
    Write-Error "This PowerShell script is for Windows only. Use build_sidecar.sh on Unix systems."
    exit 1
}

Write-Host "Target platform: $TARGET_TRIPLE"

# Note: In CI, .venv is cleaned and uv sync is run before calling this script
# In local development, we need to ensure dependencies are installed
if (-not (Test-Path ".venv")) {
    Write-Host "Virtual environment not found, creating it..."
    Write-Host "Installing dependencies with uv..."
    try {
        # CRITICAL: Pre-install NumPy with pip (correctly uses MSVC wheels on MINGW-W64)
        # Force use of Python 3.12 if available (Python 3.13 doesn't have NumPy 1.26.x wheels)
        # Then uv sync will skip NumPy (already installed)
        # This works around uv bugs with --python-platform and --no-build-package
        Write-Host "Pre-installing NumPy with pip (MSVC wheel for MINGW-W64 compatibility)..."

        # Try Python 3.12 first, fall back to default python if not found
        $python312 = "C:\Python312\python.exe"
        if (Test-Path $python312) {
            Write-Host "Using Python 3.12: $python312"
            & $python312 -m pip install --only-binary :all: "numpy>=1.26.0,<2.0.0"
            Write-Host "Installing remaining dependencies with uv (forcing Python 3.12)..."
            uv sync --python $python312
        } else {
            Write-Host "Python 3.12 not found at $python312, using default python"
            python -m pip install --only-binary :all: "numpy>=1.26.0,<2.0.0"
            Write-Host "Installing remaining dependencies with uv..."
            uv sync
        }
        if ($LASTEXITCODE -ne 0) {
            Write-Error "uv sync failed with exit code $LASTEXITCODE"
            exit 1
        }
    } catch {
        Write-Error "Failed to install dependencies: $_"
        exit 1
    }
} else {
    Write-Host "Virtual environment found, skipping dependency installation..."
}

# Verify critical packages are installed
# IMPORTANT: Use .venv\Scripts\python.exe directly, not 'uv run python'
# uv run python searches for Python and may find the wrong version (3.13 instead of 3.12)
Write-Host "Verifying Python environment..."
try {
    .\.venv\Scripts\python.exe -c "import fastapi; print('FastAPI version:', fastapi.__version__)"
    .\.venv\Scripts\python.exe -c "import bw2data; print('Brightway2 installed')"
    .\.venv\Scripts\python.exe -c "import numpy; print('NumPy version:', numpy.__version__)"
    .\.venv\Scripts\python.exe -c "import PyInstaller; print('PyInstaller version:', PyInstaller.__version__)"
} catch {
    Write-Error "Failed to verify Python environment: $_"
    exit 1
}

# Clean previous builds
Write-Host "Cleaning previous builds..."
if (Test-Path "build") { Remove-Item -Recurse -Force "build" }
if (Test-Path "dist") { Remove-Item -Recurse -Force "dist" }

# Build with PyInstaller using the spec file
Write-Host "Running PyInstaller..."
Write-Host "Note: NumPy warnings about MINGW-W64 are expected on Windows and can be ignored."
# NOTE: NumPy MINGW-W64 crashes are prevented by TWO mitigations:
# 1. PYINSTALLER_ISOLATED=0 environment variable - disables isolated subprocesses entirely
#    (must be set BEFORE PyInstaller runs, not in spec file)
# 2. module_collection_mode in spec file for numpy/scipy/pandas - collects as 'py' files
# Both are needed to prevent crashes during hook discovery and module analysis on Windows GNU toolchain

# CRITICAL: Add current directory to PYTHONPATH so sitecustomize.py is loaded
# This patches PyInstaller BEFORE it starts to disable subprocess isolation
$env:PYTHONPATH = "$PWD" + [IO.Path]::PathSeparator + $env:PYTHONPATH

# Run PyInstaller - let output stream directly to console
# PowerShell has issues capturing PyInstaller output, so we just let it print
# IMPORTANT: Use .venv\Scripts\pyinstaller.exe directly to ensure we use the correct Python
Write-Host "=== PyInstaller Output ==="
.\.venv\Scripts\pyinstaller.exe activity_browser_backend.spec --clean
$pyinstallerExitCode = $LASTEXITCODE
Write-Host "=== End PyInstaller Output ==="

if ($pyinstallerExitCode -ne 0) {
    Write-Error "PyInstaller failed with exit code $pyinstallerExitCode"
    exit 1
}

# Verify the binary was created
if (-not (Test-Path "dist/activity_browser_backend.exe")) {
    Write-Error "PyInstaller failed to create binary: dist/activity_browser_backend.exe not found"
    exit 1
}

# Create the binaries directory in the Tauri project
$BINARIES_DIR = "..\frontend\src-tauri\binaries"
if (-not (Test-Path $BINARIES_DIR)) {
    New-Item -ItemType Directory -Path $BINARIES_DIR -Force | Out-Null
}

# Copy the binary with the platform-specific name that Tauri expects
# Note: Tauri expects the binary name from tauri.conf.json externalBin field
# On Windows, create BOTH MSVC and GNU named binaries to handle mismatches
# between detected Rust target and what Tauri expects
$BINARY_NAME = "brightway_firefly_backend-$TARGET_TRIPLE.exe"
Copy-Item "dist\activity_browser_backend.exe" "$BINARIES_DIR\$BINARY_NAME" -Force

# WORKAROUND: Create both GNU and MSVC named binaries
# This handles cases where rustc reports GNU target but Tauri expects MSVC (or vice versa)
if ($TARGET_TRIPLE -eq "x86_64-pc-windows-gnu") {
    $MSVC_BINARY = "brightway_firefly_backend-x86_64-pc-windows-msvc.exe"
    Copy-Item "dist\activity_browser_backend.exe" "$BINARIES_DIR\$MSVC_BINARY" -Force
    Write-Host "Also created MSVC-named binary: $MSVC_BINARY"
} elseif ($TARGET_TRIPLE -eq "x86_64-pc-windows-msvc") {
    $GNU_BINARY = "brightway_firefly_backend-x86_64-pc-windows-gnu.exe"
    Copy-Item "dist\activity_browser_backend.exe" "$BINARIES_DIR\$GNU_BINARY" -Force
    Write-Host "Also created GNU-named binary: $GNU_BINARY"
}

# Get binary size for reporting
$binarySize = (Get-Item "$BINARIES_DIR\$BINARY_NAME").Length
$binarySizeMB = [math]::Round($binarySize / 1MB, 2)

Write-Host ""
Write-Host "✅ Backend sidecar built successfully: $BINARIES_DIR\$BINARY_NAME" -ForegroundColor Green
Write-Host ""
Write-Host "Binary size: $binarySizeMB MB"
Write-Host ""
Write-Host "You can now run 'npm run tauri dev' or 'npm run tauri build' in the frontend directory"
