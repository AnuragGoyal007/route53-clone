import type { DNSRecord } from "./api";
import type { PropertyFilterQuery, PropertyFilterToken } from "@cloudscape-design/collection-hooks";
import type { CollectionPreferencesProps } from "@cloudscape-design/components/collection-preferences";

export const pageSizes = [10, 20, 50, 100];
export const preferenceKey = "route53-record-table-v1";
export const columnOptions = [
    { id: "name", label: "Record name", alwaysVisible: true },
    { id: "type", label: "Type", alwaysVisible: true },
    { id: "routing_policy", label: "Routing policy" },
    { id: "differentiator", label: "Differentiator" },
    { id: "alias", label: "Alias" },
    { id: "values", label: "Value/Route traffic to", alwaysVisible: true },
    { id: "ttl", label: "TTL (seconds)" },
    { id: "health_check", label: "Health check ID" },
    { id: "evaluate_health", label: "Evaluate target health" },
    { id: "id", label: "Record ID" },
];

export const defaults = {
    pageSize: 10,
    contentDensity: "comfortable" as "comfortable" | "compact",
    wrapLines: true,
    contentDisplay: columnOptions.map(({ id }) => ({
        id, visible: !["id", "differentiator", "health_check", "evaluate_health"].includes(id),
    })),
};

export function normalizePreferences(saved: CollectionPreferencesProps.Preferences<boolean> | null) {
    if (!saved || saved.custom || !Array.isArray(saved.contentDisplay)) return defaults;
    const remaining = new Map(columnOptions.map(column => [column.id, column]));
    const contentDisplay = [];
    for (const entry of saved.contentDisplay) {
        const column = remaining.get(entry?.id);
        if (!column || typeof entry.visible !== "boolean") return defaults;
        remaining.delete(entry.id);
        contentDisplay.push({ id: entry.id, visible: column.alwaysVisible || entry.visible });
    }
    if (remaining.size) return defaults;
    return {
        pageSize: saved.pageSize && pageSizes.includes(saved.pageSize) ? saved.pageSize : defaults.pageSize,
        wrapLines: typeof saved.wrapLines === "boolean" ? saved.wrapLines : defaults.wrapLines,
        contentDensity: saved.contentDensity === "compact" ? saved.contentDensity : defaults.contentDensity,
        contentDisplay,
    };
}

export function readPreferences() {
    try {
        return normalizePreferences(JSON.parse(localStorage.getItem(preferenceKey) || "null"));
    } catch {
        return defaults;
    }
}

export const properties = [
    { key: "name", propertyLabel: "Record name", groupValuesLabel: "Record names", operators: [":", "!:", "=", "!="] },
    { key: "type", propertyLabel: "Type", groupValuesLabel: "Record types", operators: ["=", "!="] },
    { key: "values", propertyLabel: "Value", groupValuesLabel: "Record values", operators: [":", "!:", "=", "!="] },
    { key: "ttl", propertyLabel: "TTL", groupValuesLabel: "TTL in seconds", operators: ["=", "!=", "<", "<=", ">", ">="] },
];

function matches(record: DNSRecord, token: PropertyFilterToken) {
    const { propertyKey, operator } = token;
    const text = String(token.value).toLowerCase();
    if (propertyKey === "ttl") {
        if (!/^\d+$/.test(text)) return false;
        const seconds = Number(text);
        switch (operator) {
            case "=": return record.ttl === seconds;
            case "!=": return record.ttl !== seconds;
            case ">": return record.ttl > seconds;
            case ">=": return record.ttl >= seconds;
            case "<": return record.ttl < seconds;
            case "<=": return record.ttl <= seconds;
            default: return false;
        }
    }
    let fields: string[];
    switch (propertyKey) {
        case "type": fields = [record.type]; break;
        case "name": fields = [record.name]; break;
        case "values": fields = record.values; break;
        default: fields = [record.name, record.type, ...record.values];
    }
    const found = fields.some(field => operator.endsWith("=")
        ? field.toLowerCase() === text
        : field.toLowerCase().includes(text));
    return operator.startsWith("!") ? !found : found;
}

export function filterAndSort(records: DNSRecord[], query: PropertyFilterQuery, sort: string, descending: boolean) {
    const result = records.filter(record => {
        if (!query.tokens.length) return true;
        const match = (token: PropertyFilterToken) => matches(record, token);
        return query.operation === "or" ? query.tokens.some(match) : query.tokens.every(match);
    });
    return result.sort((a, b) => {
        const field = sort as keyof DNSRecord;
        const comparison = sort === "ttl" ? a.ttl - b.ttl : String(a[field]).localeCompare(String(b[field]));
        return descending ? -comparison : comparison;
    });
}

export function recordPage(records: DNSRecord[], page: number, size: number) {
    const pagesCount = Math.max(1, Math.ceil(records.length / size));
    const currentPage = Math.max(1, Math.min(page, pagesCount));
    const visibleRecords = records.slice((currentPage - 1) * size, currentPage * size);
    return { pagesCount, currentPage, visibleRecords };
}

export function recordSelection(visible: DNSRecord[], selected: DNSRecord[]) {
    const selectedItems = visible.filter(record => selected.includes(record));
    const selectedRecord = selectedItems.length === 1 ? selectedItems[0] : undefined;
    const hasProtectedRecords = selectedItems.some(record => record.is_protected);
    return { selectedItems, selectedRecord, hasProtectedRecords };
}
