import type { DNSRecordCreate, DNSRecordUpdate } from "./api";

export function editableRecordName(name: string, zone: string): string {
    if (name === zone) return "";

    const suffix = `.${zone}`;
    return name.endsWith(suffix) ? name.slice(0, -suffix.length) : name;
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
