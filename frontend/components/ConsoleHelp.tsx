import { createContext, useContext } from "react";
import HelpPanel from "@cloudscape-design/components/help-panel";
import Link from "@cloudscape-design/components/link";
import Popover from "@cloudscape-design/components/popover";
import { zoneGuide } from "@/lib/navigation";

const guide = "https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/";
const recordGuide = guide + "ResourceRecordTypes.html";
const fields = guide + "resource-record-sets-values-basic.html";
const topics = {
    zones: {
        title: "Hosted zones",
        text: "A hosted zone groups DNS records for a domain and its subdomains. For example, the example.com zone can contain www.example.com and mail.example.com. This demo stores records in its own database and does not publish DNS changes.",
        href: zoneGuide,
    },
    visibility: {
        title: "Public and private hosted zones",
        text: "Public zones answer DNS queries from the internet. Private zones answer queries within associated virtual private clouds (VPCs). This demo saves your choice without connecting to a network.",
        href: zoneGuide,
    },
    types: {
        title: "DNS record types",
        text: "A and AAAA point to IPv4 and IPv6 addresses. CNAME points to another name. MX routes email, TXT stores text and NS delegates a subdomain. PTR maps an address back to a name, SRV locates a service and CAA identifies permitted certificate authorities.",
        href: recordGuide,
    },
    name: {
        title: "Record names",
        text: "Enter a label such as www to create www.example.com in the example.com zone. Leave the field blank for the zone root. Check the suffix beside the field before saving.",
        href: fields,
    },
    values: {
        title: "Record values",
        text: "Enter one answer per line in the format required by the record type. An A record accepts IPv4 addresses such as 192.0.2.10. A CNAME accepts a single target name.",
        href: fields,
    },
    ttl: {
        title: "Time to live (TTL)",
        text: "TTL is the number of seconds a DNS resolver may cache an answer. A TTL of 300 means five minutes. A shorter TTL lets resolvers pick up changes sooner but can increase queries.",
        href: fields,
    },
    routing: {
        title: "Simple routing",
        text: "Simple routing returns the values for a matching record without choosing a destination based on location or health. This simulation supports simple, non-alias records only.",
        href: guide + "routing-policy.html",
    },
    servers: {
        title: "Name servers",
        text: "Name servers answer queries for a zone. Its root NS record lists the authoritative servers. The names shown here are simulated and should not be used at your registrar.",
        href: guide + "SOA-NSrecords.html",
    },
    protected: {
        title: "Protected NS and SOA records",
        text: "Each zone starts with a root NS record listing its name servers and an SOA record containing zone authority and timing information. This demo protects both from edits and deletion. Deselect them before deleting other records.",
        href: guide + "SOA-NSrecords.html",
    },
};

export type Topic = keyof typeof topics;
export const HelpContext = createContext<((topic: Topic) => void) | null>(null);

function Documentation({ topic }: { topic: Topic }) {
    return <Link external href={topics[topic].href}>AWS documentation</Link>;
}

export function ConsoleHelp({ topic }: { topic: Topic }) {
    return (
        <HelpPanel header={<h2>{topics[topic].title}</h2>} footer={<Documentation topic={topic} />}>
            <p>{topics[topic].text}</p>
        </HelpPanel>
    );
}

export function Info({ topic }: { topic: Topic }) {
    const open = useContext(HelpContext);
    const { title, text } = topics[topic];
    // Keep the editor in its split panel instead of opening a competing drawer.
    if (!open) return (
        <Popover header={title} dismissAriaLabel="Close help" renderWithPortal
            triggerAriaLabel={"Info about " + title} content={<><p>{text}</p><Documentation topic={topic} /></>}>
            Info
        </Popover>
    );
    return <Link variant="info" href={topics[topic].href} ariaLabel={"Info about " + title}
        onFollow={event => { event.preventDefault(); open(topic); }}>Info</Link>;
}

export function ConsoleFooter() {
    return (
        <footer className="console-footer">
            <span>Educational simulation · Unaffiliated with AWS</span>
            <Link external href={guide + "Welcome.html"}>Route 53 guide</Link>
            <Link external href={recordGuide}>Record types</Link>
        </footer>
    );
}
