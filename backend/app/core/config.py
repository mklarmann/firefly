"""Application configuration using Pydantic settings."""
import os
from functools import lru_cache
from pydantic_settings import BaseSettings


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
        "http://localhost:3000"
    ]

    # Brightway Settings
    BRIGHTWAY_DIR: str = os.path.expanduser("~/.local/share/Brightway3")

    # Redis (for multi-user support later)
    REDIS_URL: str = "redis://localhost:6379"

    # Auth (JWT)
    SECRET_KEY: str = "CHANGE_THIS_IN_PRODUCTION_USE_OPENSSL_RAND_HEX_64"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # Process Management (for Phase 2)
    MAX_WORKER_PROCESSES: int = 10
    WORKER_IDLE_TIMEOUT: int = 3600  # 1 hour in seconds

    class Config:
        case_sensitive = True
        env_file = ".env"


@lru_cache()
def get_settings() -> Settings:
    """Get cached settings instance."""
    return Settings()
