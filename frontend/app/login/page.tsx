"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import Container from "@cloudscape-design/components/container";
import FormField from "@cloudscape-design/components/form-field";
import Header from "@cloudscape-design/components/header";
import Input from "@cloudscape-design/components/input";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Box from "@cloudscape-design/components/box";

import { authApi } from "@/lib/api";

export default function LoginPage() {
    const router = useRouter();

    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    async function handleLogin(event: FormEvent) {
        event.preventDefault();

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
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="login-page">
            <header className="login-header">
                aws | Route 53
            </header>

            <main className="login-content">
                <SpaceBetween size="l">
                    <Header variant="h1">
                        Sign in to Route 53
                    </Header>

                    <Container>
                        <form onSubmit={handleLogin}>
                            <SpaceBetween size="l">
                                {error && (
                                    <Alert type="error">
                                        {error}
                                    </Alert>
                                )}

                                <FormField label="Username">
                                    <Input
                                        value={username}
                                        onChange={({ detail }) =>
                                            setUsername(detail.value)
                                        }
                                        placeholder="Enter username"
                                    />
                                </FormField>

                                <FormField label="Password">
                                    <Input
                                        type="password"
                                        value={password}
                                        onChange={({ detail }) =>
                                            setPassword(detail.value)
                                        }
                                        placeholder="Enter password"
                                    />
                                </FormField>

                                <Button
                                    variant="primary"
                                    formAction="submit"
                                    loading={loading}
                                    disabled={!username || !password}
                                    fullWidth
                                >
                                    Sign in
                                </Button>
                            </SpaceBetween>
                        </form>
                    </Container>

                    <Alert type="info" header="Demo credentials">
                        <SpaceBetween size="xs">
                            <Box>Username: demo</Box>
                            <Box>Password: demo123</Box>
                            <Box>
                                This is a simulated console.
                                Do not enter real AWS credentials.
                            </Box>
                        </SpaceBetween>
                    </Alert>
                </SpaceBetween>
            </main>

            <footer className="login-footer">
                Route 53 Clone — Full Stack Assignment.
                Not affiliated with Amazon Web Services.
            </footer>
        </div>
    );
}