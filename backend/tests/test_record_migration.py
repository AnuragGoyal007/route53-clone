import pytest
from sqlalchemy import create_engine, inspect
from sqlalchemy.exc import IntegrityError

from app.migrate_record_identity import migrate


@pytest.mark.parametrize("has_duplicates", [False, True])
def test_existing_record_migration(has_duplicates):
    engine = create_engine("sqlite://")
    rows = [("z1", "www.example.com", "A"), ("z2", "www.example.com", "A")]
    if has_duplicates:
        rows.append(rows[0])

    with engine.begin() as connection:
        connection.exec_driver_sql("CREATE TABLE dns_records (zone_id TEXT, name TEXT, type TEXT)")
        connection.exec_driver_sql("INSERT INTO dns_records VALUES (?, ?, ?)", rows)

    if has_duplicates:
        with pytest.raises(ValueError, match="Found 2 A records"):
            migrate(engine)
        assert not inspect(engine).get_indexes("dns_records")
    else:
        migrate(engine)
        migrate(engine)
        with pytest.raises(IntegrityError), engine.begin() as connection:
            connection.exec_driver_sql("INSERT INTO dns_records VALUES (?, ?, ?)", rows[0])

    with engine.connect() as connection:
        assert connection.exec_driver_sql("SELECT * FROM dns_records ORDER BY rowid").all() == rows
