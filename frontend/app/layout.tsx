import type { Metadata } from "next";
import "@cloudscape-design/global-styles/index.css";
import "./globals.css";
import ThemeSetup from "@/components/ThemeSetup";

export const metadata: Metadata = {
  title: "Route 53 | Management Console",
  description: "AWS Route 53 Clone",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <ThemeSetup />
        {children}
      </body>
    </html>
  );
}