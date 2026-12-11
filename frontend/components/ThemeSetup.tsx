"use client";

import { useEffect } from "react";
import { applyTheme } from "@cloudscape-design/components/theming";

import { setThemeMode } from "@/lib/appearance";

export default function ThemeSetup() {
    useEffect(() => {
        const { reset } = applyTheme({
            selector: "body",
            theme: {
                tokens: {
                    colorBackgroundButtonPrimaryDefault: {
                        light: "#ff9900",
                        dark: "#ff9900",
                    },
                    colorBackgroundButtonPrimaryHover: {
                        light: "#ec8b00",
                        dark: "#ffad33",
                    },
                    colorBackgroundButtonPrimaryActive: {
                        light: "#db7c00",
                        dark: "#ec8b00",
                    },
                    colorTextButtonPrimaryDefault: "#16191f",
                    colorTextButtonPrimaryHover: "#16191f",
                    colorTextButtonPrimaryActive: "#16191f",
                },
            },
        });

        const savedTheme = localStorage.getItem(
            "route53-theme"
        );

        setThemeMode(
            savedTheme === "dark" ? "dark" : "light"
        );

        return () => reset();
    }, []);

    return null;
}