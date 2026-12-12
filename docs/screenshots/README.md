# Local screenshot checklist

Use the [local installation](../../README.md#local-installation) and a disposable database. Before starting FastAPI, set `ROUTE53_DB_PATH` to a fresh file in a temporary directory. Keep `BACKEND_URL` pointed at the local API. Do not use the public demo or an existing database.

Capture the application viewport as PNG at 1440 × 900, 100% zoom. Start in light mode with the sidebar open. Exclude browser chrome, personal tabs, private data and developer tools. Save each file in this directory.

| Filename | What to capture |
| --- | --- |
| `01-login.png` | Signed-out login page showing the simulation notice and demo autofill button. |
| `02-hosted-zones.png` | After signing in, create public `example.com` and private `internal.test`. Return to Hosted zones and show both rows, filters and actions. |
| `03-create-hosted-zone.png` | Open Create hosted zone, enter `sandbox.test` and select Private to show the VPC notice. Capture, then cancel and discard. |
| `04-zone-records.png` | **Capture after step 7.** Show expanded zone details, count of 11 and the populated Records table for `example.com`. |
| `05-quick-create.png` | In `example.com`, open Create record. Enter `api`, select A, use `192.0.2.40` and choose the one-hour preset. Capture, then cancel and discard. |
| `06-edit-record.png` | **Capture after step 7.** Select only `www.example.com` and open Edit record. Show the table behind the panel and both IPv4 values. Close without saving. |
| `07-bind-preview.png` | With only the two default sets in `example.com`, preview [example.zone](../../frontend/public/example.zone). Capture nine eligible sets and zero skipped, then import. |
| `08-keyboard-shortcuts.png` | Open Settings → Keyboard shortcuts. Show both groups and the enable checkbox. Close with Escape and check focus returns. |
| `09-dark-mode.png` | Toggle dark mode, reload and capture the populated Records table. Restore the original theme. |

Recommended capture order is 1, 2, 3, 5, 7, 4, 6, 8, 9. At 390 × 844, also check filter access, horizontal table scrolling, editor controls and dialog dismissal. Test the [shortcut mappings](../../README.md#keyboard-shortcuts) with focus inside and outside inputs, on protected records and with an unsaved edit.

## Publishing the captures

In the [root README](../../README.md#application-screenshots), replace the placeholder immediately under **Application screenshots** and before **Technology stack**. Use one Markdown image per verified file, with descriptive alt text. For example, after saving the first image, insert the following line.

```markdown
![Demo login with the educational simulation notice](docs/screenshots/01-login.png)
```

Use the same relative path pattern for the remaining files. Check the GitHub preview before removing the pending-capture notice.
