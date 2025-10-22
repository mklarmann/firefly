#!/bin/bash
# Build script for Activity Browser Backend sidecar
# Compiles Python backend using PyInstaller for the current platform

set -e  # Exit on error

echo "Building Activity Browser Backend sidecar..."

# Get the target triple for the current platform
# This is what Tauri expects for platform-specific binaries
if [[ "$OSTYPE" == "darwin"* ]]; then
    # macOS - detect architecture
    if [[ $(uname -m) == "arm64" ]]; then
        TARGET_TRIPLE="aarch64-apple-darwin"
    else
        TARGET_TRIPLE="x86_64-apple-darwin"
    fi
elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
    # Linux - detect architecture
    if [[ $(uname -m) == "x86_64" ]]; then
        TARGET_TRIPLE="x86_64-unknown-linux-gnu"
    elif [[ $(uname -m) == "aarch64" ]]; then
        TARGET_TRIPLE="aarch64-unknown-linux-gnu"
    fi
elif [[ "$OSTYPE" == "msys" ]] || [[ "$OSTYPE" == "win32" ]]; then
    # Windows - detect which Rust toolchain is installed (MSVC or GNU)
    # Check for rustc and get the default target
    if command -v rustc &> /dev/null; then
        TARGET_TRIPLE=$(rustc -vV | grep 'host:' | awk '{print $2}')
        echo "Detected Rust target from rustc: $TARGET_TRIPLE"
    else
        # Fallback to MSVC if rustc not found
        TARGET_TRIPLE="x86_64-pc-windows-msvc"
        echo "rustc not found, defaulting to: $TARGET_TRIPLE"
    fi
fi

echo "Target platform: $TARGET_TRIPLE"

# Note: In CI, .venv is cleaned and uv sync is run before calling this script
# In local development, we need to ensure dependencies are installed
if [ ! -d ".venv" ]; then
    echo "Virtual environment not found, creating it..."
    echo "Installing dependencies with uv..."
    uv sync
else
    echo "Virtual environment found, skipping dependency installation..."
fi

# Clean previous builds
echo "Cleaning previous builds..."
rm -rf build dist

# Build with PyInstaller using the spec file
echo "Running PyInstaller..."
# Add current directory to PYTHONPATH so sitecustomize.py is loaded
# This patches PyInstaller BEFORE it starts to disable subprocess isolation
export PYTHONPATH="$(pwd):$PYTHONPATH"
uv run pyinstaller activity_browser_backend.spec --clean

# Create the binaries directory in the Tauri project
BINARIES_DIR="../frontend/src-tauri/binaries"
mkdir -p "$BINARIES_DIR"

# Copy the binary with the platform-specific name that Tauri expects
# Tauri expects the binary name to match the externalBin config in tauri.conf.json
BINARY_NAME="brightway_firefly_backend-$TARGET_TRIPLE"
if [[ "$OSTYPE" == "msys" ]] || [[ "$OSTYPE" == "win32" ]]; then
    BINARY_NAME="$BINARY_NAME.exe"
    cp "dist/activity_browser_backend.exe" "$BINARIES_DIR/$BINARY_NAME"
else
    cp "dist/activity_browser_backend" "$BINARIES_DIR/$BINARY_NAME"
fi

# Make it executable (Unix-like systems)
if [[ "$OSTYPE" != "msys" ]] && [[ "$OSTYPE" != "win32" ]]; then
    chmod +x "$BINARIES_DIR/$BINARY_NAME"
fi

echo "✅ Backend sidecar built successfully: $BINARIES_DIR/$BINARY_NAME"
echo ""
echo "Binary size: $(du -h "$BINARIES_DIR/$BINARY_NAME" | cut -f1)"
echo ""
echo "You can now run 'npm run tauri dev' or 'npm run tauri build' in the frontend directory"
