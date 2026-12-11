import type { ReactNode } from "react";
import ConsoleLayout from "@/components/ConsoleLayout";

export default function ProtectedLayout({
    children,
}: {
    children: ReactNode;
}) {
    return (
        <ConsoleLayout>
            {children}
        </ConsoleLayout>
    );
}