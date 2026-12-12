import type { ImportPreview } from "./zoneImport";

export interface User {
    id: number;
    username: string;
    display_name: string;
}

export class ApiError extends Error {
    constructor(
        message: string,
        public status: number
    ) {
        super(message);
        this.name = "ApiError";
    }
}

export async function apiRequest<T>(
    endpoint: string,
    options: RequestInit = {}
): Promise<T> {
    const headers = new Headers(options.headers);

    if (options.body && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
    }

    const response = await fetch(`/api${endpoint}`, {
        ...options,
        headers,
        credentials: "include",
        cache: "no-store",
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        let message = "Something went wrong";

        if (typeof data?.detail === "string") {
            message = data.detail;
        } else if (Array.isArray(data?.detail)) {
            message = data.detail
                .map((item: { msg: string }) => item.msg)
                .join(", ");
        }

        throw new ApiError(message, response.status);
    }

    return data as T;
}

export const authApi = {
    login: (username: string, password: string) =>
        apiRequest<User>("/auth/login", {
            method: "POST",
            body: JSON.stringify({ username, password }),
        }),

    me: () => apiRequest<User>("/auth/me"),

    logout: () =>
        apiRequest<{ message: string }>("/auth/logout", {
            method: "POST",
        }),
};

export interface HostedZone {
    id: string;
    domain_name: string;
    zone_type: "Public" | "Private";
    description: string;
    created_at: string;
    record_count: number;
}

export interface HostedZoneCreate {
    domain_name: string;
    zone_type: "Public" | "Private";
    description: string;
}

export interface HostedZoneUpdate {
    description: string;
}

export const zonesApi = {
    list: () =>
        apiRequest<HostedZone[]>("/zones"),

    get: (id: string) =>
        apiRequest<HostedZone>(`/zones/${id}`),

    create: (data: HostedZoneCreate) =>
        apiRequest<HostedZone>("/zones", {
            method: "POST",
            body: JSON.stringify(data),
        }),

    update: (id: string, data: HostedZoneUpdate) =>
        apiRequest<HostedZone>(`/zones/${id}`, {
            method: "PATCH",
            body: JSON.stringify(data),
        }),

    remove: (id: string) =>
        apiRequest<{ message: string }>(`/zones/${id}`, {
            method: "DELETE",
        }),
};

export type RecordType =
    | "A"
    | "AAAA"
    | "CNAME"
    | "TXT"
    | "MX"
    | "NS"
    | "PTR"
    | "SRV"
    | "CAA";

export interface DNSRecord {
    id: string;
    zone_id: string;
    name: string;
    type: RecordType | "SOA";
    values: string[];
    ttl: number;
    created_at: string;
    is_protected: boolean;
}

export interface DNSRecordCreate {
    name: string;
    type: RecordType;
    values: string[];
    ttl: number;
}

export type DNSRecordUpdate = Partial<DNSRecordCreate>;

export const recordsApi = {
    previewImport: (zoneId: string, content: string) =>
        apiRequest<ImportPreview>(`/zones/${zoneId}/records/import/preview`, {
            method: "POST", body: JSON.stringify({ content }),
        }),

    importZone: (zoneId: string, content: string) =>
        apiRequest<{ imported: number; skipped: number }>(`/zones/${zoneId}/records/import`, {
            method: "POST", body: JSON.stringify({ content }),
        }),

    list: (zoneId: string) =>
        apiRequest<DNSRecord[]>(
            `/zones/${zoneId}/records`
        ),

    get: (recordId: string) =>
        apiRequest<DNSRecord>(
            `/records/${recordId}`
        ),

    create: (zoneId: string, data: DNSRecordCreate) =>
        apiRequest<DNSRecord>(
            `/zones/${zoneId}/records`,
            {
                method: "POST",
                body: JSON.stringify(data),
            }
        ),

    update: (recordId: string, data: DNSRecordUpdate) =>
        apiRequest<DNSRecord>(
            `/records/${recordId}`,
            {
                method: "PATCH",
                body: JSON.stringify(data),
            }
        ),

    remove: (recordId: string) =>
        apiRequest<{ message: string }>(
            `/records/${recordId}`,
            {
                method: "DELETE",
            }
        ),

    bulkRemove: (
        zoneId: string,
        recordIds: string[]
    ) =>
        apiRequest<{
            message: string;
            deleted_count: number;
        }>(
            `/zones/${zoneId}/records/bulk-delete`,
            {
                method: "POST",
                body: JSON.stringify({
                    record_ids: recordIds,
                }),
            }
        ),
};