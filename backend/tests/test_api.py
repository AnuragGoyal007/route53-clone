from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

import pytest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.engine import URL
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.database import Base, get_db


@pytest.fixture
def client(request, tmp_path):

    if getattr(request, "param", None) == "file":
        engine = create_engine(URL.create("sqlite", database=str(tmp_path / "test.db")))
    else:
        engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool
        )

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection, record):
        cursor = connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    TestingSession = sessionmaker(
        bind=engine,
        autoflush=False,
        autocommit=False
    )

    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    test_client = TestClient(
        app,
        base_url="https://testserver"
    )

    try:
        yield test_client
    finally:
        test_client.close()
        app.dependency_overrides.pop(get_db, None)
        engine.dispose()


def login(client):
    response = client.post(
        "/auth/login",
        json={
            "username": "demo",
            "password": "demo123"
        }
    )

    assert response.status_code == 200


def create_zone(client):
    response = client.post(
        "/zones",
        json={
            "domain_name": "example.com",
            "zone_type": "Public",
            "description": "Automated test zone"
        }
    )

    assert response.status_code == 201

    return response.json()


def create_record(client, zone_id, name, record_type, values):
    return client.post(
        f"/zones/{zone_id}/records",
        json={
            "name": name,
            "type": record_type,
            "values": values,
            "ttl": 300
        }
    )


# Database conflict tests


@pytest.mark.parametrize("client", ["file"], indirect=True)
def test_concurrent_record_creation(client, monkeypatch):
    from app.routes import records

    login(client)
    zone_id = create_zone(client)["id"]
    both_checked = Barrier(2, timeout=10)
    validate_conflicts = records.validate_conflicts

    def synchronized_validation(*args, **kwargs):
        validate_conflicts(*args, **kwargs)
        both_checked.wait()

    with monkeypatch.context() as patch:
        patch.setattr(records, "validate_conflicts", synchronized_validation)
        with ThreadPoolExecutor(max_workers=2) as pool:
            requests = [
                pool.submit(create_record, client, zone_id, "www", "A", [address])
                for address in ["192.0.2.1", "192.0.2.2"]
            ]
            responses = [request.result() for request in requests]

    assert sorted(response.status_code for response in responses) == [201, 409]
    stored = client.get(f"/zones/{zone_id}/records").json()
    assert sum(row["name"] == "www.example.com" for row in stored) == 1
    assert create_record(client, zone_id, "www", "AAAA", ["::1"]).status_code == 201


def test_database_conflict_on_record_rename(client, monkeypatch):
    from app.routes import records

    login(client)
    zone_id = create_zone(client)["id"]
    assert create_record(client, zone_id, "www", "A", ["192.0.2.1"]).status_code == 201
    other = create_record(client, zone_id, "other", "A", ["192.0.2.2"]).json()
    # Simulate a conflict appearing after the application's precheck.
    monkeypatch.setattr(records, "validate_conflicts", lambda *args, **kwargs: None)
    endpoint = f"/records/{other['id']}"
    assert client.patch(endpoint, json={"name": "www"}).status_code == 409
    assert client.get(endpoint).json()["name"] == "other.example.com"

# Authentication tests

def test_authentication(client):

    assert client.get("/auth/me").status_code == 401

    response = client.post(
        "/auth/login",
        json={
            "username": "demo",
            "password": "wrongpassword"
        }
    )

    assert response.status_code == 401

    login(client)

    assert client.get("/auth/me").status_code == 200

    assert client.post("/auth/logout").status_code == 200

    assert client.get("/auth/me").status_code == 401


# Hosted Zone CRUD tests

def test_hosted_zone_crud(client):

    login(client)

    zone = create_zone(client)
    zone_id = zone["id"]

    assert zone["record_count"] == 2

    response = client.get("/zones")

    assert response.status_code == 200
    assert len(response.json()) == 1

    response = client.get(f"/zones/{zone_id}")

    assert response.status_code == 200

    response = client.patch(
        f"/zones/{zone_id}",
        json={"description": "Updated description"}
    )

    assert response.status_code == 200

    assert (
        response.json()["description"]
        == "Updated description"
    )

    response = client.get("/zones?search=example")

    assert len(response.json()) == 1

    response = client.delete(f"/zones/{zone_id}")

    assert response.status_code == 200

    assert client.get(
        f"/zones/{zone_id}"
    ).status_code == 404


