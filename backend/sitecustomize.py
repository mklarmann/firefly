"""
Site customization for PyInstaller - disables isolated mode

This file is automatically loaded by Python at startup (via PYTHONPATH).
It monkey-patches PyInstaller to prevent subprocess isolation, which
crashes with NumPy MINGW-W64 on Windows.

IMPORTANT: Only activates when PyInstaller is imported to avoid breaking
other tools like uv that query Python for JSON output.
"""

import sys


# Register an import hook to patch PyInstaller when it's first imported
class PyInstallerPatchFinder:
    """Meta path finder that patches PyInstaller when it's imported"""

    def find_module(self, fullname, path=None):
        if fullname == "PyInstaller.isolated._parent":
            return self
        return None

    def load_module(self, fullname):
        # Let Python load the module normally
        import importlib
        module = importlib.import_module(fullname)

        # Patch it to disable subprocess isolation
        if hasattr(module, "call"):
            def non_isolated_call(function, *args, **kwargs):
                """Execute function directly without subprocess isolation"""
                return function(*args, **kwargs)

            module.call = non_isolated_call
            # Note: No print statement here to avoid breaking JSON output from tools like uv

        return module


# Register the import hook (only activates when PyInstaller is imported)
sys.meta_path.insert(0, PyInstallerPatchFinder())
