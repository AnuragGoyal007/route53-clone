"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import TopNavigation from "@cloudscape-design/components/top-navigation";
import Autosuggest from "@cloudscape-design/components/autosuggest";
import ButtonDropdown from "@cloudscape-design/components/button-dropdown";
import { ApiError, zonesApi, type HostedZone } from "@/lib/api";
import { toggleThemeMode } from "@/lib/appearance";
import { pageNames, zoneGuide } from "@/lib/navigation";

const pages = Object.entries(pageNames).map(([section, label]) => ({
    label,
    value: label,
    href: "/" + section,
}));

export default function GlobalNavigation({ account, onLogout, navigate, onShortcuts }: {
    navigate: (href: string) => void;
    onShortcuts: () => void;
    account: string;
    onLogout: () => void;
}) {
    const router = useRouter();
    const [query, setQuery] = useState("");
    const [zones, setZones] = useState<HostedZone[]>([]);
    const [status, setStatus] = useState<"finished" | "loading" | "error">("finished");

    async function refreshSearch() {
        if (status === "loading") return;
        setStatus("loading");
        try {
            setZones(await zonesApi.list());
            setStatus("finished");
        } catch (error) {
            if (error instanceof ApiError && error.status === 401) router.replace("/login");
            setStatus("error");
        }
    }

    const options = [
        { label: "Route 53 pages", options: pages },
        {
            label: "Hosted zones",
            options: zones.map(zone => ({
                label: zone.domain_name,
                value: zone.domain_name,
                description: zone.zone_type + " · " + zone.id,
                href: "/hosted-zones/" + zone.id,
            })),
        },
    ];

    return (
        <div id="console-header">
            <TopNavigation
                identity={{
                    title: "Route 53 · Demo",
                    href: "/hosted-zones",
                    onFollow: event => {
                        event.preventDefault();
                        navigate("/hosted-zones");
                    },
                }}
                search={
                    <div className="console-search">
                        <ButtonDropdown
                            iconName="grid-view"
                            items={pages.map(page => ({ id: page.href, text: page.label }))}
                            onItemClick={({ detail }) => navigate(detail.id)}
                            expandToViewport
                        >
                            Services
                        </ButtonDropdown>
                        <div className="console-query">
                            <Autosuggest
                                ariaLabel="Search pages and hosted zones"
                                placeholder="Search"
                                hideEnteredTextOption
                                value={query}
                                options={options}
                                onFocus={refreshSearch}
                                onChange={({ detail }) => setQuery(detail.value)}
                                onSelect={({ detail }) => {
                                    const selected = detail.selectedOption;
                                    if (selected && "href" in selected && typeof selected.href === "string") {
                                        navigate(selected.href);
                                        setQuery("");
                                    }
                                }}
                                statusType={status}
                                loadingText="Loading zones"
                                errorText="Could not load zones"
                                empty="No matching pages or zones"
                                expandToViewport
                            />
                        </div>
                    </div>
                }
                utilities={[
                    {
                        type: "menu-dropdown", iconName: "command-prompt", ariaLabel: "CloudShell",
                        items: [{ id: "shell", text: "CloudShell unavailable in demo", disabled: true }],
                    },
                    {
                        type: "menu-dropdown", iconName: "notification", ariaLabel: "Notifications",
                        items: [{ id: "notifications", text: "Account alerts unavailable in demo", disabled: true }],
                    },
                    {
                        type: "button", iconName: "support", ariaLabel: "Hosted zones documentation",
                        href: zoneGuide, target: "_blank", rel: "noopener noreferrer",
                    },
                    {
                        type: "menu-dropdown", iconName: "settings", ariaLabel: "Settings",
                        items: [
                            { id: "theme", text: "Toggle light/dark mode" },
                            { id: "shortcuts", text: "Keyboard shortcuts" },
                        ],
                        onItemClick: ({ detail }) => {
                            if (detail.id === "shortcuts") onShortcuts();
                            else toggleThemeMode();
                        },
                    },
                    {
                        type: "menu-dropdown", text: "Global",
                        items: [{ id: "region", text: "Route 53 is a global service", disabled: true }],
                    },
                    {
                        type: "menu-dropdown", text: account, iconName: "user-profile",
                        description: "Educational simulation · Unaffiliated with AWS",
                        items: [
                            { id: "theme", text: "Toggle light/dark mode" },
                            { id: "logout", text: "Sign out" },
                        ],
                        onItemClick: ({ detail }) => {
                            if (detail.id === "logout") onLogout();
                            else toggleThemeMode();
                        },
                    },
                ]}
            />
        </div>
    );
}
