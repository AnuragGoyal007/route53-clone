"use client";

import { ZoneLabelContext } from "@/components/ConsoleLayout";
import { useContext, useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import Header from "@cloudscape-design/components/header";
import Container from "@cloudscape-design/components/container";
import SpaceBetween from "@cloudscape-design/components/space-between";
import ColumnLayout from "@cloudscape-design/components/column-layout";
import Box from "@cloudscape-design/components/box";
import Spinner from "@cloudscape-design/components/spinner";
import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import RecordsPanel from "@/components/RecordsPanel";

import {
    zonesApi,
    ApiError,
    type HostedZone,
} from "@/lib/api";

export default function HostedZoneDetailsPage() {
    const { zoneId } = useParams<{ zoneId: string }>();
    const setZoneLabel = useContext(ZoneLabelContext);
    const router = useRouter();

    const [zone, setZone] = useState<HostedZone | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const handleRecordCountChange = useCallback(
        (count: number) => {
            setZone((previous) =>
                previous
                    ? {
                        ...previous,
                        record_count: count,
                    }
                    : previous
            );
        },
        []
    );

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
        return <Spinner size="large" />;
    }

    if (error || !zone) {
        return (
            <SpaceBetween size="m">
                <Alert type="error">
                    {error || "Hosted zone not found"}
                </Alert>

                <Button
                    onClick={() => router.push("/hosted-zones")}
                >
                    Back to hosted zones
                </Button>
            </SpaceBetween>
        );
    }

    return (
        <SpaceBetween size="l">

            <Header
                variant="h1"
                description={`${zone.zone_type} hosted zone`}
                actions={
                    <Button
                        onClick={() => router.push("/hosted-zones")}
                    >
                        Back to hosted zones
                    </Button>
                }
            >
                {zone.domain_name}
            </Header>

            <Container
                header={<Header variant="h2">Hosted zone details</Header>}
            >
                <ColumnLayout columns={3} variant="text-grid">

                    <div>
                        <Box variant="awsui-key-label">
                            Hosted zone name
                        </Box>
                        <div>{zone.domain_name}</div>
                    </div>

                    <div>
                        <Box variant="awsui-key-label">
                            Type
                        </Box>
                        <div>{zone.zone_type}</div>
                    </div>

                    <div>
                        <Box variant="awsui-key-label">
                            Record count
                        </Box>
                        <div>{zone.record_count}</div>
                    </div>

                    <div>
                        <Box variant="awsui-key-label">
                            Hosted zone ID
                        </Box>
                        <div style={{ overflowWrap: "anywhere" }}>
                            {zone.id}
                        </div>
                    </div>

                    <div>
                        <Box variant="awsui-key-label">
                            Description
                        </Box>
                        <div>{zone.description || "-"}</div>
                    </div>

                </ColumnLayout>
            </Container>

            <RecordsPanel
                key={zone.id}
                zoneId={zone.id}
                zoneName={zone.domain_name}
                onCountChange={handleRecordCountChange}
            />

        </SpaceBetween>
    );
}