from pathlib import Path

import pytest
from sqlalchemy import event

from test_api import client, create_record, create_zone, login

SAMPLE = (Path(__file__).parents[2] / "frontend/public/example.zone").read_text(encoding="utf-8")


@pytest.fixture
def records(client):
    login(client)
    return "/zones/" + create_zone(client)["id"] + "/records"


def send(client, records, content, preview=True):
    return client.post(records + ("/import/preview" if preview else "/import"),
                       json={"content": content})


def test_example(client, records):
    before = client.get(records).json()
    result = send(client, records, SAMPLE).json()
    assert result["errors"] == [] and result["eligible"] == 9
    assert client.get(records).json() == before
    rows = {row["type"]: row for row in result["records"]}
    assert set(rows) == {"A", "AAAA", "MX", "CNAME", "TXT", "NS", "SRV", "CAA", "PTR"}
    assert rows["A"]["values"] == ["192.0.2.10", "192.0.2.20"]
    assert rows["TXT"]["values"] == ['"v=spf1 -all"']
    assert rows["CAA"]["values"] == ['0 issue "letsencrypt.org"']
    assert rows["SRV"]["values"] == ["10 5 5060 sip.example.com."]
    assert rows["MX"]["values"] == ["10 mail.example.com."]
    assert send(client, records, SAMPLE, False).json() == {"imported": 9, "skipped": 0}
    assert len(client.get(records).json()) == 11
    assert send(client, records, SAMPLE, False).status_code == 422


def test_master_syntax_and_protected(client, records):
    content = '''$TTL 1h30m
@ IN SOA ns hostmaster ( 1 2h 3m 4d 5m )
@ NS ns
$ORIGIN dev
Web IN 10m A 192.0.2.1 ; a comment
    600 IN A 192.0.2.2
web.dev.EXAMPLE.com. 600 A 192.0.2.3
@ TXT ("a; b" ; comment
       "two")
alias CNAME Web
'''
    original = client.get(records).json()
    result = send(client, records, content).json()
    assert result["warnings"] and not result["errors"]
    rows = {row["type"]: row for row in result["records"]}
    assert rows["A"]["name"] == "web.dev.example.com"
    assert rows["A"]["ttl"] == 600 and len(rows["A"]["values"]) == 3
    assert rows["TXT"]["values"] == ['"a; b" "two"']
    assert rows["TXT"]["ttl"] == 5400
    assert rows["CNAME"]["values"] == ["Web.dev.example.com."]
    assert rows["SOA"]["skipped"] and rows["NS"]["skipped"]
    assert send(client, records, content, False).json() == {"imported": 3, "skipped": 2}
    assert [r for r in client.get(records).json() if r["is_protected"]] == original


@pytest.mark.parametrize("bad", [
    '$INCLUDE "local.zone"', "  $generate 1-999999 x A 192.0.2.1", "$ORIGIN outside.test.",
    "x 2147483648 A 192.0.2.1", "x IN A 999.0.2.1", "x AAAA nope", 'x TXT "unfinished',
    "x TXT (missing", "x SOA ns admin 1 2 3 4 5", "x DNSKEY invalid", "bad-.example.com. A 192.0.2.1",
    "other.net. A 192.0.2.1", "x 10 A 192.0.2.1\nX 11 A 192.0.2.2",
    "x A 192.0.2.1\nX A 192.0.2.1", "x CNAME y\nx TXT data", "x TXT data\nx CNAME z",
    "x CNAME y\nx CNAME z", "@ CNAME other", "*.dev NS ns", "x CAA 2 issue bad",
    "x SRV 0 0 99999 target", "x MX 65536 server",
])
def test_errors_block_entire_import(client, records, bad):
    content = "$TTL 60\nok A 192.0.2.1\n" + bad
    assert send(client, records, content).json()["errors"]
    assert send(client, records, content, False).status_code == 422
    assert len(client.get(records).json()) == 2


def test_recheck_conflicts(client, records):
    content = "first 0 A 192.0.2.1\nnew 300 TXT value"
    assert send(client, records, content).json()["eligible"] == 2
    assert create_record(client, records.split("/")[2], "new", "CNAME", ["target.test."]).status_code == 201
    assert send(client, records, content, False).status_code == 422
    assert len(client.get(records).json()) == 3


def test_rollback_after_insert(client, records):
    def fail_after_insert(mapper, connection, target):
        raise RuntimeError("simulated failure")

    from app.models import DNSRecord
    event.listen(DNSRecord, "after_insert", fail_after_insert)
    try:
        with pytest.raises(RuntimeError, match="simulated failure"):
            send(client, records, SAMPLE, False)
    finally:
        event.remove(DNSRecord, "after_insert", fail_after_insert)
    assert len(client.get(records).json()) == 2


def test_limits(client, records):
    for content in ["é" * 131073, "x" * 262145, "abc\x00", ""]:
        assert send(client, records, content).status_code == 422
    for content in ["; empty", "\n".join(f"x{i} 300 TXT value" for i in range(501)),
                    "\n".join(f"x 300 TXT value{i}" for i in range(101))]:
        assert send(client, records, content).json()["errors"]
        assert send(client, records, content, False).status_code == 422


def test_access(client, records):
    for preview in (True, False):
        assert send(client, "/zones/not-owned/records", SAMPLE, preview).status_code == 404
    client.post("/auth/logout")
    for preview in (True, False):
        assert send(client, records, SAMPLE, preview).status_code == 401
