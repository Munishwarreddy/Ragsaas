import logging
from datetime import datetime, timezone

from bson import ObjectId
from fastapi import APIRouter, HTTPException, status, Depends, Query

from app.core.database import get_chatbots_collection, get_datasources_collection
from app.core.security import get_current_active_user
from app.core.qdrant import create_bot_collection, delete_bot_collection
from app.models.chatbot import (
    ChatbotCreateRequest,
    ChatbotUpdateRequest,
    ChatbotResponse,
    ChatbotListResponse,
    EmbedScriptResponse,
)

router = APIRouter()
logger = logging.getLogger(__name__)


def _owner_filter(bot_id: str, user: dict) -> dict:
    """Build a filter that matches bot by id AND owner."""
    return {"_id": ObjectId(bot_id), "owner_id": user["_id"]}


# ── POST /api/v1/bots ─────────────────────────────────────────
@router.post(
    "",
    response_model=ChatbotResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new chatbot",
)
async def create_bot(
    payload: ChatbotCreateRequest,
    current_user: dict = Depends(get_current_active_user),
):
    bots = get_chatbots_collection()
    now = datetime.now(timezone.utc)

    new_bot = {
        "owner_id": current_user["_id"],
        "name": payload.name.strip(),
        "description": payload.description,
        "llm_config": payload.llm_config.model_dump(),
        "embed_password": payload.embed_password,
        "allowed_domains": payload.allowed_domains,
        "is_public": payload.is_public,
        "datasource_count": 0,
        "created_at": now,
        "updated_at": now,
    }

    result = await bots.insert_one(new_bot)
    bot_id = str(result.inserted_id)
    new_bot["_id"] = result.inserted_id

    # Create Qdrant collection for this bot
    try:
        await create_bot_collection(bot_id)
    except Exception as e:
        logger.warning(f"Could not create Qdrant collection for bot {bot_id}: {e}")

    logger.info(f"Bot created: {bot_id} by user {current_user['_id']}")
    return ChatbotResponse.from_mongo(new_bot)


# ── GET /api/v1/bots ──────────────────────────────────────────
@router.get(
    "",
    response_model=ChatbotListResponse,
    summary="List all bots for the current user",
)
async def list_bots(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    current_user: dict = Depends(get_current_active_user),
):
    bots = get_chatbots_collection()
    query = {"owner_id": current_user["_id"]}

    total = await bots.count_documents(query)
    cursor = bots.find(query).sort("created_at", -1).skip(skip).limit(limit)
    docs = await cursor.to_list(length=limit)

    return ChatbotListResponse(
        bots=[ChatbotResponse.from_mongo(d) for d in docs],
        total=total,
    )


# ── GET /api/v1/bots/{bot_id} ─────────────────────────────────
@router.get(
    "/{bot_id}",
    response_model=ChatbotResponse,
    summary="Get a single bot by ID",
)
async def get_bot(
    bot_id: str,
    current_user: dict = Depends(get_current_active_user),
):
    bots = get_chatbots_collection()
    try:
        doc = await bots.find_one(_owner_filter(bot_id, current_user))
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid bot ID.")

    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bot not found.")

    return ChatbotResponse.from_mongo(doc)


# ── PUT /api/v1/bots/{bot_id} ─────────────────────────────────
@router.put(
    "/{bot_id}",
    response_model=ChatbotResponse,
    summary="Update bot configuration",
)
async def update_bot(
    bot_id: str,
    payload: ChatbotUpdateRequest,
    current_user: dict = Depends(get_current_active_user),
):
    bots = get_chatbots_collection()

    try:
        existing = await bots.find_one(_owner_filter(bot_id, current_user))
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid bot ID.")

    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bot not found.")

    update_data: dict = {"updated_at": datetime.now(timezone.utc)}

    if payload.name is not None:
        update_data["name"] = payload.name.strip()
    if payload.description is not None:
        update_data["description"] = payload.description
    if payload.llm_config is not None:
        update_data["llm_config"] = payload.llm_config.model_dump()
    if payload.embed_password is not None:
        update_data["embed_password"] = payload.embed_password
    if payload.allowed_domains is not None:
        update_data["allowed_domains"] = payload.allowed_domains
    if payload.is_public is not None:
        update_data["is_public"] = payload.is_public

    await bots.update_one({"_id": ObjectId(bot_id)}, {"$set": update_data})
    updated = await bots.find_one({"_id": ObjectId(bot_id)})
    logger.info(f"Bot updated: {bot_id}")
    return ChatbotResponse.from_mongo(updated)


# ── DELETE /api/v1/bots/{bot_id} ──────────────────────────────
@router.delete(
    "/{bot_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a bot and all its data",
)
async def delete_bot(
    bot_id: str,
    current_user: dict = Depends(get_current_active_user),
):
    bots = get_chatbots_collection()
    datasources = get_datasources_collection()

    try:
        doc = await bots.find_one(_owner_filter(bot_id, current_user))
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid bot ID.")

    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bot not found.")

    # Delete Qdrant collection (non-fatal)
    try:
        await delete_bot_collection(bot_id)
    except Exception as e:
        logger.warning(f"Could not delete Qdrant collection for bot {bot_id}: {e}")

    # Delete all datasource records
    await datasources.delete_many({"bot_id": bot_id})

    # Delete the bot document
    await bots.delete_one({"_id": ObjectId(bot_id)})

    logger.info(f"Bot deleted: {bot_id}")


# ── GET /api/v1/bots/{bot_id}/embed-script ───────────────────
@router.get(
    "/{bot_id}/embed-script",
    response_model=EmbedScriptResponse,
    summary="Get the embed script for a bot",
)
async def get_embed_script(
    bot_id: str,
    current_user: dict = Depends(get_current_active_user),
):
    bots = get_chatbots_collection()
    try:
        doc = await bots.find_one(_owner_filter(bot_id, current_user))
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid bot ID.")

    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bot not found.")

    # The embed widget script (served from /widget/{bot_id})
    script_tag = (
        f'<script src="{"{API_BASE_URL}"}/widget/{bot_id}/widget.js" '
        f'data-bot-id="{bot_id}" defer></script>'
    ).replace("{API_BASE_URL}", "https://your-domain.com/api/v1")

    iframe_tag = (
        f'<iframe src="https://your-domain.com/widget/{bot_id}" '
        f'width="400" height="600" frameborder="0"></iframe>'
    )

    return EmbedScriptResponse(
        bot_id=bot_id,
        script_tag=script_tag,
        iframe_tag=iframe_tag,
        instructions=(
            "1. Copy the script tag and paste it before </body> on your website.\n"
            "2. The chat widget will appear as a floating button.\n"
            "3. Optionally, use the iframe tag to embed a full chat window."
        ),
    )
