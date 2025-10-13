# Migration to uv

This document explains the migration from `pip` + `venv` to `uv` for Python dependency management.

## What Changed

### New Files

1. **`pyproject.toml`** - Python project configuration with all dependencies
   - Replaces `requirements.txt` as the source of truth
   - Includes project metadata, dependencies, and tool configurations
   - Contains both runtime and dev dependencies

2. **`.python-version`** - Specifies Python 3.13 as the target version
   - Automatically used by `uv` to select the correct Python version

3. **Updated `.gitignore`** - Ignores `uv.lock` and `.uv/` cache directory

### Modified Files

1. **`backend/README.md`** - Updated all commands to use `uv`
2. **`CLAUDE.md`** - Updated development commands section

### Deprecated Files

- **`requirements.txt`** - Kept for reference but no longer used
  - All dependencies now managed in `pyproject.toml`
  - Can be regenerated with: `uv pip freeze > requirements.txt`

## Installing uv

### macOS/Linux

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
```

### Windows

```powershell
powershell -c "irm https://astral.sh/uv/install.ps1 | iex"
```

### Via pip (any platform)

```bash
pip install uv
```

After installation, restart your terminal or run:
```bash
source ~/.bashrc  # or ~/.zshrc on macOS
```

## Migration Steps

If you have an existing `venv/` directory from the old setup:

```bash
cd backend

# Remove old virtual environment
rm -rf venv/

# Install uv (see above)

# Create new environment and install dependencies
uv sync

# Verify installation
source .venv/bin/activate
python --version  # Should show Python 3.13.x
```

## Why uv?

1. **Speed**: 10-100x faster than pip for package installation
2. **Reproducibility**: Lock files ensure consistent installs across machines
3. **Simplicity**: Single command (`uv sync`) replaces multiple steps
4. **Modern**: Uses `pyproject.toml` (PEP 621 standard)
5. **Automatic**: Manages Python versions and virtual environments automatically

## Quick Reference

### Common Commands

```bash
# Setup (first time)
uv sync                          # Create .venv and install dependencies

# Running commands
uv run python script.py          # Run Python scripts
uv run pytest tests/             # Run tests
uv run uvicorn app.main:app      # Run server

# Managing dependencies
uv add requests                  # Add runtime dependency
uv add --dev pytest              # Add dev dependency
uv remove requests               # Remove dependency
uv sync --upgrade                # Update all dependencies

# Package management
uv pip list                      # List installed packages
uv pip freeze                    # Show pinned versions
```

### Activating the Environment

While `uv run` automatically uses the virtual environment, you can still activate it manually:

```bash
source .venv/bin/activate        # macOS/Linux
.venv\Scripts\activate           # Windows
```

## Troubleshooting

### uv command not found

Make sure uv is installed and in your PATH:
```bash
which uv  # Should show path to uv binary
```

If not found, restart your terminal or add to PATH manually.

### Python version not found

uv will automatically download Python 3.13 if not available:
```bash
uv python install 3.13
```

### Dependencies not installing

Check that `pyproject.toml` is valid:
```bash
uv sync --verbose  # Show detailed output
```

### Lock file conflicts

Delete and regenerate:
```bash
rm uv.lock
uv sync
```

## Comparison: Old vs New

### Old Way (pip + venv)

```bash
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python app/main.py
pytest tests/
```

### New Way (uv)

```bash
uv sync
uv run python app/main.py
uv run pytest tests/
```

## Additional Resources

- uv documentation: https://docs.astral.sh/uv/
- PEP 621 (pyproject.toml): https://peps.python.org/pep-0621/
- Astral (creators of uv): https://astral.sh/
