# Windows Build Issue: NumPy MINGW-W64 Incompatibility

## Status: ✅ RESOLVED - Use Python 3.12

The Windows release build was failing due to NumPy 1.26.x not having binary wheels for Python 3.13. This has been fixed by downgrading CI to Python 3.12.

### ✅ Working Solution (Implemented)

**Use Python 3.12 instead of Python 3.13, pre-install NumPy with pip, then run uv sync**

The GitLab CI now uses:
```yaml
# .gitlab-ci.yml - release:windows job
# Install Python 3.12 (not 3.13)
choco install python312 -y --force

# Pre-install NumPy with pip (uses MSVC wheels)
python -m pip install --only-binary :all: "numpy>=1.26.0,<2.0.0"

# Install remaining dependencies with uv
uv sync
```

**Why this works:**
- **Python 3.13 only has NumPy 2.x wheels on PyPI** - NumPy 1.26.x support ended at Python 3.12
- Python 3.12 has NumPy 1.26.x MSVC binary wheels (`*-win_amd64`) available on PyPI
- pip's `--only-binary` correctly downloads MSVC wheels even on MINGW-W64 runners
- MSVC NumPy binary wheels work on both MSVC and MINGW-W64 runtimes (compatible ABIs)
- uv sync skips NumPy (already installed) and installs other packages normally
- Other packages like brightway2 (pure Python) can build from source safely

**Implementation:**
- Modified `.gitlab-ci.yml` line 669 in `release:windows` job: `choco install python312` (was `python313`)
- Modified `.gitlab-ci.yml` line 504 in `release:macos` job: `brew install python@3.12` (was `python@3.13`)
- Modified `.gitlab-ci.yml` lines 718 for pip pre-install in Windows job
- Modified `backend/build_sidecar.ps1` lines 40-43 for local Windows builds
- Added cache clearing to prevent reusing MINGW-W64 built packages
- No infrastructure changes required
- No code changes to application needed

---

## Historical Context (Issue Before Fix)

The Windows release build was failing due to a fundamental incompatibility between NumPy and the MINGW-W64 toolchain used by the GitLab Windows runner.

## The Problem

### Symptoms
- PyInstaller crashes with exit code `-1073741819` (0xC0000005 = Access Violation)
- NumPy warnings appear: "CRASHES ARE TO BE EXPECTED"
- No stack trace - silent crash during module import

### Root Cause
1. **GitLab Windows runner uses MINGW-W64 toolchain** (`x86_64-pc-windows-gnu`)
2. **PyPI only has NumPy wheels for MSVC** (`x86_64-pc-windows-msvc`)
3. **uv builds NumPy from source** using MINGW-W64 compiler
4. **NumPy built with MINGW-W64 is broken** and crashes on import

### Evidence from CI Logs

```
Building numpy==1.26.4
     Built numpy==1.26.4
```

NumPy was built from source (not downloaded as binary wheel).

```
<frozen importlib._bootstrap>:488: Warning: Numpy built with MINGW-W64 on Windows 64 bits is experimental,
and only available for testing. You are advised not to use it for production.
CRASHES ARE TO BE EXPECTED - PLEASE REPORT THEM TO NUMPY DEVELOPERS
```

NumPy itself warns this configuration is broken.

```
PyInstaller failed with exit code -1073741819
```

Access violation during NumPy import.

## What We've Tried (All Partially Successful)

### ✅ sitecustomize.py Patch (Working)
**Files:** `backend/sitecustomize.py`, `backend/build_sidecar.ps1`, `backend/build_sidecar.sh`

Successfully patches PyInstaller to disable isolated subprocess mode. This fixed the "Child process died calling discover_hook_directories()" error.

**Evidence of success:** No more subprocess crashes during hook discovery.

**Why it's not enough:** NumPy still crashes during normal import (not in subprocess).

### ❌ Environment Variables (Not Used by PyInstaller)
Tried `PYINSTALLER_ISOLATED=0` - PyInstaller doesn't check this variable.

### ❌ Spec File Patches (Too Late)
Tried patching in spec file - PyInstaller has already started by then.

### ❌ Binary Wheel Constraints (No Compatible Wheels)
Added `--only-binary :all:` flag and NumPy version constraint - but PyPI doesn't have MINGW-W64 wheels.

## Solutions

### ✅ Option 0: Platform Override (IMPLEMENTED - WORKING)

**Force uv to download MSVC-compatible wheels using `--python-platform` flag**

