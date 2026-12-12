"""Read individual master-file entries before merging, preserving TTL and owner errors."""
from typing import get_args

import dns.exception
import dns.name
import dns.rdata
import dns.tokenizer
import dns.ttl

from .schemas import ImportPreview, ImportRow, RecordType

MAX_SETS = 500
MAX_ENTRIES = 5000
SUPPORTED = set(get_args(RecordType)) | {"SOA"}


def parse_ttl(text):
    if len(text) > 64:
        raise ValueError("Invalid TTL")
    ttl = dns.ttl.from_text(text)
    if ttl > 2147483647:
        raise ValueError("TTL must be between 0 and 2147483647")
    return ttl


def entries(tokens, zone):
    origin = zone
    owner = None
    default = last = None
    while True:
        line = tokens.where()[1]
        first = tokens.get(want_leading=True)
        omitted = first.is_whitespace()
        if omitted:
            first = tokens.get()
        if first.is_eof():
            return
        if first.is_eol():
            continue
        if not first.is_identifier():
            raise ValueError("Expected a record owner or directive")
        word = first.value.upper()
        if word.startswith("$"):
            if word == "$ORIGIN":
                origin = tokens.get_name(origin, relativize=False)
                if not origin.is_subdomain(zone):
                    raise ValueError("$ORIGIN is outside the hosted zone")
            elif word == "$TTL":
                default = parse_ttl(tokens.get_identifier())
            else:
                raise ValueError(f"Unsupported directive {word[:32]}. Only $ORIGIN and $TTL are allowed")
            tokens.get_eol()
            continue

        if omitted:
            if owner is None:
                raise ValueError("An omitted owner requires a preceding record")
            tokens.unget(first)
        else:
            owner = tokens.as_name(first, origin, relativize=False)
        if not owner.is_subdomain(zone):
            raise ValueError("Record name is outside the hosted zone")

        word = tokens.get_identifier().upper()
        ttl = None
        if word[:1].isdigit():
            ttl = last = parse_ttl(word)
            word = tokens.get_identifier().upper()
        if word == "IN":
            word = tokens.get_identifier().upper()
            if ttl is None and word[:1].isdigit():
                ttl = last = parse_ttl(word)
                word = tokens.get_identifier().upper()
        if word not in SUPPORTED:
            raise ValueError(f"Unsupported record type or class: {word[:40]}")
        if word == "SOA" and owner != zone:
            raise ValueError("SOA is only permitted at the zone root")
        data = dns.rdata.from_text("IN", word, tokens, origin, relativize=False)
        if word == "SOA" and default is None:
            default = parse_ttl(str(data.minimum))
        if ttl is None:
            ttl = default if default is not None else last
        if ttl is None:
            raise ValueError("Missing TTL. Add $TTL or an explicit TTL")
        yield line, owner.to_text().lower().removesuffix("."), word, ttl, data


def parse_zone(content, domain):
    preview = ImportPreview()
    zone = dns.name.from_text(domain + ".")
    text = content.removeprefix("\ufeff").replace("\r\n", "\n").replace("\r", "\n")
    tokens = dns.tokenizer.Tokenizer(text)
    groups = {}
    seen = set()
    try:
        for index, (line, name, kind, ttl, data) in enumerate(entries(tokens, zone), 1):
            if index > MAX_ENTRIES:
                raise ValueError(f"Limit of {MAX_ENTRIES} entries exceeded")
            key = (name, kind)
            if key not in groups:
                if len(groups) >= MAX_SETS:
                    raise ValueError(f"Limit of {MAX_SETS} record sets exceeded")
                groups[key] = ImportRow(line=line, name=name, type=kind, ttl=ttl)
            row = groups[key]
            if ttl != row.ttl:
                row.error = f"Line {line}: conflicting TTLs ({row.ttl} and {ttl})"
            elif (key, data) in seen:
                row.error = f"Line {line}: duplicate value"
            elif len(row.values) >= 100:
                row.error = "A record set can contain at most 100 values"
            else:
                seen.add((key, data))
                row.values.append(data.to_text())
    except (dns.exception.DNSException, ValueError, OverflowError, IndexError) as exc:
        message = str(exc)[:200] or "Invalid DNS syntax or value"
        preview.errors.append(f"Near line {tokens.where()[1]}: {message}")
    preview.records = list(groups.values())
    if not groups and not preview.errors:
        preview.errors.append("No DNS records found")
    return preview
