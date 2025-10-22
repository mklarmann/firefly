"""
Site customization for PyInstaller - disables isolated mode

This file is automatically loaded by Python at startup (via PYTHONPATH).
It monkey-patches PyInstaller to prevent subprocess isolation, which
crashes with NumPy MINGW-W64 on Windows.

Strategy: Hook into __import__ to patch PyInstaller.isolated._parent
right after it's imported, before any code uses it.
"""

import sys
import builtins

# Save the original __import__ function
_original_import = builtins.__import__
_patched_modules = set()


def _patching_import(name, globals=None, locals=None, fromlist=(), level=0):
    """Wrapper around __import__ that patches PyInstaller.isolated._parent"""
    # Call the original import
    module = _original_import(name, globals, locals, fromlist, level)

    # Check if we're importing PyInstaller.isolated._parent
    # This catches both "import PyInstaller.isolated._parent" and "from PyInstaller.isolated import _parent"
    full_name = name
    if full_name not in _patched_modules and "PyInstaller" in full_name:
        # Check if _parent module is in sys.modules now
        if "PyInstaller.isolated._parent" in sys.modules:
            parent_module = sys.modules["PyInstaller.isolated._parent"]
            if hasattr(parent_module, "call") and "PyInstaller.isolated._parent" not in _patched_modules:
                # Replace isolated.call with non-isolated version
                def non_isolated_call(function, *func_args, **func_kwargs):
                    """Execute function directly without subprocess isolation"""
                    return function(*func_args, **func_kwargs)

                parent_module.call = non_isolated_call
                _patched_modules.add("PyInstaller.isolated._parent")
                # Note: No print to avoid breaking JSON output from tools like uv

    return module


# Replace the built-in __import__ function
builtins.__import__ = _patching_import
