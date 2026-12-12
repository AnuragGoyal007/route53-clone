"use client";

import { RecordEditorContext, ZoneNoticeContext, ZoneLabelContext } from "@/components/ConsoleLayout";
import { useContext, useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import Header from "@cloudscape-design/components/header";
import ContentLayout from "@cloudscape-design/components/content-layout";
import ExpandableSection from "@cloudscape-design/components/expandable-section";
import CopyToClipboard from "@cloudscape-design/components/copy-to-clipboard";
import KeyValuePairs from "@cloudscape-design/components/key-value-pairs";
import { DraftContext } from "@/components/useUnsavedChanges";
import { Info } from "@/components/ConsoleHelp";
import Tabs from "@cloudscape-design/components/tabs";
import SpaceBetween from "@cloudscape-design/components/space-between";
import ZoneDialog from "@/components/ZoneDialog";
import Spinner from "@cloudscape-design/components/spinner";
import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import RecordsPanel from "@/components/RecordsPanel";

import {
    zonesApi,
    ApiError,
    type DNSRecord,
    type HostedZone,
} from "@/lib/api";

export default function HostedZoneDetailsPage() {
    const { zoneId } = useParams<{ zoneId: string }>();
    return <ZoneDetails key={zoneId} zoneId={zoneId} />;
}

function ZoneDetails({ zoneId }: { zoneId: string }) {
    const notify = useContext(ZoneNoticeContext);
    const setZoneLabel = useContext(ZoneLabelContext);
    const router = useRouter();
    const { target } = useContext(RecordEditorContext);
    const { leave } = useContext(DraftContext);
    const [tab, setTab] = useState("records");

    const [zone, setZone] = useState<HostedZone | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);
    const [nameservers, setNameservers] = useState<string[] | null>(null);
    const domain = zone?.domain_name;

    const syncRecords = useCallback((records: DNSRecord[]) => {
        const apex = records.find(record => record.type === "NS" && record.name === domain);
        setNameservers(apex?.values ?? []);
        setZone(previous => previous && { ...previous, record_count: records.length });
    }, [domain]);

    useEffect(() => {
        let active = true;

        zonesApi.get(zoneId)
            .then((data) => {
                if (!active) return;
                setZone(data);
                setZoneLabel(data);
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
                        : "Unable to load hosted zone"
                );
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [zoneId, router, setZoneLabel]);

    if (loading) {
        return <span role="status"><Spinner /> Loading hosted zone…</span>;
    }

    if (error || !zone) {
        return (
            <SpaceBetween size="m">
                <Alert type="error">
                    {error || "Hosted zone not found"}
                </Alert>

                <Button onClick={() => window.location.reload()}>Retry</Button>
                <Button
                    onClick={() => router.push("/hosted-zones")}
                >
                    Back to hosted zones
                </Button>
            </SpaceBetween>
        );
    }

    return (
        <ContentLayout header={
            <Header
                variant="h1"
                info={<Info topic="zones" />}
                description={zone.zone_type + " hosted zone"}
                actions={
                    <SpaceBetween direction="horizontal" size="xs">
                        <Button onClick={() => leave(() => router.push("/hosted-zones"))}>Back to hosted zones</Button>
                        <Button onClick={() => setDialog("edit")}>Edit hosted zone</Button>
                        <Button disabled={!!target} disabledReason="Close the record editor first" onClick={() => setDialog("delete")}>Delete hosted zone</Button>
                    </SpaceBetween>
                }
            >
                <span style={{ overflowWrap: "anywhere" }}>{zone.domain_name}</span>
            </Header>
        }>
            <SpaceBetween size="l">
                <ExpandableSection variant="container" headerText="Hosted zone details" defaultExpanded>
                    <KeyValuePairs columns={3} items={[
                        { label: "Hosted zone name", value: zone.domain_name },
                        { label: "Type", info: <Info topic="visibility" />, value: zone.zone_type },
                        { label: "Record count", value: String(zone.record_count) },
                        { label: "Hosted zone ID", value: <CopyValue value={zone.id} label="hosted zone ID" /> },
                        { label: "Description", value: zone.description || "–" },
                        { label: "Name servers", info: <Info topic="servers" />, value: nameservers === null
                            ? "Waiting for records"
                            : nameservers.length ? nameservers.map(server => (
                                <div key={server}><CopyValue value={server} label={server} /></div>
                            )) : "No NS record at the zone root" },
                    ]} />
                </ExpandableSection>
                <Tabs activeTabId={tab} onChange={({ detail }) => leave(() => setTab(detail.activeTabId))} tabs={[
                    {
                        id: "records",
                        label: "Records",
                        content: <RecordsPanel zoneId={zone.id} zoneName={zone.domain_name}
                            onRecordsLoaded={syncRecords} />,
                    },
                    {
                        id: "dnssec", label: "DNSSEC signing",
                        content: <Alert type="info">DNSSEC signing is unavailable in this simulation.</Alert>,
                    },
                    {
                        id: "tags", label: "Hosted zone tags",
                        content: <Alert type="info">Tags are unavailable in this simulation.</Alert>,
                    },
                ]} />
            </SpaceBetween>
            {dialog && (
                <ZoneDialog action={dialog} zone={zone} onDismiss={() => setDialog(null)}
                    onComplete={updated => {
                        setDialog(null);
                        if (updated) {
                            setZone(updated);
                            notify({ path: "/hosted-zones/" + zone.id, message: "Hosted zone description updated." });
                        } else {
                            notify({ path: "/hosted-zones", message: "Deleted hosted zone " + zone.domain_name + "." });
                            router.replace("/hosted-zones");
                        }
                    }} />
            )}
        </ContentLayout>
    );
}

function CopyValue({ value, label }: { value: string; label: string }) {
    return (
        <CopyToClipboard variant="inline" textToCopy={value} wrapText
            copyButtonAriaLabel={"Copy " + label} copySuccessText="Copied" copyErrorText="Copy failed" />
    );
}
