"use client";

import { createContext, useRef, useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

import SplitPanel from "@cloudscape-design/components/split-panel";
import Modal from "@cloudscape-design/components/modal";
import { ConsoleHelp, ConsoleFooter, HelpContext, type Topic } from "./ConsoleHelp";
import { DraftContext } from "./useUnsavedChanges";
import AppLayout, { type AppLayoutProps } from "@cloudscape-design/components/app-layout";
import KeyboardShortcutsModal from "./KeyboardShortcutsModal";
import { ShortcutContext, useKeyboardShortcuts } from "./useKeyboardShortcuts";
import GlobalNavigation from "./GlobalNavigation";
import { I18nProvider } from "@cloudscape-design/components/i18n";
import messages from "@cloudscape-design/components/i18n/messages/all.en";
import SideNavigation from "@cloudscape-design/components/side-navigation";
import BreadcrumbGroup from "@cloudscape-design/components/breadcrumb-group";
import Spinner from "@cloudscape-design/components/spinner";
import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import SpaceBetween from "@cloudscape-design/components/space-between";

import { authApi, ApiError, type User } from "@/lib/api";
import { navigationItems, pageNames } from "@/lib/navigation";

type EditorHost = {
    target: HTMLDivElement | null;
    setClose: React.Dispatch<React.SetStateAction<(() => void) | null>>;
};
export const RecordEditorContext = createContext<EditorHost>({ target: null, setClose: () => {} });

type ZoneNotice = { path: string; message: string };
export const ZoneNoticeContext = createContext<(notice: ZoneNotice) => void>(() => {});

type ZoneLabel = { id: string; domain_name: string };
export const ZoneLabelContext = createContext<(zone: ZoneLabel) => void>(() => {});

export default function ConsoleLayout({
    children,
}: {
    children: ReactNode;
}) {
    const router = useRouter();
    const pathname = usePathname();

    const layout = useRef<AppLayoutProps.Ref>(null);
    const [help, setHelp] = useState<Topic | null>(null);
    const [dirty, setDirty] = useState(false);
    const [pending, setPending] = useState<(() => void) | null>(null);
    function leave(action: () => void) {
        if (dirty) setPending(() => action);
        else action();
    }
    function navigate(href: string) {
        if (href !== pathname) leave(() => router.push(href));
    }

    const [panelSize, setPanelSize] = useState(460);
    const [target, setTarget] = useState<HTMLDivElement | null>(null);
    const [closeEditor, setClose] = useState<(() => void) | null>(null);
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState<ZoneNotice | null>(null);
    const [previousPath, setPreviousPath] = useState(pathname);
    if (previousPath !== pathname) {
        setPreviousPath(pathname);
        setHelp(null);
        if (notice?.path !== pathname) setNotice(null);
    }
    const [zone, setZone] = useState<ZoneLabel | null>(null);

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

    const [shortcutsOpen, setShortcutsOpen] = useState(false);
    const [shortcutsEnabled, setShortcutsEnabled] = useState(true);
    const registerShortcuts = useKeyboardShortcuts(
        !!user && !pending && !shortcutsOpen, shortcutsEnabled, dirty, () => setShortcutsOpen(true)
    );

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
                <span role="status"><Spinner /> Checking session…</span>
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

    const zoneName = zone && zone.id === pathname.split("/")[2] ? zone.domain_name : "Hosted zone";
    const creatingRecord = isZoneDetails && pathname.endsWith("/create-record");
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
                    text: pathname === "/hosted-zones/create"
                        ? "Create hosted zone"
                        : zoneName,
                    href: creatingRecord ? pathname.slice(0, -"/create-record".length) : pathname,
                },
            ]
            : []),
        ...(creatingRecord ? [{ text: "Create record", href: pathname }] : []),
    ];

    return (
        <I18nProvider locale="en" messages={[messages]}>
            <title>{breadcrumbItems.at(-1)?.text + (creatingRecord ? " | " + zoneName : "") + " | Route 53 Demo"}</title>
            <GlobalNavigation account={user.display_name} navigate={navigate} onLogout={() => leave(handleLogout)}
                onShortcuts={() => requestAnimationFrame(() => setShortcutsOpen(true))} />
            <KeyboardShortcutsModal visible={shortcutsOpen} enabled={shortcutsEnabled}
                onChange={setShortcutsEnabled} onDismiss={() => setShortcutsOpen(false)} />
            <AppLayout
                headerSelector="#console-header"
                navigationWidth={240}
                ref={layout}
                footerSelector="#console-footer"
                toolsHide={!!closeEditor}
                toolsOpen={!!help && !closeEditor}
                tools={<ConsoleHelp topic={help ?? "zones"} />}
                onToolsChange={({ detail }) => setHelp(detail.open ? (creatingRecord ? "types" : "zones") : null)}
                splitPanelOpen={!!closeEditor}
                splitPanelPreferences={{ position: "side" }}
                splitPanelSize={panelSize}
                onSplitPanelResize={({ detail }) => setPanelSize(detail.size)}
                onSplitPanelToggle={({ detail }) => { if (!detail.open) closeEditor?.(); }}
                splitPanel={closeEditor ? (
                    <SplitPanel header="Edit record" closeBehavior="hide" hidePreferencesButton
                        i18nStrings={{ closeButtonAriaLabel: "Close record editor" }}>
                        <div ref={setTarget} />
                    </SplitPanel>
                ) : undefined}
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
                                navigate(event.detail.href);
                            }
                        }}
                    />
                }
                breadcrumbs={
                    <BreadcrumbGroup
                        items={breadcrumbItems}
                        onFollow={(event) => {
                            event.preventDefault();
                            navigate(event.detail.href);
                        }}
                        ariaLabel="Breadcrumbs"
                    />
                }
                notifications={
                    error ? (
                        <Alert
                            type="error"
                            dismissible dismissAriaLabel="Dismiss error"
                            onDismiss={() => setError("")}
                        >
                            {error}
                        </Alert>
                    ) : notice?.path === pathname ? (
                        <Alert type="success" dismissible dismissAriaLabel="Dismiss success" onDismiss={() => setNotice(null)}>
                            {notice.message}
                        </Alert>
                    ) : undefined
                }
                content={
                    <ZoneNoticeContext.Provider value={setNotice}>
                        <ZoneLabelContext.Provider value={setZone}>
                            <RecordEditorContext.Provider value={{ target, setClose }}>
                                <DraftContext.Provider value={{ setDirty, leave }}>
                                    <HelpContext.Provider value={closeEditor ? null : topic => {
                                        setHelp(topic);
                                        requestAnimationFrame(() => layout.current?.focusToolsClose());
                                    }}>
                                        <ShortcutContext.Provider value={registerShortcuts}>
                                            {children}
                                        </ShortcutContext.Provider>
                                    </HelpContext.Provider>
                                </DraftContext.Provider>
                            </RecordEditorContext.Provider>
                        </ZoneLabelContext.Provider>
                    </ZoneNoticeContext.Provider>
                }
                ariaLabels={{
                    tools: "Contextual help",
                    toolsToggle: "Open help",
                    toolsClose: "Close help",
                    navigation: "Navigation",
                    navigationToggle: "Open navigation",
                    navigationClose: "Close navigation",
                    notifications: "Notifications",
                }}
            />
            <div id="console-footer"><ConsoleFooter /></div>
            <Modal visible={!!pending} header="Discard unsaved changes?" closeAriaLabel="Close"
                onDismiss={() => setPending(null)}
                footer={<SpaceBetween direction="horizontal" size="xs" alignItems="end">
                    <Button variant="link" onClick={() => setPending(null)}>Keep editing</Button>
                    <Button variant="primary" onClick={() => {
                        setPending(null);
                        pending?.();
                    }}>Discard changes</Button>
                </SpaceBetween>}>
                Leaving this form will discard your changes.
            </Modal>
        </I18nProvider>
    );
}