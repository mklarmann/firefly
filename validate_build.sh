#!/bin/bash
# Build Validation Script for Brightway Firefly
# Checks all prerequisites before running CI builds
# Run this before committing build changes to catch issues early

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

ERRORS=0
WARNINGS=0

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Brightway Firefly Build Validation${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# Function to print status
print_check() {
    echo -e "${BLUE}[CHECK]${NC} $1"
}

print_ok() {
    echo -e "${GREEN}[OK]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
    ERRORS=$((ERRORS + 1))
}

print_warning() {
    echo -e "${YELLOW}[WARN]${NC} $1"
    WARNINGS=$((WARNINGS + 1))
}

print_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

# ============================================
# 1. Check Required Tools
# ============================================
echo -e "${BLUE}1. Checking Required Tools${NC}"
echo "-------------------------------------------"

print_check "Node.js version"
if command -v node &> /dev/null; then
    NODE_VERSION=$(node --version | sed 's/v//')
    REQUIRED_NODE="24.10.0"
    print_ok "Node.js $NODE_VERSION installed"

    # Check if version meets requirements
    if [ "$(printf '%s\n' "$REQUIRED_NODE" "$NODE_VERSION" | sort -V | head -n1)" != "$REQUIRED_NODE" ]; then
        print_error "Node.js version $NODE_VERSION is below required $REQUIRED_NODE"
        print_info "Run: nvm install $REQUIRED_NODE && nvm use $REQUIRED_NODE"
    else
        print_ok "Node.js version meets requirements (>= $REQUIRED_NODE)"
    fi
else
    print_error "Node.js not found"
fi

print_check "npm version"
if command -v npm &> /dev/null; then
    NPM_VERSION=$(npm --version)
    print_ok "npm $NPM_VERSION installed"
else
    print_error "npm not found"
fi

print_check "uv (Python package manager)"
if command -v uv &> /dev/null; then
    UV_VERSION=$(uv --version | awk '{print $2}')
    print_ok "uv $UV_VERSION installed"
else
    print_error "uv not found - Install from: https://github.com/astral-sh/uv"
fi

print_check "Rust/Cargo (for Tauri)"
if command -v cargo &> /dev/null; then
    CARGO_VERSION=$(cargo --version | awk '{print $2}')
    print_ok "cargo $CARGO_VERSION installed"
else
    print_error "cargo not found - Install from: https://rustup.rs/"
fi

print_check "PyInstaller availability"
if [ -d "backend/.venv" ]; then
    if backend/.venv/bin/python -c "import PyInstaller" 2>/dev/null; then
        PYINSTALLER_VERSION=$(backend/.venv/bin/python -c "import PyInstaller; print(PyInstaller.__version__)")
        print_ok "PyInstaller $PYINSTALLER_VERSION available in backend/.venv"
    else
        print_error "PyInstaller not found in backend/.venv"
    fi
else
    print_warning "Backend virtual environment not found - run: cd backend && uv sync"
fi

echo ""

# ============================================
# 2. Validate Tauri Configuration
# ============================================
echo -e "${BLUE}2. Validating Tauri Configuration${NC}"
echo "-------------------------------------------"

TAURI_CONFIG="frontend/src-tauri/tauri.conf.json"

print_check "Tauri config file exists"
if [ -f "$TAURI_CONFIG" ]; then
    print_ok "$TAURI_CONFIG found"
else
    print_error "$TAURI_CONFIG not found"
    exit 1
fi

print_check "Parsing Tauri config as valid JSON"
if jq empty "$TAURI_CONFIG" 2>/dev/null; then
    print_ok "Valid JSON"
else
    print_error "Invalid JSON in $TAURI_CONFIG"
    exit 1
fi

print_check "externalBin configuration"
EXTERNAL_BIN=$(jq -r '.bundle.externalBin[0]' "$TAURI_CONFIG")
if [ "$EXTERNAL_BIN" != "null" ] && [ -n "$EXTERNAL_BIN" ]; then
    print_ok "externalBin configured: '$EXTERNAL_BIN'"

    # Check if path is relative to src-tauri/
    if [[ "$EXTERNAL_BIN" == /* ]]; then
        print_warning "externalBin uses absolute path - relative paths are recommended"
    fi

    # Extract base name for checking
    BINARY_BASE_NAME=$(basename "$EXTERNAL_BIN")
    print_info "Binary base name: $BINARY_BASE_NAME"
else
    print_error "externalBin not configured in bundle section"
fi

print_check "Shell execution permission for sidecar"
# Check if the externalBin name appears in shell:allow-execute permissions
if grep -q "shell:allow-execute" "$TAURI_CONFIG" && grep -q "\"name\": \"$EXTERNAL_BIN\"" "$TAURI_CONFIG"; then
    print_ok "Shell permission configured for: '$EXTERNAL_BIN'"
elif grep -q "shell:allow-execute" "$TAURI_CONFIG"; then
    print_warning "shell:allow-execute found but may not match externalBin name"
else
    print_error "shell:allow-execute permission not found"
fi

echo ""

# ============================================
# 3. Check Binary Existence and Naming
# ============================================
echo -e "${BLUE}3. Checking Sidecar Binary${NC}"
echo "-------------------------------------------"

# Detect current platform target triple
if [[ "$OSTYPE" == "darwin"* ]]; then
    if [[ $(uname -m) == "arm64" ]]; then
        TARGET_TRIPLE="aarch64-apple-darwin"
    else
        TARGET_TRIPLE="x86_64-apple-darwin"
    fi
    BINARY_EXT=""
elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
    TARGET_TRIPLE="x86_64-unknown-linux-gnu"
    BINARY_EXT=""
elif [[ "$OSTYPE" == "msys" ]] || [[ "$OSTYPE" == "win32" ]]; then
    if command -v rustc &> /dev/null; then
        TARGET_TRIPLE=$(rustc -vV | grep 'host:' | awk '{print $2}')
    else
        TARGET_TRIPLE="x86_64-pc-windows-msvc"
    fi
    BINARY_EXT=".exe"
else
    print_error "Unknown OS type: $OSTYPE"
    TARGET_TRIPLE="unknown"
fi

print_info "Detected target triple: $TARGET_TRIPLE"

# Expected binary path (relative to src-tauri)
EXPECTED_BINARY_PATH="frontend/src-tauri/${EXTERNAL_BIN}-${TARGET_TRIPLE}${BINARY_EXT}"
EXPECTED_BINARY_NAME="${BINARY_BASE_NAME}-${TARGET_TRIPLE}${BINARY_EXT}"

print_check "Binary exists at expected path"
if [ -f "$EXPECTED_BINARY_PATH" ]; then
    BINARY_SIZE=$(du -h "$EXPECTED_BINARY_PATH" | cut -f1)
    print_ok "Found: $EXPECTED_BINARY_PATH ($BINARY_SIZE)"

    # Check if binary is executable (Unix only)
    if [[ "$OSTYPE" != "msys" ]] && [[ "$OSTYPE" != "win32" ]]; then
        if [ -x "$EXPECTED_BINARY_PATH" ]; then
            print_ok "Binary is executable"
        else
            print_warning "Binary is not executable - run: chmod +x $EXPECTED_BINARY_PATH"
        fi
    fi

    # Check binary type
    if command -v file &> /dev/null; then
        BINARY_TYPE=$(file "$EXPECTED_BINARY_PATH" | cut -d: -f2)
        print_info "Binary type:$BINARY_TYPE"
    fi
else
    print_error "Binary not found at: $EXPECTED_BINARY_PATH"
    print_info "Run: cd backend && ./build_sidecar.sh (or .ps1 on Windows)"
fi

# Check for old/incorrect binary names
print_check "Checking for old/incorrect binaries"
OLD_BINARIES_FOUND=0
if [ -d "frontend/src-tauri/binaries" ]; then
    for old_binary in frontend/src-tauri/binaries/*; do
        if [ -f "$old_binary" ] && [ "$old_binary" != "$EXPECTED_BINARY_PATH" ] && [[ "$old_binary" != *".gitignore" ]]; then
            BASENAME=$(basename "$old_binary")
            if [[ "$BASENAME" != "$EXPECTED_BINARY_NAME" ]]; then
                print_warning "Found old/unexpected binary: $old_binary"
                OLD_BINARIES_FOUND=$((OLD_BINARIES_FOUND + 1))
            fi
        fi
    done

    if [ $OLD_BINARIES_FOUND -eq 0 ]; then
        print_ok "No old binaries found"
    else
        print_info "Consider removing old binaries to avoid confusion"
    fi
fi

echo ""

# ============================================
# 4. Validate PyInstaller Spec File
# ============================================
echo -e "${BLUE}4. Validating PyInstaller Configuration${NC}"
echo "-------------------------------------------"

PYINSTALLER_SPEC="backend/activity_browser_backend.spec"

print_check "PyInstaller spec file exists"
if [ -f "$PYINSTALLER_SPEC" ]; then
    print_ok "$PYINSTALLER_SPEC found"
else
    print_error "$PYINSTALLER_SPEC not found"
fi

print_check "Spec file doesn't use collect_submodules (Windows crash risk)"
# Check for actual usage (function calls), not just mentions in comments
if grep -v "^#" "$PYINSTALLER_SPEC" | grep -v "^[[:space:]]*#" | grep -q "collect_submodules("; then
    print_error "Found collect_submodules() call in spec file - causes Windows crashes with NumPy"
    print_info "Use manual hidden imports list instead"
else
    print_ok "No collect_submodules() usage (good)"
fi

print_check "Spec file has error handling for collect_data_files"
if grep -q "try:" "$PYINSTALLER_SPEC" && grep -q "collect_data_files" "$PYINSTALLER_SPEC"; then
    print_ok "Error handling present for collect_data_files"
else
    print_warning "No try-catch around collect_data_files - may cause Windows issues"
fi

print_check "Critical hidden imports are listed"
CRITICAL_IMPORTS=("numpy" "bw2data" "fastapi" "uvicorn")
for import in "${CRITICAL_IMPORTS[@]}"; do
    if grep -q "'$import'" "$PYINSTALLER_SPEC"; then
        print_ok "  - $import: listed"
    else
        print_warning "  - $import: not found in hidden imports"
    fi
done

echo ""

# ============================================
# 5. Validate Build Scripts
# ============================================
echo -e "${BLUE}5. Validating Build Scripts${NC}"
echo "-------------------------------------------"

print_check "Build scripts exist"
if [ -f "backend/build_sidecar.sh" ]; then
    print_ok "build_sidecar.sh found"
else
    print_error "build_sidecar.sh not found"
fi

if [ -f "backend/build_sidecar.ps1" ]; then
    print_ok "build_sidecar.ps1 found"
else
    print_error "build_sidecar.ps1 not found"
fi

print_check "Build scripts are executable"
if [ -x "backend/build_sidecar.sh" ]; then
    print_ok "build_sidecar.sh is executable"
else
    print_warning "build_sidecar.sh not executable - run: chmod +x backend/build_sidecar.sh"
fi

print_check "Build scripts create correct binary name"
if grep -q "BINARY_NAME=\"${BINARY_BASE_NAME}" "backend/build_sidecar.sh"; then
    print_ok "build_sidecar.sh uses correct binary name"
else
    print_error "build_sidecar.sh binary name doesn't match Tauri config"
    print_info "Expected: BINARY_NAME=\"${BINARY_BASE_NAME}-\$TARGET_TRIPLE\""
fi

print_check "Build scripts skip uv sync if .venv exists (optimization)"
if grep -q 'if \[ ! -d ".venv" \]' "backend/build_sidecar.sh"; then
    print_ok "build_sidecar.sh checks for existing .venv"
else
    print_warning "build_sidecar.sh doesn't check for .venv - will run uv sync redundantly"
fi

echo ""

# ============================================
# 6. Validate Frontend Dependencies
# ============================================
echo -e "${BLUE}6. Validating Frontend Dependencies${NC}"
echo "-------------------------------------------"

print_check "package.json exists"
if [ -f "frontend/package.json" ]; then
    print_ok "frontend/package.json found"
else
    print_error "frontend/package.json not found"
fi

print_check "node_modules exists"
if [ -d "frontend/node_modules" ]; then
    print_ok "frontend/node_modules found"
else
    print_warning "frontend/node_modules not found - run: cd frontend && npm install"
fi

print_check "Tauri CLI is installed"
if [ -f "frontend/node_modules/.bin/tauri" ]; then
    print_ok "Tauri CLI found in node_modules"
else
    print_error "Tauri CLI not found - run: cd frontend && npm install"
fi

echo ""

# ============================================
# 7. Validate Backend Dependencies
# ============================================
echo -e "${BLUE}7. Validating Backend Dependencies${NC}"
echo "-------------------------------------------"

print_check "pyproject.toml exists"
if [ -f "backend/pyproject.toml" ]; then
    print_ok "backend/pyproject.toml found"
else
    print_error "backend/pyproject.toml not found"
fi

print_check "Backend virtual environment exists"
if [ -d "backend/.venv" ]; then
    print_ok "backend/.venv found"

    print_check "Critical Python packages installed"
    PYTHON_BIN="backend/.venv/bin/python"
    if [ -f "$PYTHON_BIN" ]; then
        for package in "fastapi" "bw2data" "numpy" "PyInstaller"; do
            if $PYTHON_BIN -c "import $package" 2>/dev/null; then
                print_ok "  - $package: installed"
            else
                print_error "  - $package: not installed"
            fi
        done
    fi
else
    print_warning "backend/.venv not found - run: cd backend && uv sync"
fi

echo ""

# ============================================
# 8. Check CI Configuration
# ============================================
echo -e "${BLUE}8. Validating CI Configuration${NC}"
echo "-------------------------------------------"

CI_CONFIG=".gitlab-ci.yml"

print_check "GitLab CI config exists"
if [ -f "$CI_CONFIG" ]; then
    print_ok "$CI_CONFIG found"
else
    print_warning "$CI_CONFIG not found (OK if not using GitLab)"
fi

if [ -f "$CI_CONFIG" ]; then
    print_check "CI runs npm ci before backend build"
    # Check if npm ci appears before build_sidecar in each platform job
    for platform in "macos" "windows" "linux"; do
        if grep -A 20 "release:$platform" "$CI_CONFIG" | grep -q "npm ci"; then
            # Check order: npm ci should come before build_sidecar
            NPM_LINE=$(grep -A 50 "release:$platform" "$CI_CONFIG" | grep -n "npm ci" | head -1 | cut -d: -f1)
            BUILD_LINE=$(grep -A 50 "release:$platform" "$CI_CONFIG" | grep -n "build_sidecar" | head -1 | cut -d: -f1)

            if [ -n "$NPM_LINE" ] && [ -n "$BUILD_LINE" ] && [ "$NPM_LINE" -lt "$BUILD_LINE" ]; then
                print_ok "  - $platform: npm ci before build_sidecar ✓"
            else
                print_error "  - $platform: build_sidecar runs before npm ci (wrong order)"
            fi
        else
            print_warning "  - $platform: npm ci not found in job"
        fi
    done

    print_check "CI checks for correct binary names"
    if grep -q "EXPECTED_BINARY=" "$CI_CONFIG"; then
        # Check if all platforms use the correct binary name
        for triple in "aarch64-apple-darwin" "x86_64-apple-darwin" "x86_64-pc-windows-msvc" "x86_64-unknown-linux-gnu"; do
            if grep -q "${BINARY_BASE_NAME}-${triple}" "$CI_CONFIG"; then
                print_ok "  - $triple: correct name checked ✓"
            fi
        done
    else
        print_warning "CI doesn't verify binary existence"
    fi
fi

echo ""

# ============================================
# 9. Summary and Recommendations
# ============================================
echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Validation Summary${NC}"
echo -e "${BLUE}========================================${NC}"

if [ $ERRORS -eq 0 ] && [ $WARNINGS -eq 0 ]; then
    echo -e "${GREEN}✓ All checks passed!${NC}"
    echo ""
    echo -e "${GREEN}You're ready to build:${NC}"
    echo "  1. Backend: cd backend && ./build_sidecar.sh"
    echo "  2. Frontend: cd frontend && npm run tauri build"
    echo ""
    exit 0
elif [ $ERRORS -eq 0 ]; then
    echo -e "${YELLOW}⚠ Validation completed with $WARNINGS warning(s)${NC}"
    echo ""
    echo -e "${YELLOW}Warnings found - build may work but review recommended${NC}"
    echo ""
    exit 0
else
    echo -e "${RED}✗ Validation failed with $ERRORS error(s) and $WARNINGS warning(s)${NC}"
    echo ""
    echo -e "${RED}Fix errors before building to avoid CI failures${NC}"
    echo ""
    exit 1
fi
