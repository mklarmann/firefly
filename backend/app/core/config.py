"""Application configuration using Pydantic settings."""

import os
import platform
from functools import lru_cache
from pydantic_settings import BaseSettings


def get_default_brightway_dir() -> str:
    """Get the default Brightway directory based on the operating system.

    Returns:
        str: Platform-specific default Brightway directory path
    """
    system = platform.system()

    if system == "Darwin":  # macOS
        return os.path.expanduser("~/Library/Application Support/Brightway3")
    elif system == "Windows":
        # Windows uses %LOCALAPPDATA%\pylca\Brightway3
        appdata = os.environ.get("LOCALAPPDATA", os.path.expanduser("~\\AppData\\Local"))
        return os.path.join(appdata, "pylca", "Brightway3")
    else:  # Linux and other Unix-like systems
        # Follow XDG Base Directory specification
        xdg_data_home = os.environ.get("XDG_DATA_HOME", os.path.expanduser("~/.local/share"))
        return os.path.join(xdg_data_home, "Brightway3")


class Settings(BaseSettings):
    """Application settings."""

    # API Settings
    API_V1_STR: str = "/api/v1"
    PROJECT_NAME: str = "Web Activity Browser"
    VERSION: str = "0.1.0"

    # CORS
    BACKEND_CORS_ORIGINS: list = [
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:5175",
        "http://localhost:3000",
    ]

    # Brightway Settings - SINGLE SHARED DIRECTORY
    # Automatically detect platform-specific default location
    # Note: Using BRIGHTWAY2_DIR as the variable name to match Brightway2's convention
    BRIGHTWAY2_DIR: str = get_default_brightway_dir()

    def get_permissions_db_path(self) -> str:
        """Get the correct path for permissions.db.

        If BRIGHTWAY2_DIR environment variable is set with a hash subdirectory,
        we need to use the parent directory for permissions.db.
        """
        import os

        bw_dir = self.BRIGHTWAY2_DIR
        # Remove trailing slash
        bw_dir = bw_dir.rstrip('/')
        # If directory ends with Base.<hash>, use parent directory
        if 'Base.' in os.path.basename(bw_dir):
            bw_dir = os.path.dirname(bw_dir)
        return bw_dir

    # Multi-User Mode
    MULTI_USER: bool = False  # Set to True to enable multi-user mode

    # Redis (required for multi-user mode)
    REDIS_ENABLED: bool = False
    REDIS_URL: str = "redis://localhost:6379"

    # JWT Authentication
    SECRET_KEY: str = "CHANGE_THIS_IN_PRODUCTION_USE_OPENSSL_RAND_HEX_64"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # Admin Credentials (for initial setup)
    ADMIN_USERNAME: str = "admin"
    ADMIN_PASSWORD: str = "admin"

    # Process Management (multi-user mode)
    MAX_WORKER_PROCESSES: int = 10
    WORKER_IDLE_TIMEOUT: int = 3600  # 1 hour
    WORKER_HEALTH_CHECK_INTERVAL: int = 60  # 1 minute
    WORKER_CLEANUP_INTERVAL: int = 300  # 5 minutes

    class Config:
        case_sensitive = True
        env_file = ".env"

    def validate_config(self):
        """Validate configuration settings."""
        if self.MULTI_USER and not self.REDIS_ENABLED:
            raise ValueError("Multi-user mode requires Redis (set REDIS_ENABLED=true)")


@lru_cache()
def get_settings() -> Settings:
    """Get cached settings instance."""
    settings = Settings()
    settings.validate_config()
    return settings
