import logging
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, status, Depends

from app.core.database import get_users_collection
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_active_user,
)
from app.core.config import settings
from app.models.user import (
    UserRegisterRequest,
    UserLoginRequest,
    UserUpdateRequest,
    UserResponse,
    TokenResponse,
)

router = APIRouter()
logger = logging.getLogger(__name__)


# ── POST /api/v1/auth/register ────────────────────────────────
@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user",
)
async def register(payload: UserRegisterRequest):
    users = get_users_collection()

    # Check for duplicate email
    existing = await users.find_one({"email": payload.email.lower()})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    now = datetime.now(timezone.utc)
    new_user = {
        "email": payload.email.lower(),
        "hashed_password": hash_password(payload.password),
        "full_name": payload.full_name.strip(),
        "avatar_url": None,
        "is_disabled": False,
        "created_at": now,
        "updated_at": now,
    }

    result = await users.insert_one(new_user)
    new_user["_id"] = result.inserted_id

    logger.info(f"New user registered: {payload.email}")

    access_token = create_access_token(subject=str(result.inserted_id))
    return TokenResponse(
        access_token=access_token,
        expires_in=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserResponse.from_mongo(new_user),
    )


# ── POST /api/v1/auth/login ───────────────────────────────────
@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Login and receive JWT",
)
async def login(payload: UserLoginRequest):
    users = get_users_collection()

    user = await users.find_one({"email": payload.email.lower()})

    # Use constant-time comparison even when user not found (prevent timing attacks)
    hashed = user["hashed_password"] if user else hash_password("dummy-not-used")
    password_ok = verify_password(payload.password, hashed)

    if not user or not password_ok:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if user.get("is_disabled"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is disabled. Contact support.",
        )

    logger.info(f"User logged in: {payload.email}")

    access_token = create_access_token(subject=str(user["_id"]))
    return TokenResponse(
        access_token=access_token,
        expires_in=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserResponse.from_mongo(user),
    )


# ── GET /api/v1/auth/me ───────────────────────────────────────
@router.get(
    "/me",
    response_model=UserResponse,
    summary="Get current authenticated user",
)
async def get_me(current_user: dict = Depends(get_current_active_user)):
    return UserResponse.from_mongo(current_user)


# ── PATCH /api/v1/auth/me ─────────────────────────────────────
@router.patch(
    "/me",
    response_model=UserResponse,
    summary="Update current user profile",
)
async def update_me(
    payload: UserUpdateRequest,
    current_user: dict = Depends(get_current_active_user),
):
    users = get_users_collection()
    update_data: dict = {"updated_at": datetime.now(timezone.utc)}

    if payload.full_name is not None:
        update_data["full_name"] = payload.full_name.strip()
    if payload.avatar_url is not None:
        update_data["avatar_url"] = payload.avatar_url

    if len(update_data) == 1:
        # Only timestamp — nothing to update
        return UserResponse.from_mongo(current_user)

    await users.update_one(
        {"_id": current_user["_id"]},
        {"$set": update_data},
    )

    updated = await users.find_one({"_id": current_user["_id"]})
    return UserResponse.from_mongo(updated)


# ── POST /api/v1/auth/logout ──────────────────────────────────
@router.post(
    "/logout",
    status_code=status.HTTP_200_OK,
    summary="Logout (client-side token invalidation)",
)
async def logout(current_user: dict = Depends(get_current_active_user)):
    """
    JWT is stateless — logout is handled client-side by discarding the token.
    This endpoint exists for completeness and future token blacklisting.
    """
    return {"message": "Logged out successfully."}
