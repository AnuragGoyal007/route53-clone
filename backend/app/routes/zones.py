from fastapi import (
    APIRouter,
    Depends,
    HTTPException
)

from sqlalchemy import and_, not_
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import HostedZone, DNSRecord, User

from ..schemas import (
    HostedZoneCreate,
    HostedZoneUpdate,
    HostedZoneResponse
)

from .auth import get_current_user


router = APIRouter(
    prefix="/zones",
    tags=["Hosted Zones"]
)


# Helper: Find a hosted zone owned by the current user
def get_owned_zone(zone_id, user_id, db):

    zone = db.query(HostedZone).filter(
        HostedZone.id == zone_id,
        HostedZone.user_id == user_id
    ).first()

    if not zone:
        raise HTTPException(
            status_code=404,
            detail="Hosted zone not found"
        )

    return zone


# Helper: Prepare the response
def serialize_zone(zone, db):

    record_count = db.query(DNSRecord).filter(
        DNSRecord.zone_id == zone.id
    ).count()

    return HostedZoneResponse(
        id=zone.id,
        domain_name=zone.domain_name,
        zone_type=zone.zone_type,
        description=zone.description,
        created_at=zone.created_at,
        record_count=record_count
    )


# GET: List and search hosted zones
@router.get("", response_model=list[HostedZoneResponse])
def list_zones(
    search: str = "",
    zone_type: str | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    query = db.query(HostedZone).filter(
        HostedZone.user_id == user.id
    )

    if search:
        query = query.filter(
            HostedZone.domain_name.contains(
                search.strip().lower(),
                autoescape=True
            )
        )

    if zone_type:
        query = query.filter(
            HostedZone.zone_type == zone_type
        )

    zones = query.order_by(
        HostedZone.domain_name.asc()
    ).all()

    return [
        serialize_zone(zone, db)
        for zone in zones
    ]


# POST: Create a hosted zone
@router.post(
    "",
    response_model=HostedZoneResponse,
    status_code=201
)
def create_zone(
    data: HostedZoneCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    zone = HostedZone(
        user_id=user.id,
        domain_name=data.domain_name,
        zone_type=data.zone_type,
        description=data.description
    )

    db.add(zone)
    db.flush()

    # Automatically create a mock NS record
    ns_record = DNSRecord(
        zone_id=zone.id,
        name=zone.domain_name,
        type="NS",
        values=[
            "ns1.route53.example.",
            "ns2.route53.example.",
            "ns3.route53.example.",
            "ns4.route53.example."
        ],
        ttl=172800
    )

    # Automatically create a mock SOA record
    soa_record = DNSRecord(
        zone_id=zone.id,
        name=zone.domain_name,
        type="SOA",
        values=[
            "ns1.route53.example. "
            "hostmaster.route53.example. "
            "1 7200 900 1209600 86400"
        ],
        ttl=900
    )

    db.add_all([ns_record, soa_record])

    db.commit()
    db.refresh(zone)

    return serialize_zone(zone, db)


# GET: Retrieve a specific hosted zone
@router.get(
    "/{zone_id}",
    response_model=HostedZoneResponse
)
def get_zone(
    zone_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    zone = get_owned_zone(zone_id, user.id, db)

    return serialize_zone(zone, db)


# PATCH: Edit a hosted zone
@router.patch(
    "/{zone_id}",
    response_model=HostedZoneResponse
)
def update_zone(
    zone_id: str,
    data: HostedZoneUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    zone = get_owned_zone(zone_id, user.id, db)

    zone.description = data.description

    db.commit()
    db.refresh(zone)

    return serialize_zone(zone, db)


# DELETE: Remove a hosted zone
@router.delete("/{zone_id}")
def delete_zone(
    zone_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    zone = get_owned_zone(zone_id, user.id, db)

    custom_records = db.query(DNSRecord).filter(
        DNSRecord.zone_id == zone.id,
        not_(
            and_(
                DNSRecord.name == zone.domain_name,
                DNSRecord.type.in_(["NS", "SOA"])
            )
        )
    ).count()

    if custom_records > 0:
        raise HTTPException(
            status_code=409,
            detail=(
                "Delete all custom DNS records "
                "before deleting the hosted zone"
            )
        )

    db.delete(zone)
    db.commit()

    return {
        "message": "Hosted zone deleted successfully"
    }