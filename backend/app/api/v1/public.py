import json
import logging
import uuid
from datetime import datetime, timezone

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import StreamingResponse, HTMLResponse

from app.core.database import get_chatbots_collection, get_conversations_collection
from app.services.rag import retrieve_context
from app.services.llm_router import stream_response

router = APIRouter()
logger = logging.getLogger(__name__)


async def _get_public_bot(bot_id: str, password: str | None = None):
    bots = get_chatbots_collection()
    try:
        doc = await bots.find_one({"_id": ObjectId(bot_id)})
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid bot ID.")
    if not doc:
        raise HTTPException(status_code=404, detail="Bot not found.")
    if not doc.get("is_public", False):
        raise HTTPException(status_code=403, detail="This bot is not publicly accessible.")
    embed_pw = doc.get("embed_password")
    if embed_pw and password != embed_pw:
        raise HTTPException(status_code=401, detail="Invalid bot password.")
    return doc


# GET /api/v1/public/{bot_id}/chat/stream
@router.get("/{bot_id}/chat/stream", summary="Public SSE chat (no auth required)")
async def public_chat_stream(
    bot_id: str,
    message: str = Query(..., min_length=1, max_length=4000),
    session_id: str = Query(None),
    password: str = Query(None),
):
    bot = await _get_public_bot(bot_id, password)
    llm_config = bot.get("llm_config", {})
    system_prompt = llm_config.get("system_prompt", "You are a helpful assistant.")
    session_id = session_id or str(uuid.uuid4())

    col = get_conversations_collection()
    existing = await col.find_one({"bot_id": bot_id, "session_id": session_id})
    history = existing.get("messages", []) if existing else []

    context, sources = await retrieve_context(bot_id, message)

    async def event_generator():
        full_answer = []
        try:
            yield f"data: {json.dumps({'type': 'session', 'session_id': session_id})}\n\n"
            yield f"data: {json.dumps({'type': 'sources', 'sources': sources})}\n\n"
            async for token in stream_response(
                llm_config=llm_config,
                system_prompt=system_prompt,
                context=context,
                history=history,
                user_message=message,
            ):
                full_answer.append(token)
                yield f"data: {json.dumps({'type': 'token', 'content': token})}\n\n"
            yield f"data: {json.dumps({'type': 'done'})}\n\n"
        except Exception as exc:
            logger.error(f"Public SSE error bot={bot_id}: {exc}", exc_info=True)
            yield f"data: {json.dumps({'type': 'error', 'message': 'An error occurred.'})}\n\n"
        finally:
            if full_answer:
                now = datetime.now(timezone.utc)
                msgs = [
                    {"role": "user", "content": message, "created_at": now},
                    {"role": "assistant", "content": "".join(full_answer), "created_at": now},
                ]
                await col.update_one(
                    {"bot_id": bot_id, "session_id": session_id},
                    {
                        "$push": {"messages": {"$each": msgs}},
                        "$set": {"updated_at": now},
                        "$setOnInsert": {"created_at": now},
                    },
                    upsert=True,
                )

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no", "Connection": "keep-alive"},
    )


# GET /api/v1/public/{bot_id}/widget.js
@router.get("/{bot_id}/widget.js", response_class=HTMLResponse, summary="Embed widget JS")
async def widget_script(bot_id: str):
    script = """
(function() {
  var botId = '""" + bot_id + """';
  var container = document.createElement('div');
  container.id = 'botforge-widget';
  container.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:99999;font-family:Inter,sans-serif';

  var btn = document.createElement('button');
  btn.id = 'botforge-btn';
  btn.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>';
  btn.style.cssText = 'width:56px;height:56px;border-radius:50%;background:linear-gradient(135deg,#6366f1,#8b5cf6);border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 20px rgba(99,102,241,0.5);transition:transform 0.2s';
  btn.onmouseover = function(){ this.style.transform='scale(1.1)'; };
  btn.onmouseout  = function(){ this.style.transform='scale(1)'; };

  var panel = document.createElement('div');
  panel.id = 'botforge-panel';
  panel.style.cssText = 'display:none;position:absolute;bottom:70px;right:0;width:380px;height:520px;border-radius:16px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,0.3);border:1px solid rgba(255,255,255,0.1)';
  var iframe = document.createElement('iframe');
  iframe.src = '/widget/' + botId;
  iframe.style.cssText = 'width:100%;height:100%;border:none;background:#0f0f1a';
  panel.appendChild(iframe);

  var open = false;
  btn.onclick = function() { open = !open; panel.style.display = open ? 'block' : 'none'; };

  container.appendChild(panel);
  container.appendChild(btn);
  document.body.appendChild(container);
})();
"""
    return HTMLResponse(content=script, media_type="application/javascript")
