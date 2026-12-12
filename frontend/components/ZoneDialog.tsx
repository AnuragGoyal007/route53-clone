import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import Box from "@cloudscape-design/components/box";
import FormField from "@cloudscape-design/components/form-field";
import Input from "@cloudscape-design/components/input";
import Modal from "@cloudscape-design/components/modal";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Textarea from "@cloudscape-design/components/textarea";
import { ApiError, zonesApi, type HostedZone } from "@/lib/api";

interface ZoneDialogProps {
    action: "edit" | "delete";
    zone: HostedZone;
    onDismiss: () => void;
    onComplete: (updated: HostedZone | null) => void;
}

export default function ZoneDialog({ action, zone, onDismiss, onComplete }: ZoneDialogProps) {
    const router = useRouter();
    const deleting = action === "delete";
    const [value, setValue] = useState(deleting ? "" : zone.description);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const pending = useRef(false);
    const invalid = deleting ? value !== "delete" : Array.from(value).length > 256;

    async function submit() {
        if (pending.current || invalid) return;
        pending.current = true;
        setBusy(true);
        setError("");
        try {
            if (deleting) {
                await zonesApi.remove(zone.id);
                onComplete(null);
            } else {
                onComplete(await zonesApi.update(zone.id, { description: value }));
            }
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) {
                router.replace("/login");
                return;
            }
            setError(err instanceof Error ? err.message : "Unable to save changes.");
            pending.current = false;
            setBusy(false);
        }
    }

    return (
        <Modal
            visible
            header={deleting ? "Delete hosted zone" : "Edit hosted zone"}
            onDismiss={() => { if (!pending.current) onDismiss(); }}
            footer={
                <Box float="right">
                    <SpaceBetween direction="horizontal" size="xs">
                        <Button disabled={busy} variant="link" onClick={onDismiss}>Cancel</Button>
                        <Button variant="primary" loading={busy} disabled={invalid} onClick={submit}>
                            {deleting ? "Delete" : "Save changes"}
                        </Button>
                    </SpaceBetween>
                </Box>
            }
        >
            <SpaceBetween size="m">
                {error && <Alert type="error">{error}</Alert>}
                <Box variant="strong">{zone.domain_name} ({zone.zone_type})</Box>
                <Box>Hosted zone ID: {zone.id}</Box>
                {deleting ? (
                    <>
                        <Alert type="warning">Deleting a hosted zone cannot be undone.</Alert>
                        <FormField label='To confirm deletion, enter "delete".'>
                            <Input autoFocus disabled={busy} value={value}
                                onChange={({ detail }) => setValue(detail.value)} />
                        </FormField>
                    </>
                ) : (
                    <FormField label="Description – optional" constraintText="Maximum 256 characters."
                        errorText={invalid ? "Use 256 characters or fewer." : undefined}>
                        <Textarea autoFocus disabled={busy} rows={3} value={value}
                            onChange={({ detail }) => setValue(detail.value)} />
                    </FormField>
                )}
            </SpaceBetween>
        </Modal>
    );
}
