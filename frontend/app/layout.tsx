import type { Metadata } from "next";
import "@cloudscape-design/global-styles/index.css";
import "./globals.css";
import ThemeSetup from "@/components/ThemeSetup";

export const metadata: Metadata = {
  description: "Educational DNS management simulation. Unaffiliated with AWS.",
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