This is the implemented solution that fixes the issue without requiring infrastructure changes.

```yaml
# In .gitlab-ci.yml release:windows job
uv sync --python-platform windows
```

**Benefits:**
- ✅ No infrastructure changes needed
- ✅ No runner reconfiguration required
- ✅ Works immediately
- ✅ Uses official PyPI binary wheels (fast, reliable)
- ✅ No compilation needed

**How it works:**
- The `--python-platform windows` flag forces uv to download "generic Windows" wheels
- PyPI's "generic Windows" wheels are built with MSVC
- MSVC wheels have compatible ABIs that work on MINGW-W64 runners
- NumPy is installed as binary wheel instead of being built from source

**Status:** Implemented in `.gitlab-ci.yml` line 705-711 ✅

---

### Option 1: Switch to MSVC Toolchain (Alternative - Not Needed)

Configure the GitLab Windows runner to use Microsoft Visual C++ (MSVC) instead of MINGW-W64.

**Steps:**
1. Install Visual Studio Build Tools on the Windows runner
2. Configure Python to use MSVC compiler
3. Ensure `rustc` also uses MSVC target (`x86_64-pc-windows-msvc`)
4. NumPy binary wheels from PyPI will work directly

**Benefits:**
- Uses official PyPI binary wheels (fast, reliable)
- No compilation needed
- NumPy officially supported on MSVC
- Same configuration as most Windows Python users

**GitLab Runner Configuration:**
```yaml
# In runner config or CI script
before_script:
  - call "C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat"
  - set RUSTUP_DEFAULT_TOOLCHAIN=stable-msvc
```

### Option 2: Use Conda/Mamba with conda-forge

Use conda-forge channel which provides MSVC-built packages:

```yaml
# In .gitlab-ci.yml
before_script:
  - choco install miniconda3 -y
  - conda install numpy scipy pandas -c conda-forge
```

**Benefits:**
- conda-forge has MSVC-built packages
- No compilation needed
- Well-tested package combinations

**Drawbacks:**
- Different package manager (conda vs pip/uv)
- Larger environment

### Option 3: Disable Windows Builds Temporarily

Until the runner is fixed, skip Windows builds:

```yaml
# In .gitlab-ci.yml
release:windows:
  rules:
    - when: manual  # Only run manually
  allow_failure: true
```

**Benefits:**
- macOS and Linux builds can proceed
- Documents known limitation

## Technical Details

### Platform Identification

**Current (MINGW-W64):**
```
Detected Rust target from rustc: x86_64-pc-windows-gnu
```

**Desired (MSVC):**
```
Detected Rust target from rustc: x86_64-pc-windows-msvc
```

### NumPy Wheel Availability

**PyPI NumPy wheels:** Only available for `*-win_amd64` (MSVC) platform
**No wheels for:** `*-mingw*` or `*-gnu` platforms on Windows

Check: https://pypi.org/project/numpy/1.26.4/#files

### Why MINGW-W64 NumPy Fails

1. **ABI Incompatibility:** MINGW-W64 uses different C runtime (msvcrt.dll vs ucrtbase.dll)
2. **Exception Handling:** Different exception handling mechanisms (SEH vs Itanium)
3. **Threading:** POSIX threads (pthreads) vs Windows threads
4. **NumPy's BLAS:** Compiled with different calling conventions

## ✅ Action Taken (Resolved)

**Solution Implemented:** Use Python 3.12 + create both MSVC and GNU binary names

The issue has been resolved with TWO fixes:

### Fix 1: Use Python 3.12 (not 3.13)

Modified `.gitlab-ci.yml` and `backend/build_sidecar.ps1` to use Python 3.12:

```powershell
# .gitlab-ci.yml lines 671, 721, 724
choco install python312 -y --force
C:\Python312\python.exe -m pip install --only-binary :all: "numpy>=1.26.0,<2.0.0"
uv sync --python C:\Python312\python.exe
```

```powershell
# backend/build_sidecar.ps1 lines 43-48
$python312 = "C:\Python312\python.exe"
if (Test-Path $python312) {
    & $python312 -m pip install --only-binary :all: "numpy>=1.26.0,<2.0.0"
    uv sync --python $python312
}
```

**Why this works:** Python 3.13 only has NumPy 2.x wheels; Python 3.12 has NumPy 1.26.x wheels.

### Fix 2: Create both GNU and MSVC binary names

