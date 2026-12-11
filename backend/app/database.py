from pathlib import Path
import os

from sqlalchemy import create_engine, event
from sqlalchemy.engine import URL
from sqlalchemy.orm import sessionmaker, declarative_base

BASE_DIR = Path(__file__).resolve().parent.parent

DB_PATH = Path(
    os.getenv("ROUTE53_DB_PATH", str(BASE_DIR / "route53.db"))
)

DB_PATH.parent.mkdir(parents=True, exist_ok=True)

DATABASE_URL = URL.create(
    "sqlite",
    database=str(DB_PATH)
)

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False}
)


@event.listens_for(engine, "connect")
def enable_foreign_keys(dbapi_connection, connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)

Base = declarative_base()


def get_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()