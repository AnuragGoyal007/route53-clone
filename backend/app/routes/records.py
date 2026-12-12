import ipaddress
import re
from collections import defaultdict

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import String, cast, or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import DNSRecord, HostedZone, User
from ..zone_import import parse_zone
from ..schemas import (
    BulkRecordDelete, ZoneFile, ImportPreview, ImportResult,
    DNSRecordCreate,
    DNSRecordUpdate,
    DNSRecordResponse
)

from .auth import get_current_user
from .zones import get_owned_zone


router = APIRouter(tags=["DNS Records"])


# ==========================================
# Helper functions
# ==========================================

def validation_error(message):
    raise HTTPException(
        status_code=422,
        detail=message
    )


def is_valid_domain(value):

    value = value.removesuffix(".")

    if not value or len(value) > 253:
        return False

    return all(
        re.fullmatch(
            r"[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?",
            label
        )
        for label in value.split(".")
    )


def normalize_name(name, zone_name):

    name = name.strip().lower()

    # Empty name or @ represents the root domain
    if name in ("", "@"):
        return zone_name

    absolute = name.endswith(".")
    name = name.removesuffix(".")

    if name == zone_name or name.endswith("." + zone_name):
        full_name = name

    elif absolute:
        validation_error(
            "Record name must belong to the hosted zone"
        )

    else:
        full_name = f"{name}.{zone_name}"

    if len(full_name) > 253:
        validation_error("Record name is too long")

    labels = full_name.split(".")

    for index, label in enumerate(labels):

        # Allow wildcard records
        if label == "*" and index == 0:
            continue

        # Allow underscores for SRV and verification records
        if not re.fullmatch(
            r"[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?",
            label
        ):
            validation_error("Invalid DNS record name")

    return full_name


def is_protected(record, zone):

    return (
        record.name == zone.domain_name
        and record.type in ("NS", "SOA")
    )


def serialize_record(record, zone):

    return DNSRecordResponse(
        id=record.id,
        zone_id=record.zone_id,
        name=record.name,
        type=record.type,
        values=record.values,
        ttl=record.ttl,
        created_at=record.created_at,
        is_protected=is_protected(record, zone)
    )


def get_owned_record(record_id, user_id, db):

    record = (
        db.query(DNSRecord)
        .join(
            HostedZone,
            HostedZone.id == DNSRecord.zone_id
        )
        .filter(
            DNSRecord.id == record_id,
            HostedZone.user_id == user_id
        )
        .first()
    )

    if not record:
        raise HTTPException(
            status_code=404,
            detail="DNS record not found"
        )

    return record


# ==========================================
# DNS value validation
# ==========================================

def valid_uint16(value):

    return (
        value.isascii()
        and value.isdigit()
        and len(value) <= 5
        and 0 <= int(value) <= 65535
    )


def validate_values(record_type, values):

    cleaned_values = [value.strip() for value in values]

    if not cleaned_values or any(
        not value for value in cleaned_values
    ):
        validation_error(
            "At least one non-empty record value is required"
        )

    if record_type == "CNAME" and len(cleaned_values) != 1:
        validation_error(
            "CNAME records must contain exactly one value"
        )

    for value in cleaned_values:

        # A record: IPv4
        if record_type == "A":

            try:
                ipaddress.IPv4Address(value)

            except ValueError:
                validation_error(
                    f"Invalid IPv4 address: {value}"
                )

        # AAAA record: IPv6
        elif record_type == "AAAA":

            try:
                ipaddress.IPv6Address(value)

                if "%" in value:
                    raise ValueError()

            except ValueError:
                validation_error(
                    f"Invalid IPv6 address: {value}"
                )

        # Domain-based records
        elif record_type in ("CNAME", "NS", "PTR"):

            if not is_valid_domain(value):
                validation_error(
                    f"Invalid domain name: {value}"
                )

        # TXT record
        elif record_type == "TXT":

            if len(value) > 4000:
                validation_error(
                    "TXT record value is too long"
                )

        # MX record: priority and mail server
        elif record_type == "MX":

            parts = value.split()

            if (
                len(parts) != 2
                or not valid_uint16(parts[0])
                or not is_valid_domain(parts[1])
            ):
                validation_error(
                    "MX format: priority mail-server. "
                    "Example: 10 mail.example.com"
                )

        # SRV record: priority, weight, port, target
        elif record_type == "SRV":

            parts = value.split()

            if (
                len(parts) != 4
                or not all(
                    valid_uint16(part)
                    for part in parts[:3]
                )
                or not (
                    parts[3] == "."
                    or is_valid_domain(parts[3])
                )
            ):
                validation_error(
                    "SRV format: priority weight port target. "
                    "Example: 10 5 5060 sip.example.com"
                )

        # CAA record: flags, tag and value
        elif record_type == "CAA":

            match = re.fullmatch(
                r'([0-9]{1,3})\s+'
                r'(issuewild|issue|iodef)\s+'
                r'("[^"]*"|\S+)',
                value
            )

            if not match or int(match.group(1)) not in (0, 128):
                validation_error(
                    'CAA format: 0 issue "letsencrypt.org"'
                )

    # Remove duplicate values while preserving order
    return list(dict.fromkeys(cleaned_values))


