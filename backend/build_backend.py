"""
Build script to create a standalone Python executable for the FastAPI backend
including all Brightway2 dependencies.
"""
import PyInstaller.__main__
import sys
import os

# Get the backend directory
backend_dir = os.path.dirname(os.path.abspath(__file__))
app_dir = os.path.join(backend_dir, 'app')

# PyInstaller arguments
args = [
    'app/main.py',  # Entry point
    '--onefile',  # Single executable
    '--name=activity-browser-backend',  # Output name
    '--clean',  # Clean cache

    # Hidden imports (packages not auto-detected)
    '--hidden-import=bw2data',
    '--hidden-import=bw2calc',
    '--hidden-import=bw2io',
    '--hidden-import=bw_processing',
    '--hidden-import=fastapi',
    '--hidden-import=uvicorn',
    '--hidden-import=uvicorn.logging',
    '--hidden-import=uvicorn.loops',
    '--hidden-import=uvicorn.loops.auto',
    '--hidden-import=uvicorn.protocols',
    '--hidden-import=uvicorn.protocols.http',
    '--hidden-import=uvicorn.protocols.http.auto',
    '--hidden-import=uvicorn.protocols.websockets',
    '--hidden-import=uvicorn.protocols.websockets.auto',
    '--hidden-import=uvicorn.lifespan',
    '--hidden-import=uvicorn.lifespan.on',
    '--hidden-import=pydantic',
    '--hidden-import=sqlalchemy',
    '--hidden-import=numpy',
    '--hidden-import=scipy',
    '--hidden-import=pandas',

    # Console app (not windowed)
    '--console',

    # Add data files if needed
    # '--add-data=path/to/data:destination',

    # Output directory
    '--distpath=dist',
    '--workpath=build',
    '--specpath=.',
]

if __name__ == '__main__':
    PyInstaller.__main__.run(args)
