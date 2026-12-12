export const maxZoneBytes = 256 * 1024;

export interface ImportRow {
    line: number;
    name: string;
    type: string;
    values: string[];
    ttl: number;
    skipped: boolean;
    error: string | null;
}

export interface ImportPreview {
    records: ImportRow[];
    warnings: string[];
    errors: string[];
    eligible: number;
    skipped: number;
}

export function canImport(preview: ImportPreview | null, pending: boolean) {
    return !pending && !!preview && preview.eligible > 0 && !preview.errors.length &&
        !preview.records.some(row => row.error);
}

export function contentError(content: string) {
    if (new TextEncoder().encode(content).length > maxZoneBytes) return "Zone file exceeds 256 KiB.";
    if (!content.trim()) return "Choose a file or paste zone file content.";
    return "";
}

export async function readZoneFile(file: Blob) {
    if (file.size > maxZoneBytes) throw new Error("Zone file exceeds 256 KiB.");
    try {
        return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(await file.arrayBuffer());
    } catch {
        throw new Error("Unable to read this file. Choose a UTF-8 text file.");
    }
}
