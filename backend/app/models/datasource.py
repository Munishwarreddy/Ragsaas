from datetime import datetime, timezone
from typing import Optional, Literal
from pydantic import BaseModel, Field


class URLIngestionRequest(BaseModel):
    url: str = Field(..., description="URL to scrape and index")
    name: Optional[str] = Field(None, max_length=200)


class DatasourceResponse(BaseModel):
    id: str
    bot_id: str
    name: str
    type: Literal["pdf", "url", "docx", "txt"]
    status: Literal["pending", "processing", "ready", "error"]
    chunk_count: int = 0
    file_size_bytes: Optional[int] = None
    source_url: Optional[str] = None
    error_message: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}

    @classmethod
    def from_mongo(cls, doc: dict) -> "DatasourceResponse":
        return cls(
            id=str(doc["_id"]),
            bot_id=str(doc["bot_id"]),
            name=doc["name"],
            type=doc["type"],
            status=doc.get("status", "pending"),
            chunk_count=doc.get("chunk_count", 0),
            file_size_bytes=doc.get("file_size_bytes"),
            source_url=doc.get("source_url"),
            error_message=doc.get("error_message"),
            created_at=doc.get("created_at", datetime.now(timezone.utc)),
            updated_at=doc.get("updated_at", datetime.now(timezone.utc)),
        )


class DatasourceListResponse(BaseModel):
    datasources: list[DatasourceResponse]
    total: int