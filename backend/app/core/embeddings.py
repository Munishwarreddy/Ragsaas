import logging
import asyncio
from functools import lru_cache
from sentence_transformers import SentenceTransformer
from app.core.config import settings

logger = logging.getLogger(__name__)

_model: SentenceTransformer | None = None
_model_lock = asyncio.Lock()


async def load_embedding_model() -> None:
    """
    Load the sentence-transformer model on startup.
    Uses a lock to avoid concurrent loads.
    """
    global _model
    async with _model_lock:
        if _model is not None:
            return
        logger.info(
            f"Loading embedding model '{settings.EMBEDDING_MODEL}'..."
        )
        # SentenceTransformer is sync — run in thread pool to avoid blocking event loop
        loop = asyncio.get_event_loop()
        _model = await loop.run_in_executor(
            None,
            lambda: SentenceTransformer(settings.EMBEDDING_MODEL),
        )
        logger.info(
            f"Embedding model loaded ✓  "
            f"(dim={settings.EMBEDDING_DIMENSION})"
        )


def get_embedding_model() -> SentenceTransformer:
    """Return the loaded embedding model."""
    if _model is None:
        raise RuntimeError(
            "Embedding model not loaded. Call load_embedding_model() first."
        )
    return _model


async def embed_text(text: str) -> list[float]:
    """
    Embed a single string. Returns a list of 384 floats.
    Runs in thread pool to keep event loop non-blocking.
    """
    model = get_embedding_model()
    loop = asyncio.get_event_loop()
    vector = await loop.run_in_executor(
        None,
        lambda: model.encode(text, normalize_embeddings=True).tolist(),
    )
    return vector


async def embed_batch(texts: list[str], batch_size: int = 64) -> list[list[float]]:
    """
    Embed a list of strings in batches.
    Returns a list of 384-dim float vectors.
    """
    model = get_embedding_model()
    loop = asyncio.get_event_loop()

    all_vectors: list[list[float]] = []
    for i in range(0, len(texts), batch_size):
        batch = texts[i : i + batch_size]
        vectors = await loop.run_in_executor(
            None,
            lambda b=batch: model.encode(
                b, normalize_embeddings=True, show_progress_bar=False
            ).tolist(),
        )
        all_vectors.extend(vectors)

    return all_vectors
