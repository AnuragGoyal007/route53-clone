"use client";

import {
    useCallback,
    useContext,
    useRef,
    useEffect,
    useMemo,
    useState,
} from "react";

import { createPortal } from "react-dom";
import RecordImport from "./RecordImport";
import RecordForm from "./RecordForm";
import { RecordEditorContext } from "./ConsoleLayout";
import { useRouter } from "next/navigation";

import Table, {
    type TableProps,
} from "@cloudscape-design/components/table";

import Header from "@cloudscape-design/components/header";
import Button, { type ButtonProps } from "@cloudscape-design/components/button";
import SpaceBetween from "@cloudscape-design/components/space-between";
import PropertyFilter, { type PropertyFilterProps } from "@cloudscape-design/components/property-filter";
import CollectionPreferences from "@cloudscape-design/components/collection-preferences";
import Checkbox from "@cloudscape-design/components/checkbox";
import CopyToClipboard from "@cloudscape-design/components/copy-to-clipboard";
import Icon from "@cloudscape-design/components/icon";
import { useUnsavedChanges } from "./useUnsavedChanges";
import { Info } from "@/components/ConsoleHelp";
import { downloadJson } from "@/lib/export";
import {
    columnOptions, filterAndSort, normalizePreferences, pageSizes, preferenceKey,
    properties, readPreferences, recordPage, recordSelection,
} from "@/lib/recordTable";
import Pagination from "@cloudscape-design/components/pagination";
import Modal from "@cloudscape-design/components/modal";
import Box from "@cloudscape-design/components/box";
import Flashbar from "@cloudscape-design/components/flashbar";
import Alert from "@cloudscape-design/components/alert";
import Container from "@cloudscape-design/components/container";
import ColumnLayout from "@cloudscape-design/components/column-layout";

import {
    recordsApi,
    ApiError,
    type DNSRecord,
} from "@/lib/api";

import { prepareRecord, recordTypes, type RecordDraft, type RecordErrors } from "@/lib/recordForm";
import { zonePath } from "@/lib/hostedZone";
import { useTableShortcuts } from "./useKeyboardShortcuts";
import { canEditRecord, draftForRecord, hasDraftChanges, recordUpdateFromForm } from "@/lib/recordEditor";

const emptyQuery: PropertyFilterProps.Query = { tokens: [], operation: "and" };

function recordColumns(wrap: boolean): TableProps.ColumnDefinition<DNSRecord>[] {
    function copy(text: string, label: string) {
        return (
            <CopyToClipboard variant="inline" textToCopy={text} wrapText={wrap}
                copyButtonAriaLabel={"Copy " + label} copySuccessText="Copied"
                copyErrorText="Copy failed" popoverRenderWithPortal />
        );
    }

    const cells: Record<string, Omit<TableProps.ColumnDefinition<DNSRecord>, "header">> = {
        name: {
            sortingField: "name", minWidth: 195, width: 250,
            cell: record => copy(record.name, "record name " + record.name),
        },
        type: {
            sortingField: "type", minWidth: 104, width: 115,
            cell: record => (
                <SpaceBetween direction="horizontal" size="xxs">
                    {record.type}
                    {record.is_protected && (
                        <span title="Protected system record" aria-label="Protected system record" role="img">
                            <Icon name="lock-private" />
                        </span>
                    )}
                </SpaceBetween>
            ),
        },
        routing_policy: { width: 145, cell: () => "Simple" },
        differentiator: { cell: () => "Not applicable" },
        alias: { width: 80, minWidth: 75, cell: () => "No" },
        values: {
            minWidth: 235, sortingField: "values",
            cell: record => (
                <div style={{ overflowWrap: "anywhere" }}>
                    {record.values.map((value, index) => (
                        <div key={index}>{copy(value, "value " + (index + 1) + " for " + record.name)}</div>
                    ))}
                </div>
            ),
        },
        ttl: {
            sortingField: "ttl", width: 155,
            cell: record => <Box textAlign="right">{record.ttl}</Box>,
        },
        health_check: { cell: () => "Not applicable" },
        evaluate_health: { cell: () => "Not applicable" },
        id: { sortingField: "id", cell: record => copy(record.id, "record ID") },
    };
    return columnOptions.map(({ id, label }) => ({ ...cells[id], id, header: label }));
}

interface RecordsPanelProps {
    zoneId: string;
    zoneName: string;
    onRecordsLoaded: (records: DNSRecord[]) => void;
}