# ==========================================
# Duplicate and conflict validation
# ==========================================

DUPLICATE_RECORD_MESSAGE = "A record with this name and type already exists"


def commit_record(db):
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        if str(error.orig) == (
            "UNIQUE constraint failed: dns_records.zone_id, "
            "dns_records.name, dns_records.type"
        ):
            raise HTTPException(status_code=409, detail=DUPLICATE_RECORD_MESSAGE) from error
        raise


def validate_conflicts(
    db,
    zone,
    name,
    record_type,
    exclude_id=None
):

    query = db.query(DNSRecord).filter(
        DNSRecord.zone_id == zone.id,
        DNSRecord.name == name
    )

    if exclude_id:
        query = query.filter(
            DNSRecord.id != exclude_id
        )

    validate_types(zone, name, record_type, [record.type for record in query.all()])


def validate_types(zone, name, record_type, existing_types):
    if record_type == "CNAME" and name == zone.domain_name:
        validation_error("CNAME records cannot be created at the zone apex")
    if record_type == "NS" and name.startswith("*."):
        validation_error("Wildcard NS records are not supported")

    for other in existing_types:
        if other == record_type:
            raise HTTPException(
                status_code=409,
                detail=DUPLICATE_RECORD_MESSAGE
            )

        if (
            record_type == "CNAME"
            or other == "CNAME"
        ):
            raise HTTPException(
                status_code=409,
                detail=(
                    "CNAME records cannot coexist "
                    "with other record types at the same name"
                )
            )


# ==========================================
# GET: List, search and filter DNS records
# ==========================================

