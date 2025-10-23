"""Main FastAPI application."""

import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.process_manager import get_process_manager
from app.core.init_permissions import initialize_permissions_db
from app.api import projects, databases, activities, calculations, auth, permissions
from app.services.brightway_service import brightway_service

# Configure logging
logging.basicConfig(
    level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage application lifespan events."""
    # Startup
    logger.info(f"Starting {settings.PROJECT_NAME} v{settings.VERSION}")
    logger.info(f"Brightway directory: {settings.BRIGHTWAY2_DIR}")
    logger.info(f"Multi-user mode: {'enabled' if settings.MULTI_USER else 'disabled'}")

    if settings.MULTI_USER:
        # Initialize permissions database (create admin user if needed)
        try:
            initialize_permissions_db(
                brightway_dir=settings.BRIGHTWAY2_DIR,
                admin_username=settings.ADMIN_USERNAME,
                admin_password=settings.ADMIN_PASSWORD,
            )
            logger.info("Permissions database initialized successfully")
        except Exception as e:
            logger.error(f"Failed to initialize permissions database: {e}")
            # Don't fail startup, just log the error

        # Initialize process manager for multi-user mode
        try:
            process_manager = get_process_manager()
            await process_manager.start()
            logger.info("Process manager started successfully")
        except Exception as e:
            logger.error(f"Failed to start process manager: {e}")
    else:
        # Initialize single-user brightway service
        try:
            brightway_service.initialize()
        except Exception as e:
            logger.error(f"Failed to initialize brightway: {e}")

    yield

    # Shutdown
    logger.info("Shutting down application")

    if settings.MULTI_USER:
        # Stop process manager
        try:
            process_manager = get_process_manager()
            await process_manager.stop()
            logger.info("Process manager stopped successfully")
        except Exception as e:
            logger.error(f"Failed to stop process manager: {e}")


# Create FastAPI app
app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="REST API for Brightway LCA Activity Browser",
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    lifespan=lifespan,
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in settings.BACKEND_CORS_ORIGINS.split(",")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Include API routers
app.include_router(auth.router, prefix=settings.API_V1_STR, tags=["Authentication"])
app.include_router(projects.router, prefix=settings.API_V1_STR)
app.include_router(databases.router, prefix=settings.API_V1_STR)
app.include_router(activities.router, prefix=settings.API_V1_STR)
app.include_router(calculations.router, prefix=settings.API_V1_STR)
app.include_router(permissions.router, prefix=settings.API_V1_STR)


@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "healthy", "version": settings.VERSION, "project": settings.PROJECT_NAME}


@app.get(f"{settings.API_V1_STR}/config")
async def get_config():
    """Get application configuration."""
    return {
        "version": settings.VERSION,
        "project_name": settings.PROJECT_NAME,
        "multi_user_mode": settings.MULTI_USER,
    }


@app.get("/")
async def root():
    """Root endpoint."""
    return {
        "message": f"Welcome to {settings.PROJECT_NAME}",
        "version": settings.VERSION,
        "docs": "/docs",
        "health": "/health",
    }


if __name__ == "__main__":
    import uvicorn
    import sys

    # When run as a sidecar (bundled executable), disable reload
    # Check if we're running from PyInstaller bundle
    is_bundled = getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS")

    uvicorn.run(
        "app.main:app" if not is_bundled else app,
        host="127.0.0.1",  # Use localhost for sidecar mode
        port=8000,
        reload=False if is_bundled else True,  # No reload in production
        log_level="info",
    )
