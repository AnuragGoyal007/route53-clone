import type { RecordDraft } from "./recordForm";
import type { DNSRecord, DNSRecordCreate, DNSRecordUpdate } from "./api";

export function editableRecordName(name: string, zone: string): string {
    if (name === zone) return "";

    const suffix = `.${zone}`;
    return name.endsWith(suffix) ? name.slice(0, -suffix.length) : name;
}

export function canEditRecord(record: DNSRecord | undefined): record is DNSRecord & { type: RecordDraft["type"] } {
    return !!record && !record.is_protected && record.type !== "SOA";
}

export function draftForRecord(record: DNSRecord, zone: string): RecordDraft | null {
    if (!canEditRecord(record)) return null;
    return {
        name: editableRecordName(record.name, zone),
        type: record.type,
        values: record.values.join("\n"),
        ttl: String(record.ttl),
    };
}

export function hasDraftChanges(initial: RecordDraft, draft: RecordDraft) {
    return initial.name !== draft.name || initial.type !== draft.type ||
        initial.values !== draft.values || initial.ttl !== draft.ttl;
}

export function recordUpdateFromForm(
    form: DNSRecordCreate,
    storedName: string,
    zone: string
): DNSRecordUpdate {
    const { name, ...fields } = form;
    // A relative display name can itself look like a fully qualified name.
    if (name.toLowerCase() === editableRecordName(storedName, zone)) return fields;
    return form;
}
