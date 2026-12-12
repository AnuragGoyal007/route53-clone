import uuid
from datetime import datetime, timezone

from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    ForeignKey,
    Index,
    DateTime,
    JSON
)

from .database import Base


def generate_id():
    return uuid.uuid4().hex.upper()


def utc_now():
    return datetime.now(timezone.utc)


# Users table
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True)
    username = Column(String, unique=True, nullable=False)
    display_name = Column(String, nullable=False)


# Login sessions table
class LoginSession(Base):
    __tablename__ = "sessions"

    id = Column(String, primary_key=True)

    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False
    )

    expires_at = Column(Integer, nullable=False)


# Hosted zones table
class HostedZone(Base):
    __tablename__ = "hosted_zones"

    id = Column(
        String,
        primary_key=True,
        default=lambda: "Z" + generate_id()
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    domain_name = Column(String, nullable=False, index=True)

    zone_type = Column(
        String,
        nullable=False,
        default="Public"
    )

    description = Column(Text, default="", nullable=False)

    created_at = Column(DateTime, default=utc_now)


# DNS records table
class DNSRecord(Base):
    __tablename__ = "dns_records"

    id = Column(
        String,
        primary_key=True,
        default=generate_id
    )

    zone_id = Column(
        String,
        ForeignKey("hosted_zones.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    name = Column(String, nullable=False)
    type = Column(String, nullable=False)
    values = Column(JSON, nullable=False)
    ttl = Column(Integer, default=300, nullable=False)

    created_at = Column(DateTime, default=utc_now)


record_identity_index = Index(
    "uq_dns_records_zone_name_type", DNSRecord.zone_id, DNSRecord.name,
    DNSRecord.type, unique=True
)