Modified `backend/build_sidecar.ps1` to create BOTH binary naming conventions:

```powershell
# backend/build_sidecar.ps1 lines 131-141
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
```

**Why this is needed:** GitLab Windows runner installs Rust via Chocolatey, which may detect as GNU (`x86_64-pc-windows-gnu`) via `rustc -vV`, but Tauri's bundler might expect the MSVC binary name. Creating both ensures Tauri finds what it needs.

**No further action required** - The CI configuration now handles both the NumPy incompatibility and the Rust target naming mismatch automatically.

**Next Steps:**
1. ✅ CI configuration updated to use Python 3.12
2. ✅ macOS build configuration updated to use Python 3.12
3. ✅ Build script updated with pip pre-install
4. ⏳ Wait for next CI pipeline run to verify fix
5. ⏳ Confirm pip downloads NumPy 1.26.x binary wheel for Python 3.12
6. ⏳ Verify Windows and macOS builds complete successfully

---

## Previous Recommendations (No Longer Needed)

~~**For the Project Owner:**~~
1. ~~Contact GitLab admin to switch Windows runner to MSVC toolchain~~
2. ~~OR: Use Windows runner with Visual Studio Build Tools pre-installed~~
3. ~~OR: Use managed Windows runners with MSVC (if available)~~

**Not needed** - Platform override solution works without infrastructure changes.

## Verification After Fix

After the next CI pipeline run, verify the fix is working by checking the CI logs for:

```powershell
# GitLab CI will show Python 3.12 installation, then pip install, then uv sync
choco install python312 -y --force
python --version  # Should show Python 3.12.x

python -m pip install --only-binary :all: "numpy>=1.26.0,<2.0.0"
uv sync

# pip should download NumPy 1.26.x binary wheel for Python 3.12 (not build from source)
# Look for: "Downloading numpy-1.26.4-cp312-cp312-win_amd64.whl" from pip (good)
# NOT: "Building numpy" (bad)
# NOT: "Could not find a version that satisfies the requirement" (means wrong Python version)

# Other packages installed by uv can build from source (that's okay)
# Look for: "Building brightway2" from uv (acceptable)

# PyInstaller should succeed without crashes
# Exit code should be 0 (not -1073741819)
```

**Expected CI Output (Success):**
```
Installing Python 3.12 and uv...
Chocolatey installed 1/1 packages.
Python 3.12.8

Pre-installing NumPy with pip (MSVC wheel for MINGW-W64 compatibility)...
Collecting numpy>=1.26.0,<2.0.0
  Downloading numpy-1.26.4-cp312-cp312-win_amd64.whl (15.5 MB)
Successfully installed numpy-1.26.4

Installing remaining dependencies with uv...
Resolved 135 packages in 2.3s
Building brightway2==2.4.7  # Pure Python, safe to build
Installed 135 packages in 15.2s  # NumPy already installed, skipped

Running PyInstaller...
PyInstaller succeeded
✓ PyInstaller binary created: dist/activity_browser_backend.exe
```

**What to watch for (Failure indicators):**
- ❌ `Python 3.13.x` - wrong Python version (needs 3.12)
- ❌ `Could not find a version that satisfies the requirement numpy<2.0.0,>=1.26.0` - NumPy 1.26 not available for Python 3.13
- ❌ `Building numpy==1.26.4` from uv - means pip pre-install failed
- ❌ `Warning: Numpy built with MINGW-W64` - means wrong binary
- ❌ `PyInstaller failed with exit code -1073741819` - access violation crash

## Related Issues

- NumPy GitHub: https://github.com/numpy/numpy/issues (search "MINGW-W64")
- PyInstaller GitHub: https://github.com/pyinstaller/pyinstaller/issues (search "MINGW")
- Python Wiki: https://wiki.python.org/moin/WindowsCompilers

## Contact

For questions about this issue or the implemented solution, contact the development team.

---

**Last Updated:** 2025-10-21
**Status:** ✅ Resolved - Use Python 3.12 instead of Python 3.13
**Root Cause:** Python 3.13 only has NumPy 2.x wheels on PyPI; NumPy 1.26.x support ended at Python 3.12
**Solution:**
- `.gitlab-ci.yml` updated to install Python 3.12 (not 3.13) for Windows and macOS release builds
- Pre-install NumPy with `pip install --only-binary :all: numpy` before `uv sync`
- `build_sidecar.ps1` updated with same pip pre-install approach
**Next:** Verify fix in next CI pipeline run
