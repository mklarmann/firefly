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

# Clean previous virtual environment to avoid Windows symlink permission issues
Write-Host "Cleaning previous virtual environment..."
if (Test-Path ".venv") {
    Write-Host "Removing .venv directory..."
    Remove-Item -Recurse -Force ".venv" -ErrorAction SilentlyContinue
}

# Install dependencies
Write-Host "Installing dependencies with uv..."
uv sync

# Clean previous builds
Write-Host "Cleaning previous builds..."
if (Test-Path "build") { Remove-Item -Recurse -Force "build" }
if (Test-Path "dist") { Remove-Item -Recurse -Force "dist" }

# Build with PyInstaller using the spec file
Write-Host "Running PyInstaller..."
uv run pyinstaller activity_browser_backend.spec --clean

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
# Tauri expects the binary name to match the externalBin config in tauri.conf.json
$BINARY_NAME = "brightway_firefly_backend-$TARGET_TRIPLE.exe"
Copy-Item "dist\activity_browser_backend.exe" "$BINARIES_DIR\$BINARY_NAME" -Force

# Get binary size for reporting
$binarySize = (Get-Item "$BINARIES_DIR\$BINARY_NAME").Length
$binarySizeMB = [math]::Round($binarySize / 1MB, 2)

Write-Host ""
Write-Host "✅ Backend sidecar built successfully: $BINARIES_DIR\$BINARY_NAME" -ForegroundColor Green
Write-Host ""
Write-Host "Binary size: $binarySizeMB MB"
Write-Host ""
Write-Host "You can now run 'npm run tauri dev' or 'npm run tauri build' in the frontend directory"
