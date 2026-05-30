from datetime import datetime, timezone
from typing import Optional, Literal
from pydantic import BaseModel, Field


class ChatMessage(BaseModel):
    role: Literal["user", "assistant", "system"]
    content: str
    created_at: datetime = None

    def __init__(self, **data):
        if data.get("created_at") is None:
            data["created_at"] = datetime.now(timezone.utc)
        super().__init__(**data)


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    session_id: Optional[str] = None
    stream: bool = False


class ChatResponse(BaseModel):
    answer: str
    session_id: str
    sources: list[dict] = []
    tokens_used: Optional[int] = None


class ConversationResponse(BaseModel):
    id: str
    bot_id: str
    session_id: str
    messages: list[ChatMessage]
    created_at: datetime
    updated_at: datetime

    @classmethod
    def from_mongo(cls, doc: dict) -> "ConversationResponse":
        return cls(
            id=str(doc["_id"]),
            bot_id=str(doc["bot_id"]),
            session_id=doc["session_id"],
            messages=[ChatMessage(**m) for m in doc.get("messages", [])],
            created_at=doc.get("created_at", datetime.now(timezone.utc)),
            updated_at=doc.get("updated_at", datetime.now(timezone.utc)),
        )


class ConversationListResponse(BaseModel):
    conversations: list[ConversationResponse]
    total: int