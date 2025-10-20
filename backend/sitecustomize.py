"""
Site customization for PyInstaller - disables isolated mode

This file is automatically loaded by Python at startup (via PYTHONPATH).
It monkey-patches PyInstaller to prevent subprocess isolation, which
crashes with NumPy MINGW-W64 on Windows.

Place this in PYTHONPATH before running PyInstaller.
"""

import sys


def patch_pyinstaller_isolated():
    """Patch PyInstaller's isolated module to prevent subprocess crashes"""
    try:
        # Import the isolated module
        from PyInstaller.isolated import _parent

        # Save original call function
        original_call = _parent.call

        # Create non-isolated replacement
        def non_isolated_call(function, *args, **kwargs):
            """Execute function directly without subprocess isolation"""
            # Just call the function in the current process
            return function(*args, **kwargs)

        # Replace the call function
        _parent.call = non_isolated_call

        print("[sitecustomize] PyInstaller isolated mode DISABLED (NumPy MINGW-W64 fix)")
        return True
    except ImportError:
        # PyInstaller not imported yet, that's fine
        pass
    except Exception as e:
        print(f"[sitecustomize] WARNING: Could not patch PyInstaller: {e}")
    return False


# Try to patch immediately
patch_pyinstaller_isolated()

# Also register an import hook to patch when PyInstaller is first imported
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

        # Patch it
        if hasattr(module, "call"):
            original_call = module.call

            def non_isolated_call(function, *args, **kwargs):
                return function(*args, **kwargs)

            module.call = non_isolated_call
            print(f"[sitecustomize] Patched {fullname}.call")

        return module


# Register the import hook
sys.meta_path.insert(0, PyInstallerPatchFinder())
