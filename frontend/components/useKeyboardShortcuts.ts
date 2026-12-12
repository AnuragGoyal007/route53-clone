import { createContext, useCallback, useContext, useEffect, useEffectEvent, useLayoutEffect, useRef } from "react";
import { toggleThemeMode } from "@/lib/appearance";
import { dispatchShortcut, type TableShortcuts } from "@/lib/shortcuts";

type Register = (table: TableShortcuts) => () => void;
export const ShortcutContext = createContext<Register | null>(null);

export function useTableShortcuts(actions: TableShortcuts) {
    const register = useContext(ShortcutContext);
    // Publish only committed handlers. Unmounting a tab removes its actions.
    useLayoutEffect(() => register?.(actions), [register, actions]);
}

function overlayOpen() {
    const overlays = document.querySelectorAll(
        '[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"],[aria-modal="true"]'
    );
    return Array.from(overlays).some(node =>
        !node.closest('[aria-hidden="true"]') && node.getClientRects().length > 0 &&
        getComputedStyle(node).visibility !== "hidden"
    );
}

export function useKeyboardShortcuts(active: boolean, enabled: boolean, dirty: boolean, help: () => void) {
    const current = useRef<TableShortcuts | undefined>(undefined);
    const register = useCallback<Register>(table => {
        current.current = table;
        return () => {
            if (current.current === table) current.current = undefined;
        };
    }, []);

    const handle = useEffectEvent((event: KeyboardEvent) => {
        if (!active) return;
        dispatchShortcut(event, {
            table: current.current, overlayOpen, dirty, enabled, help, theme: toggleThemeMode,
        });
    });

    useEffect(() => {
        if (!active) return;
        function onKeyDown(event: KeyboardEvent) {
            handle(event);
        }
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [active]);

    return register;
}
