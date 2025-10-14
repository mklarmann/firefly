#!/bin/bash
set -e

# Color output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}================================${NC}"
echo -e "${GREEN}Activity Browser Desktop Build${NC}"
echo -e "${GREEN}================================${NC}"

# Step 1: Build Python backend with PyInstaller
echo -e "\n${YELLOW}Step 1: Building Python backend executable...${NC}"
cd backend

# Install PyInstaller if not installed
if ! python -c "import PyInstaller" &> /dev/null; then
    echo "Installing PyInstaller..."
    pip install pyinstaller
fi

# Run PyInstaller build
python build_backend.py

if [ ! -f "dist/activity-browser-backend" ]; then
    echo -e "${RED}Error: Backend executable not created${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Backend executable created: backend/dist/activity-browser-backend${NC}"

# Step 2: Copy backend executable to Tauri binaries
echo -e "\n${YELLOW}Step 2: Copying backend to Tauri binaries directory...${NC}"
cd ../frontend

# Detect platform
PLATFORM=$(uname -s)
ARCH=$(uname -m)

if [ "$PLATFORM" == "Darwin" ]; then
    if [ "$ARCH" == "arm64" ]; then
        BINARY_NAME="activity-browser-backend-aarch64-apple-darwin"
    else
        BINARY_NAME="activity-browser-backend-x86_64-apple-darwin"
    fi
elif [ "$PLATFORM" == "Linux" ]; then
    BINARY_NAME="activity-browser-backend-x86_64-unknown-linux-gnu"
else
    echo -e "${RED}Error: Unsupported platform: $PLATFORM${NC}"
    exit 1
fi

mkdir -p src-tauri/binaries
cp ../backend/dist/activity-browser-backend "src-tauri/binaries/$BINARY_NAME"
chmod +x "src-tauri/binaries/$BINARY_NAME"

echo -e "${GREEN}✓ Backend copied to: src-tauri/binaries/$BINARY_NAME${NC}"

# Step 3: Build frontend
echo -e "\n${YELLOW}Step 3: Building React frontend...${NC}"
npm run build

if [ ! -d "dist" ]; then
    echo -e "${RED}Error: Frontend build failed${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Frontend built successfully${NC}"

# Step 4: Build Tauri desktop app
echo -e "\n${YELLOW}Step 4: Building Tauri desktop application...${NC}"
npm run tauri build

echo -e "\n${GREEN}================================${NC}"
echo -e "${GREEN}Build Complete!${NC}"
echo -e "${GREEN}================================${NC}"
echo -e "Desktop installers created in: ${YELLOW}frontend/src-tauri/target/release/bundle/${NC}"
echo ""
echo "Available installers:"
if [ "$PLATFORM" == "Darwin" ]; then
    echo "  - macOS: .dmg file"
elif [ "$PLATFORM" == "Linux" ]; then
    echo "  - Linux: .deb and .AppImage files"
fi
echo ""
