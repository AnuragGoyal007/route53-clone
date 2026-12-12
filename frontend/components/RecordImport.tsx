import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Alert from "@cloudscape-design/components/alert";
import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import FileUpload from "@cloudscape-design/components/file-upload";
import FormField from "@cloudscape-design/components/form-field";
import Header from "@cloudscape-design/components/header";
import Modal from "@cloudscape-design/components/modal";
import Pagination from "@cloudscape-design/components/pagination";
import SpaceBetween from "@cloudscape-design/components/space-between";
import StatusIndicator from "@cloudscape-design/components/status-indicator";
import Table from "@cloudscape-design/components/table";
import Textarea from "@cloudscape-design/components/textarea";
import { ApiError, recordsApi } from "@/lib/api";
import { canImport, contentError, readZoneFile, type ImportPreview } from "@/lib/zoneImport";

interface Props {
    zoneName: string;
    zoneId: string;
    onCancel: () => void;
    onImported: (result: { imported: number; skipped: number }) => void;
}

function Preview({ result }: { result: ImportPreview }) {
    const [page, setPage] = useState(1);
    const size = 10;
    return (
        <SpaceBetween size="m">
            {result.errors.length > 0 && (
                <Alert type="error" header="Correct the file before importing">
                    <div style={{ overflowWrap: "anywhere", maxHeight: 160, overflowY: "auto" }}>
                        {result.errors.map((message, index) => <div key={index}>{message}</div>)}
                    </div>
                </Alert>
            )}
            {result.warnings.map(message => <Alert key={message} type="warning">{message}</Alert>)}
            <Table
                variant="embedded" wrapLines
                header={<Header variant="h3">Record sets ({result.eligible} eligible, {result.skipped} skipped)</Header>}
                items={result.records.slice((page - 1) * size, page * size)}
                pagination={result.records.length > size && (
                    <Pagination currentPageIndex={page} pagesCount={Math.ceil(result.records.length / size)}
                        onChange={({ detail }) => setPage(detail.currentPageIndex)} />
                )}
                empty="No records to preview"
                columnDefinitions={[
                    { header: "Line", cell: row => row.line, width: 65 },
                    { header: "Record name", minWidth: 160, cell: row => row.name },
                    { header: "Type", cell: row => row.type, width: 80 },
                    { header: "Values", minWidth: 200, cell: row => (
                        <div style={{ overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>{row.values.join("\n")}</div>
                    ) },
                    { header: "TTL (s)", cell: row => row.ttl, width: 95 },
                    { header: "Status", minWidth: 145, cell: row => (
                        <StatusIndicator type={row.error ? "error" : row.skipped ? "info" : "success"}>
                            {row.error || (row.skipped ? "Skipped (protected)" : "Ready")}
                        </StatusIndicator>
                    ) },
                ]}
            />
        </SpaceBetween>
    );
}

export default function RecordImport({ zoneId, zoneName, onCancel, onImported }: Props) {
    const router = useRouter();
    const [files, setFiles] = useState<File[]>([]);
    const [content, setContent] = useState("");
    const [preview, setPreview] = useState<ImportPreview | null>(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const pending = useRef(false);

    async function run(action: () => Promise<void>) {
        if (pending.current) return;
        pending.current = true;
        setBusy(true);
        setError("");
        try {
            await action();
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) router.replace("/login");
            else {
                if (preview) setPreview(null);
                setError(err instanceof Error ? err.message : "Unable to process the zone file.");
            }
        } finally {
            pending.current = false;
            setBusy(false);
        }
    }

    function choose(next: File[]) {
        setFiles(next);
        setContent("");
        setError("");
        if (next.length) void run(async () => setContent(await readZoneFile(next[0])));
    }

    function submit() {
        if (preview) {
            if (!canImport(preview, busy)) return;
            void run(async () => onImported(await recordsApi.importZone(zoneId, content)));
        } else {
            const message = contentError(content);
            if (message) setError(message);
            else void run(async () => setPreview(await recordsApi.previewImport(zoneId, content)));
        }
    }

    return (
        <Modal visible size="large" closeAriaLabel="Close import"
            header={preview ? "Review zone file" : "Import zone file"}
            onDismiss={() => { if (!pending.current) onCancel(); }}
            footer={<Box float="right">
                <SpaceBetween direction="horizontal" size="xs">
                    <Button variant="link" disabled={busy} onClick={onCancel}>Cancel</Button>
                    {preview && <Button disabled={busy} onClick={() => {
                        setPreview(null);
                        setError("");
                    }}>Back to input</Button>}
                    <Button variant="primary" loading={busy} onClick={submit}
                        disabled={preview ? !canImport(preview, busy) : busy || !content.trim()}>
                        {preview ? "Import records" : "Preview"}
                    </Button>
                </SpaceBetween>
            </Box>}>
            <SpaceBetween size="m">
                <Box variant="strong">Hosted zone · {zoneName}</Box>
                {error && <Alert type="error">{error}</Alert>}
                {preview ? <Preview result={preview} /> : (
                    <SpaceBetween size="m">
                        <Alert type="info" header="Only new record sets will be added">
                            Existing sets cannot be overwritten or merged. Root NS and SOA records are skipped.
                            Use $ORIGIN, $TTL, @ and relative or fully qualified names. Set a default or explicit TTL.
                            $INCLUDE and $GENERATE are disabled.
                        </Alert>
                        <FormField label="BIND zone file"
                            constraintText="UTF-8, up to 256 KiB, 5,000 entries, 500 sets and 100 values per set.">
                            {!busy && <FileUpload value={files} showFileSize
                                onChange={({ detail }) => choose(detail.value)} />}
                        </FormField>
                        <a href="/example.zone" download="example.zone" style={{ color: "inherit" }}>
                            Download example for example.com
                        </a>
                        <FormField label="Zone file content"
                            description="Paste text here or edit the uploaded file before previewing.">
                            <Textarea rows={9} value={content} disabled={busy}
                                placeholder={"$TTL 300\nwww IN A 192.0.2.10"}
                                onChange={({ detail }) => {
                                    setContent(detail.value);
                                    setFiles([]);
                                    setError("");
                                }} />
                        </FormField>
                    </SpaceBetween>
                )}
            </SpaceBetween>
        </Modal>
    );
}
