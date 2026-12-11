import {
    applyMode,
    Mode,
} from "@cloudscape-design/global-styles";

export type ThemeMode = "light" | "dark";

export function setThemeMode(mode: ThemeMode) {
    applyMode(
        mode === "dark" ? Mode.Dark : Mode.Light
    );

    document.body.dataset.route53Theme = mode;

    localStorage.setItem("route53-theme", mode);
}

export function toggleThemeMode() {
    const current = localStorage.getItem("route53-theme");

    setThemeMode(
        current === "dark" ? "light" : "dark"
    );
}