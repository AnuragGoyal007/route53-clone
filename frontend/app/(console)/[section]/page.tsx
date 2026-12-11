"use client";

import { useParams } from "next/navigation";

import Header from "@cloudscape-design/components/header";
import Container from "@cloudscape-design/components/container";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Box from "@cloudscape-design/components/box";
import StatusIndicator from "@cloudscape-design/components/status-indicator";

const titles: Record<string, string> = {
    dashboard: "Dashboard",
    "health-checks": "Health checks",
    "traffic-policies": "Traffic policies",
    resolver: "Resolver",
    profiles: "Profiles",
};

export default function PlaceholderPage() {
    const { section } = useParams<{ section: string }>();

    const title = titles[section];

    if (!title) {
        return (
            <Container>
                <Header variant="h1">Page not found</Header>
            </Container>
        );
    }

    return (
        <SpaceBetween size="l">
            <Header variant="h1">
                {title}
            </Header>

            <Container>
                <Box textAlign="center" padding="xxl">
                    <SpaceBetween size="m">
                        <StatusIndicator type="info">
                            Coming soon
                        </StatusIndicator>

                        <Header variant="h2">
                            {title}
                        </Header>

                        <Box color="text-body-secondary">
                            This section is outside the core
                            functionality of the Route 53 clone.
                        </Box>
                    </SpaceBetween>
                </Box>
            </Container>
        </SpaceBetween>
    );
}