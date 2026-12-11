"use client";

import {
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";

import { useRouter } from "next/navigation";
import { recordsApi } from "@/lib/api";
import { downloadJson } from "@/lib/export";

import Table, {
    type TableProps,
} from "@cloudscape-design/components/table";

import Header from "@cloudscape-design/components/header";
import Button from "@cloudscape-design/components/button";
import SpaceBetween from "@cloudscape-design/components/space-between";
import TextFilter from "@cloudscape-design/components/text-filter";
import Pagination from "@cloudscape-design/components/pagination";
import Select from "@cloudscape-design/components/select";
import Modal from "@cloudscape-design/components/modal";
import Box from "@cloudscape-design/components/box";
import Input from "@cloudscape-design/components/input";
import Textarea from "@cloudscape-design/components/textarea";
import FormField from "@cloudscape-design/components/form-field";
import RadioGroup from "@cloudscape-design/components/radio-group";
import Flashbar from "@cloudscape-design/components/flashbar";
import Alert from "@cloudscape-design/components/alert";
import Link from "@cloudscape-design/components/link";

import {
    zonesApi,
    ApiError,
    type HostedZone,
} from "@/lib/api";

const PAGE_SIZE = 10;

const typeOptions = [
    { label: "All types", value: "All" },
    { label: "Public", value: "Public" },
    { label: "Private", value: "Private" },
];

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
        minWidth: 180,
    },
    {
        id: "zone_type",
        header: "Type",
        cell: (item) => item.zone_type,
        sortingField: "zone_type",
    },
    {
        id: "created_by",
        header: "Created by",
        cell: () => "Route 53",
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
        cell: (item) => item.id,
        minWidth: 220,
    },
];

