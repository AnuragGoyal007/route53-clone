"use client";

import {
    useCallback,
    useEffect,
    useRef,
    useState,
} from "react";

import { useRouter } from "next/navigation";
import { recordsApi } from "@/lib/api";
import { downloadJson } from "@/lib/export";

import ZoneDialog from "@/components/ZoneDialog";
import Table, {
    type TableProps,
} from "@cloudscape-design/components/table";

import Header from "@cloudscape-design/components/header";
import Button from "@cloudscape-design/components/button";
import SpaceBetween from "@cloudscape-design/components/space-between";
import { useTableShortcuts } from "@/components/useKeyboardShortcuts";
import PropertyFilter, { type PropertyFilterProps } from "@cloudscape-design/components/property-filter";
import CollectionPreferences, { type CollectionPreferencesProps } from "@cloudscape-design/components/collection-preferences";
import CopyToClipboard from "@cloudscape-design/components/copy-to-clipboard";
import Icon from "@cloudscape-design/components/icon";
import { useCollection } from "@cloudscape-design/collection-hooks";
import Pagination from "@cloudscape-design/components/pagination";
import Box from "@cloudscape-design/components/box";
import Flashbar from "@cloudscape-design/components/flashbar";
import { Info } from "@/components/ConsoleHelp";
import Link from "@cloudscape-design/components/link";

import {
    zonesApi,
    ApiError,
    type HostedZone,
} from "@/lib/api";

const columns: TableProps.ColumnDefinition<HostedZone>[] = [
    {
        id: "domain_name",
        header: "Hosted zone name",
        cell: (item) => (
            <Link href={`/hosted-zones/${item.id}`}>
                {item.domain_name}
            </Link>
        ),
        sortingField: "domain_name",
        minWidth: 205,
    },
    {
        id: "zone_type",
        header: "Type",
        cell: (item) => (
            <SpaceBetween direction="horizontal" size="xs">
                <Icon name={item.zone_type === "Private" ? "lock-private" : "globe"} />
                {item.zone_type}
            </SpaceBetween>
        ),
        sortingField: "zone_type",
        minWidth: 120,
    },
    {
        id: "created_by",
        header: "Created by",
        cell: () => "Route 53",
        minWidth: 115,
    },
    {
        id: "record_count",
        header: "Record count",
        cell: (item) => item.record_count,
        sortingField: "record_count",
    },
    {
        id: "description",
        header: "Description",
        cell: (item) => item.description || "-",
        sortingField: "description",
        minWidth: 180,
    },
    {
        id: "id",
        header: "Hosted zone ID",
        cell: (item) => (
            <CopyToClipboard
                variant="inline"
                textToCopy={item.id}
                copyButtonAriaLabel={`Copy ID for ${item.domain_name}`}
                copySuccessText="ID copied"
                copyErrorText="Copy failed"
                popoverRenderWithPortal
            />
        ),
        sortingField: "id",
        minWidth: 220,
    },
];

const displayOptions = columns.map(column => ({
    id: column.id!,
    label: String(column.header),
    alwaysVisible: column.id === "domain_name",
}));

const filteringProperties = displayOptions
    .filter(column => column.id !== "created_by")
    .map(({ id, label }) => ({
        key: id,
        propertyLabel: label,
        groupValuesLabel: label + " values",
        operators: id === "record_count"
            ? ["=", "!=", ">", ">=", "<", "<="]
            : ["=", "!=", ":", "!:"],
    }));

const preferencesKey = "route53-zone-table-v1";
type Preferences = CollectionPreferencesProps.Preferences;

function loadPreferences(): Preferences {
    const defaults: Preferences = {
        pageSize: 10,
        contentDensity: "comfortable",
        wrapLines: false,
        contentDisplay: displayOptions.map(({ id }) => ({ id, visible: true })),
    };
    try {
        const saved = JSON.parse(localStorage.getItem(preferencesKey) || "null");
        if ([5, 10, 25, 50].includes(saved?.pageSize) && Array.isArray(saved.contentDisplay)) {
            return saved;
        }
    } catch {
        // Storage can be disabled by the browser.
    }
    return defaults;
}

