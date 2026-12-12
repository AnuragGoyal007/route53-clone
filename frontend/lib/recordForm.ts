import type { DNSRecordCreate, RecordType } from "./api";

export const recordTypes = [
    { label: "A – IPv4 address", value: "A" },
    { label: "AAAA – IPv6 address", value: "AAAA" },
    { label: "CNAME – Canonical name", value: "CNAME" },
    { label: "TXT – Text record", value: "TXT" },
    { label: "MX – Mail exchange", value: "MX" },
    { label: "NS – Name server", value: "NS" },
    { label: "PTR – Pointer", value: "PTR" },
    { label: "SRV – Service locator", value: "SRV" },
    { label: "CAA – Certificate authority", value: "CAA" },
];

export const valueExamples: Record<RecordType, string> = {
    A: "192.0.2.10",
    AAAA: "2001:db8::1",
    CNAME: "example.com.",
    TXT: "v=spf1 -all",
    MX: "10 mail.example.com.",
    NS: "ns1.example.com.",
    PTR: "host.example.com.",
    SRV: "10 5 5060 sip.example.com.",
    CAA: '0 issue "letsencrypt.org"',
};

export const descriptions: Record<RecordType, string> = {
    A: "Enter an IPv4 address.",
    AAAA: "Enter an IPv6 address.",
    CNAME: "Enter one target domain name for this subdomain.",
    TXT: "Enter text for verification or email policies.",
    MX: "Enter a priority followed by the mail server name.",
    NS: "Enter a name server for a delegated subdomain.",
    PTR: "Enter the target hostname for a reverse lookup.",
    SRV: "Enter priority, weight, port and target in that order.",
    CAA: "Enter flags, a tag and the certificate authority value.",
};

export const ttlPresets = [
    { label: "1 minute", seconds: 60 },
    { label: "5 minutes", seconds: 300 },
    { label: "1 hour", seconds: 3600 },
    { label: "1 day", seconds: 86400 },
];

export interface RecordDraft {
    name: string;
    type: RecordType;
    values: string;
    ttl: string;
}

export const initialDraft: RecordDraft = { name: "", type: "A", values: "", ttl: "300" };
export type RecordErrors = Partial<Record<keyof RecordDraft, string>>;

export function prepareRecord(draft: RecordDraft) {
    const errors: RecordErrors = {};
    const values = draft.values.split(/\r?\n/).map(value => value.trim()).filter(Boolean);
    const ttl = Number(draft.ttl);
    if (!values.length) errors.values = "Enter at least one record value.";
    else if (values.length > 100) errors.values = "Enter up to 100 values.";
    else if (draft.type === "CNAME" && values.length !== 1) errors.values = "Enter one CNAME target.";
    if (!draft.ttl.trim() || !Number.isInteger(ttl) || ttl < 0 || ttl > 2147483647) {
        errors.ttl = "TTL must be a whole number between 0 and 2147483647.";
    }
    const payload: DNSRecordCreate = { name: draft.name.trim(), type: draft.type, values, ttl };
    return { errors, payload };
}

export function recordSuffix(name: string, zone: string) {
    const input = name.trim().toLowerCase();
    if (input === "@" || !input) return zone;
    if (input.endsWith(".") || input === zone || input.endsWith("." + zone)) return "";
    return "." + zone;
}
