"use client";

import { useContext, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import Container from "@cloudscape-design/components/container";
import ContentLayout from "@cloudscape-design/components/content-layout";
import Form from "@cloudscape-design/components/form";
import FormField from "@cloudscape-design/components/form-field";
import Header from "@cloudscape-design/components/header";
import Input, { type InputProps } from "@cloudscape-design/components/input";
import Link from "@cloudscape-design/components/link";
import Modal from "@cloudscape-design/components/modal";
import RadioGroup from "@cloudscape-design/components/radio-group";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Textarea, { type TextareaProps } from "@cloudscape-design/components/textarea";
import { ZoneNoticeContext } from "@/components/ConsoleLayout";
import { ApiError, zonesApi, type HostedZoneCreate } from "@/lib/api";
import { domainError, zonePath } from "@/lib/hostedZone";
import { zoneGuide } from "@/lib/navigation";

export default function CreateZonePage() {
    const router = useRouter();
    const notify = useContext(ZoneNoticeContext);
    const [domain, setDomain] = useState("");
    const [description, setDescription] = useState("");
    const [type, setType] = useState<HostedZoneCreate["zone_type"]>("Public");
    const [validate, setValidate] = useState(false);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [discard, setDiscard] = useState(false);
    const pending = useRef(false);
    const domainInput = useRef<InputProps.Ref>(null);
    const descriptionInput = useRef<TextareaProps.Ref>(null);
    const dirty = Boolean(domain || description || type === "Private");
    const invalidDomain = domainError(domain);
    const tooLong = Array.from(description).length > 256;

    useEffect(() => {
        if (!dirty || busy) return;
        function warn(event: BeforeUnloadEvent) {
            event.preventDefault();
            event.returnValue = true;
        }
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [dirty, busy]);

    async function submit(event: FormEvent) {
        event.preventDefault();
        if (pending.current) return;
        setValidate(true);
        setError("");
        if (invalidDomain || tooLong) {
            (invalidDomain ? domainInput : descriptionInput).current?.focus();
            return;
        }
        pending.current = true;
        setBusy(true);
        try {
            const zone = await zonesApi.create({
                domain_name: domain.trim(),
                description,
                zone_type: type,
            });
            const path = zonePath(zone.id);
            notify({ path, message: `Hosted zone ${zone.domain_name} was created successfully.` });
            router.replace(path);
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) {
                router.replace("/login");
                return;
            }
            setError(err instanceof Error ? err.message : "Unable to create hosted zone.");
            pending.current = false;
            setBusy(false);
        }
    }

    function leave() {
        router.replace("/hosted-zones");
    }

    return (
        <ContentLayout header={
            <Header variant="h1" info={<Link variant="info" external href={zoneGuide}>Info</Link>}>
                Create hosted zone
            </Header>
        }>
            <form onSubmit={submit}>
                <Form
                    errorText={error || undefined}
                    actions={
                        <SpaceBetween direction="horizontal" size="xs">
                            <Button formAction="none" variant="link" disabled={busy}
                                onClick={() => dirty ? setDiscard(true) : leave()}>Cancel</Button>
                            <Button variant="primary" formAction="submit" loading={busy} disabled={busy}>
                                Create hosted zone
                            </Button>
                        </SpaceBetween>
                    }
                >
                    <Container header={<Header variant="h2">Hosted zone configuration</Header>}>
                        <SpaceBetween size="l">
                            <FormField label="Domain name"
                                description="Enter the domain or subdomain whose DNS records you want to manage."
                                errorText={validate && invalidDomain || undefined}>
                                <Input ref={domainInput} value={domain} placeholder="example.com" disabled={busy}
                                    onChange={({ detail }) => setDomain(detail.value)} />
                            </FormField>
                            <FormField label={<>Description <i>– optional</i></>}
                                constraintText="Maximum 256 characters."
                                errorText={tooLong ? "Use 256 characters or fewer." : undefined}>
                                <Textarea ref={descriptionInput} rows={3} value={description} disabled={busy}
                                    onChange={({ detail }) => setDescription(detail.value)} />
                            </FormField>
                            <FormField label="Type" info={<Link variant="info" external href={zoneGuide}>Info</Link>}>
                                <RadioGroup value={type}
                                    onChange={({ detail }) => setType(detail.value === "Private" ? "Private" : "Public")}
                                    items={[
                                        { value: "Public", label: "Public hosted zone", disabled: busy,
                                            description: "Manage records for a domain accessible on the internet." },
                                        { value: "Private", label: "Private hosted zone", disabled: busy,
                                            description: "Manage records for a domain within a private network." },
                                    ]} />
                            </FormField>
                            {type === "Private" && (
                                <Alert type="info" header="VPC associations">
                                    This simulation saves the private zone type. VPC associations are unavailable.
                                </Alert>
                            )}
                        </SpaceBetween>
                    </Container>
                </Form>
            </form>
            <Modal visible={discard} header="Discard changes?" onDismiss={() => setDiscard(false)}
                footer={<SpaceBetween direction="horizontal" size="xs" alignItems="end">
                    <Button variant="link" onClick={() => setDiscard(false)}>Keep editing</Button>
                    <Button variant="primary" onClick={leave}>Discard changes</Button>
                </SpaceBetween>}>
                Your hosted zone configuration will be lost.
            </Modal>
        </ContentLayout>
    );
}
