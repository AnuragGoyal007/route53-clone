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


class ZoneFile(BaseModel):
    model_config = ConfigDict(extra="forbid")
    content: str = Field(strict=True, min_length=1, max_length=262144)

    @field_validator("content")
    @classmethod
    def validate_file(cls, value):
        if len(value.encode("utf-8")) > 262144:
            raise ValueError("Zone file exceeds 256 KiB")
        if re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\ufffd]", value):
            raise ValueError("Use a UTF-8 text file without binary characters")
        return value


class ImportRow(BaseModel):
    line: int
    name: str
    type: str
    ttl: int
    values: list[str] = Field(default_factory=list)
    skipped: bool = False
    error: str | None = None


class ImportPreview(BaseModel):
    records: list[ImportRow] = Field(default_factory=list)
    errors: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    eligible: int = 0
    skipped: int = 0


class ImportResult(BaseModel):
    imported: int
    skipped: int
