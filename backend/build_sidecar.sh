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
    # Windows
    TARGET_TRIPLE="x86_64-pc-windows-msvc"
fi

echo "Target platform: $TARGET_TRIPLE"

# Clean previous builds
echo "Cleaning previous builds..."
rm -rf build dist

# Build with PyInstaller using the spec file
echo "Running PyInstaller..."
uv run pyinstaller activity_browser_backend.spec --clean

# Create the binaries directory in the Tauri project
BINARIES_DIR="../frontend/src-tauri/binaries"
mkdir -p "$BINARIES_DIR"

# Copy the binary with the platform-specific name that Tauri expects
BINARY_NAME="activity_browser_backend-$TARGET_TRIPLE"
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
