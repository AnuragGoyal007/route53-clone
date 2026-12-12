export function domainError(input: string) {
    const domain = input.trim().toLowerCase().replace(/\.$/, "");
    if (!domain) return "Enter a domain name.";
    if (domain.length > 253) return "Use 253 characters or fewer.";
    const label = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
    if (!domain.split(".").every(part => label.test(part))) {
        return "Use 1–63 letters, digits or hyphens per label. Each label must start and end with a letter or digit.";
    }
    return "";
}

export function zonePath(id: string) {
    return "/hosted-zones/" + encodeURIComponent(id);
}
