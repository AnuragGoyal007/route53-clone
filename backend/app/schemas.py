from pydantic import BaseModel, ConfigDict


class LoginRequest(BaseModel):
    username: str
    password: str


class UserResponse(BaseModel):
    id: int
    username: str
    display_name: str

    model_config = ConfigDict(from_attributes=True)

import re
from datetime import datetime
from typing import Literal
from pydantic import Field, field_validator


class HostedZoneCreate(BaseModel):
    domain_name: str
    zone_type: Literal["Public", "Private"] = "Public"
    description: str = Field(default="", max_length=256)

    @field_validator("domain_name")
    @classmethod
    def validate_domain(cls, value):
        value = value.strip().lower().removesuffix(".")

        if not value or len(value) > 253:
            raise ValueError("Invalid domain name")

        for label in value.split("."):
            if not re.fullmatch(
                r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?",
                label
            ):
                raise ValueError("Invalid domain name")

        return value


class HostedZoneUpdate(BaseModel):
    description: str = Field(max_length=256)


class HostedZoneResponse(BaseModel):
    id: str
    domain_name: str
    zone_type: str
    description: str
    created_at: datetime
    record_count: int

    model_config = ConfigDict(from_attributes=True)

RecordType = Literal[
    "A", "AAAA", "CNAME", "TXT", "MX",
    "NS", "PTR", "SRV", "CAA"
]


class DNSRecordCreate(BaseModel):
    name: str = Field(default="", max_length=253)
    type: RecordType
    values: list[str] = Field(min_length=1, max_length=100)
    ttl: int = Field(default=300, ge=0, le=2147483647)


class DNSRecordUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=253)
    type: RecordType | None = None
    values: list[str] | None = Field(
        default=None, min_length=1, max_length=100
    )
    ttl: int | None = Field(
        default=None, ge=0, le=2147483647
    )


class DNSRecordResponse(BaseModel):
    id: str
    zone_id: str
    name: str
    type: str
    values: list[str]
    ttl: int
    created_at: datetime
    is_protected: bool = False

    model_config = ConfigDict(from_attributes=True)

class BulkRecordDelete(BaseModel):
    record_ids: list[str] = Field(
        min_length=1,
        max_length=100
    )