export default function RecordsPanel({
    zoneId,
    zoneName,
    onRecordsLoaded,
}: RecordsPanelProps) {
    const router = useRouter();

    const [records, setRecords] = useState<DNSRecord[]>([]);
    const [selection, setSelectedItems] =
        useState<DNSRecord[]>([]);

    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);

    const [query, setQuery] = useState(emptyQuery);
    const [preferences, setPreferences] = useState(readPreferences);
    const columns = useMemo(() => recordColumns(preferences.wrapLines), [preferences.wrapLines]);
    const [page, setPage] = useState(1);

    const [sortField, setSortField] = useState("name");
    const [descending, setDescending] = useState(false);

    const [importOpen, setImportOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [dialogError, setDialogError] = useState("");

    // Load records from FastAPI
    const loadRecords = useCallback(async () => {
        setSelectedItems([]);
        setLoading(true);
        setError("");

        try {
            const data = await recordsApi.list(zoneId);

            setRecords(data);
            setSelectedItems([]);
            onRecordsLoaded(data);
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
    }, [zoneId, router, onRecordsLoaded]);

    useEffect(() => {
        let active = true;

        recordsApi
            .list(zoneId)
            .then((data) => {
                if (!active) return;

                setRecords(data);
                setSelectedItems([]);
                onRecordsLoaded(data);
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
    }, [zoneId, router, onRecordsLoaded]);

    const filteredRecords = useMemo(
        () => filterAndSort(records, query, sortField, descending),
        [records, query, sortField, descending]
    );
    const { visibleRecords, currentPage, pagesCount } = recordPage(filteredRecords, page, preferences.pageSize);
    const { selectedItems, selectedRecord, hasProtectedRecords } = recordSelection(visibleRecords, selection);
    const filteringOptions = useMemo(() => [
        ...[...recordTypes.map(type => type.value), "SOA"].map(value => ({ propertyKey: "type", value })),
        ...Array.from(new Set(records.map(record => record.name)), value => ({ propertyKey: "name", value })),
        ...Array.from(new Set(records.map(record => record.ttl)), ttl => ({ propertyKey: "ttl", value: String(ttl) })),
    ], [records]);

    function resetPage() {
        setPage(1);
        setSelectedItems([]);
    }

    function openCreate() {
        router.push(zonePath(zoneId) + "/create-record");
    }

    const { target, setClose } = useContext(RecordEditorContext);
    const editButton = useRef<ButtonProps.Ref>(null);
    const refreshButton = useRef<ButtonProps.Ref>(null);
    const [editor, setEditor] = useState<{
        record: DNSRecord; initial: RecordDraft; draft: RecordDraft;
    } | null>(null);
    const [errors, setErrors] = useState<RecordErrors>({});
    const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
    const dirty = !!editor && hasDraftChanges(editor.initial, editor.draft);

    useUnsavedChanges(dirty && !busy);

    function openEdit() {
        if (!selectedRecord || busy || editor) return;
        const draft = draftForRecord(selectedRecord, zoneName);
        if (!draft) return;
        setErrors({});
        setDialogError("");
        setEditor({ record: selectedRecord, initial: draft, draft });
    }

    // Defer the entire table action so cancellation preserves the original selection.
    const leaveEditor = useCallback((action: () => void) => {
        if (busy) return;
        if (dirty) {
            setPendingAction(() => action);
            return;
        }
        setEditor(null);
        action();
    }, [busy, dirty, setPendingAction, setEditor]);

    function filterRecords(next: PropertyFilterProps.Query) {
        leaveEditor(() => {
            setQuery(next);
            resetPage();
        });
    }

    const cancelEdit = useCallback(() => {
        leaveEditor(() => requestAnimationFrame(() => editButton.current?.focus()));
    }, [leaveEditor]);

    const editing = !!editor;
    const filterRef = useRef<PropertyFilterProps.Ref>(null);
    const canEdit = !editing && !loading && !busy && canEditRecord(selectedRecord);
    useTableShortcuts({
        busy: busy || loading || deleteOpen || importOpen || !!pendingAction,
        create: openCreate,
        edit: canEdit ? openEdit : undefined,
        refresh: loadRecords,
        search: () => filterRef.current?.focus(),
        closeEditor: editing ? cancelEdit : undefined,
    });

    useEffect(() => {
        if (!editing) return;
        setClose(() => cancelEdit);
        return () => setClose(null);
    }, [editing, setClose, cancelEdit]);

    useEffect(() => {
        if (editing && !busy && Object.keys(errors).length) {
            target?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
        }
    }, [editing, busy, errors, target]);

    function openDelete() {
        if (
            selectedItems.length === 0 ||
            hasProtectedRecords
        ) {
            return;
        }

        setDialogError("");
        setDeleteOpen(true);
    }

    function closeDialog() {
        if (busy) return;

        setDeleteOpen(false);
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

    async function saveRecord() {
        if (!editor || busy || pendingAction || editor.record.id !== selectedRecord?.id) return;
        const { record, draft } = editor;
        const { errors, payload } = prepareRecord(draft);
        setErrors(errors);
        setDialogError("");
        if (Object.keys(errors).length) return;
        setBusy(true);
        setSuccess("");
        try {
            const updated = await recordsApi.update(
                record.id,
                recordUpdateFromForm(payload, record.name, zoneName)
            );
            setSuccess(`Record ${updated.name} (${updated.type}) was updated successfully.`);
            setEditor(null);
            await loadRecords();
            requestAnimationFrame(() => refreshButton.current?.focus());
        } catch (err) {
            if (err instanceof ApiError && err.status === 422) {
                const field = /record name|zone apex|wildcard|hosted zone/i.test(err.message) ? "name" : "values";
                setErrors({ [field]: err.message });
            } else {
                handleRequestError(err);
            }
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

            setDeleteOpen(false);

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
                                action: records.length ? <Button onClick={loadRecords} disabled={loading || busy || editing}>Retry</Button> : undefined,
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

            {hasProtectedRecords && selectedItems.length > 1 && (
                <Alert type="info">Deselect protected NS and SOA records to delete the other selected records.</Alert>
            )}
            {/* Records table */}
            <Table
                items={visibleRecords}
                columnDefinitions={columns}
                trackBy="id"
                resizableColumns
                columnDisplay={preferences.contentDisplay}
                contentDensity={preferences.contentDensity}
                wrapLines={preferences.wrapLines}
                loading={loading && !records.length}
                isItemDisabled={() => loading || busy}
                preferences={
                    <CollectionPreferences
                        preferences={{ ...preferences, custom: false }}
                        pageSizePreference={{
                            options: pageSizes.map(value => ({ value, label: value + " records" })),
                        }}
                        contentDisplayPreference={{ options: columnOptions }}
                        contentDensityPreference={{}}
                        wrapLinesPreference={{}}
                        customPreference={(reset, setReset) => (
                            <Checkbox checked={Boolean(reset)} onChange={({ detail }) => setReset(detail.checked)}>
                                Reset all record table preferences to defaults on confirmation
                            </Checkbox>
                        )}
                        onConfirm={({ detail }) => leaveEditor(() => {
                            const next = normalizePreferences(detail);
                            setPreferences(next);
                            resetPage();
                            try {
                                localStorage.setItem(preferenceKey, JSON.stringify(next));
                            } catch {
                                setError("Preferences applied for this visit only.");
                            }
                        })}
                    />
                }
                loadingText="Loading DNS records"

                selectionType="multi"
                selectedItems={selectedItems}

                onSelectionChange={({ detail }) =>
                    leaveEditor(() => setSelectedItems(detail.selectedItems))
                }

                ariaLabels={{
                    selectionGroupLabel: "DNS record selection",
                    allItemsSelectionLabel: () => "Select all records on this page",
                    itemSelectionLabel: (_, item) =>
                        `Select ${item.name} ${item.type}`,
                }}

                sortingColumn={columns.find(
                    (column) => column.sortingField === sortField
                )}

                sortingDescending={descending}

                onSortingChange={({ detail }) => leaveEditor(() => {
                    setSortField(
                        detail.sortingColumn.sortingField || "name"
                    );

                    setDescending(detail.isDescending ?? false);
                    setPage(1);
                    setSelectedItems([]);
                })}

                header={
                    <Header
                        variant="h2"
                        counter={selectedItems.length
                            ? `(${selectedItems.length} selected of ${records.length})`
                            : `(${records.length})`}
                        info={<Info topic="types" />}
                        actions={
                            <SpaceBetween
                                direction="horizontal"
                                size="xs"
                            >
                                <Button
                                    variant="icon"
                                    loading={loading}
                                    ref={refreshButton}
                                    iconName="refresh"
                                    ariaLabel="Refresh records"
                                    disabled={loading || busy || editing}
                                    onClick={() => void loadRecords()}
                                />

                                <Button
                                    disabled={!canEdit}
                                    ref={editButton}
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
                                    onClick={() => leaveEditor(openDelete)}
                                >
                                    {selectedItems.length > 1
                                        ? `Delete records (${selectedItems.length})`
                                        : "Delete record"}
                                </Button>

                                <Button
                                    variant="icon"
                                    iconName="download"
                                    ariaLabel="Export all records in this hosted zone as JSON"
                                    disabled={busy || loading || !records.length}
                                    onClick={() => downloadJson(zoneName + ".json", {
                                        version: 1,
                                        exported_at: new Date().toISOString(),
                                        hosted_zones: [{ id: zoneId, domain_name: zoneName, records }],
                                    })}
                                />
                                <Button disabled={busy || loading || editing}
                                    onClick={() => setImportOpen(true)}>
                                    Import zone file
                                </Button>
                                <Button
                                    variant="primary"
                                    onClick={() => leaveEditor(openCreate)}
                                    disabled={busy || loading}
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
                    <PropertyFilter
                        ref={filterRef}
                        query={query}
                        filteringProperties={properties}
                        filteringOptions={filteringOptions}
                        filteringPlaceholder="Find records by property or value"
                        countText={filteredRecords.length === 1 ? "1 match" : filteredRecords.length + " matches"}
                        onChange={({ detail }) => filterRecords(detail)}
                    />
                }
                pagination={
                    <Pagination
                        currentPageIndex={currentPage}
                        pagesCount={pagesCount}
                        onChange={({ detail }) => leaveEditor(() => {
                            setPage(detail.currentPageIndex);
                            setSelectedItems([]);
                        })}
                    />
                }

                empty={error && !records.length ? (
                    <Box textAlign="center"><Button onClick={loadRecords}>Retry loading records</Button></Box>
                ) : (
                    <Box textAlign="center" padding="l">
                        <SpaceBetween size="m">
                            <Box variant="strong">
                                {records.length === 0
                                    ? "No records"
                                    : "No matching records"}
                            </Box>

                            {records.length === 0 ? (
                                <Button onClick={() => leaveEditor(openCreate)}>
                                    Create record
                                </Button>
                            ) : (
                                <Button
                                    onClick={() => filterRecords(emptyQuery)}
                                >
                                    Clear filters
                                </Button>
                            )}
                        </SpaceBetween>
                    </Box>
                )}
            />

            {importOpen && (
                <RecordImport zoneId={zoneId} zoneName={zoneName}
                    onCancel={() => setImportOpen(false)}
                    onImported={({ imported, skipped }) => {
                        setImportOpen(false);
                        setSuccess(`Imported ${imported} record set(s). Skipped ${skipped} protected set(s).`);
                        void loadRecords();
                    }} />
            )}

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
                                system record. Editing and deletion are disabled.{" "}
                                <Info topic="protected" />
                            </Alert>
                        )}

                        <ColumnLayout columns={3} variant="text-grid">
                            <div>
                                <Box variant="awsui-key-label">
                                    Record name
                                </Box>
                                <div style={{ overflowWrap: "anywhere" }}>{selectedRecord.name}</div>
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

            {editor && target && createPortal(
                <SpaceBetween size="l">
                    <RecordForm editing zoneName={zoneName} draft={editor.draft}
                        disabled={busy} errors={errors}
                        onChange={draft => {
                            setEditor({ ...editor, draft });
                            setErrors({});
                            setDialogError("");
                        }} />
                    {dialogError && <Alert type="error">{dialogError}</Alert>}
                    <Box float="right">
                        <SpaceBetween direction="horizontal" size="xs">
                            <Button variant="link" disabled={busy} onClick={cancelEdit}>Cancel</Button>
                            <Button variant="primary" loading={busy} disabled={busy} onClick={saveRecord}>
                                Save
                            </Button>
                        </SpaceBetween>
                    </Box>
                </SpaceBetween>, target
            )}

            <Modal visible={!!pendingAction} header="Discard unsaved changes?"
                onDismiss={() => setPendingAction(null)}
                footer={
                    <Box float="right">
                        <SpaceBetween direction="horizontal" size="xs">
                            <Button variant="link" onClick={() => setPendingAction(null)}>Keep editing</Button>
                            <Button variant="primary" onClick={() => {
                                setPendingAction(null);
                                setEditor(null);
                                pendingAction?.();
                            }}>Discard changes</Button>
                        </SpaceBetween>
                    </Box>
                }>
                Your changes to {editor?.record.name} will be lost.
            </Modal>

            {/* Delete confirmation modal */}
            <Modal
                visible={deleteOpen}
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
