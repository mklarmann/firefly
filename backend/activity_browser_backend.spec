# -*- mode: python ; coding: utf-8 -*-
"""
PyInstaller spec file for Activity Browser Backend
Bundles FastAPI + Brightway2 into a standalone executable for use as Tauri sidecar

NOTE: Windows NumPy MINGW-W64 Fix:
NumPy built with MINGW-W64 crashes in PyInstaller's subprocess isolation.
The build scripts add sitecustomize.py to PYTHONPATH to patch PyInstaller
before it starts. See backend/sitecustomize.py for implementation.
"""

import sys
from PyInstaller.utils.hooks import collect_data_files
# Note: We intentionally avoid collect_submodules() as it causes crashes on Windows
# with NumPy MINGW-W64 builds. Use manual hidden imports list instead.

block_cipher = None

# Collect all Brightway2 data files
# Note: Using try-except to handle Windows compatibility issues
brightway_datas = []
try:
    brightway_datas += collect_data_files('bw2data')
except Exception as e:
    print(f"Warning: Could not collect bw2data data files: {e}")

try:
    brightway_datas += collect_data_files('bw2calc')
except Exception as e:
    print(f"Warning: Could not collect bw2calc data files: {e}")

try:
    brightway_datas += collect_data_files('bw2io')
except Exception as e:
    print(f"Warning: Could not collect bw2io data files: {e}")

# Skip bw_processing as it may not be a package (causes warnings)

# Manually specify hidden imports instead of using collect_submodules
# This avoids the Windows MINGW-W64 NumPy crash during submodule collection
hidden_imports = [
    # Core scientific libraries (imported explicitly to avoid collection issues)
    'numpy',
    'numpy.core',
    'numpy.core._multiarray_umath',
    'scipy',
    'scipy.sparse',
    'scipy.sparse.linalg',
    'pandas',

    # Brightway2 core modules (manual list instead of collect_submodules)
    'bw2data',
    'bw2data.backends',
    'bw2data.backends.peewee',
    'bw2data.project',
    'bw2data.serialization',
    'bw2data.sqlite',
    'bw2data.utils',
    'bw2calc',
    'bw2calc.lca',
    'bw2io',
    'bw2io.importers',
    'bw2io.extractors',
    'bw_processing',
    'stats_arrays',

    # Peewee ORM (used by Brightway2)
    'peewee',
    'playhouse',
    'playhouse.sqlite_ext',

    # FastAPI and dependencies
    'uvicorn.logging',
    'uvicorn.loops',
    'uvicorn.loops.auto',
    'uvicorn.protocols',
    'uvicorn.protocols.http',
    'uvicorn.protocols.http.auto',
    'uvicorn.protocols.websockets',
    'uvicorn.protocols.websockets.auto',
    'uvicorn.lifespan',
    'uvicorn.lifespan.on',
]

a = Analysis(
    ['app/main.py'],
    pathex=[],
    binaries=[],
    datas=brightway_datas,
    hiddenimports=hidden_imports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    cipher=block_cipher,
    noarchive=False,
    # Disable subprocess isolation to avoid NumPy MINGW-W64 crashes on Windows
    module_collection_mode={
        'numpy': 'py',  # Collect as python files, don't try to analyze in subprocess
        'scipy': 'py',
        'pandas': 'py',
    },
)

pyz = PYZ(a.pure, a.zipped_data, cipher=block_cipher)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.zipfiles,
    a.datas,
    [],
    name='activity_browser_backend',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=True,  # Keep console for logging
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)
