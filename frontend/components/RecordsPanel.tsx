"use client";

import {
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";

import { useRouter } from "next/navigation";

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
import Flashbar from "@cloudscape-design/components/flashbar";
import Alert from "@cloudscape-design/components/alert";
import Container from "@cloudscape-design/components/container";
import ColumnLayout from "@cloudscape-design/components/column-layout";

import {
    recordsApi,
    ApiError,
    type DNSRecord,
    type RecordType,
    type DNSRecordCreate,
} from "@/lib/api";

const PAGE_SIZE = 10;

const recordTypes = [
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

const filterOptions = [
    { label: "All record types", value: "All" },
    ...recordTypes,
    { label: "SOA – Start of authority", value: "SOA" },
];

const valueExamples: Record<RecordType, string> = {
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

const columns: TableProps.ColumnDefinition<DNSRecord>[] = [
    {
        id: "name",
        header: "Record name",
        cell: (item) => item.name,
        sortingField: "name",
        minWidth: 180,
    },
    {
        id: "type",
        header: "Type",
        cell: (item) => item.type,
        sortingField: "type",
    },
    {
        id: "routing_policy",
        header: "Routing policy",
        cell: () => "Simple",
    },
    {
        id: "alias",
        header: "Alias",
        cell: () => "No",
    },
    {
        id: "values",
        header: "Value/Route traffic to",
        cell: (item) => (
            <div style={{ overflowWrap: "anywhere" }}>
                {item.values.map((value, index) => (
                    <div key={index}>{value}</div>
                ))}
            </div>
        ),
        minWidth: 240,
    },
    {
        id: "ttl",
        header: "TTL (seconds)",
        cell: (item) => item.ttl,
        sortingField: "ttl",
    },
    {
        id: "health_check",
        header: "Health check ID",
        cell: () => "-",
    },
    {
        id: "evaluate_health",
        header: "Evaluate target health",
        cell: () => "No",
    },
];

interface RecordsPanelProps {
    zoneId: string;
    zoneName: string;
    onCountChange: (count: number) => void;
}

export default function RecordsPanel({
    zoneId,
    zoneName,
    onCountChange,
}: RecordsPanelProps) {
    const router = useRouter();

    const [records, setRecords] = useState<DNSRecord[]>([]);
    const [selectedItems, setSelectedItems] =
        useState<DNSRecord[]>([]);

    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);

    const [search, setSearch] = useState("");
    const [typeFilter, setTypeFilter] = useState("All");
    const [page, setPage] = useState(1);

    const [sortField, setSortField] = useState("name");
    const [descending, setDescending] = useState(false);

    const [dialog, setDialog] = useState<
        "create" | "edit" | "delete" | null
    >(null);

    const [recordName, setRecordName] = useState("");
    const [recordType, setRecordType] =
        useState<RecordType>("A");

    const [recordValues, setRecordValues] = useState("");
    const [ttl, setTtl] = useState("300");

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [dialogError, setDialogError] = useState("");

    const selectedRecord =
        selectedItems.length === 1
            ? selectedItems[0]
            : undefined;

    const hasProtectedRecords = selectedItems.some(
        (record) => record.is_protected
    );

    // Load records from FastAPI
    const loadRecords = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const data = await recordsApi.list(zoneId);

            setRecords(data);
            setSelectedItems([]);
            onCountChange(data.length);
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) {
                router.replace("/login");
                return;
            }

            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load DNS records"
            );
        } finally {
            setLoading(false);
        }
    }, [zoneId, router, onCountChange]);

    useEffect(() => {
        let active = true;

        recordsApi
            .list(zoneId)
            .then((data) => {
                if (!active) return;

                setRecords(data);
                setSelectedItems([]);
                onCountChange(data.length);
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
                        : "Unable to load DNS records"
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
    }, [zoneId, router, onCountChange]);

    // Search, filter and sort records
    const filteredRecords = useMemo(() => {
        const query = search.trim().toLowerCase();

        const result = records.filter((record) => {
            const matchesSearch =
                record.name.toLowerCase().includes(query) ||
                record.type.toLowerCase().includes(query) ||
                record.values.some((value) =>
                    value.toLowerCase().includes(query)
                );

            const matchesType =
                typeFilter === "All" ||
                record.type === typeFilter;

            return matchesSearch && matchesType;
        });

        result.sort((a, b) => {
            const key = sortField as keyof DNSRecord;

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
    }, [
        records,
        search,
        typeFilter,
        sortField,
        descending,
    ]);

    const pagesCount = Math.max(
        1,
        Math.ceil(filteredRecords.length / PAGE_SIZE)
    );

    const currentPage = Math.min(page, pagesCount);

    const visibleRecords = filteredRecords.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE
    );

    // Create record form
    function openCreate() {
        setRecordName("");
        setRecordType("A");
        setRecordValues("");
        setTtl("300");
        setDialogError("");
        setDialog("create");
    }

    // Edit record form
    function openEdit() {
        if (
            !selectedRecord ||
            selectedRecord.is_protected ||
            selectedRecord.type === "SOA"
        ) {
            return;
        }

        const suffix = `.${zoneName}`;

        const relativeName =
            selectedRecord.name === zoneName
                ? ""
                : selectedRecord.name.endsWith(suffix)
                    ? selectedRecord.name.slice(0, -suffix.length)
                    : selectedRecord.name;

        setRecordName(relativeName);
        setRecordType(selectedRecord.type);
        setRecordValues(
            selectedRecord.values.join("\n")
        );
        setTtl(String(selectedRecord.ttl));
        setDialogError("");
        setDialog("edit");
    }

    function openDelete() {
        if (
            selectedItems.length === 0 ||
            hasProtectedRecords
        ) {
            return;
        }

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

    // Create or update a DNS record
    async function saveRecord() {
        setDialogError("");

        const values = recordValues
            .split(/\r?\n/)
            .map((value) => value.trim())
            .filter(Boolean);

        const ttlValue = Number(ttl);

        if (values.length === 0) {
            setDialogError("Enter at least one record value.");
            return;
        }

        if (
            !ttl.trim() ||
            !Number.isInteger(ttlValue) ||
            ttlValue < 0 ||
            ttlValue > 2147483647
        ) {
            setDialogError(
                "TTL must be a whole number between 0 and 2147483647."
            );
            return;
        }

        const payload: DNSRecordCreate = {
            name: recordName.trim(),
            type: recordType,
            values,
            ttl: ttlValue,
        };

        setBusy(true);
        setSuccess("");

        try {
            if (dialog === "create") {
                const created = await recordsApi.create(
                    zoneId,
                    payload
                );

                setSuccess(
                    `Record ${created.name} (${created.type}) was created successfully.`
                );
            } else if (
                dialog === "edit" &&
                selectedRecord
            ) {
                const updated = await recordsApi.update(
                    selectedRecord.id,
                    payload
                );

                setSuccess(
                    `Record ${updated.name} (${updated.type}) was updated successfully.`
                );
            }

            setDialog(null);
            setPage(1);

            await loadRecords();
        } catch (err) {
            handleRequestError(err);
        } finally {
            setBusy(false);
        }
    }

    // Delete DNS record
    async function deleteRecord() {
        if (
            selectedItems.length === 0 ||
            hasProtectedRecords
        ) {
            return;
        }

        setBusy(true);
        setDialogError("");
        setSuccess("");

        try {
            const result = await recordsApi.bulkRemove(
                zoneId,
                selectedItems.map((record) => record.id)
            );

            setSuccess(
                `${result.deleted_count} DNS record(s) deleted successfully.`
            );

            setDialog(null);

            await loadRecords();
        } catch (err) {
            handleRequestError(err);
        } finally {
            setBusy(false);
        }
    }

    return (
        <SpaceBetween size="l">

            {/* Success and error notifications */}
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
                                id: "record-success",
                            }]
                            : []),

                        ...(error
                            ? [{
                                type: "error" as const,
                                content: error,
                                dismissible: true,
                                dismissLabel: "Dismiss",
                                onDismiss: () => setError(""),
                                id: "record-error",
                            }]
                            : []),
                    ]}
                />
            )}

            {/* Records table */}
            <Table
                items={visibleRecords}
                columnDefinitions={columns}
                trackBy="id"
                loading={loading}
                loadingText="Loading DNS records"

                selectionType="multi"
                selectedItems={selectedItems}

                onSelectionChange={({ detail }) =>
                    setSelectedItems(detail.selectedItems)
                }

                ariaLabels={{
                    selectionGroupLabel: "DNS record selection",
                    itemSelectionLabel: (_, item) =>
                        `Select ${item.name} ${item.type}`,
                }}

                sortingColumn={columns.find(
                    (column) => column.sortingField === sortField
                )}

                sortingDescending={descending}

                onSortingChange={({ detail }) => {
                    setSortField(
                        detail.sortingColumn.sortingField || "name"
                    );

                    setDescending(detail.isDescending ?? false);
                    setPage(1);
                    setSelectedItems([]);
                }}

                header={
                    <Header
                        variant="h2"
                        counter={`(${records.length})`}
                        actions={
                            <SpaceBetween
                                direction="horizontal"
                                size="xs"
                            >
                                <Button
                                    iconName="refresh"
                                    ariaLabel="Refresh records"
                                    disabled={loading || busy}
                                    onClick={() => void loadRecords()}
                                />

                                <Button
                                    disabled={
                                        !selectedRecord ||
                                        selectedRecord.is_protected ||
                                        busy
                                    }
                                    onClick={openEdit}
                                >
                                    Edit record
                                </Button>

                                <Button
                                    disabled={
                                        selectedItems.length === 0 ||
                                        hasProtectedRecords ||
                                        busy
                                    }
                                    onClick={openDelete}
                                >
                                    {selectedItems.length > 1
                                        ? `Delete records (${selectedItems.length})`
                                        : "Delete record"}
                                </Button>

                                <Button
                                    variant="primary"
                                    onClick={openCreate}
                                    disabled={busy}
                                >
                                    Create record
                                </Button>
                            </SpaceBetween>
                        }
                    >
                        Records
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
                        <div style={{ flex: "1 1 250px" }}>
                            <TextFilter
                                filteringText={search}
                                filteringPlaceholder="Find records"
                                filteringAriaLabel="Find records"
                                countText={`${filteredRecords.length} matches`}
                                onChange={({ detail }) => {
                                    setSearch(detail.filteringText);
                                    setPage(1);
                                    setSelectedItems([]);
                                }}
                            />
                        </div>

                        <div style={{ width: "210px" }}>
                            <Select
                                selectedOption={
                                    filterOptions.find(
                                        (option) =>
                                            option.value === typeFilter
                                    ) || filterOptions[0]
                                }
                                options={filterOptions}
                                ariaLabel="Filter by record type"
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
                                {records.length === 0
                                    ? "No records"
                                    : "No matching records"}
                            </Box>

                            {records.length === 0 ? (
                                <Button onClick={openCreate}>
                                    Create record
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

            {/* Selected record information */}
            {selectedRecord && (
                <Container
                    header={
                        <Header variant="h2">
                            Record details
                        </Header>
                    }
                >
                    <SpaceBetween size="m">
                        {selectedRecord.is_protected && (
                            <Alert type="info">
                                This is an automatically generated
                                system record. Editing and deletion
                                are disabled in this clone.
                            </Alert>
                        )}

                        <ColumnLayout columns={3} variant="text-grid">
                            <div>
                                <Box variant="awsui-key-label">
                                    Record name
                                </Box>
                                {selectedRecord.name}
                            </div>

                            <div>
                                <Box variant="awsui-key-label">
                                    Record type
                                </Box>
                                {selectedRecord.type}
                            </div>

                            <div>
                                <Box variant="awsui-key-label">
                                    TTL (seconds)
                                </Box>
                                {selectedRecord.ttl}
                            </div>

                            <div>
                                <Box variant="awsui-key-label">
                                    Routing policy
                                </Box>
                                Simple
                            </div>

                            <div>
                                <Box variant="awsui-key-label">
                                    Alias
                                </Box>
                                No
                            </div>

                            <div>
                                <Box variant="awsui-key-label">
                                    Value
                                </Box>

                                {selectedRecord.values.map((value, index) => (
                                    <div
                                        key={index}
                                        style={{ overflowWrap: "anywhere" }}
                                    >
                                        {value}
                                    </div>
                                ))}
                            </div>
                        </ColumnLayout>
                    </SpaceBetween>
                </Container>
            )}

            {/* Create and edit record modal */}
            <Modal
                visible={
                    dialog === "create" ||
                    dialog === "edit"
                }
                onDismiss={closeDialog}
                size="large"
                header={
                    dialog === "edit"
                        ? "Edit record"
                        : "Quick create record"
                }

                footer={
                    <Box float="right">
                        <SpaceBetween
                            direction="horizontal"
                            size="xs"
                        >
                            <Button
                                variant="link"
                                disabled={busy}
                                onClick={closeDialog}
                            >
                                Cancel
                            </Button>

                            <Button
                                variant="primary"
                                loading={busy}
                                disabled={!recordValues.trim()}
                                onClick={() => void saveRecord()}
                            >
                                {dialog === "edit"
                                    ? "Save changes"
                                    : "Create records"}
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
                        label="Record name"
                        description="Enter a subdomain or leave blank to create a record at the zone root."
                        constraintText={
                            recordName.trim()
                                ? `Hosted zone: ${zoneName}`
                                : `Record will be created for ${zoneName}`
                        }
                    >
                        <Input
                            value={recordName}
                            disabled={busy}
                            placeholder="www"
                            onChange={({ detail }) =>
                                setRecordName(detail.value)
                            }
                        />
                    </FormField>

                    <FormField
                        label="Record type"
                        description="Select the DNS record type."
                    >
                        <Select
                            selectedOption={
                                recordTypes.find(
                                    (option) =>
                                        option.value === recordType
                                ) || recordTypes[0]
                            }

                            options={recordTypes}
                            disabled={busy}

                            onChange={({ detail }) =>
                                setRecordType(
                                    detail.selectedOption.value as RecordType
                                )
                            }
                        />
                    </FormField>

                    <FormField
                        label="Value"
                        description="Enter one record value per line."
                        constraintText={`Example: ${valueExamples[recordType]}`}
                    >
                        <Textarea
                            value={recordValues}
                            disabled={busy}
                            rows={4}
                            placeholder={valueExamples[recordType]}
                            onChange={({ detail }) =>
                                setRecordValues(detail.value)
                            }
                        />
                    </FormField>

                    <FormField
                        label="TTL (seconds)"
                        description="The amount of time DNS resolvers can cache this record."
                    >
                        <SpaceBetween size="xs">
                            <Input
                                type="number"
                                value={ttl}
                                disabled={busy}
                                onChange={({ detail }) =>
                                    setTtl(detail.value)
                                }
                            />

                            <SpaceBetween
                                direction="horizontal"
                                size="xs"
                            >
                                {[60, 300, 3600, 86400].map((seconds) => (
                                    <Button
                                        key={seconds}
                                        disabled={busy}
                                        onClick={() =>
                                            setTtl(String(seconds))
                                        }
                                    >
                                        {seconds}
                                    </Button>
                                ))}
                            </SpaceBetween>
                        </SpaceBetween>
                    </FormField>

                    <FormField label="Routing policy">
                        <Select
                            selectedOption={{
                                label: "Simple routing",
                                value: "Simple",
                            }}
                            options={[
                                {
                                    label: "Simple routing",
                                    value: "Simple",
                                },
                            ]}
                            disabled
                        />
                    </FormField>

                </SpaceBetween>
            </Modal>

            {/* Delete confirmation modal */}
            <Modal
                visible={dialog === "delete"}
                onDismiss={closeDialog}

                header={
                    selectedItems.length > 1
                        ? "Delete records"
                        : "Delete record"
                }

                footer={
                    <Box float="right">
                        <SpaceBetween
                            direction="horizontal"
                            size="xs"
                        >
                            <Button
                                variant="link"
                                disabled={busy}
                                onClick={closeDialog}
                            >
                                Cancel
                            </Button>

                            <Button
                                variant="primary"
                                loading={busy}
                                disabled={
                                    hasProtectedRecords ||
                                    selectedItems.length === 0 ||
                                    busy
                                }
                                onClick={() => void deleteRecord()}
                            >
                                Delete
                            </Button>
                        </SpaceBetween>
                    </Box>
                }
            >
                <SpaceBetween size="m">

                    <Alert type="warning">
                        This action cannot be undone.
                    </Alert>

                    {dialogError && (
                        <Alert type="error">
                            {dialogError}
                        </Alert>
                    )}

                    <Box>
                        Are you sure you want to delete{" "}
                        {selectedItems.length} DNS record(s)?
                    </Box>

                    <ul>
                        {selectedItems.map((record) => (
                            <li key={record.id}>
                                {record.name} ({record.type})
                            </li>
                        ))}
                    </ul>

                </SpaceBetween>
            </Modal>

        </SpaceBetween>
    );
}