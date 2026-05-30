import logging
import os
import uuid
from datetime import datetime, timezone

from bson import ObjectId
from fastapi import APIRouter, HTTPException, status, Depends, UploadFile, File, BackgroundTasks
from fastapi import Query

from app.core.database import get_datasources_collection, get_chatbots_collection
from app.core.security import get_current_active_user
from app.core.config import settings
from app.core.qdrant import delete_datasource_points
from app.models.datasource import (
    URLIngestionRequest,
    DatasourceResponse,
    DatasourceListResponse,
)
from app.services.ingestion import ingest_file, ingest_url

router = APIRouter()
logger = logging.getLogger(__name__)

ALLOWED_EXTENSIONS = {"pdf", "docx", "txt"}


async def _get_bot_or_404(bot_id: str, user: dict):
    bots = get_chatbots_collection()
    try:
        doc = await bots.find_one({"_id": ObjectId(bot_id), "owner_id": user["_id"]})
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid bot ID.")
    if not doc:
        raise HTTPException(status_code=404, detail="Bot not found.")
    return doc


# POST /api/v1/bots/{bot_id}/datasources  (file upload)
@router.post(
    "/{bot_id}/datasources",
    response_model=DatasourceResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Upload a file (PDF, DOCX, TXT) and start ingestion",
)
async def upload_datasource(
    bot_id: str,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_active_user),
):
    await _get_bot_or_404(bot_id, current_user)

    # Validate extension
    ext = (file.filename or "").rsplit(".", 1)[-1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"File type '.{ext}' not supported. Allowed: {ALLOWED_EXTENSIONS}",
        )

    # Size check
    content = await file.read()
    if len(content) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"File too large. Max size: {settings.MAX_UPLOAD_SIZE_MB} MB",
        )

    # Save to upload dir
    upload_dir = settings.upload_dir_abs
    safe_name = f"{uuid.uuid4()}.{ext}"
    file_path = os.path.join(upload_dir, safe_name)
    with open(file_path, "wb") as f:
        f.write(content)

    # Create datasource record
    now = datetime.now(timezone.utc)
    ds_doc = {
        "bot_id": bot_id,
        "name": file.filename or safe_name,
        "type": ext,
        "status": "pending",
        "chunk_count": 0,
        "file_path": file_path,
        "file_size_bytes": len(content),
        "source_url": None,
        "error_message": None,
        "created_at": now,
        "updated_at": now,
    }
    col = get_datasources_collection()
    result = await col.insert_one(ds_doc)
    ds_doc["_id"] = result.inserted_id
    datasource_id = str(result.inserted_id)

    # Kick off background ingestion
    background_tasks.add_task(
        ingest_file,
        bot_id=bot_id,
        datasource_id=datasource_id,
        file_path=file_path,
        file_type=ext,
        datasource_name=file.filename or safe_name,
    )

    logger.info(f"File upload queued: {datasource_id} ({file.filename})")
    return DatasourceResponse.from_mongo(ds_doc)


# POST /api/v1/bots/{bot_id}/datasources/url
@router.post(
    "/{bot_id}/datasources/url",
    response_model=DatasourceResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Add a URL as a data source and start ingestion",
)
async def add_url_datasource(
    bot_id: str,
    payload: URLIngestionRequest,
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(get_current_active_user),
):
    await _get_bot_or_404(bot_id, current_user)

    now = datetime.now(timezone.utc)
    name = payload.name or payload.url[:80]
    ds_doc = {
        "bot_id": bot_id,
        "name": name,
        "type": "url",
        "status": "pending",
        "chunk_count": 0,
        "file_path": None,
        "file_size_bytes": None,
        "source_url": payload.url,
        "error_message": None,
        "created_at": now,
        "updated_at": now,
    }
    col = get_datasources_collection()
    result = await col.insert_one(ds_doc)
    ds_doc["_id"] = result.inserted_id
    datasource_id = str(result.inserted_id)

    background_tasks.add_task(
        ingest_url,
        bot_id=bot_id,
        datasource_id=datasource_id,
        url=payload.url,
        datasource_name=name,
    )

    logger.info(f"URL datasource queued: {datasource_id} ({payload.url})")
    return DatasourceResponse.from_mongo(ds_doc)


# GET /api/v1/bots/{bot_id}/datasources
@router.get(
    "/{bot_id}/datasources",
    response_model=DatasourceListResponse,
    summary="List all data sources for a bot",
)
async def list_datasources(
    bot_id: str,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    current_user: dict = Depends(get_current_active_user),
):
    await _get_bot_or_404(bot_id, current_user)
    col = get_datasources_collection()
    query = {"bot_id": bot_id}
    total = await col.count_documents(query)
    cursor = col.find(query).sort("created_at", -1).skip(skip).limit(limit)
    docs = await cursor.to_list(length=limit)
    return DatasourceListResponse(
        datasources=[DatasourceResponse.from_mongo(d) for d in docs],
        total=total,
    )


# DELETE /api/v1/bots/{bot_id}/datasources/{ds_id}
@router.delete(
    "/{bot_id}/datasources/{ds_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a data source and its vectors",
)
async def delete_datasource(
    bot_id: str,
    ds_id: str,
    current_user: dict = Depends(get_current_active_user),
):
    await _get_bot_or_404(bot_id, current_user)
    col = get_datasources_collection()
    try:
        doc = await col.find_one({"_id": ObjectId(ds_id), "bot_id": bot_id})
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid datasource ID.")
    if not doc:
        raise HTTPException(status_code=404, detail="Datasource not found.")

    # Remove vectors from Qdrant
    try:
        await delete_datasource_points(bot_id, ds_id)
    except Exception as e:
        logger.warning(f"Could not delete Qdrant points for {ds_id}: {e}")

    # Decrement bot datasource count
    bots_col = get_chatbots_collection()
    await bots_col.update_one(
        {"_id": ObjectId(bot_id)},
        {"$inc": {"datasource_count": -1}},
    )

    await col.delete_one({"_id": ObjectId(ds_id)})
    logger.info(f"Datasource deleted: {ds_id}")