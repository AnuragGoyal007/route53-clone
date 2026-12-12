"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import Container from "@cloudscape-design/components/container";
import FormField from "@cloudscape-design/components/form-field";
import Header from "@cloudscape-design/components/header";
import Input from "@cloudscape-design/components/input";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Checkbox from "@cloudscape-design/components/checkbox";
import Spinner from "@cloudscape-design/components/spinner";
import { ConsoleFooter } from "@/components/ConsoleHelp";

import { authApi } from "@/lib/api";

export default function LoginPage() {
    const router = useRouter();

    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const [visible, setVisible] = useState(false);
    const [checking, setChecking] = useState(true);

    useEffect(() => {
        let active = true;
        authApi.me().then(() => {
            if (active) router.replace("/hosted-zones");
        }).catch(() => {
            if (active) setChecking(false);
        });
        return () => { active = false; };
    }, [router]);

    if (checking) return (
        <main className="session-loading"><span role="status"><Spinner /> Checking session…</span></main>
    );

    async function handleLogin(event: FormEvent) {
        event.preventDefault();
        if (loading || !username || !password) return;

        setError("");
        setLoading(true);

        try {
            await authApi.login(username, password);

            router.replace("/hosted-zones");
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to sign in"
            );
            setLoading(false);
        }
    }

    return (
        <div className="login-page">
            <title>Sign in | Route 53 Demo</title>
            <header className="login-header">
                Route 53 · Demo
            </header>

            <main className="login-content">
                <SpaceBetween size="l">
                    <Header variant="h1">
                        Sign in to the demo
                    </Header>

                    <Alert type="info" header="Educational simulation">
                        <SpaceBetween size="s">
                            <div>Use only the demo account. Never enter real AWS credentials.</div>
                            <div>Username <strong>demo</strong> · Password <strong>demo123</strong></div>
                            <Button disabled={loading} onClick={() => {
                                setUsername("demo");
                                setPassword("demo123");
                                setError("");
                            }}>Fill demo credentials</Button>
                        </SpaceBetween>
                    </Alert>
                    <Container>
                        <form onSubmit={handleLogin}>
                            <SpaceBetween size="l">
                                {error && (
                                    <Alert type="error" statusIconAriaLabel="Error">
                                        {error}
                                    </Alert>
                                )}

                                <FormField label="Username">
                                    <Input
                                        name="username" autoComplete={false} disabled={loading}
                                        value={username}
                                        onChange={({ detail }) =>
                                            setUsername(detail.value)
                                        }
                                        placeholder="Enter username"
                                    />
                                </FormField>

                                <FormField label="Password">
                                    <Input
                                        name="password" autoComplete={false} disabled={loading}
                                        type={visible ? "text" : "password"}
                                        value={password}
                                        onChange={({ detail }) =>
                                            setPassword(detail.value)
                                        }
                                        placeholder="Enter password"
                                    />
                                </FormField>

                                <Checkbox checked={visible} disabled={loading}
                                    onChange={({ detail }) => setVisible(detail.checked)}>
                                    Show password
                                </Checkbox>
                                <Button
                                    variant="primary"
                                    formAction="submit"
                                    loading={loading}
                                    disabled={loading || !username || !password}
                                    fullWidth
                                >
                                    Sign in
                                </Button>
                            </SpaceBetween>
                        </form>
                    </Container>
                </SpaceBetween>
            </main>

            <ConsoleFooter />
        </div>
    );
}