@router.get(
    "/zones/{zone_id}/records",
    response_model=list[DNSRecordResponse]
)
def list_records(
    zone_id: str,
    search: str = "",
    record_type: str | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    zone = get_owned_zone(zone_id, user.id, db)

    query = db.query(DNSRecord).filter(
        DNSRecord.zone_id == zone.id
    )

    if search.strip():

        search = search.strip()

        query = query.filter(
            or_(
                DNSRecord.name.icontains(
                    search, autoescape=True
                ),
                DNSRecord.type.icontains(
                    search, autoescape=True
                ),
                cast(DNSRecord.values, String).icontains(
                    search, autoescape=True
                )
            )
        )

    if record_type:

        query = query.filter(
            DNSRecord.type == record_type.upper()
        )

    records = query.order_by(
        DNSRecord.name.asc(),
        DNSRecord.type.asc()
    ).all()

    return [
        serialize_record(record, zone)
        for record in records
    ]


# ==========================================
# POST: Create DNS record
# ==========================================

@router.post(
    "/zones/{zone_id}/records",
    response_model=DNSRecordResponse,
    status_code=201
)
def create_record(
    zone_id: str,
    data: DNSRecordCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    zone = get_owned_zone(zone_id, user.id, db)

    name = normalize_name(
        data.name,
        zone.domain_name
    )

    values = validate_values(
        data.type,
        data.values
    )

    validate_conflicts(
        db,
        zone,
        name,
        data.type
    )

    record = DNSRecord(
        zone_id=zone.id,
        name=name,
        type=data.type,
        values=values,
        ttl=data.ttl
    )

    db.add(record)
    commit_record(db)
    db.refresh(record)

    return serialize_record(record, zone)


# ==========================================
# GET: Retrieve individual DNS record
# ==========================================

@router.get(
    "/records/{record_id}",
    response_model=DNSRecordResponse
)
def get_record(
    record_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    record = get_owned_record(
        record_id,
        user.id,
        db
    )

    zone = get_owned_zone(
        record.zone_id,
        user.id,
        db
    )

    return serialize_record(record, zone)


# ==========================================
# PATCH: Update DNS record
# ==========================================

@router.patch(
    "/records/{record_id}",
    response_model=DNSRecordResponse
)
def update_record(
    record_id: str,
    data: DNSRecordUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    record = get_owned_record(
        record_id,
        user.id,
        db
    )

    zone = get_owned_zone(
        record.zone_id,
        user.id,
        db
    )

    if is_protected(record, zone):
        raise HTTPException(
            status_code=403,
            detail="Default NS and SOA records are protected"
        )

    updates = data.model_dump(exclude_unset=True)

    if not updates:
        validation_error("No fields provided for update")

    if any(value is None for value in updates.values()):
        validation_error("Update fields cannot be null")

    name = normalize_name(
        updates.get("name", record.name),
        zone.domain_name
    )

    record_type = updates.get("type", record.type)

    values = validate_values(
        record_type,
        updates.get("values", record.values)
    )

    ttl = updates.get("ttl", record.ttl)

    validate_conflicts(
        db,
        zone,
        name,
        record_type,
        exclude_id=record.id
    )

    record.name = name
    record.type = record_type
    record.values = values
    record.ttl = ttl

    commit_record(db)
    db.refresh(record)

    return serialize_record(record, zone)


# ==========================================
# DELETE: Delete DNS record
# ==========================================

@router.delete("/records/{record_id}")
def delete_record(

    record_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    record = get_owned_record(
        record_id,
        user.id,
        db
    )

    zone = get_owned_zone(
        record.zone_id,
        user.id,
        db
    )

    if is_protected(record, zone):
        raise HTTPException(
            status_code=403,
            detail="Default NS and SOA records are protected"
        )

    db.delete(record)
    db.commit()

    return {
        "message": "DNS record deleted successfully"
    }

@router.post("/zones/{zone_id}/records/bulk-delete")
def bulk_delete_records(
    zone_id: str,
    data: BulkRecordDelete,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    zone = get_owned_zone(
        zone_id,
        user.id,
        db
    )

    record_ids = list(dict.fromkeys(data.record_ids))

    records = db.query(DNSRecord).filter(
        DNSRecord.zone_id == zone.id,
        DNSRecord.id.in_(record_ids)
    ).all()

    if len(records) != len(record_ids):
        raise HTTPException(
            status_code=404,
            detail="One or more DNS records were not found"
        )

    for record in records:
        if is_protected(record, zone):
            raise HTTPException(
                status_code=403,
                detail="Selection contains protected records"
            )

    for record in records:
        db.delete(record)

    db.commit()

    return {
        "message": "DNS records deleted successfully",
        "deleted_count": len(records)
    }


def check_import(zone, content, db):
    preview = parse_zone(content, zone.domain_name)
    existing = defaultdict(set)
    incoming = defaultdict(set)
    for row in preview.records:
        incoming[row.name].add(row.type)
    if incoming:
        pairs = db.query(DNSRecord.name, DNSRecord.type).filter(
            DNSRecord.zone_id == zone.id, DNSRecord.name.in_(incoming.keys())
        )
        for name, kind in pairs:
            existing[name].add(kind)

    for row in preview.records:
        if is_protected(row, zone):
            row.skipped = True
            preview.skipped += 1
            if row.error:
                preview.warnings.append(f"Protected {row.type}: {row.error}")
                row.error = None
            continue
        if not row.error:
            try:
                row.name = normalize_name(row.name + ".", zone.domain_name)
                row.values = validate_values(row.type, row.values)
                validate_types(zone, row.name, row.type, existing[row.name])
                validate_types(zone, row.name, row.type, incoming[row.name] - {row.type})
            except HTTPException as exc:
                row.error = exc.detail
        if row.error:
            preview.errors.append(f"Line {row.line} ({row.name} {row.type}): {row.error}")
        else:
            preview.eligible += 1

    if preview.skipped:
        preview.warnings.append("Protected root NS and SOA sets are skipped and remain unchanged.")
    if not preview.eligible and not preview.errors:
        preview.errors.append("No eligible records to import")
    return preview


@router.post("/zones/{zone_id}/records/import/preview", response_model=ImportPreview)
def preview_import(zone_id: str, data: ZoneFile, db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    zone = get_owned_zone(zone_id, user.id, db)
    return check_import(zone, data.content, db)


@router.post("/zones/{zone_id}/records/import", response_model=ImportResult, status_code=201)
def import_records(zone_id: str, data: ZoneFile, db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    zone = get_owned_zone(zone_id, user.id, db)
    try:
        # Reserve SQLite's writer before checking the current database contents.
        connection = db.connection()
        if not connection.connection.driver_connection.in_transaction:
            connection.exec_driver_sql("BEGIN IMMEDIATE")
        preview = check_import(zone, data.content, db)
        if preview.errors:
            raise HTTPException(status_code=422, detail=preview.errors[0])
        db.add_all([
            DNSRecord(zone_id=zone.id, name=row.name, type=row.type,
                      values=row.values, ttl=row.ttl)
            for row in preview.records if not row.skipped
        ])
        commit_record(db)
    except Exception:
        db.rollback()
        raise
    return ImportResult(imported=preview.eligible, skipped=preview.skipped)
