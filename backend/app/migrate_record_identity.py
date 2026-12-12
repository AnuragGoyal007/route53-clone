"""Install the record identity index on an existing SQLite database."""

from sqlalchemy import inspect

from .database import DB_PATH, engine
from .models import record_identity_index


def migrate(db_engine):
    with db_engine.begin() as connection:
        # Keep writers out between the duplicate check and index creation.
        connection.exec_driver_sql("BEGIN IMMEDIATE")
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

        for index in inspect(connection).get_indexes("dns_records"):
            if index["name"] == record_identity_index.name:
                if (
                    not index["unique"]
                    or index["column_names"] != ["zone_id", "name", "type"]
                    or index.get("dialect_options", {}).get("sqlite_where") is not None
                ):
                    raise ValueError(f"Unexpected index definition for {index['name']}.")
                return
        record_identity_index.create(connection)


if __name__ == "__main__":
    if not DB_PATH.is_file():
        raise SystemExit(f"No existing database at {DB_PATH}")
    try:
        migrate(engine)
    except ValueError as error:
        raise SystemExit(str(error)) from error
    print(f"DNS record uniqueness index verified at {DB_PATH}")
