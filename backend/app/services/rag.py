import logging
from app.core.embeddings import embed_text
from app.core.qdrant import search_similar

logger = logging.getLogger(__name__)


async def retrieve_context(bot_id: str, query: str, top_k: int = 5) -> tuple[str, list[dict]]:
    """
    Embed the query, run semantic search, return (context_string, sources_list).
    """
    query_vector = await embed_text(query)
    results = await search_similar(bot_id, query_vector, top_k=top_k, score_threshold=0.3)

    if not results:
        logger.debug(f"[{bot_id}] No relevant context found for query.")
        return "", []

    # Build context block
    context_parts = []
    for i, r in enumerate(results, 1):
        context_parts.append(f"[Source {i}: {r['datasource_name']}]\n{r['text']}")

    context = "\n\n---\n\n".join(context_parts)
    sources = [
        {
            "datasource_id": r["datasource_id"],
            "datasource_name": r["datasource_name"],
            "score": round(r["score"], 4),
            "excerpt": r["text"][:200] + ("..." if len(r["text"]) > 200 else ""),
        }
        for r in results
    ]
    return context, sources