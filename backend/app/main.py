import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .database import Base, engine
from . import models
from .migrate_record_identity import migrate
from .routes import auth, zones, records

logger = logging.getLogger("uvicorn.error")


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    # create_all does not add missing indexes to an existing table.
    try:
        migrate(engine)
    except ValueError as exc:
        raise RuntimeError(f"DNS record identity migration failed: {exc}") from exc
    logger.info("Verified DNS record identity index %s", models.record_identity_index.name)
    yield


app = FastAPI(
    title="Route53 Clone API",
    description="AWS Route53 Clone Backend",
    version="1.0.0",
    lifespan=lifespan
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(auth.router)
app.include_router(zones.router)
app.include_router(records.router)


@app.get("/")
def home():
    return {
        "message": "Route53 Clone API",
        "status": "running"
    }


@app.get("/health")
def health_check():
    return {"status": "healthy"}