export default function HostedZonesPage() {
    const router = useRouter();

    const [zones, setZones] = useState<HostedZone[]>([]);
    const [selectedItems, setSelectedItems] =
        useState<HostedZone[]>([]);

    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);

    const [search, setSearch] = useState("");
    const [typeFilter, setTypeFilter] = useState("All");
    const [page, setPage] = useState(1);

    const [sortField, setSortField] = useState("domain_name");
    const [descending, setDescending] = useState(false);

    const [dialog, setDialog] = useState<
        "create" | "edit" | "delete" | null
    >(null);

    const [domainName, setDomainName] = useState("");
    const [zoneType, setZoneType] =
        useState<"Public" | "Private">("Public");
    const [description, setDescription] = useState("");

    const [confirmation, setConfirmation] = useState("");

    const [error, setError] = useState("");
    const [dialogError, setDialogError] = useState("");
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

    // Search, filter and sort
    const filteredZones = useMemo(() => {
        const query = search.trim().toLowerCase();

        const result = zones.filter((zone) => {
            const matchesSearch =
                zone.domain_name.toLowerCase().includes(query) ||
                zone.description.toLowerCase().includes(query) ||
                zone.id.toLowerCase().includes(query);

            const matchesType =
                typeFilter === "All" ||
                zone.zone_type === typeFilter;

            return matchesSearch && matchesType;
        });

        result.sort((a, b) => {
            const key = sortField as keyof HostedZone;

            const first = a[key];
            const second = b[key];

            const comparison =
                typeof first === "number" &&
                    typeof second === "number"
                    ? first - second
                    : String(first).localeCompare(String(second));

            return descending ? -comparison : comparison;
        });

        return result;
    }, [zones, search, typeFilter, sortField, descending]);

    const pagesCount = Math.max(
        1,
        Math.ceil(filteredZones.length / PAGE_SIZE)
    );

    const currentPage = Math.min(page, pagesCount);

    const visibleZones = filteredZones.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE
    );

    // Open creation form
    function openCreate() {
        setDomainName("");
        setZoneType("Public");
        setDescription("");
        setDialogError("");
        setDialog("create");
    }

    // Open editing form
    function openEdit() {
        if (!selectedZone) return;

        setDomainName(selectedZone.domain_name);
        setZoneType(selectedZone.zone_type);
        setDescription(selectedZone.description);
        setDialogError("");
        setDialog("edit");
    }

    // Open delete confirmation
    function openDelete() {
        if (!selectedZone) return;

        setConfirmation("");
        setDialogError("");
        setDialog("delete");
    }

    function closeDialog() {
        if (busy) return;

        setDialog(null);
        setDialogError("");
    }

    function handleRequestError(err: unknown) {
        if (err instanceof ApiError && err.status === 401) {
            router.replace("/login");
            return;
        }

        setDialogError(
            err instanceof Error
                ? err.message
                : "Something went wrong"
        );
    }

    // Create or update hosted zone
    async function saveZone() {
        setBusy(true);
        setDialogError("");
        setSuccess("");

        try {
            if (dialog === "create") {
                const created = await zonesApi.create({
                    domain_name: domainName.trim(),
                    zone_type: zoneType,
                    description,
                });

                setSuccess(
                    `Hosted zone ${created.domain_name} was created successfully.`
                );
            } else if (dialog === "edit" && selectedZone) {
                await zonesApi.update(selectedZone.id, {
                    description,
                });

                setSuccess(
                    `Hosted zone ${selectedZone.domain_name} was updated successfully.`
                );
            }

            setDialog(null);
            setPage(1);

            await loadZones();
        } catch (err) {
            handleRequestError(err);
        } finally {
            setBusy(false);
        }
    }

    // Delete hosted zone
    async function deleteZone() {
        if (!selectedZone) return;

        setBusy(true);
        setDialogError("");
        setSuccess("");

        try {
            await zonesApi.remove(selectedZone.id);

            setSuccess(
                `Hosted zone ${selectedZone.domain_name} was deleted successfully.`
            );

            setDialog(null);

            await loadZones();
        } catch (err) {
            handleRequestError(err);
        } finally {
            setBusy(false);
        }
    }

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

                sortingColumn={columns.find(
                    (column) => column.sortingField === sortField
                )}

                sortingDescending={descending}

                onSortingChange={({ detail }) => {
                    setSortField(
                        detail.sortingColumn.sortingField ||
                        "domain_name"
                    );

                    setDescending(
                        detail.isDescending ?? false
                    );

                    setPage(1);
                    setSelectedItems([]);
                }}

                header={
                    <Header
                        variant="h1"
                        counter={`(${zones.length})`}
                        description="Manage DNS routing for your domains."
                        actions={
                            <SpaceBetween
                                direction="horizontal"
                                size="xs"
                            >
                                <Button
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
                                    disabled={!selectedZone || busy}
                                    onClick={openEdit}
                                >
                                    Edit
                                </Button>

                                <Button
                                    disabled={!selectedZone || busy}
                                    onClick={openDelete}
                                >
                                    Delete
                                </Button>

                                <Button
                                    iconName="download"
                                    disabled={busy || loading || zones.length === 0}
                                    onClick={() => void exportZones()}
                                >
                                    Export JSON
                                </Button>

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
                    <div
                        style={{
                            display: "flex",
                            gap: "12px",
                            flexWrap: "wrap",
                            alignItems: "center",
                        }}
                    >
                        <div style={{ flex: "1 1 300px" }}>
                            <TextFilter
                                filteringText={search}
                                filteringPlaceholder="Find hosted zones"
                                filteringAriaLabel="Find hosted zones"
                                countText={`${filteredZones.length} matches`}
                                onChange={({ detail }) => {
                                    setSearch(detail.filteringText);
                                    setPage(1);
                                    setSelectedItems([]);
                                }}
                            />
                        </div>

                        <div style={{ width: "180px" }}>
                            <Select
                                selectedOption={
                                    typeOptions.find(
                                        (option) => option.value === typeFilter
                                    ) || typeOptions[0]
                                }
                                options={typeOptions}
                                ariaLabel="Filter by hosted zone type"
                                onChange={({ detail }) => {
                                    setTypeFilter(
                                        detail.selectedOption.value || "All"
                                    );
                                    setPage(1);
                                    setSelectedItems([]);
                                }}
                            />
                        </div>
                    </div>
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

                empty={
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
                                        setSearch("");
                                        setTypeFilter("All");
                                        setPage(1);
                                    }}
                                >
                                    Clear filters
                                </Button>
                            )}
                        </SpaceBetween>
                    </Box>
                }
            />

            {/* Create and edit modal */}
            <Modal
                visible={
                    dialog === "create" || dialog === "edit"
                }
                onDismiss={closeDialog}
                size="large"
                header={
                    dialog === "edit"
                        ? "Edit hosted zone"
                        : "Create hosted zone"
                }

                footer={
                    <Box float="right">
                        <SpaceBetween
                            direction="horizontal"
                            size="xs"
                        >
                            <Button
                                variant="link"
                                onClick={closeDialog}
                                disabled={busy}
                            >
                                Cancel
                            </Button>

                            <Button
                                variant="primary"
                                loading={busy}
                                disabled={!domainName.trim()}
                                onClick={() => void saveZone()}
                            >
                                {dialog === "edit"
                                    ? "Save changes"
                                    : "Create hosted zone"}
                            </Button>
                        </SpaceBetween>
                    </Box>
                }
            >
                <SpaceBetween size="l">

                    {dialogError && (
                        <Alert type="error">
                            {dialogError}
                        </Alert>
                    )}

                    <FormField
                        label="Domain name"
                        description="The domain for which you want to manage DNS records."
                    >
                        <Input
                            value={domainName}
                            disabled={dialog === "edit" || busy}
                            placeholder="example.com"
                            onChange={({ detail }) =>
                                setDomainName(detail.value)
                            }
                        />
                    </FormField>

                    <FormField
                        label="Description - optional"
                        description="Enter a description for this hosted zone."
                        constraintText="Maximum 256 characters."
                    >
                        <Textarea
                            value={description}
                            disabled={busy}
                            rows={3}
                            onChange={({ detail }) =>
                                setDescription(
                                    detail.value.slice(0, 256)
                                )
                            }
                        />
                    </FormField>

                    <FormField label="Type">
                        <RadioGroup
                            value={zoneType}
                            onChange={({ detail }) =>
                                setZoneType(
                                    detail.value as "Public" | "Private"
                                )
                            }
                            items={[
                                {
                                    value: "Public",
                                    label: "Public hosted zone",
                                    description:
                                        "Route traffic on the internet.",
                                    disabled: dialog === "edit" || busy,
                                },
                                {
                                    value: "Private",
                                    label: "Private hosted zone",
                                    description:
                                        "Route traffic within a private network.",
                                    disabled: dialog === "edit" || busy,
                                },
                            ]}
                        />
                    </FormField>

                    {zoneType === "Private" && (
                        <Alert type="info">
                            VPC associations are simulated in this clone.
                        </Alert>
                    )}

                </SpaceBetween>
            </Modal>

            {/* Delete confirmation modal */}
            <Modal
                visible={dialog === "delete"}
                onDismiss={closeDialog}
                header="Delete hosted zone"

                footer={
                    <Box float="right">
                        <SpaceBetween
                            direction="horizontal"
                            size="xs"
                        >
                            <Button
                                variant="link"
                                onClick={closeDialog}
                                disabled={busy}
                            >
                                Cancel
                            </Button>

                            <Button
                                variant="primary"
                                loading={busy}
                                disabled={confirmation !== "delete"}
                                onClick={() => void deleteZone()}
                            >
                                Delete
                            </Button>
                        </SpaceBetween>
                    </Box>
                }
            >
                <SpaceBetween size="l">

                    <Alert type="warning">
                        Deleting a hosted zone cannot be undone.
                    </Alert>

                    {dialogError && (
                        <Alert type="error">
                            {dialogError}
                        </Alert>
                    )}

                    <Box>
                        Are you sure you want to delete{" "}
                        <strong>
                            {selectedZone?.domain_name}
                        </strong>
                        ?
                    </Box>

                    <FormField
                        label='To confirm deletion, enter "delete".'
                    >
                        <Input
                            value={confirmation}
                            disabled={busy}
                            onChange={({ detail }) =>
                                setConfirmation(detail.value)
                            }
                        />
                    </FormField>

                </SpaceBetween>
            </Modal>

        </SpaceBetween>
    );
}