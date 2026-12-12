import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import Checkbox from "@cloudscape-design/components/checkbox";
import KeyValuePairs from "@cloudscape-design/components/key-value-pairs";
import Modal from "@cloudscape-design/components/modal";
import SpaceBetween from "@cloudscape-design/components/space-between";
import { shortcuts } from "@/lib/shortcuts";

interface Props {
    visible: boolean;
    enabled: boolean;
    onChange: (enabled: boolean) => void;
    onDismiss: () => void;
}

export default function KeyboardShortcutsModal({ visible, enabled, onChange, onDismiss }: Props) {
    const rows = shortcuts.map(({ key, description }) => ({
        label: key === "?" ? "?" : "Shift + " + key.toUpperCase(),
        value: description,
    }));

    return (
        <Modal visible={visible} header="Keyboard shortcuts" closeAriaLabel="Close keyboard shortcuts"
            onDismiss={onDismiss} footer={<Box float="right">
                <Button variant="primary" onClick={onDismiss}>Done</Button>
            </Box>}>
            <SpaceBetween size="l">
                <Box>Use the same keys on Windows, macOS and Linux. On a US keyboard, press Shift + / for ?.</Box>
                <KeyValuePairs columns={1} items={[
                    { type: "group", title: "Hosted zones and Records tables", items: rows.slice(0, 4) },
                    { type: "group", title: "Throughout the console", items: [
                        ...rows.slice(4),
                        { label: "Escape", value: "Dismiss a dialog or request to close the record editor" },
                    ] },
                ]} />
                <Box>Shortcuts pause while typing or using a menu or dialog. Table actions pause while editing.</Box>
                <Checkbox checked={enabled} onChange={({ detail }) => onChange(detail.checked)}>
                    Enable console shortcuts for this visit
                </Checkbox>
            </SpaceBetween>
        </Modal>
    );
}
