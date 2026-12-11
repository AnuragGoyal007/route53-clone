"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

import AppLayout from "@cloudscape-design/components/app-layout";
import TopNavigation from "@cloudscape-design/components/top-navigation";
import SideNavigation from "@cloudscape-design/components/side-navigation";
import BreadcrumbGroup from "@cloudscape-design/components/breadcrumb-group";
import Spinner from "@cloudscape-design/components/spinner";
import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import SpaceBetween from "@cloudscape-design/components/space-between";

import { authApi, ApiError, type User } from "@/lib/api";
import { toggleThemeMode } from "@/lib/appearance";


const navigationItems = [
    {
        type: "link" as const,
        text: "Dashboard",
        href: "/dashboard",
    },
    {
        type: "link" as const,
        text: "Hosted zones",
        href: "/hosted-zones",
    },
    {
        type: "link" as const,
        text: "Health checks",
        href: "/health-checks",
    },
    {
        type: "link" as const,
        text: "Traffic policies",
        href: "/traffic-policies",
    },
    {
        type: "divider" as const,
    },
    {
        type: "link" as const,
        text: "Resolver",
        href: "/resolver",
    },
    {
        type: "link" as const,
        text: "Profiles",
        href: "/profiles",
    },
];

const pageNames: Record<string, string> = {
    dashboard: "Dashboard",
    "hosted-zones": "Hosted zones",
    "health-checks": "Health checks",
    "traffic-policies": "Traffic policies",
    resolver: "Resolver",
    profiles: "Profiles",
};

export default function ConsoleLayout({
    children,
}: {
    children: ReactNode;
}) {
    const router = useRouter();
    const pathname = usePathname();

    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [navigationOpen, setNavigationOpen] = useState(true);

    useEffect(() => {
        let active = true;

        authApi
            .me()
            .then((data) => {
                if (active) {
                    setUser(data);
                    setLoading(false);
                }
            })
            .catch((err) => {
                if (!active) return;

                if (err instanceof ApiError && err.status === 401) {
                    router.replace("/login");
                } else {
                    setError("Unable to connect to the backend.");
                    setLoading(false);
                }
            });

        return () => {
            active = false;
        };
    }, [router]);

    async function handleLogout() {
        try {
            await authApi.logout();
            router.replace("/login");
        } catch {
            setError("Logout failed. Please try again.");
        }
    }

    if (loading) {
        return (
            <div className="session-loading">
                <Spinner size="large" />
            </div>
        );
    }

    if (!user) {
        return (
            <div className="session-loading">
                <SpaceBetween size="m">
                    <Alert type="error">
                        {error || "Unable to verify session"}
                    </Alert>

                    <Button onClick={() => window.location.reload()}>
                        Retry
                    </Button>

                    <Button onClick={() => router.replace("/login")}>
                        Return to sign in
                    </Button>
                </SpaceBetween>
            </div>
        );
    }

    const section = pathname.split("/")[1] || "dashboard";

    const currentPage =
        pageNames[section] || "Route 53";

    const activeHref = `/${section}`;

    const isZoneDetails =
        section === "hosted-zones" &&
        pathname.split("/").filter(Boolean).length > 1;

    const breadcrumbItems = [
        {
            text: "Route 53",
            href: "/dashboard",
        },
        {
            text: currentPage,
            href: activeHref,
        },
        ...(isZoneDetails
            ? [
                {
                    text: "Records",
                    href: pathname,
                },
            ]
            : []),
    ];

    return (
        <>
            <header id="console-header">
                <TopNavigation
                    identity={{
                        href: "/hosted-zones",
                        title: "aws | Route 53",
                    }}
                    utilities={[
                        {
                            type: "menu-dropdown",
                            text: user.display_name,
                            description: "Demo account",
                            iconName: "user-profile",
                            items: [
                                {
                                    id: "theme",
                                    text: "Toggle light/dark mode",
                                },
                                {
                                    id: "logout",
                                    text: "Sign out",
                                },
                            ],
                            onItemClick: ({ detail }) => {
                                if (detail.id === "theme") {
                                    toggleThemeMode();
                                }

                                if (detail.id === "logout") {
                                    void handleLogout();
                                }
                            },
                        },
                    ]}
                    i18nStrings={{
                        overflowMenuTriggerText: "More",
                        overflowMenuTitleText: "All",
                        overflowMenuBackIconAriaLabel: "Back",
                        overflowMenuDismissIconAriaLabel: "Close",
                    }}
                />
            </header>

            <AppLayout
                headerSelector="#console-header"
                navigationWidth={240}
                navigationOpen={navigationOpen}
                onNavigationChange={({ detail }) =>
                    setNavigationOpen(detail.open)
                }
                toolsHide
                contentType="table"
                navigation={
                    <SideNavigation
                        activeHref={activeHref}
                        header={{
                            href: "/dashboard",
                            text: "Route 53",
                        }}
                        items={navigationItems}
                        onFollow={(event) => {
                            if (!event.detail.external) {
                                event.preventDefault();
                                router.push(event.detail.href);
                            }
                        }}
                    />
                }
                breadcrumbs={
                    <BreadcrumbGroup
                        items={breadcrumbItems}
                        onFollow={(event) => {
                            event.preventDefault();
                            router.push(event.detail.href);
                        }}
                        ariaLabel="Breadcrumbs"
                    />
                }
                notifications={
                    error ? (
                        <Alert
                            type="error"
                            dismissible
                            onDismiss={() => setError("")}
                        >
                            {error}
                        </Alert>
                    ) : undefined
                }
                content={children}
                ariaLabels={{
                    navigation: "Navigation",
                    navigationToggle: "Open navigation",
                    navigationClose: "Close navigation",
                    notifications: "Notifications",
                }}
            />
        </>
    );
}