import logging
import os
import uuid
from datetime import datetime, timezone

import fitz
import requests
from bs4 import BeautifulSoup
from docx import Document as DocxDocument
from bson import ObjectId
from langchain_text_splitters import RecursiveCharacterTextSplitter
from qdrant_client.models import PointStruct

from app.core.config import settings
from app.core.database import get_datasources_collection, get_chatbots_collection
from app.core.embeddings import embed_batch
from app.core.qdrant import get_qdrant

logger = logging.getLogger(__name__)

_splitter = RecursiveCharacterTextSplitter(
    chunk_size=512,
    chunk_overlap=50,
    length_function=len,
    separators=["\n\n", "\n", ". ", " ", ""],
)


def parse_pdf(file_path: str) -> str:
    doc = fitz.open(file_path)
    texts = [page.get_text("text") for page in doc]
    doc.close()
    return "\n\n".join(texts)


def parse_docx(file_path: str) -> str:
    doc = DocxDocument(file_path)
    return "\n\n".join(p.text for p in doc.paragraphs if p.text.strip())


def parse_url(url: str) -> str:
    headers = {"User-Agent": "BotForge-Indexer/1.0"}
    resp = requests.get(url, headers=headers, timeout=30)
    resp.raise_for_status()
    soup = BeautifulSoup(resp.text, "lxml")
    for tag in soup(["nav", "header", "footer", "script", "style", "aside"]):
        tag.decompose()
    return soup.get_text(separator="\n", strip=True)


async def _upsert_chunks(bot_id: str, datasource_id: str, datasource_name: str, chunks: list, vectors: list, extra_meta: dict):
    collection_name = settings.qdrant_collection_name(bot_id)
    client = get_qdrant()
    points = [
        PointStruct(
            id=str(uuid.uuid4()),
            vector=vectors[i],
            payload={
                "text": chunks[i],
                "datasource_id": datasource_id,
                "datasource_name": datasource_name,
                "chunk_index": i,
                "metadata": extra_meta,
            },
        )
        for i in range(len(chunks))
    ]
    for i in range(0, len(points), 100):
        await client.upsert(collection_name=collection_name, points=points[i:i+100])


async def _mark_status(datasource_id: str, status: str, chunk_count: int = 0, error: str = None):
    col = get_datasources_collection()
    update = {"status": status, "updated_at": datetime.now(timezone.utc)}
    if chunk_count:
        update["chunk_count"] = chunk_count
    if error:
        update["error_message"] = error[:500]
    await col.update_one({"_id": ObjectId(datasource_id)}, {"$set": update})


async def _inc_bot_datasource_count(bot_id: str):
    col = get_chatbots_collection()
    await col.update_one({"_id": ObjectId(bot_id)}, {"$inc": {"datasource_count": 1}})


async def ingest_file(bot_id: str, datasource_id: str, file_path: str, file_type: str, datasource_name: str) -> int:
    logger.info(f"[{datasource_id}] Ingesting {file_type} file")
    await _mark_status(datasource_id, "processing")
    try:
        if file_type == "pdf":
            raw_text = parse_pdf(file_path)
        elif file_type == "docx":
            raw_text = parse_docx(file_path)
        else:
            with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                raw_text = f.read()

        if not raw_text.strip():
            raise ValueError("No text could be extracted from the file.")

        chunks = _splitter.split_text(raw_text)
        vectors = await embed_batch(chunks)
        await _upsert_chunks(bot_id, datasource_id, datasource_name, chunks, vectors, {"file_type": file_type})
        await _mark_status(datasource_id, "ready", chunk_count=len(chunks))
        await _inc_bot_datasource_count(bot_id)
        logger.info(f"[{datasource_id}] Done: {len(chunks)} chunks")
        return len(chunks)
    except Exception as exc:
        logger.error(f"[{datasource_id}] Failed: {exc}", exc_info=True)
        await _mark_status(datasource_id, "error", error=str(exc))
        return 0
    finally:
        if os.path.exists(file_path):
            try:
                os.remove(file_path)
            except OSError:
                pass


async def ingest_url(bot_id: str, datasource_id: str, url: str, datasource_name: str) -> int:
    logger.info(f"[{datasource_id}] Ingesting URL: {url}")
    await _mark_status(datasource_id, "processing")
    try:
        raw_text = parse_url(url)
        if not raw_text.strip():
            raise ValueError("No text extracted from URL.")
        chunks = _splitter.split_text(raw_text)
        vectors = await embed_batch(chunks)
        await _upsert_chunks(bot_id, datasource_id, datasource_name, chunks, vectors, {"source_url": url})
        await _mark_status(datasource_id, "ready", chunk_count=len(chunks))
        await _inc_bot_datasource_count(bot_id)
        logger.info(f"[{datasource_id}] Done: {len(chunks)} chunks")
        return len(chunks)
    except Exception as exc:
        logger.error(f"[{datasource_id}] URL failed: {exc}", exc_info=True)
        await _mark_status(datasource_id, "error", error=str(exc))
        return 0