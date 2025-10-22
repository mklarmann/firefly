"""Project management API endpoints."""

from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, Form
from fastapi.responses import FileResponse
from typing import List, Optional
import os
import tempfile

from app.models.project import (
    Project,
    ProjectSwitch,
    RemoteProject,
    ProjectCreate,
    ProjectCreateResponse,
    ProjectBackupResponse,
)
from app.services.brightway_service import brightway_service
from app.core.config import get_settings
from app.core.process_manager import get_process_manager
from app.api.auth import get_current_user_optional

router = APIRouter(prefix="/projects", tags=["projects"])
settings = get_settings()


def _create_cleanup_task(backup_path: str):
    """
    Create a background cleanup task for a backup file.

    Args:
        backup_path: Path to the backup file to clean up

    Returns:
        Callable that performs cleanup
    """
    import shutil
    import logging

    logger = logging.getLogger(__name__)

    def cleanup():
        try:
            if os.path.exists(backup_path):
                # Remove the backup file and its temp directory
                temp_dir = os.path.dirname(backup_path)
                if "brightway_backup_" in temp_dir:
                    shutil.rmtree(temp_dir, ignore_errors=True)
                    logger.info(f"Cleaned up backup file: {backup_path}")
        except Exception as e:
            # Log but don't raise - cleanup failures shouldn't break the response
            logger.warning(f"Failed to clean up backup file {backup_path}: {e}")

    return cleanup


@router.get("/", response_model=List[Project])
async def list_projects(user: Optional[dict] = Depends(get_current_user_optional)):
    """List all brightway projects.

    In multi-user mode, returns only projects the user has access to.
    In single-user mode, returns all projects.
    """
    try:
        if settings.MULTI_USER:
            # Multi-user mode: filter projects by user permission
            if not user:
                raise HTTPException(401, "Authentication required in multi-user mode")

            process_manager = get_process_manager()

            # Get all projects user has access to
            user_projects = process_manager.permissions_db.get_user_projects(user["user_id"])

            # Get user's current project
            current_project_name = process_manager.get_current_project(user["user_id"])

            # Build projects list with current project marked
            projects_list = []
            for proj in user_projects:
                projects_list.append(
                    Project(
                        name=proj["project_name"],
                        current=(proj["project_name"] == current_project_name),
                        num_databases=0,  # TODO: Get actual database count from worker
                        databases=[],  # TODO: Get actual databases list from worker
                        permission=proj["permission"],
                    )
                )

            return projects_list
        else:
            # Single-user mode: use brightway service
            projects = brightway_service.get_projects()
            return projects
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get projects: {str(e)}")


@router.post("/{project_name}/switch", response_model=ProjectSwitch)
async def switch_project(
    project_name: str, user: Optional[dict] = Depends(get_current_user_optional)
):
    """Switch to a different project.

    In multi-user mode, creates or gets a worker for the project.
    In single-user mode, switches the global project context.
    """
    try:
        if settings.MULTI_USER:
            # Multi-user mode: get or create worker for this project
            if not user:
                raise HTTPException(401, "Authentication required in multi-user mode")

            process_manager = get_process_manager()

            # Get or create worker (checks permissions automatically)
            await process_manager.get_or_create_worker(project_name, user["user_id"])

            # Store user's current project
            process_manager.set_current_project(user["user_id"], project_name)

            return ProjectSwitch(
                success=True,
                project=project_name,
                num_databases=0,  # TODO: Get actual count from worker
                message=f"Switched to project '{project_name}'",
            )
        else:
            # Single-user mode: use brightway service
            result = brightway_service.switch_project(project_name)
            return result
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to switch project: {str(e)}")


@router.get("/current")
async def get_current_project(user: Optional[dict] = Depends(get_current_user_optional)):
    """Get the user's current project.

    In multi-user mode, returns the project the user last switched to.
    In single-user mode, returns the globally active project.
    """
    try:
        if settings.MULTI_USER:
            # Multi-user mode: get from process manager
            if not user:
                raise HTTPException(401, "Authentication required in multi-user mode")

            process_manager = get_process_manager()
            current_project = process_manager.get_current_project(user["user_id"])

            if not current_project:
                return {"project": None, "message": "No project selected"}

            return {"project": current_project}
        else:
            # Single-user mode: get from brightway service
            current_project = brightway_service.get_current_project()
            return {"project": current_project}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get current project: {str(e)}")


@router.get("/remote", response_model=List[RemoteProject])
async def list_remote_projects():
    """List available remote projects that can be installed.

    Returns projects like 'ecoinvent-3.10-biosphere' that include
    biosphere flows and LCIA methods for LCA calculations.
    """
    try:
        remote_projects = brightway_service.get_remote_projects()
        return remote_projects
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get remote projects: {str(e)}")


@router.post("/", response_model=ProjectCreateResponse, status_code=201)
async def create_project(
    project_data: ProjectCreate, user: Optional[dict] = Depends(get_current_user_optional)
):
    """Create a new brightway project, optionally seeding from a remote project.

    In single-user mode, creates the project immediately and switches to it.
    In multi-user mode, creates the project, grants the user owner permission, and switches to it.
    """
    try:
        if settings.MULTI_USER:
            # Multi-user mode: create project and grant permission
            if not user:
                raise HTTPException(401, "Authentication required in multi-user mode")

            process_manager = get_process_manager()

            # Create project via worker
            result = await process_manager.create_project(
                user["user_id"], project_data.name, project_data.remote_seed
            )

            # Automatically switch to the newly created project
            process_manager.set_current_project(user["user_id"], project_data.name)

            return result
        else:
            # Single-user mode: use brightway service
            # Note: brightway_service.create_project already calls bd.projects.set_current()
            result = brightway_service.create_project(project_data.name, project_data.remote_seed)
            return result
    except HTTPException:
        raise
    except ValueError as e:
        # Project already exists or invalid remote seed
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create project: {str(e)}")