# Test all nine required DNS record types

@pytest.mark.parametrize(
    "record_type,name,values",
    [
        ("A", "www", ["192.0.2.10"]),
        ("AAAA", "ipv6", ["2001:db8::1"]),
        ("CNAME", "blog", ["example.com"]),
        ("TXT", "", ["v=spf1 -all"]),
        ("MX", "", ["10 mail.example.com"]),
        ("NS", "dev", ["ns1.example.com"]),
        ("PTR", "reverse", ["host.example.com"]),
        ("SRV", "_sip._tcp", ["10 5 5060 sip.example.com"]),
        ("CAA", "", ['0 issue "letsencrypt.org"'])
    ]
)
def test_dns_record_types(
    client,
    record_type,
    name,
    values
):

    login(client)

    zone = create_zone(client)
    zone_id = zone["id"]

    response = create_record(
        client,
        zone_id,
        name,
        record_type,
        values
    )

    assert response.status_code == 201

    record = response.json()
    record_id = record["id"]

    assert record["type"] == record_type

    response = client.get(f"/records/{record_id}")

    assert response.status_code == 200

    response = client.patch(
        f"/records/{record_id}",
        json={"ttl": 600}
    )

    assert response.status_code == 200
    assert response.json()["ttl"] == 600

    response = client.get(
        f"/zones/{zone_id}/records",
        params={"record_type": record_type}
    )

    assert response.status_code == 200
    assert any(
        item["id"] == record_id
        for item in response.json()
    )

    response = client.delete(f"/records/{record_id}")

    assert response.status_code == 200

    assert client.get(
        f"/records/{record_id}"
    ).status_code == 404


# Validation and authorization tests

def test_validation(client):

    assert client.get("/zones").status_code == 401

    login(client)

    zone = create_zone(client)
    zone_id = zone["id"]

    response = create_record(
        client,
        zone_id,
        "invalid",
        "A",
        ["999.999.999.999"]
    )

    assert response.status_code == 422

    response = create_record(
        client,
        zone_id,
        "www",
        "A",
        ["192.0.2.10"]
    )

    assert response.status_code == 201

    response = create_record(
        client,
        zone_id,
        "www",
        "A",
        ["192.0.2.20"]
    )

    assert response.status_code == 409

    assert client.delete(
        f"/zones/{zone_id}"
    ).status_code == 409


# Transactional bulk deletion tests

def test_bulk_deletion(client):

    login(client)

    zone = create_zone(client)
    zone_id = zone["id"]

    first = create_record(
        client,
        zone_id,
        "test1",
        "A",
        ["192.0.2.10"]
    ).json()

    second = create_record(
        client,
        zone_id,
        "test2",
        "A",
        ["192.0.2.20"]
    ).json()

    records = client.get(
        f"/zones/{zone_id}/records"
    ).json()

    protected = next(
        record for record in records
        if record["is_protected"]
    )

    endpoint = (
        f"/zones/{zone_id}/records/bulk-delete"
    )

    response = client.post(
        endpoint,
        json={
            "record_ids": [
                first["id"],
                protected["id"]
            ]
        }
    )

    assert response.status_code == 403

    # Verify no partial deletion occurred

    assert client.get(
        f"/records/{first['id']}"
    ).status_code == 200

    response = client.post(
        endpoint,
        json={
            "record_ids": [
                first["id"],
                second["id"]
            ]
        }
    )

    assert response.status_code == 200

    assert response.json()["deleted_count"] == 2

    remaining = client.get(
        f"/zones/{zone_id}/records"
    ).json()

    assert len(remaining) == 2

    assert all(
        record["is_protected"]
        for record in remaining
    )
