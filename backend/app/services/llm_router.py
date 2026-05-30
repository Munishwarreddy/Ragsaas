import logging
from typing import AsyncIterator

import httpx
from openai import AsyncOpenAI
from groq import AsyncGroq

from app.core.config import settings

logger = logging.getLogger(__name__)


def _build_messages(system_prompt: str, context: str, history: list, user_message: str) -> list:
    messages = [{"role": "system", "content": system_prompt}]
    if context:
        messages.append({
            "role": "system",
            "content": f"Use the following context to answer the user question:\n\n{context}"
        })
    for msg in history[-6:]:
        messages.append({"role": msg["role"], "content": msg["content"]})
    messages.append({"role": "user", "content": user_message})
    return messages


async def generate_response(
    llm_config: dict,
    system_prompt: str,
    context: str,
    history: list,
    user_message: str,
) -> str:
    provider = llm_config.get("provider", "openai")
    model = llm_config.get("model", "gpt-4o")
    temperature = float(llm_config.get("temperature", 0.7))
    max_tokens = int(llm_config.get("max_tokens", 1024))
    api_key = llm_config.get("api_key")
    messages = _build_messages(system_prompt, context, history, user_message)

    if provider == "openai":
        client = AsyncOpenAI(api_key=api_key or settings.OPENAI_API_KEY)
        resp = await client.chat.completions.create(
            model=model, messages=messages,
            temperature=temperature, max_tokens=max_tokens,
        )
        return resp.choices[0].message.content or ""

    elif provider == "groq":
        client = AsyncGroq(api_key=api_key or settings.GROQ_API_KEY)
        resp = await client.chat.completions.create(
            model=model, messages=messages,
            temperature=temperature, max_tokens=max_tokens,
        )
        return resp.choices[0].message.content or ""

    elif provider == "ollama":
        base_url = settings.OLLAMA_BASE_URL
        async with httpx.AsyncClient(timeout=120) as client:
            resp = await client.post(
                f"{base_url}/api/chat",
                json={"model": model, "messages": messages, "stream": False,
                      "options": {"temperature": temperature, "num_predict": max_tokens}},
            )
            resp.raise_for_status()
            data = resp.json()
            return data.get("message", {}).get("content", "")

    raise ValueError(f"Unknown LLM provider: {provider}")


async def stream_response(
    llm_config: dict,
    system_prompt: str,
    context: str,
    history: list,
    user_message: str,
) -> AsyncIterator[str]:
    provider = llm_config.get("provider", "openai")
    model = llm_config.get("model", "gpt-4o")
    temperature = float(llm_config.get("temperature", 0.7))
    max_tokens = int(llm_config.get("max_tokens", 1024))
    api_key = llm_config.get("api_key")
    messages = _build_messages(system_prompt, context, history, user_message)

    if provider == "openai":
        client = AsyncOpenAI(api_key=api_key or settings.OPENAI_API_KEY)
        stream = await client.chat.completions.create(
            model=model, messages=messages,
            temperature=temperature, max_tokens=max_tokens, stream=True,
        )
        async for chunk in stream:
            delta = chunk.choices[0].delta.content if chunk.choices else None
            if delta:
                yield delta

    elif provider == "groq":
        client = AsyncGroq(api_key=api_key or settings.GROQ_API_KEY)
        stream = await client.chat.completions.create(
            model=model, messages=messages,
            temperature=temperature, max_tokens=max_tokens, stream=True,
        )
        async for chunk in stream:
            delta = chunk.choices[0].delta.content if chunk.choices else None
            if delta:
                yield delta

    elif provider == "ollama":
        base_url = settings.OLLAMA_BASE_URL
        async with httpx.AsyncClient(timeout=180) as client:
            async with client.stream(
                "POST", f"{base_url}/api/chat",
                json={"model": model, "messages": messages, "stream": True,
                      "options": {"temperature": temperature, "num_predict": max_tokens}},
            ) as resp:
                resp.raise_for_status()
                async for line in resp.aiter_lines():
                    if line:
                        import json
                        try:
                            data = json.loads(line)
                            token = data.get("message", {}).get("content", "")
                            if token:
                                yield token
                        except json.JSONDecodeError:
                            pass
    else:
        raise ValueError(f"Unknown LLM provider: {provider}")