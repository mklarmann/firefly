"""Authentication endpoints."""
from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer
from fastapi.security.http import HTTPAuthorizationCredentials
from pydantic import BaseModel
import jwt
from datetime import datetime, timedelta
from typing import Optional

from app.core.config import get_settings
from app.core.permissions_db import PermissionsDB

router = APIRouter()
security = HTTPBearer()
settings = get_settings()

# Lazy singleton for permissions database
_permissions_db_instance: Optional[PermissionsDB] = None

def get_permissions_db() -> PermissionsDB:
    """Get or create permissions database instance (lazy singleton)."""
    global _permissions_db_instance
    if _permissions_db_instance is None:
        _permissions_db_instance = PermissionsDB(settings.get_permissions_db_path())
    return _permissions_db_instance


class LoginRequest(BaseModel):
    username: str
    password: str


class RegisterRequest(BaseModel):
    username: str
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: int
    username: str


@router.post("/auth/register", response_model=TokenResponse)
async def register(request: RegisterRequest):
    """Register a new user."""
    try:
        # Check if username exists
        existing = get_permissions_db().get_user_by_username(request.username)
        if existing:
            raise HTTPException(400, "Username already exists")

        # Create user
        user_id = get_permissions_db().create_user(
            username=request.username,
            email=request.email,
            password=request.password
        )

        # Create JWT token
        token_data = {
            "user_id": user_id,
            "username": request.username,
            "exp": datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        }
        token = jwt.encode(token_data, settings.SECRET_KEY, algorithm=settings.ALGORITHM)

        return TokenResponse(
            access_token=token,
            user_id=user_id,
            username=request.username
        )

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, f"Registration failed: {e}")


@router.post("/auth/login", response_model=TokenResponse)
async def login(request: LoginRequest):
    """Login with username and password."""
    user = get_permissions_db().authenticate_user(request.username, request.password)

    if not user:
        raise HTTPException(401, "Invalid username or password")

    # Create JWT token
    token_data = {
        "user_id": user['id'],
        "username": user['username'],
        "is_admin": user['is_admin'],
        "exp": datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    }
    token = jwt.encode(token_data, settings.SECRET_KEY, algorithm=settings.ALGORITHM)

    return TokenResponse(
        access_token=token,
        user_id=user['id'],
        username=user['username']
    )


async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    """Dependency to get current authenticated user.

    Returns:
        dict with user_id, username, is_admin
    """
    try:
        payload = jwt.decode(
            credentials.credentials,
            settings.SECRET_KEY,
            algorithms=[settings.ALGORITHM]
        )
        user_id = payload.get("user_id")
        if not user_id:
            raise HTTPException(401, "Invalid token")

        return {
            "user_id": user_id,
            "username": payload.get("username"),
            "is_admin": payload.get("is_admin", False)
        }

    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Invalid token")


async def get_current_user_optional(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(HTTPBearer(auto_error=False))
) -> Optional[dict]:
    """Optional authentication - returns None if no token provided."""
    if not credentials:
        return None
    return await get_current_user(credentials)
