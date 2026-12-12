# AWS Route 53 Clone

A full-stack DNS management simulator built with Next.js, Cloudscape and FastAPI. Create a hosted zone, import a BIND file and inspect the resulting record sets without publishing anything to DNS.

[Local setup](#local-installation) · [API reference](#api-reference) · [Import walkthrough](#bind-zone-file-import) · [Keyboard shortcuts](#keyboard-shortcuts) · [Tests](#automated-testing)

## Live demo

[Open the console](https://route53-clone-xi-hazel.vercel.app/) · [Backend API](https://route53-clone-production-9f80bc94.up.railway.app) · [Swagger UI](https://route53-clone-production-9f80bc94.up.railway.app/docs) · [GitHub](https://github.com/AnuragGoyal007/route53-clone)

> [!IMPORTANT]
> **Deployment status** — The redesigned console, BIND import and keyboard shortcuts are available on GitHub’s [`bonus-features` branch](https://github.com/AnuragGoyal007/route53-clone/tree/bonus-features). The public demo and Swagger UI still run the earlier version. Follow the [local setup instructions](#local-installation) to try all five bonus features.
<!-- After Phase 13, verify both deployments and replace the status note above. -->

## Demo credentials

| Username | Password |
| --- | --- |
| `demo` | `demo123` |

Use **Fill demo credentials** on the enhanced login page. Everyone using the public demo shares the same account and can change its data. Use fictional records only. Never enter real AWS credentials.

## Project overview

The application models a hosted zone as a collection of DNS record sets. Each set has one owner name, type and time to live (TTL), and can hold multiple values. For example, two IPv4 addresses for `www.example.com` appear in one A record set and count as one row.

For a short local evaluation, create `example.com`, check its two system records, then [import the sample file](#bind-zone-file-import). Edit a TTL, filter by record type and export the result as JSON.

## Core functionality

| Area | Behavior |
| --- | --- |
| Authentication | Sign in with the demo account, resume a session across reloads and sign out to revoke the session. |
| Hosted zones | Create public or private zones, list and inspect them, update descriptions and delete zones after removing custom records. |
| Default records | Each new zone receives a root NS set with four simulated name servers and a root SOA set. Both are protected from edits and record deletion. |
| DNS records | Create, view, change and delete sets. Use a relative name, a fully qualified name within the zone, or the zone root. |
| Validation | Check names, type-specific values and TTLs. Reject duplicate name/type pairs, apex CNAMEs and CNAMEs sharing a name with another type. |

### Supported record types

| Type | Purpose | Example value |
| --- | --- | --- |
| A | IPv4 address | `192.0.2.10` |
| AAAA | IPv6 address | `2001:db8::1` |
| CNAME | Canonical target, one value only | `example.com.` |
| TXT | Text | `"v=spf1 -all"` |
| MX | Mail priority and host | `10 mail.example.com.` |
| NS | Delegate a subdomain | `ns1.example.com.` |
| PTR | Pointer target | `host.example.com.` |
| SRV | Priority, weight, port and target | `10 5 5060 sip.example.com.` |
| CAA | Flags, tag and authority | `0 issue "letsencrypt.org"` |

## AWS-style UI and UX

- **Navigation** — Search pages and hosted zones from the top bar. Use the collapsible sidebar, nested sections and dynamic breadcrumbs to navigate.
- **Hosted zones** — A dedicated creation page explains public and private zones. Expand zone details to see the ID, name servers, description and record count. The Records tab is functional. DNSSEC signing and tags display availability notices.
- **Tables** — Apply property filters, sort results and choose a page size. Column visibility, order, density and wrapping preferences persist in browser storage.
- **Record forms** — Quick Create and the right-side Cloudscape SplitPanel share type-specific guidance, field errors and one-value-per-line input. TTL presets cover one minute, five minutes, one hour and one day. On narrow screens the editor can move below the table.
- **Feedback and accessibility** — Labeled sign-in controls, password visibility, contextual Info links, confirmation dialogs, loading states and success or error notifications guide each workflow. Creation and editing forms warn about unsaved changes on supported navigation paths.

## Bonus features

| Feature | How to use it |
| --- | --- |
| [BIND import](#bind-zone-file-import) | Upload or paste a zone file, review eligible and skipped sets, then confirm the complete batch. |
| JSON export | Download all hosted zones with their records or all records for the current zone. Filters and pagination do not limit the export. |
| Persistent dark mode | Toggle the theme in Settings or the account menu. The preference is saved locally. |
| [Keyboard shortcuts](#keyboard-shortcuts) | Use the active table's actions or open help from Settings. |
| Transactional bulk deletion | Select editable records in one zone and confirm deletion. A missing or protected selection prevents the whole batch from being deleted. |

## Application screenshots

### Hosted zones

Compare public and private zones by name, record count and hosted zone ID.

![Hosted zones table with five public zones and the private staging.internal zone](docs/screenshots/02-hosted-zones.png.png)

### DNS records

A new zone starts with protected NS and SOA sets. The lock icons identify both in the Records table.

![Records tab for example.com showing NS and SOA values, routing policy and TTLs](docs/screenshots/05-dns-records.png.png)

### Quick Create Record

Set `test.example.com` to `192.0.2.50` with a 300-second TTL, or choose a preset.

![Quick Create form for an A record with four TTL presets and simple routing](docs/screenshots/08-quick-create-record.png.png)

### Edit a record in the SplitPanel

Review the selected record’s name, IPv4 address and TTL in the side panel before saving.

<img src="docs/screenshots/09-edit-record.png.png" alt="Edit record panel for test.example.com with value 192.0.2.20 and Save and Cancel buttons" width="400">

### BIND zone file import

Review or edit the [sample zone file](frontend/public/example.zone) before choosing **Preview**.

<img src="docs/screenshots/10-bind-import.png.png" alt="Import zone file dialog with example.zone loaded and the original BIND text ready to preview" width="760">

### Keyboard shortcuts

Press `?` to see table and console commands or turn shortcuts off for the current visit.

<img src="docs/screenshots/11-keyboard-shortcuts.png.png" alt="Keyboard shortcuts dialog with table actions, theme toggle and the enable checkbox" width="500">

### Dark mode

View zone details and the Records table together in the dark theme.

![Dark console showing example.com with three record sets and expanded zone details](docs/screenshots/12-dark-mode.png.png)

<details>
<summary>More views — sign-in, zone setup, filters and preferences</summary>

### Demo sign-in

Fill the demo credentials from the simulation notice or enter them manually.

![Sign-in form with the demo account notice and Show password checkbox](docs/screenshots/01-login.png.png)

### Create a hosted zone

Enter a domain and optional description, then choose public or private visibility.

![Hosted zone configuration form with Public hosted zone selected](docs/screenshots/03-create-hosted-zone.png.png)

### Hosted zone details

Expand the details for `example.com` to see its ID, record count and four simulated name servers.

![Expanded details for the public example.com zone with two record sets](docs/screenshots/04-hosted-zone-details.png.png)

### Property filters

Narrow the zone list by name, type, record count, description or ID.

![Hosted zones search field with its property menu open](docs/screenshots/06-property-filter.png.png)

### Table preferences

Choose a page size, adjust row density and reorder or hide columns.

![Hosted zones preferences with 10 rows per page selected and column visibility controls](docs/screenshots/07-table-preferences.png.png)

</details>

## Technology stack

| Layer | Implementation |
| --- | --- |
| Web | Next.js App Router, React, TypeScript, Cloudscape Design System and collection hooks |
| API | Python, FastAPI, Pydantic and Uvicorn |
| Data | SQLAlchemy ORM and SQLite |
| DNS parsing | dnspython tokenizer, TTL and record-data parsers |
| Verification | Node.js test runner, pytest, FastAPI TestClient, TypeScript and ESLint |
| Hosting | Vercel frontend and Railway backend from one GitHub repository |

## System architecture

The browser sends relative requests to the frontend origin. The [Next.js rewrite](frontend/next.config.ts) forwards `/api/zones` to `/zones` on FastAPI, so the browser can use a same-origin session cookie. The diagram shows the enhanced implementation and its intended hosting topology.

```mermaid
flowchart LR
    B["Browser"] -->|"HTTPS"| UI["Next.js and Cloudscape on Vercel"]
    UI -->|"Same-origin /api/*"| RW["Next.js rewrite"]
    RW -->|"BACKEND_URL without /api prefix"| API["FastAPI on Railway"]
    API --> AUTH["Session and ownership checks"]
    AUTH --> RES["Hosted zones and DNS records"]
    RES --> VAL["Name, value and conflict checks"]
    RES -->|"Zone file"| BIND["Local BIND parsing"]
    BIND --> VAL
    AUTH --> ORM["SQLAlchemy ORM"]
    RES --> ORM
    VAL --> ORM
    ORM --> DB[("SQLite on a persistent volume")]
```

## Database design

The [SQLAlchemy models](backend/app/models.py) define four tables. Each session and zone belongs to one user. Each record belongs to one zone.

```mermaid
erDiagram
    users ||--o{ sessions : opens
    users ||--o{ hosted_zones : owns
    hosted_zones ||--o{ dns_records : contains

    users {
        integer id PK
        string username UK
        string display_name
    }
    sessions {
        string id PK "SHA-256 hash of session token"
        integer user_id FK
        integer expires_at "Unix timestamp"
    }
    hosted_zones {
        string id PK
        integer user_id FK
        string domain_name
        string zone_type
        text description
        datetime created_at
    }
    dns_records {
        string id PK
        string zone_id FK
        string name
        string type
        json values
        integer ttl "Seconds"
        datetime created_at
    }
```

SQLite foreign keys enforce cascading deletion from users to sessions and zones and from zones to records. The API first blocks zone deletion if custom records remain. A unique index on `(zone_id, name, type)` prevents duplicate sets. The API calculates `record_count` and `is_protected` when serializing responses.

## Project structure

```text
backend/
  app/
    main.py                FastAPI application and startup
    database.py            SQLite engine and session factory
    models.py              Tables and unique index
    schemas.py             Request and response models
    routes/                Authentication, zones and DNS records
    zone_import.py         BIND parsing and grouping
    migrate_record_identity.py
  tests/                   API, migration and import tests
  requirements.txt
frontend/
  app/                     Login, console layouts and pages
  components/              Navigation, tables, forms, dialogs and hooks
  lib/                     API client, theme, filters and validation helpers
  public/example.zone      Downloadable sample zone
  tests/                   Node.js regression tests
  next.config.ts           API rewrites
  package.json
docs/screenshots/          12 console screenshots and capture checklist
```

## API reference

Paths below are relative to FastAPI. Use `http://127.0.0.1:8000` directly or prefix each path with `/api` through Next.js. See [local Swagger UI](http://127.0.0.1:8000/docs) for the running schemas. Sign in first and keep the returned cookie for zone and record requests.

| Method | Path | Behavior |
| --- | --- | --- |
| GET | `/` | Return the API name and status. |
| GET | `/health` | Return the service health response. |
| POST | `/auth/login` | Accept `username` and `password` and set the session cookie. |
| GET | `/auth/me` | Return the current user. |
| POST | `/auth/logout` | Invalidate the session if present and clear the cookie. |
| GET | `/zones` | List owned zones. Optional `search` and `zone_type` filters. |
| POST | `/zones` | Create a zone with `domain_name`, optional `zone_type` and `description`. |
| GET | `/zones/{zone_id}` | Retrieve a zone and its record count. |
| PATCH | `/zones/{zone_id}` | Update `description`, up to 256 characters. |
| DELETE | `/zones/{zone_id}` | Remove a zone with no custom records. |
| GET | `/zones/{zone_id}/records` | List sets. Optional `search` and `record_type` filters. |
| POST | `/zones/{zone_id}/records` | Create a set with `type`, `values`, optional `name` and `ttl`. |
| GET | `/records/{record_id}` | Retrieve one record set. |
| PATCH | `/records/{record_id}` | Update one or more of `name`, `type`, `values` and `ttl`. |
| DELETE | `/records/{record_id}` | Delete one editable set. |
| POST | `/zones/{zone_id}/records/bulk-delete` | Accept `record_ids` containing 1–100 IDs. Return `deleted_count` and a message. |
| POST | `/zones/{zone_id}/records/import/preview` | Parse and validate without writing. |
| POST | `/zones/{zone_id}/records/import` | Revalidate the original file and insert all eligible sets in one transaction. |

Record creation defaults to the zone root and a TTL of 300 seconds. The API accepts 1–100 values per set and TTLs from 0 through 2,147,483,647 seconds. Zone and record creation and successful import return HTTP 201.

**Errors.** Expect 401 for invalid credentials or sessions, 403 for protected record mutations, 404 for unavailable or unowned resources, 409 for ordinary record conflicts or a nonempty zone deletion, and 422 for invalid input. A well-formed preview request can return HTTP 200 with validation errors in the response. Import confirmation rejects unresolved validation errors with 422.

## Local installation

Use Git, npm, Node.js and Python. The local checks used Node.js 24.18.0 and Python 3.15.3. Use a Node.js version with built-in TypeScript stripping for the frontend tests. The [frontend lockfile](frontend/package-lock.json) and [backend requirements](backend/requirements.txt) specify the dependencies.

```bash
git clone --branch bonus-features https://github.com/AnuragGoyal007/route53-clone.git
cd route53-clone
```

If you already have the latest `bonus-features` checkout, skip the clone step and start from the repository root.

### Backend

```bash
cd backend
python -m venv venv
```

Activate the environment using the command for your shell.

| Shell | Command |
| --- | --- |
| Windows PowerShell | `.\venv\Scripts\Activate.ps1` |
| Windows Git Bash | `source venv/Scripts/activate` |
| Linux or macOS | `source venv/bin/activate` |

```bash
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```

Startup creates missing tables and [verifies the DNS record identity index](#sqlite-startup-migration) before serving requests. Check [API health](http://127.0.0.1:8000/health) or open [Swagger UI](http://127.0.0.1:8000/docs).

### Frontend

In a second terminal, start at the repository root.

```bash
cd frontend
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) and sign in with the demo credentials. [Frontend health proxy](http://localhost:3000/api/health) should return `{"status":"healthy"}`. If it fails, check the API process and `BACKEND_URL`.

## Environment variables

Defaults work for local development. To override them, use the examples below. Keep local configuration out of Git.

| Variable | Read by | Local default | Deployment configuration |
| --- | --- | --- | --- |
| `BACKEND_URL` | Next.js configuration | `http://127.0.0.1:8000` | Railway HTTPS base URL without `/api`. Set before building. |
| `ROUTE53_DB_PATH` | FastAPI database module | `backend/route53.db` in the repository | `/data/route53.db` with a volume mounted at `/data` |
| `COOKIE_SECURE` | FastAPI authentication | `false` | `true` over HTTPS |

- **Frontend** — Copy [frontend/env.example](frontend/env.example) to `frontend/.env.local`. Restart the dev server or rebuild after changing the rewrite destination.
- **Backend** — Set variables in the process environment, or copy [backend/.env.example](backend/.env.example) to `backend/.env` and run `python -m uvicorn app.main:app --reload --env-file .env` from `backend/`. Relative database paths resolve from the process working directory. The application does not load a dotenv file by itself.
- **Railway** — The deployment start command uses the platform-provided `PORT`. The application does not require an AWS account or AWS keys.

## BIND zone file import

### Try the included example

1. In the local console, choose **Hosted zones → Create hosted zone**. Enter `example.com`, select **Public** and create the zone. Start with only the automatically generated NS and SOA sets. If a zone already has custom records, create a fresh test zone and distinguish it by its ID.
2. Open **Records → Import zone file**. Upload [example.zone](frontend/public/example.zone) or paste its contents. The file declares `$ORIGIN example.com.` and `$TTL 300`.
3. Choose **Preview**. Ten entries become **nine eligible sets** because both `www` A values share one name and TTL. Check names, values, types, TTLs, source lines and statuses. Use **Back to input** to correct errors.
4. Choose **Import records**. The table refreshes to **11 sets** including the two protected defaults. Previewing the same file again should flag conflicts and prevent another import.

### Syntax and limits

| Rule | Behavior |
| --- | --- |
| Input | UTF-8 text, up to 256 KiB, 5,000 entries, 500 grouped sets and 100 values per set. |
| Owners | `@` means the current origin. Relative names expand against it. Absolute names end in a dot. Leading whitespace reuses the preceding owner. Owners and origins must stay in the selected zone. |
| TTL | Use `$TTL` or explicit record TTLs. Seconds and durations such as `1h30m` are accepted. Values in a set must agree on TTL. |
| Data | All [nine record types](#supported-record-types), semicolon comments, quoted TXT strings and parenthesized multiline data are supported. |
| Protection | Root NS and SOA sets are reported as skipped. Non-root SOA is rejected. Non-wildcard subdomain NS records are allowed. |
| Conflicts | Duplicate values, conflicting TTLs, invalid records, CNAME conflicts and existing user sets block import. Existing sets are never merged or overwritten. |
| Directives | Only `$ORIGIN` and `$TTL` are accepted. `$INCLUDE`, `$GENERATE` and other directives are rejected. |

### API example

Send this JSON body to **POST** `/zones/{zone_id}/records/import/preview` in a fresh `example.com` zone. Replace `{zone_id}` with the actual ID.

```json
{
  "content": "$ORIGIN example.com.\n$TTL 300\nwww IN A 192.0.2.10\nwww IN A 192.0.2.20\n"
}
```

Preview returns `records`, `eligible`, `skipped`, `warnings` and `errors` without writing to SQLite. For this smaller example, expect one eligible set. Check that `errors` is empty, then send the original content to **POST** `/zones/{zone_id}/records/import`.

```json
{
  "content": "$ORIGIN example.com.\n$TTL 300\nwww IN A 192.0.2.10\nwww IN A 192.0.2.20\n"
}
```

The server checks ownership, parses the file again and checks current database conflicts. It returns `{"imported":1,"skipped":0}` on success. If validation or insertion fails, no partial batch is saved.

## Keyboard shortcuts

Open **Settings → Keyboard shortcuts** to review mappings or disable console shortcuts for the current visit. The same mappings apply on Windows, macOS and Linux.

| Keys | Hosted zones | Records |
| --- | --- | --- |
| `Shift + N` | Create hosted zone | Open Quick Create Record |
| `Shift + E` | Edit the selected zone description | Open the selected record in the SplitPanel |
| `Shift + R` | Refresh zones | Refresh records |
| `Shift + S` | Focus the zone filter | Focus the record filter |
| `Shift + D` | Toggle the console theme | Toggle the console theme |
| `?` | Open shortcut help | Open shortcut help |
| `Escape` | Dismiss the active dialog | Dismiss a dialog or request editor closure |

Theme and shortcut help work across the authenticated console. Use `Shift + /` for `?` on a US keyboard. Move focus out of input controls before using a shortcut. Text entry, property filters, menus, dialogs, composition events and held keys are excluded from application shortcut dispatch. Cloudscape handles its own dialog keys.

Editing requires exactly one eligible selection. Protected root NS and SOA records cannot be edited. Table shortcuts pause during editing or pending table operations. Closing a changed record through the editor prompts before discarding it.

## Automated testing

Run the backend suite in the activated virtual environment from `backend/`.

```bash
python -m pytest -v
```

Tests use isolated SQLite databases. Concurrent writes use a temporary database file to exercise separate connections. Coverage includes sessions, resource ownership checks, zone and record operations, validation, uniqueness, bulk deletion, migration and atomic BIND import.

From `frontend/`, run these commands sequentially. The build regenerates Next.js route types.

```bash
node --test tests/*.test.mjs
npx tsc --noEmit
npx eslint .
npm run build
```

The frontend suite exercises zone validation, record forms, edit state, filtering, pagination, preferences, import safeguards and keyboard dispatch. `npm run lint` also runs ESLint. To serve a completed build locally, run `npm start` with the development server stopped.

| Local verification | Result |
| --- | --- |
| Frontend | 26 passed, including six shortcut tests |
| Backend | 54 passed, including nine startup migration cases |
| Total | **80 passed** |
| TypeScript, ESLint and production build | Passed |

Browser keyboard interaction, focus restoration and final desktop, mobile and dark-mode visual checks remain pending. See the [capture checklist](docs/screenshots/README.md).

## Production deployment architecture

The frontend and backend deploy independently from the same repository. These settings describe the service layout. The [deployment status](#live-demo) identifies which features are published.

| Service | Configuration |
| --- | --- |
| Vercel | Next.js project rooted at `frontend/`. Set `BACKEND_URL=https://route53-clone-production-9f80bc94.up.railway.app` before building. [Proxy health](https://route53-clone-xi-hazel.vercel.app/api/health) |
| Railway | FastAPI service rooted at `backend/`. Install `requirements.txt`, mount the persistent volume at `/data` and set `ROUTE53_DB_PATH=/data/route53.db` and `COOKIE_SECURE=true`. [Backend health](https://route53-clone-production-9f80bc94.up.railway.app/health) |

Railway start command

```bash
python -m uvicorn app.main:app --host 0.0.0.0 --port $PORT
```

### SQLite startup migration

The [FastAPI lifespan](backend/app/main.py) runs the [identity migration](backend/app/migrate_record_identity.py) after table initialization and before accepting requests. No separate migration command is required. On Railway, keep the start command above. Do not run the migration in a pre-deployment command because the persistent volume is unavailable then.

| Database state | Startup behavior |
| --- | --- |
| Fresh database | SQLAlchemy creates the tables and unique index. Startup verifies the index. |
| Existing table without the index | SQLite reserves the writer lock, checks for duplicate `(zone_id, name, type)` groups, then creates and verifies the index if the check passes. |
| Valid index already present | Startup verifies the definition and leaves the index in place. |
| Duplicate records or incompatible index | Startup stops with an error. The migration never deletes, merges or rewrites rows or replaces an incompatible index. |

**Before the first deployment**, take a restorable SQLite backup and confirm the existing database is on the mounted volume at `ROUTE53_DB_PATH=/data/route53.db`. An incorrect path can initialize an empty database. Schedule a quiet period because index creation can temporarily block other writers.

**After startup**, look for `Verified DNS record identity index uq_dns_records_zone_name_type` in the backend logs. Check `/health` and compare known zones and record counts with the pre-deployment baseline. A successful health response alone cannot confirm that the correct volume was mounted.

**If startup fails**, preserve the original database and inspect a backup copy. The duplicate check identifies the first conflicting group. For an index error, check that the named index is unique, covers all rows and uses `zone_id`, `name`, `type` in that order with BINARY collation. Review any corrective changes separately before restarting. Never reset the volume to clear a migration error.

## Security considerations

- Login issues a random `route53_session` cookie with `HttpOnly`, `SameSite=Lax` and a 24-hour lifetime. SQLite stores the SHA-256 token hash and expiry. Logout removes the session and clears the cookie.
- FastAPI checks the authenticated user's ownership of each zone and resolves record access through that zone. Shared demo users still see the same resources.
- Pydantic and server-side DNS rules validate writes. File imports parse text locally without DNS lookups, external file inclusion or execution of uploaded content.
- Use HTTPS and secure cookies for hosted environments. Keep SQLite on the mounted volume, maintain backups and avoid sensitive data in shared zones or JSON exports.

## Known limitations

- This is a simulation. It does not call AWS, register domains, resolve names or propagate DNS changes. Public and private types are stored labels. VPC association and IAM are unavailable.
- Records support simple routing only. Alias targets, advanced policies and real health evaluation are unavailable. Dashboard, health checks, traffic policies, Resolver and other non-core sections are placeholders.
- Table filtering and pagination operate on loaded collections. The hosted demo can experience cold starts or hosting-plan limits.
- Unsaved-change prompts cover supported console actions and browser unload events where allowed. Browser Back and Forward navigation is not intercepted.
- The interface follows Cloudscape patterns. Layout and behavior can differ from the AWS console. The shared demo account is unsuitable for production identity management.

## Author

[Anurag Goyal](https://github.com/AnuragGoyal007)

## Disclaimer

This independent educational project is unaffiliated with Amazon Web Services and is not endorsed by AWS.
