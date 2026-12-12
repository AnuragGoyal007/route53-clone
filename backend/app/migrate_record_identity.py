"""Install the record identity index on an existing SQLite database."""

from .database import DB_PATH, engine
from .models import record_identity_index


def _index_verified(connection):
    # SQLite's metadata also exposes expression keys and per-column collations.
    name = record_identity_index.name
    definition = connection.exec_driver_sql(
        'SELECT "unique", partial FROM pragma_index_list(\'dns_records\') '
        'WHERE name = ? COLLATE NOCASE', (name,)
    ).first()
    if definition is None:
        return False

    keys = connection.exec_driver_sql(
        'SELECT name, coll FROM pragma_index_xinfo(?) WHERE "key" = 1 ORDER BY seqno',
        (name,)
    ).all()
    expected = [(column.name, "BINARY") for column in record_identity_index.columns]
    if not definition.unique or definition.partial or keys != expected:
        raise ValueError(
            f"Unexpected index definition for {name}. Expected a non-partial unique "
            "index on dns_records(zone_id, name, type) with BINARY collation. "
            "Review the existing index before retrying."
        )
    return True


def migrate(db_engine):
    with db_engine.begin() as connection:
        # Keep writers out between the duplicate check and index creation.
        connection.exec_driver_sql("BEGIN IMMEDIATE")
        if _index_verified(connection):
            return

        duplicate = connection.exec_driver_sql(
            "SELECT zone_id, name, type, COUNT(*) FROM dns_records "
            "GROUP BY zone_id, name, type HAVING COUNT(*) > 1 LIMIT 1"
        ).first()
        if duplicate:
            zone, name, kind, count = duplicate
            raise ValueError(
                f"Found {count} {kind} records named {name} in zone {zone}. "
                "Review the duplicates before retrying the migration."
            )

        record_identity_index.create(connection)
        if not _index_verified(connection):
            raise ValueError(f"Could not verify {record_identity_index.name} after creation.")


if __name__ == "__main__":
    if not DB_PATH.is_file():
        raise SystemExit(f"No existing database at {DB_PATH}")
    try:
        migrate(engine)
    except ValueError as error:
        raise SystemExit(str(error)) from error
    print(f"DNS record uniqueness index verified at {DB_PATH}")
