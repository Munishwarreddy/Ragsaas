import logging
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from pymongo import IndexModel, ASCENDING, DESCENDING, TEXT
from app.core.config import settings

logger = logging.getLogger(__name__)

# Global client instance (initialised in lifespan)
_client: AsyncIOMotorClient | None = None
_db: AsyncIOMotorDatabase | None = None


async def connect_db() -> None:
    """Open the MongoDB connection and ensure indexes."""
    global _client, _db
    logger.info("Connecting to MongoDB...")
    _client = AsyncIOMotorClient(
        settings.MONGO_URI,
        serverSelectionTimeoutMS=5_000,
        connectTimeoutMS=5_000,
        socketTimeoutMS=30_000,
        maxPoolSize=20,
    )
    _db = _client[settings.MONGO_DB_NAME]
    # Verify connection
    await _client.admin.command("ping")
    logger.info("MongoDB connected ✓")
    await _create_indexes()


async def close_db() -> None:
    """Close the MongoDB connection."""
    global _client
    if _client:
        _client.close()
        logger.info("MongoDB connection closed.")


def get_database() -> AsyncIOMotorDatabase:
    """Return the active database instance."""
    if _db is None:
        raise RuntimeError("Database not initialised. Call connect_db() first.")
    return _db


# Convenience collection accessors
def get_users_collection():
    return get_database()["users"]

def get_chatbots_collection():
    return get_database()["chatbots"]

def get_datasources_collection():
    return get_database()["datasources"]

def get_conversations_collection():
    return get_database()["conversations"]


async def _create_indexes() -> None:
    """Create all MongoDB indexes on startup."""
    db = get_database()

    # users: unique email
    await db["users"].create_indexes([
        IndexModel([("email", ASCENDING)], unique=True, name="email_unique"),
        IndexModel([("created_at", DESCENDING)], name="created_at_desc"),
    ])

    # chatbots: owner lookup + text search on name/description
    await db["chatbots"].create_indexes([
        IndexModel([("owner_id", ASCENDING)], name="owner_id_idx"),
        IndexModel([("owner_id", ASCENDING), ("created_at", DESCENDING)], name="owner_created"),
        IndexModel([("name", TEXT), ("description", TEXT)], name="text_search"),
    ])

    # datasources: per-bot listing
    await db["datasources"].create_indexes([
        IndexModel([("bot_id", ASCENDING)], name="bot_id_idx"),
        IndexModel([("bot_id", ASCENDING), ("created_at", DESCENDING)], name="bot_created"),
        IndexModel([("status", ASCENDING)], name="status_idx"),
    ])

    # conversations: per-bot + session lookup
    await db["conversations"].create_indexes([
        IndexModel([("bot_id", ASCENDING)], name="conv_bot_id_idx"),
        IndexModel([("session_id", ASCENDING)], name="session_id_idx"),
        IndexModel([("bot_id", ASCENDING), ("created_at", DESCENDING)], name="conv_bot_created"),
    ])

    logger.info("MongoDB indexes ensured ✓")