export default function HostedZonesPage() {
    const router = useRouter();

    const [zones, setZones] = useState<HostedZone[]>([]);
    const [selectedItems, setSelectedItems] =
        useState<HostedZone[]>([]);

    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);

    const [preferences, setPreferences] = useState<Preferences>(loadPreferences);
    const [page, setPage] = useState(1);

    const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const selectedZone = selectedItems[0];

    // Load hosted zones from FastAPI
    const loadZones = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const data = await zonesApi.list();

            setZones(data);
            setSelectedItems([]);
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) {
                router.replace("/login");
                return;
            }

            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load hosted zones"
            );
        } finally {
            setLoading(false);
        }
    }, [router]);

    useEffect(() => {
        let active = true;

        zonesApi
            .list()
            .then((data) => {
                if (!active) return;

                setZones(data);
                setSelectedItems([]);
            })
            .catch((err) => {
                if (!active) return;

                if (err instanceof ApiError && err.status === 401) {
                    router.replace("/login");
                    return;
                }

                setError(
                    err instanceof Error
                        ? err.message
                        : "Unable to load hosted zones"
                );
            })
            .finally(() => {
                if (active) {
                    setLoading(false);
                }
            });

        return () => {
            active = false;
        };
    }, [router]);

    const { items: filteredZones, collectionProps, propertyFilterProps, actions } = useCollection(zones, {
        propertyFiltering: { filteringProperties },
        sorting: { defaultState: { sortingColumn: columns[0] } },
    });

    function resetPage() {
        setPage(1);
        setSelectedItems([]);
    }

    const pageSize = preferences.pageSize ?? 10;
    const pagesCount = Math.max(
        1,
        Math.ceil(filteredZones.length / pageSize)
    );

    const currentPage = Math.min(page, pagesCount);

    const visibleZones = filteredZones.slice(
        (currentPage - 1) * pageSize,
        currentPage * pageSize
    );

    function openCreate() {
        router.push("/hosted-zones/create");
    }

    const filterRef = useRef<PropertyFilterProps.Ref>(null);
    const canEdit = selectedItems.length === 1 && visibleZones.includes(selectedZone) && !busy && !loading;
    function openEdit() {
        if (canEdit) setDialog("edit");
    }

    useTableShortcuts({
        busy: busy || loading || !!dialog,
        create: openCreate,
        edit: canEdit ? openEdit : undefined,
        refresh: loadZones,
        search: () => filterRef.current?.focus(),
    });

    async function exportZones() {
        setBusy(true);
        setError("");
        setSuccess("");

        try {
            const allZones = await zonesApi.list();

            const exportedZones = await Promise.all(
                allZones.map(async (zone) => ({
                    ...zone,
                    records: await recordsApi.list(zone.id),
                }))
            );

            downloadJson("route53-hosted-zones.json", {
                version: 1,
                exported_at: new Date().toISOString(),
                hosted_zones: exportedZones,
            });

            setSuccess("Hosted zones exported successfully.");
        } catch (err) {
            if (
                err instanceof ApiError &&
                err.status === 401
            ) {
                router.replace("/login");
                return;
            }

            setError(
                err instanceof Error
                    ? err.message
                    : "Export failed"
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <SpaceBetween size="l">

            {/* Notifications */}
            {(success || error) && (
                <Flashbar
                    items={[
                        ...(success
                            ? [{
                                type: "success" as const,
                                content: success,
                                dismissible: true,
                                dismissLabel: "Dismiss",
                                onDismiss: () => setSuccess(""),
                                id: "success",
                            }]
                            : []),

                        ...(error
                            ? [{
                                type: "error" as const,
                                content: error,
                                dismissible: true,
                                dismissLabel: "Dismiss",
                                onDismiss: () => setError(""),
                                id: "error",
                            }]
                            : []),
                    ]}
                />
            )}

            {/* Hosted zones table */}
            <Table
                variant="full-page"
                items={visibleZones}
                columnDefinitions={columns}
                loading={loading}
                loadingText="Loading hosted zones"
                trackBy="id"

                selectionType="single"
                selectedItems={selectedItems}

                onSelectionChange={({ detail }) =>
                    setSelectedItems(detail.selectedItems)
                }

                ariaLabels={{
                    selectionGroupLabel: "Hosted zone selection",
                    itemSelectionLabel: (_, item) =>
                        `Select ${item.domain_name}`,
                }}

                sortingColumn={collectionProps.sortingColumn}
                sortingDescending={collectionProps.sortingDescending}
                onSortingChange={event => {
                    collectionProps.onSortingChange?.(event);
                    resetPage();
                }}
                resizableColumns
                columnDisplay={preferences.contentDisplay}
                contentDensity={preferences.contentDensity}
                wrapLines={preferences.wrapLines}
                preferences={
                    <CollectionPreferences
                        preferences={preferences}
                        pageSizePreference={{
                            options: [5, 10, 25, 50].map(value => ({
                                value, label: value + " hosted zones",
                            })),
                        }}
                        contentDisplayPreference={{ options: displayOptions }}
                        contentDensityPreference={{}}
                        wrapLinesPreference={{}}
                        onConfirm={({ detail }) => {
                            setPreferences(detail);
                            resetPage();
                            try {
                                localStorage.setItem(preferencesKey, JSON.stringify(detail));
                            } catch {
                                setError("Preferences applied for this visit only.");
                            }
                        }}
                    />
                }
                header={
                    <Header
                        variant="h1"
                        counter={`(${zones.length})`}
                        info={<Info topic="zones" />}
                        actions={
                            <SpaceBetween
                                direction="horizontal"
                                size="xs"
                            >
                                <Button
                                    variant="icon"
                                    iconName="refresh"
                                    ariaLabel="Refresh hosted zones"
                                    onClick={() => void loadZones()}
                                    disabled={loading || busy}
                                />

                                <Button
                                    disabled={!selectedZone || busy}
                                    onClick={() => {
                                        if (selectedZone) {
                                            router.push(
                                                `/hosted-zones/${selectedZone.id}`
                                            );
                                        }
                                    }}
                                >
                                    View details
                                </Button>

                                <Button
                                    disabled={!canEdit}
                                    onClick={openEdit}
                                >
                                    Edit
                                </Button>

                                <Button
                                    disabled={!selectedZone || busy}
                                    onClick={() => setDialog("delete")}
                                >
                                    Delete
                                </Button>

                                <Button
                                    variant="icon"
                                    ariaLabel="Export all hosted zones as JSON"
                                    iconName="download"
                                    disabled={busy || loading || zones.length === 0}
                                    onClick={() => void exportZones()}
                                />

                                <Button
                                    variant="primary"
                                    onClick={openCreate}
                                    disabled={busy}
                                >
                                    Create hosted zone
                                </Button>
                            </SpaceBetween>
                        }
                    >
                        Hosted zones
                    </Header>
                }

                filter={
                    <PropertyFilter
                        {...propertyFilterProps}
                        ref={filterRef}
                        filteringPlaceholder="Find hosted zones"
                        countText={filteredZones.length === 1 ? "1 match" : `${filteredZones.length} matches`}
                        onChange={event => {
                            propertyFilterProps.onChange(event);
                            resetPage();
                        }}
                    />
                }
                pagination={
                    <Pagination
                        currentPageIndex={currentPage}
                        pagesCount={pagesCount}
                        onChange={({ detail }) => {
                            setPage(detail.currentPageIndex);
                            setSelectedItems([]);
                        }}
                    />
                }

                empty={error && !zones.length ? (
                    <Box textAlign="center"><Button onClick={loadZones}>Retry loading hosted zones</Button></Box>
                ) : (
                    <Box textAlign="center" padding="l">
                        <SpaceBetween size="m">
                            <Box variant="strong">
                                {zones.length === 0
                                    ? "No hosted zones"
                                    : "No matching hosted zones"}
                            </Box>

                            <Box color="text-body-secondary">
                                {zones.length === 0
                                    ? "Create a hosted zone to get started."
                                    : "Try a different search or filter."}
                            </Box>

                            {zones.length === 0 ? (
                                <Button onClick={openCreate}>
                                    Create hosted zone
                                </Button>
                            ) : (
                                <Button
                                    onClick={() => {
                                        actions.setPropertyFiltering({ tokens: [], operation: "and" });
                                        setPage(1);
                                    }}
                                >
                                    Clear filters
                                </Button>
                            )}
                        </SpaceBetween>
                    </Box>
                )}
            />

            {dialog && selectedZone && (
                <ZoneDialog
                    action={dialog}
                    zone={selectedZone}
                    onDismiss={() => setDialog(null)}
                    onComplete={updated => {
                        setDialog(null);
                        setSuccess(`Hosted zone ${selectedZone.domain_name} was ${updated ? "updated" : "deleted"} successfully.`);
                        void loadZones();
                    }}
                />
            )}
        </SpaceBetween>
    );
}