import json
import logging
import uuid
from datetime import datetime, timezone

from bson import ObjectId
from fastapi import APIRouter, HTTPException, status, Depends, Query
from fastapi.responses import StreamingResponse

from app.core.database import get_chatbots_collection, get_conversations_collection
from app.core.security import get_current_active_user
from app.models.conversation import ChatRequest, ChatResponse, ConversationListResponse, ConversationResponse
from app.services.rag import retrieve_context
from app.services.llm_router import generate_response, stream_response

router = APIRouter()
logger = logging.getLogger(__name__)


async def _get_bot_or_403(bot_id: str, user: dict):
    bots = get_chatbots_collection()
    try:
        doc = await bots.find_one({"_id": ObjectId(bot_id), "owner_id": user["_id"]})
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid bot ID.")
    if not doc:
        raise HTTPException(status_code=404, detail="Bot not found.")
    return doc


async def _get_or_create_session(bot_id: str, session_id: str | None) -> tuple[str, list]:
    col = get_conversations_collection()
    if not session_id:
        session_id = str(uuid.uuid4())

    doc = await col.find_one({"bot_id": bot_id, "session_id": session_id})
    history = doc.get("messages", []) if doc else []
    return session_id, history


async def _save_turn(bot_id: str, session_id: str, user_msg: str, assistant_msg: str):
    col = get_conversations_collection()
    now = datetime.now(timezone.utc)
    new_msgs = [
        {"role": "user", "content": user_msg, "created_at": now},
        {"role": "assistant", "content": assistant_msg, "created_at": now},
    ]
    result = await col.update_one(
        {"bot_id": bot_id, "session_id": session_id},
        {
            "$push": {"messages": {"$each": new_msgs}},
            "$set": {"updated_at": now},
            "$setOnInsert": {"created_at": now},
        },
        upsert=True,
    )
    return result


# POST /api/v1/bots/{bot_id}/chat  (non-streaming)
@router.post(
    "/{bot_id}/chat",
    response_model=ChatResponse,
    summary="Chat with a bot (non-streaming)",
)
async def chat(
    bot_id: str,
    payload: ChatRequest,
    current_user: dict = Depends(get_current_active_user),
):
    bot = await _get_bot_or_403(bot_id, current_user)
    llm_config = bot.get("llm_config", {})
    system_prompt = llm_config.get("system_prompt", "You are a helpful assistant.")

    session_id, history = await _get_or_create_session(bot_id, payload.session_id)
    context, sources = await retrieve_context(bot_id, payload.message)

    answer = await generate_response(
        llm_config=llm_config,
        system_prompt=system_prompt,
        context=context,
        history=history,
        user_message=payload.message,
    )

    await _save_turn(bot_id, session_id, payload.message, answer)

    return ChatResponse(answer=answer, session_id=session_id, sources=sources)


# GET /api/v1/bots/{bot_id}/chat/stream  (SSE streaming)
@router.get(
    "/{bot_id}/chat/stream",
    summary="Chat with a bot via Server-Sent Events (streaming)",
)
async def chat_stream(
    bot_id: str,
    message: str = Query(..., min_length=1, max_length=4000),
    session_id: str = Query(None),
    current_user: dict = Depends(get_current_active_user),
):
    bot = await _get_bot_or_403(bot_id, current_user)
    llm_config = bot.get("llm_config", {})
    system_prompt = llm_config.get("system_prompt", "You are a helpful assistant.")

    session_id, history = await _get_or_create_session(bot_id, session_id)
    context, sources = await retrieve_context(bot_id, message)

    async def event_generator():
        full_answer = []
        try:
            # Send session_id first
            yield f"data: {json.dumps({'type': 'session', 'session_id': session_id})}\n\n"

            # Send sources
            yield f"data: {json.dumps({'type': 'sources', 'sources': sources})}\n\n"

            # Stream tokens
            async for token in stream_response(
                llm_config=llm_config,
                system_prompt=system_prompt,
                context=context,
                history=history,
                user_message=message,
            ):
                full_answer.append(token)
                yield f"data: {json.dumps({'type': 'token', 'content': token})}\n\n"

            # Done signal
            yield f"data: {json.dumps({'type': 'done'})}\n\n"

        except Exception as exc:
            logger.error(f"SSE stream error for bot {bot_id}: {exc}", exc_info=True)
            yield f"data: {json.dumps({'type': 'error', 'message': str(exc)})}\n\n"
        finally:
            if full_answer:
                await _save_turn(bot_id, session_id, message, "".join(full_answer))

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )


# GET /api/v1/bots/{bot_id}/conversations
@router.get(
    "/{bot_id}/conversations",
    response_model=ConversationListResponse,
    summary="List conversation history for a bot",
)
async def list_conversations(
    bot_id: str,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    current_user: dict = Depends(get_current_active_user),
):
    await _get_bot_or_403(bot_id, current_user)
    col = get_conversations_collection()
    query = {"bot_id": bot_id}
    total = await col.count_documents(query)
    cursor = col.find(query).sort("updated_at", -1).skip(skip).limit(limit)
    docs = await cursor.to_list(length=limit)
    return ConversationListResponse(
        conversations=[ConversationResponse.from_mongo(d) for d in docs],
        total=total,
    )


# DELETE /api/v1/bots/{bot_id}/conversations/{session_id}
@router.delete(
    "/{bot_id}/conversations/{session_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a conversation session",
)
async def delete_conversation(
    bot_id: str,
    session_id: str,
    current_user: dict = Depends(get_current_active_user),
):
    await _get_bot_or_403(bot_id, current_user)
    col = get_conversations_collection()
    await col.delete_one({"bot_id": bot_id, "session_id": session_id})