# Windows Build Issue: NumPy MINGW-W64 Incompatibility

## Status: INFRASTRUCTURE ISSUE - Cannot be fixed in code

The Windows release build is currently failing due to a fundamental incompatibility between NumPy and the MINGW-W64 toolchain used by the GitLab Windows runner.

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

## Solutions (Infrastructure Changes Required)

### Option 1: Switch to MSVC Toolchain (RECOMMENDED)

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

## Recommended Action

**For the Project Owner:**
1. Contact GitLab admin to switch Windows runner to MSVC toolchain
2. OR: Use Windows runner with Visual Studio Build Tools pre-installed
3. OR: Use managed Windows runners with MSVC (if available)

**For CI Configuration:**
1. Update runner tags to request MSVC-compatible runner
2. Add pre-build verification that checks for MSVC toolchain
3. Fail fast if MINGW-W64 is detected

## Verification After Fix

Once the runner uses MSVC, verify with:

```powershell
# Should show: x86_64-pc-windows-msvc
rustc -vV | Select-String "host:"

# Should NOT build NumPy from source
uv sync --verbose | Select-String "Building numpy"

# Should download binary wheel
uv sync --verbose | Select-String "Downloading numpy"
```

## Related Issues

- NumPy GitHub: https://github.com/numpy/numpy/issues (search "MINGW-W64")
- PyInstaller GitHub: https://github.com/pyinstaller/pyinstaller/issues (search "MINGW")
- Python Wiki: https://wiki.python.org/moin/WindowsCompilers

## Contact

For questions about this issue, contact the person who set up the GitLab Windows runner or the infrastructure team.

---

**Last Updated:** 2025-10-20
**Status:** Awaiting infrastructure fix
**Blocking:** Windows release builds
