"use client";

import { useContext, useEffect, useRef, useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import Alert from "@cloudscape-design/components/alert";
import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import Container from "@cloudscape-design/components/container";
import ContentLayout from "@cloudscape-design/components/content-layout";
import ExpandableSection from "@cloudscape-design/components/expandable-section";
import Form from "@cloudscape-design/components/form";
import Header from "@cloudscape-design/components/header";
import Link from "@cloudscape-design/components/link";
import Modal from "@cloudscape-design/components/modal";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Spinner from "@cloudscape-design/components/spinner";
import { ZoneLabelContext, ZoneNoticeContext } from "@/components/ConsoleLayout";
import RecordForm from "@/components/RecordForm";
import { ApiError, recordsApi, zonesApi, type HostedZone } from "@/lib/api";
import { zonePath } from "@/lib/hostedZone";
import { initialDraft, prepareRecord, type RecordErrors } from "@/lib/recordForm";

export default function CreateRecordPage() {
    const { zoneId } = useParams<{ zoneId: string }>();
    return <CreateRecord key={zoneId} zoneId={zoneId} />;
}

function CreateRecord({ zoneId }: { zoneId: string }) {
    const router = useRouter();
    const setZoneLabel = useContext(ZoneLabelContext);
    const notify = useContext(ZoneNoticeContext);
    const [zone, setZone] = useState<HostedZone>();
    const [loadError, setLoadError] = useState("");
    const [draft, setDraft] = useState(initialDraft);
    const [errors, setErrors] = useState<RecordErrors>({});
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [discard, setDiscard] = useState(false);
    const [expanded, setExpanded] = useState(true);
    const pending = useRef(false);
    const dirty = draft.name || draft.values || draft.type !== initialDraft.type || draft.ttl !== initialDraft.ttl;
    const path = zonePath(zoneId);

    useEffect(() => {
        let active = true;
        zonesApi.get(zoneId).then(data => {
            if (!active) return;
            setZone(data);
            setZoneLabel(data);
        }).catch(err => {
            if (!active) return;
            if (err instanceof ApiError && err.status === 401) router.replace("/login");
            else setLoadError(err instanceof Error ? err.message : "Unable to load hosted zone.");
        });
        return () => { active = false; };
    }, [zoneId, setZoneLabel, router]);

    useEffect(() => {
        if (!dirty || busy) return;
        function warn(event: BeforeUnloadEvent) {
            event.preventDefault();
            event.returnValue = true;
        }
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [dirty, busy]);

    async function submit(event: FormEvent) {
        event.preventDefault();
        if (pending.current || !zone) return;
        const { payload, errors } = prepareRecord(draft);
        setExpanded(true);
        setErrors(errors);
        setError("");
        if (Object.keys(errors).length) return;

        pending.current = true;
        setBusy(true);
        try {
            const record = await recordsApi.create(zoneId, payload);
            notify({ path, message: `Record ${record.name} (${record.type}) was created successfully.` });
            router.replace(path);
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) {
                router.replace("/login");
                return;
            }
            if (err instanceof ApiError && err.status === 422) {
                const field = /record name|zone apex|wildcard|hosted zone/i.test(err.message) ? "name" : "values";
                setErrors({ [field]: err.message });
            } else {
                setError(err instanceof Error ? err.message : "Unable to create record.");
            }
            pending.current = false;
            setBusy(false);
        }
    }

    if (loadError) {
        return (
            <SpaceBetween size="m">
                <Alert type="error" action={<Button onClick={() => window.location.reload()}>Retry</Button>}>
                    {loadError}
                </Alert>
                <Button onClick={() => router.replace("/hosted-zones")}>Back to hosted zones</Button>
            </SpaceBetween>
        );
    }
    if (!zone) return <Spinner size="large" />;

    return (
        <ContentLayout header={<Header variant="h1">Create record</Header>}>
            <form onSubmit={submit}>
                <Form errorText={error || undefined} actions={
                    <SpaceBetween direction="horizontal" size="xs">
                        <Button formAction="none" variant="link" disabled={busy}
                            onClick={() => dirty ? setDiscard(true) : router.replace(path)}>Cancel</Button>
                        <Button formAction="submit" variant="primary" loading={busy} disabled={busy}>
                            Create records
                        </Button>
                    </SpaceBetween>
                }>
                    <Container header={
                        <Header variant="h2" info={
                            <Link variant="info" external href="https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/resource-record-sets-creating.html">Info</Link>
                        }>Quick create record</Header>
                    }>
                        <ExpandableSection headerText="Record 1" expanded={expanded}
                            onChange={({ detail }) => setExpanded(detail.expanded)}>
                            <RecordForm zoneName={zone.domain_name} draft={draft} errors={errors} disabled={busy}
                                onChange={next => {
                                    setDraft(next);
                                    setError("");
                                    setErrors({});
                                }} />
                        </ExpandableSection>
                    </Container>
                </Form>
            </form>
            <Modal visible={discard} header="Discard changes?" onDismiss={() => setDiscard(false)}
                footer={<Box float="right"><SpaceBetween direction="horizontal" size="xs">
                    <Button variant="link" onClick={() => setDiscard(false)}>Keep editing</Button>
                    <Button variant="primary" onClick={() => router.replace(path)}>Discard changes</Button>
                </SpaceBetween></Box>}>
                Your unsaved record for {zone.domain_name} will be lost.
            </Modal>
        </ContentLayout>
    );
}
