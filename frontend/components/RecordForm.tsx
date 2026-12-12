import Button from "@cloudscape-design/components/button";
import ColumnLayout from "@cloudscape-design/components/column-layout";
import FormField from "@cloudscape-design/components/form-field";
import Input from "@cloudscape-design/components/input";
import Link from "@cloudscape-design/components/link";
import Select from "@cloudscape-design/components/select";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Textarea from "@cloudscape-design/components/textarea";
import {
    descriptions, recordSuffix, recordTypes, ttlPresets, valueExamples,
    type RecordDraft, type RecordErrors,
} from "@/lib/recordForm";

interface RecordFormProps {
    editing?: boolean;
    zoneName: string;
    draft: RecordDraft;
    errors: RecordErrors;
    disabled: boolean;
    onChange: (draft: RecordDraft) => void;
}

const docs = "https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/";
const simple = { label: "Simple routing", value: "Simple" };

export default function RecordForm({ editing = false, zoneName, draft, errors, disabled, onChange }: RecordFormProps) {
    const suffix = recordSuffix(draft.name, zoneName);
    const example = valueExamples[draft.type];

    return (
        <SpaceBetween size="l">
            <ColumnLayout columns={editing ? 1 : 2}>
                <FormField label="Record name" errorText={errors.name}
                    constraintText={editing ? "Leave blank for the zone root." : "Leave blank to create a record at the zone root."}>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        <div style={{ flex: "1 1 120px", minWidth: 0 }}>
                            <Input autoFocus={editing} value={draft.name} placeholder="www" disabled={disabled}
                                onChange={({ detail }) => onChange({ ...draft, name: detail.value })} />
                        </div>
                        {suffix && <span style={{ overflowWrap: "anywhere" }}>{suffix}</span>}
                    </div>
                </FormField>
                <FormField label="Record type" info={
                    <Link variant="info" external href={docs + "ResourceRecordTypes.html"}>Info</Link>
                }>
                    <Select options={recordTypes} disabled={disabled}
                        selectedOption={recordTypes.find(item => item.value === draft.type) ?? null}
                        onChange={({ detail }) => onChange({
                            ...draft, type: detail.selectedOption.value as RecordDraft["type"],
                        })} />
                </FormField>
            </ColumnLayout>
            <FormField label="Value" errorText={errors.values}
                description={descriptions[draft.type] + (draft.type === "CNAME" ? "" : " Use one value per line.")}
                constraintText={"Example: " + example}>
                <Textarea rows={4} value={draft.values} placeholder={example} disabled={disabled}
                    onChange={({ detail }) => onChange({ ...draft, values: detail.value })} />
            </FormField>
            <ColumnLayout columns={editing ? 1 : 2}>
                <FormField label="TTL (seconds)" errorText={errors.ttl}
                    description="How long DNS resolvers can cache this record.">
                    <SpaceBetween size="xs">
                        <Input type="number" value={draft.ttl} disabled={disabled}
                            onChange={({ detail }) => onChange({ ...draft, ttl: detail.value })} />
                        <SpaceBetween direction="horizontal" size="xs">
                            {ttlPresets.map(({ label, seconds }) => (
                                <Button key={seconds} formAction="none" disabled={disabled}
                                    onClick={() => onChange({ ...draft, ttl: String(seconds) })}>
                                    {label}
                                </Button>
                            ))}
                        </SpaceBetween>
                    </SpaceBetween>
                </FormField>
                <FormField label="Routing policy"
                    description={editing ? "Alias: No" : "This simulation supports simple, non-alias records."}
                    info={<Link variant="info" external href={docs + "routing-policy.html"}>Info</Link>}>
                    <Select selectedOption={simple} options={[simple]} disabled />
                </FormField>
            </ColumnLayout>
        </SpaceBetween>
    );
}
