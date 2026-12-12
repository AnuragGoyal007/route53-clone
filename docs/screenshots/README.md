# Application screenshot checklist

All 12 desktop captures appear in the [root README gallery](../../README.md#application-screenshots). The gallery leads with the core workflows and groups the supporting views under **More views**.

## Capture inventory

- [x] [Demo sign-in](01-login.png.png) — Sign-in form with the demo account notice and Show password checkbox.
- [x] [Hosted zones](02-hosted-zones.png.png) — Hosted zones table with five public zones and the private staging.internal zone.
- [x] [Create a hosted zone](03-create-hosted-zone.png.png) — Hosted zone configuration form with Public hosted zone selected.
- [x] [Hosted zone details](04-hosted-zone-details.png.png) — Expanded details for the public example.com zone with two record sets.
- [x] [DNS records](05-dns-records.png.png) — Records tab for example.com showing NS and SOA values, routing policy and TTLs.
- [x] [Property filters](06-property-filter.png.png) — Hosted zones search field with its property menu open.
- [x] [Table preferences](07-table-preferences.png.png) — Hosted zones preferences with 10 rows per page selected and column visibility controls.
- [x] [Quick Create Record](08-quick-create-record.png.png) — Quick Create form for an A record with four TTL presets and simple routing.
- [x] [Edit a record in the SplitPanel](09-edit-record.png.png) — Edit record panel for test.example.com with value 192.0.2.20 and Save and Cancel buttons.
- [x] [BIND zone file import](10-bind-import.png.png) — Import zone file dialog with example.zone loaded and the original BIND text ready to preview.
- [x] [Keyboard shortcuts](11-keyboard-shortcuts.png.png) — Keyboard shortcuts dialog with table actions, theme toggle and the enable checkbox.
- [x] [Dark mode](12-dark-mode.png.png) — Dark console showing example.com with three record sets and expanded zone details.

## Refreshing the gallery

- Follow the [local setup](../../README.md#local-installation) with a temporary SQLite database and fictional records. Keep the frontend pointed at the local API.
- Capture the default NS and SOA rows before adding a custom record. For the import dialog, load [example.zone](../../frontend/public/example.zone) in the `example.com` zone and capture the input step before selecting **Preview**.
- Exclude browser chrome, personal tabs and developer tools. Keep the image paths in this inventory and the gallery in sync if you rename or replace a file.
- Check the rendered gallery on GitHub after publication. Expand **More views** and confirm that each image loads.

## Separate manual checks

Screenshots document the displayed states. Verify [keyboard shortcuts](../../README.md#keyboard-shortcuts), focus restoration and unsaved-change prompts interactively. At 390 × 844, check filter access, table scrolling, editor controls and dialog dismissal in both themes.
