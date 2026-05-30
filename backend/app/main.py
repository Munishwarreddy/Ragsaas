import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError

from app.core.config import settings
from app.core.database import connect_db, close_db
from app.core.qdrant import connect_qdrant, close_qdrant
from app.core.embeddings import load_embedding_model

# ── Logging setup ────────────────────────────────────────────
logging.basicConfig(
    level=logging.DEBUG if settings.DEBUG else logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger(__name__)


# ── Lifespan: startup / shutdown ─────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage all service connections for the app lifetime."""
    logger.info("=" * 60)
    logger.info(f"  {settings.APP_NAME} — Starting up ({settings.APP_ENV})")
    logger.info("=" * 60)

    # Connect services in order
    await connect_db()
    await connect_qdrant()
    await load_embedding_model()

    logger.info("All services ready ✓  — accepting requests")
    yield

    # Shutdown
    logger.info("Shutting down...")
    await close_qdrant()
    await close_db()
    logger.info("Shutdown complete.")


# ── FastAPI app ───────────────────────────────────────────────
app = FastAPI(
    title=settings.APP_NAME,
    description="RAG-Based AI Chatbot SaaS Platform — multi-tenant, semantic search, streaming LLM.",
    version="1.0.0",
    docs_url="/docs" if settings.DEBUG else None,
    redoc_url="/redoc" if settings.DEBUG else None,
    openapi_url="/openapi.json" if settings.DEBUG else None,
    lifespan=lifespan,
)


# ── Middleware ────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID"],
)

app.add_middleware(GZipMiddleware, minimum_size=1000)


# ── Request timing middleware ─────────────────────────────────
@app.middleware("http")
async def add_process_time_header(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    duration = (time.perf_counter() - start) * 1000
    response.headers["X-Process-Time-Ms"] = f"{duration:.2f}"
    return response


# ── Exception handlers ────────────────────────────────────────
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """Return clean validation errors instead of 422 defaults."""
    errors = []
    for error in exc.errors():
        errors.append({
            "field": " → ".join(str(loc) for loc in error["loc"]),
            "message": error["msg"],
            "type": error["type"],
        })
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={"detail": "Validation error", "errors": errors},
    )


@app.exception_handler(Exception)
async def generic_exception_handler(request: Request, exc: Exception):
    """Catch-all: log and return 500."""
    logger.exception(f"Unhandled exception on {request.method} {request.url}: {exc}")
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "Internal server error"},
    )


# ── Health check ──────────────────────────────────────────────
@app.get("/health", tags=["Health"], summary="Health check")
async def health_check():
    """Returns 200 when all services are up."""
    from app.core.database import get_database
    from app.core.qdrant import get_qdrant
    from app.core.embeddings import get_embedding_model

    checks: dict = {}
    overall = "healthy"

    try:
        db = get_database()
        await db.command("ping")
        checks["mongodb"] = "ok"
    except Exception as e:
        checks["mongodb"] = f"error: {e}"
        overall = "degraded"

    try:
        qdrant = get_qdrant()
        await qdrant.get_collections()
        checks["qdrant"] = "ok"
    except Exception as e:
        checks["qdrant"] = f"error: {e}"
        overall = "degraded"

    try:
        get_embedding_model()
        checks["embeddings"] = "ok"
    except Exception as e:
        checks["embeddings"] = f"error: {e}"
        overall = "degraded"

    return {
        "status": overall,
        "app": settings.APP_NAME,
        "env": settings.APP_ENV,
        "services": checks,
    }


# ── Register API routers ──────────────────────────────────────
# Imported here (after app creation) to avoid circular imports
from app.api.v1 import auth, bots, datasources, chat, public  # noqa: E402

app.include_router(auth.router,        prefix="/api/v1/auth",                tags=["Auth"])
app.include_router(bots.router,        prefix="/api/v1/bots",                tags=["Chatbots"])
app.include_router(datasources.router, prefix="/api/v1/bots",                tags=["Data Sources"])
app.include_router(chat.router,        prefix="/api/v1/bots",                tags=["Chat"])
app.include_router(public.router,      prefix="/api/v1/public",              tags=["Public"])


@app.get("/", tags=["Root"])
async def root():
    return {
        "message": f"Welcome to {settings.APP_NAME} API",
        "docs": "/docs",
        "version": "1.0.0",
    }
