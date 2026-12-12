export const shortcuts = [
    { key: "n", action: "create", description: "Create a hosted zone or record" },
    { key: "e", action: "edit", description: "Edit one selected, editable zone or record" },
    { key: "r", action: "refresh", description: "Refresh the table" },
    { key: "s", action: "search", description: "Focus the table filter" },
    { key: "d", action: "theme", description: "Switch between light and dark mode" },
    { key: "?", action: "help", description: "Show keyboard shortcuts" },
] as const;

type Action = typeof shortcuts[number]["action"];
type Handler = () => void;
export interface TableShortcuts {
    busy: boolean;
    create: Handler;
    edit?: Handler;
    refresh: Handler;
    search: Handler;
    closeEditor?: Handler;
}

interface Context {
    table?: TableShortcuts;
    overlayOpen: () => boolean;
    dirty: boolean;
    enabled: boolean;
    theme: Handler;
    help: Handler;
}

export function matchShortcut(event: KeyboardEvent): Action | "escape" | undefined {
    if (event.repeat || event.defaultPrevented || event.isComposing || event.keyCode === 229 ||
        event.ctrlKey || event.altKey || event.metaKey || event.getModifierState("AltGraph")) return;
    if (event.key === "Escape" && !event.shiftKey) return "escape";
    if (!event.shiftKey && event.key !== "?") return;
    return shortcuts.find(item => item.key === event.key.toLowerCase())?.action;
}

const editable = [
    "input", "textarea", "select", "[contenteditable]:not([contenteditable=false])",
    '[role="textbox"]', '[role="combobox"]', '[role="searchbox"]', '[role="spinbutton"]',
    '[role="listbox"]', '[role="menu"]', '[role="dialog"]', '[role="alertdialog"]',
].join(",");

export function isEditable(target: Element) {
    return !!target.closest(editable) || (target as HTMLElement).isContentEditable === true;
}

export function dispatchShortcut(event: KeyboardEvent, context: Context) {
    const action = matchShortcut(event);
    const { table, overlayOpen, dirty, enabled } = context;
    if (!action || table?.busy || !enabled) return;
    if (event.composedPath().some(node => node instanceof Element && isEditable(node))) return;

    let handler: Handler | undefined;
    if (action === "theme" || action === "help") handler = context[action];
    else if (action === "escape") handler = table?.closeEditor;
    else if (!dirty && !table?.closeEditor) handler = table?.[action];

    if (!handler || overlayOpen()) return;
    event.preventDefault();
    handler();
}
