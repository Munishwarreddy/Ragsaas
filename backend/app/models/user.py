from datetime import datetime, timezone
from typing import Optional
from pydantic import BaseModel, EmailStr, Field
from bson import ObjectId


# ── Helpers ──────────────────────────────────────────────────
class PyObjectId(str):
    """Custom type to handle MongoDB ObjectId serialisation."""

    @classmethod
    def __get_validators__(cls):
        yield cls.validate

    @classmethod
    def validate(cls, v):
        if isinstance(v, ObjectId):
            return str(v)
        if isinstance(v, str) and ObjectId.is_valid(v):
            return v
        raise ValueError(f"Invalid ObjectId: {v}")


# ── Request schemas ───────────────────────────────────────────
class UserRegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    full_name: str = Field(..., min_length=1, max_length=100)

    model_config = {"json_schema_extra": {
        "example": {
            "email": "alice@example.com",
            "password": "securepassword123",
            "full_name": "Alice Smith",
        }
    }}


class UserLoginRequest(BaseModel):
    email: EmailStr
    password: str

    model_config = {"json_schema_extra": {
        "example": {
            "email": "alice@example.com",
            "password": "securepassword123",
        }
    }}


class UserUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(None, min_length=1, max_length=100)
    avatar_url: Optional[str] = None


# ── Response schemas ──────────────────────────────────────────
class UserResponse(BaseModel):
    id: str
    email: str
    full_name: str
    avatar_url: Optional[str] = None
    is_disabled: bool = False
    created_at: datetime

    model_config = {"from_attributes": True}

    @classmethod
    def from_mongo(cls, doc: dict) -> "UserResponse":
        """Convert a MongoDB document to UserResponse."""
        return cls(
            id=str(doc["_id"]),
            email=doc["email"],
            full_name=doc.get("full_name", ""),
            avatar_url=doc.get("avatar_url"),
            is_disabled=doc.get("is_disabled", False),
            created_at=doc.get("created_at", datetime.now(timezone.utc)),
        )


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserResponse


# ── MongoDB document structure (not a Pydantic model) ─────────
# {
#   "_id":            ObjectId,
#   "email":          str (unique, indexed),
#   "hashed_password": str,
#   "full_name":      str,
#   "avatar_url":     str | None,
#   "is_disabled":    bool,
#   "created_at":     datetime,
#   "updated_at":     datetime,
# }
