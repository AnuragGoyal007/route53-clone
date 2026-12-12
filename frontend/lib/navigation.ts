export const pageNames: Record<string, string> = {
    dashboard: "Dashboard",
    "hosted-zones": "Hosted zones",
    "health-checks": "Health checks",
    "traffic-policies": "Traffic policies",
    "policy-records": "Policy records",
    "registered-domains": "Registered domains",
    requests: "Requests",
    resolver: "Resolver",
    profiles: "Profiles",
};

function page(section: string) {
    return { type: "link" as const, href: "/" + section, text: pageNames[section] };
}

export const navigationItems = [
    page("dashboard"),
    page("hosted-zones"),
    page("health-checks"),
    {
        type: "section" as const,
        text: "Traffic flow",
        items: [page("traffic-policies"), page("policy-records")],
    },
    {
        type: "section" as const,
        text: "Domains",
        items: [page("registered-domains"), page("requests")],
    },
    { type: "divider" as const },
    page("resolver"),
    page("profiles"),
];

export const zoneGuide = "https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/hosted-zones-working-with.html";
