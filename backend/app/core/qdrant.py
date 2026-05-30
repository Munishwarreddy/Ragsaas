import logging
from qdrant_client import AsyncQdrantClient
from qdrant_client.models import (
    Distance,
    VectorParams,
    OptimizersConfigDiff,
    HnswConfigDiff,
)
from app.core.config import settings

logger = logging.getLogger(__name__)

_qdrant_client: AsyncQdrantClient | None = None


async def connect_qdrant() -> None:
    """Initialise the async Qdrant client."""
    global _qdrant_client
    url = settings.QDRANT_URL
    
    if url in (":memory:", "memory"):
        logger.info("Connecting to Qdrant in-memory client...")
        _qdrant_client = AsyncQdrantClient(location=":memory:")
    else:
        logger.info(f"Connecting to Qdrant at {url}...")
        api_key = settings.QDRANT_API_KEY
        if not api_key or "your-qdrant" in api_key:
            api_key = None
        _qdrant_client = AsyncQdrantClient(
            url=url,
            api_key=api_key,
            timeout=30,
        )
    # Verify connection
    collections = await _qdrant_client.get_collections()
    logger.info(
        f"Qdrant connected ✓  ({len(collections.collections)} existing collections)"
    )


async def close_qdrant() -> None:
    """Close the Qdrant client."""
    global _qdrant_client
    if _qdrant_client:
        await _qdrant_client.close()
        logger.info("Qdrant connection closed.")


def get_qdrant() -> AsyncQdrantClient:
    """Return active Qdrant client."""
    if _qdrant_client is None:
        raise RuntimeError("Qdrant not initialised. Call connect_qdrant() first.")
    return _qdrant_client


async def create_bot_collection(bot_id: str) -> None:
    """
    Create a Qdrant collection for a bot if it doesn't exist.
    Collection name: bot_{bot_id}
    Vectors: 384-dim cosine similarity (all-MiniLM-L6-v2)
    """
    client = get_qdrant()
    collection_name = settings.qdrant_collection_name(bot_id)

    existing = await client.get_collections()
    existing_names = {c.name for c in existing.collections}

    if collection_name in existing_names:
        logger.debug(f"Collection '{collection_name}' already exists — skipping.")
        return

    await client.create_collection(
        collection_name=collection_name,
        vectors_config=VectorParams(
            size=settings.EMBEDDING_DIMENSION,   # 384
            distance=Distance.COSINE,
        ),
        optimizers_config=OptimizersConfigDiff(
            default_segment_number=2,
        ),
        hnsw_config=HnswConfigDiff(
            m=16,
            ef_construct=100,
        ),
    )
    logger.info(f"Qdrant collection '{collection_name}' created ✓")


async def delete_bot_collection(bot_id: str) -> None:
    """Delete a bot's Qdrant collection (called on bot delete)."""
    client = get_qdrant()
    collection_name = settings.qdrant_collection_name(bot_id)
    try:
        await client.delete_collection(collection_name)
        logger.info(f"Qdrant collection '{collection_name}' deleted ✓")
    except Exception as e:
        logger.warning(f"Could not delete collection '{collection_name}': {e}")


async def delete_datasource_points(bot_id: str, datasource_id: str) -> None:
    """
    Delete all vector points belonging to a specific datasource.
    Points are tagged with payload field `datasource_id`.
    """
    from qdrant_client.models import Filter, FieldCondition, MatchValue

    client = get_qdrant()
    collection_name = settings.qdrant_collection_name(bot_id)

    await client.delete(
        collection_name=collection_name,
        points_selector=Filter(
            must=[
                FieldCondition(
                    key="datasource_id",
                    match=MatchValue(value=datasource_id),
                )
            ]
        ),
    )
    logger.info(
        f"Deleted vectors for datasource '{datasource_id}' from '{collection_name}' ✓"
    )


async def search_similar(
    bot_id: str,
    query_vector: list[float],
    top_k: int = 5,
    score_threshold: float = 0.3,
) -> list[dict]:
    """
    Semantic search: returns top-k most similar chunks.
    Each result: {text, datasource_id, score, metadata}
    """
    client = get_qdrant()
    collection_name = settings.qdrant_collection_name(bot_id)

    results = await client.search(
        collection_name=collection_name,
        query_vector=query_vector,
        limit=top_k,
        score_threshold=score_threshold,
        with_payload=True,
    )

    return [
        {
            "text": r.payload.get("text", ""),
            "datasource_id": r.payload.get("datasource_id", ""),
            "datasource_name": r.payload.get("datasource_name", ""),
            "score": r.score,
            "metadata": r.payload.get("metadata", {}),
        }
        for r in results
    ]
