import logging

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect, select
from sqlalchemy.engine import URL
from sqlalchemy.exc import IntegrityError

from app import main
from app.database import Base
from app.models import DNSRecord, HostedZone, User, record_identity_index


@pytest.fixture
def database(tmp_path, monkeypatch):
    engine = create_engine(URL.create("sqlite", database=str(tmp_path / "startup.db")))
    monkeypatch.setattr(main, "engine", engine)
    try:
        yield engine
    finally:
        engine.dispose()


@pytest.fixture
def legacy(database):
    Base.metadata.create_all(database)
    with database.begin() as conn:
        # Only the disposable fixture is missing the modern identity index.
        record_identity_index.drop(conn)
        conn.execute(User.__table__.insert(), dict(id=1, username="demo", display_name="Demo"))
        conn.execute(HostedZone.__table__.insert(), [
            dict(id="Z1", user_id=1, domain_name="example.com", description="Existing zone"),
            dict(id="Z2", user_id=1, domain_name="example.com", description="Second zone"),
        ])
        conn.execute(DNSRecord.__table__.insert(), [
            dict(id="R1", zone_id="Z1", name="example.com", type="NS", ttl=172800,
                 values=["ns.example.com."]),
            dict(id="R2", zone_id="Z1", name="www.example.com", type="A", ttl=0,
                 values=["192.0.2.1", "192.0.2.2"]),
            dict(id="R3", zone_id="Z2", name="www.example.com", type="A", ttl=300,
                 values=["192.0.2.3"]),
        ])
    return database


def snapshot(engine):
    with engine.connect() as conn:
        return {
            table.name: conn.execute(select(table).order_by(table.c.id)).all()
            for table in Base.metadata.sorted_tables
        }


def start(engine):
    with TestClient(main.app) as client:
        assert client.get("/health").json() == {"status": "healthy"}
        indexes = inspect(engine).get_indexes("dns_records")
        identity = [i for i in indexes if i["name"] == record_identity_index.name]
        assert len(identity) == 1
        assert identity[0]["unique"]
        assert identity[0]["column_names"] == ["zone_id", "name", "type"]


def test_fresh_startup(database, caplog):
    assert not inspect(database).get_table_names()
    with caplog.at_level(logging.INFO, logger="uvicorn.error"):
        start(database)
    assert set(inspect(database).get_table_names()) == set(Base.metadata.tables)
    assert "Verified DNS record identity index uq_dns_records_zone_name_type" in caplog.text


def test_legacy_startup_preserves_data_and_enforces_uniqueness(legacy):
    before = snapshot(legacy)
    start(legacy)
    assert snapshot(legacy) == before
    with pytest.raises(IntegrityError), legacy.begin() as conn:
        conn.execute(DNSRecord.__table__.insert(), dict(
            zone_id="Z1", name="www.example.com", type="A", values=["192.0.2.4"]
        ))


def test_restart_does_not_recreate_index(legacy):
    start(legacy)
    before = snapshot(legacy)
    with legacy.connect() as conn:
        version = conn.exec_driver_sql("PRAGMA schema_version").scalar_one()
    legacy.dispose()
    start(legacy)
    with legacy.connect() as conn:
        assert conn.exec_driver_sql("PRAGMA schema_version").scalar_one() == version
    assert snapshot(legacy) == before


def test_duplicate_startup_fails_without_changing_records(legacy):
    with legacy.begin() as conn:
        conn.execute(DNSRecord.__table__.insert(), dict(
            zone_id="Z1", name="www.example.com", type="A", values=["192.0.2.4"]
        ))
    before = snapshot(legacy)
    with pytest.raises(RuntimeError, match=r"Found 2 A records named www\.example\.com in zone Z1"):
        with TestClient(main.app):
            pytest.fail("Startup accepted duplicate records")
    assert snapshot(legacy) == before
    assert record_identity_index.name not in {
        index["name"] for index in inspect(legacy).get_indexes("dns_records")
    }


@pytest.mark.parametrize("unique, definition", [
    ("", "(zone_id, name, type)"),
    ("UNIQUE", "(name, zone_id, type)"),
    ("UNIQUE", "(zone_id, name, type) WHERE ttl > 0"),
    ("UNIQUE", "(zone_id, lower(name), type)"),
    ("UNIQUE", "(zone_id, name COLLATE NOCASE, type)"),
])
def test_incompatible_index_is_never_replaced(legacy, unique, definition):
    with legacy.begin() as conn:
        conn.exec_driver_sql(
            f"CREATE {unique} INDEX {record_identity_index.name} ON dns_records {definition}"
        )
        version = conn.exec_driver_sql("PRAGMA schema_version").scalar_one()
    before = snapshot(legacy)
    with pytest.raises(RuntimeError, match="Unexpected index definition"):
        with TestClient(main.app):
            pytest.fail("Startup accepted an incompatible index")
    with legacy.connect() as conn:
        assert conn.exec_driver_sql("PRAGMA schema_version").scalar_one() == version
    assert snapshot(legacy) == before
