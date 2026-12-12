import { createContext, useContext, useEffect } from "react";

export const DraftContext = createContext<{
    setDirty: (dirty: boolean) => void;
    leave: (action: () => void) => void;
}>({
    setDirty: () => {},
    leave: (action: () => void) => action(),
});

export function useUnsavedChanges(dirty: boolean) {
    const { setDirty } = useContext(DraftContext);
    useEffect(() => {
        if (!dirty) return;
        setDirty(true);
        function warn(event: BeforeUnloadEvent) {
            event.preventDefault();
            event.returnValue = true;
        }
        window.addEventListener("beforeunload", warn);
        return () => {
            setDirty(false);
            window.removeEventListener("beforeunload", warn);
        };
    }, [dirty, setDirty]);
}
