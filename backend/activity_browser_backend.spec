# -*- mode: python ; coding: utf-8 -*-
"""
PyInstaller spec file for Activity Browser Backend
Bundles FastAPI + Brightway2 into a standalone executable for use as Tauri sidecar
"""

import sys
from PyInstaller.utils.hooks import collect_data_files, collect_submodules

block_cipher = None

# Collect all Brightway2 data files and submodules
brightway_datas = []
brightway_datas += collect_data_files('bw2data')
brightway_datas += collect_data_files('bw2calc')
brightway_datas += collect_data_files('bw2io')
brightway_datas += collect_data_files('bw_processing')

# Collect hidden imports for Brightway and scientific libraries
hidden_imports = []
hidden_imports += collect_submodules('bw2data')
hidden_imports += collect_submodules('bw2calc')
hidden_imports += collect_submodules('bw2io')
hidden_imports += collect_submodules('bw_processing')
hidden_imports += collect_submodules('stats_arrays')
hidden_imports += collect_submodules('peewee')
hidden_imports += ['numpy', 'scipy', 'pandas']

# Additional hidden imports for FastAPI and dependencies
hidden_imports += [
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