@router.post("/{project_name}/backup", response_model=ProjectBackupResponse)
async def backup_project(
    project_name: str, user: Optional[dict] = Depends(get_current_user_optional)
):
    """
    Backup a brightway project to a .tar.gz file.

    Creates a compressed archive of the project data directory
    and returns the backup file for download.
    """
    try:
        if settings.MULTI_USER:
            # Multi-user mode: check permissions
            if not user:
                raise HTTPException(401, "Authentication required in multi-user mode")

            process_manager = get_process_manager()

            # Backup via worker process (permission check happens inside)
            backup_path = await process_manager.backup_project(user["user_id"], project_name)

            return ProjectBackupResponse(
                success=True,
                project=project_name,
                backup_path=backup_path,
                message=f"Project '{project_name}' backed up successfully",
            )
        else:
            # Single-user mode: use brightway service
            backup_path = brightway_service.backup_project(project_name)

            return ProjectBackupResponse(
                success=True,
                project=project_name,
                backup_path=backup_path,
                message=f"Project '{project_name}' backed up successfully",
            )
    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to backup project: {str(e)}")


@router.get("/{project_name}/backup/download")
async def download_backup(
    project_name: str, user: Optional[dict] = Depends(get_current_user_optional)
):
    """
    Download the backup file for a project.

    This endpoint is called after creating a backup to download the .tar.gz file.
    The backup file is created in a temporary directory and will be cleaned up
    after the response is sent.
    """
    backup_path = None
    try:
        if settings.MULTI_USER:
            # Multi-user mode: check permissions
            if not user:
                raise HTTPException(401, "Authentication required in multi-user mode")

            process_manager = get_process_manager()

            # Create backup and return file (permission check happens inside)
            backup_path = await process_manager.backup_project(user["user_id"], project_name)

            if not os.path.exists(backup_path):
                raise HTTPException(404, f"Backup file not found: {backup_path}")

            # Return the file for download with background cleanup
            return FileResponse(
                path=backup_path,
                filename=os.path.basename(backup_path),
                media_type="application/gzip",
                background=_create_cleanup_task(backup_path),
            )
        else:
            # Single-user mode: create backup and return file
            backup_path = brightway_service.backup_project(project_name)

            if not os.path.exists(backup_path):
                raise HTTPException(404, f"Backup file not found: {backup_path}")

            # Return the file for download with background cleanup
            return FileResponse(
                path=backup_path,
                filename=os.path.basename(backup_path),
                media_type="application/gzip",
                background=_create_cleanup_task(backup_path),
            )
    except HTTPException:
        raise
    except Exception as e:
        # Clean up backup file if there was an error
        if backup_path and os.path.exists(backup_path):
            try:
                # Also remove the temp directory
                import shutil

                temp_dir = os.path.dirname(backup_path)
                if "brightway_backup_" in temp_dir:
                    shutil.rmtree(temp_dir, ignore_errors=True)
            except Exception:
                pass
        raise HTTPException(status_code=500, detail=f"Failed to download backup: {str(e)}")


@router.post("/restore", response_model=ProjectCreateResponse)
async def restore_project(
    file: UploadFile = File(...),
    project_name: Optional[str] = Form(None),
    overwrite: bool = Form(False),
    user: Optional[dict] = Depends(get_current_user_optional),
):
    """
    Restore a brightway project from a .tar.gz backup file.

    Accepts a backup file upload and restores the project.
    Optionally provide a new project name, otherwise uses the original name.
    Automatically switches to the restored project.
    """
    try:
        # Validate file type
        if not file.filename or not file.filename.endswith(".tar.gz"):
            raise HTTPException(400, "Invalid file type. Please upload a .tar.gz backup file")

        # Save uploaded file to temporary location
        with tempfile.NamedTemporaryFile(delete=False, suffix=".tar.gz") as temp_file:
            content = await file.read()
            temp_file.write(content)
            temp_path = temp_file.name

        try:
            if settings.MULTI_USER:
                # Multi-user mode: restore via worker process
                if not user:
                    raise HTTPException(401, "Authentication required in multi-user mode")

                process_manager = get_process_manager()

                # Restore via worker (grants owner permission automatically)
                result = await process_manager.restore_project(
                    user["user_id"], temp_path, project_name=project_name, overwrite=overwrite
                )

                # Automatically switch to the restored project
                restored_project_name = result.get("project", project_name)
                if restored_project_name:
                    process_manager.set_current_project(user["user_id"], restored_project_name)

                return ProjectCreateResponse(**result)
            else:
                # Single-user mode: use brightway service
                # Note: brightway_service.restore_project already calls bd.projects.set_current()
                result = brightway_service.restore_project(
                    temp_path, project_name=project_name, overwrite=overwrite
                )

                return ProjectCreateResponse(**result)
        finally:
            # Clean up temporary file
            if os.path.exists(temp_path):
                os.unlink(temp_path)

    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to restore project: {str(e)}")
