from datetime import datetime, timezone
from typing import Optional, Literal
from pydantic import BaseModel, Field


# ── LLM Config sub-schema ─────────────────────────────────────
class LLMConfig(BaseModel):
    provider: Literal["openai", "groq", "ollama"] = "openai"
    model: str = "gpt-4o"
    temperature: float = Field(default=0.7, ge=0.0, le=2.0)
    max_tokens: int = Field(default=1024, ge=64, le=8192)
    api_key: Optional[str] = None  # encrypted at rest; None = use platform key
    system_prompt: str = Field(
        default=(
            "You are a helpful AI assistant. Answer questions based on the provided "
            "context. If you don't know the answer from the context, say so honestly."
        ),
        max_length=4000,
    )

    model_config = {"json_schema_extra": {
        "example": {
            "provider": "openai",
            "model": "gpt-4o",
            "temperature": 0.7,
            "max_tokens": 1024,
            "api_key": None,
            "system_prompt": "You are a helpful assistant.",
        }
    }}


# ── Request schemas ───────────────────────────────────────────
class ChatbotCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    description: Optional[str] = Field(None, max_length=500)
    llm_config: LLMConfig = Field(default_factory=LLMConfig)
    embed_password: Optional[str] = Field(None, min_length=4, max_length=64)
    allowed_domains: list[str] = Field(default_factory=list)
    is_public: bool = False

    model_config = {"json_schema_extra": {
        "example": {
            "name": "Support Bot",
            "description": "Answers customer support questions.",
            "llm_config": {"provider": "openai", "model": "gpt-4o", "temperature": 0.7},
            "is_public": True,
        }
    }}


class ChatbotUpdateRequest(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    description: Optional[str] = Field(None, max_length=500)
    llm_config: Optional[LLMConfig] = None
    embed_password: Optional[str] = Field(None, min_length=4, max_length=64)
    allowed_domains: Optional[list[str]] = None
    is_public: Optional[bool] = None


# ── Response schemas ──────────────────────────────────────────
class ChatbotResponse(BaseModel):
    id: str
    owner_id: str
    name: str
    description: Optional[str]
    llm_config: LLMConfig
    is_public: bool
    allowed_domains: list[str]
    has_embed_password: bool
    datasource_count: int = 0
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}

    @classmethod
    def from_mongo(cls, doc: dict) -> "ChatbotResponse":
        llm_raw = doc.get("llm_config", {})
        return cls(
            id=str(doc["_id"]),
            owner_id=str(doc["owner_id"]),
            name=doc["name"],
            description=doc.get("description"),
            llm_config=LLMConfig(**llm_raw) if isinstance(llm_raw, dict) else llm_raw,
            is_public=doc.get("is_public", False),
            allowed_domains=doc.get("allowed_domains", []),
            has_embed_password=bool(doc.get("embed_password")),
            datasource_count=doc.get("datasource_count", 0),
            created_at=doc.get("created_at", datetime.now(timezone.utc)),
            updated_at=doc.get("updated_at", datetime.now(timezone.utc)),
        )


class ChatbotListResponse(BaseModel):
    bots: list[ChatbotResponse]
    total: int


class EmbedScriptResponse(BaseModel):
    bot_id: str
    script_tag: str
    iframe_tag: str
    instructions: str
