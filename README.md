# AWS Route 53 Clone

A functional full-stack simulation of the AWS Route 53 Management Console, developed for the Arcfront Round 2 Software Engineering assignment.

The application reproduces core hosted zone and DNS record management workflows using persistent database storage and an AWS-inspired interface powered by Cloudscape Design System.

## Live Demo

- Frontend: To be updated after deployment
- Backend API: To be updated after deployment
- Swagger Documentation: To be updated after deployment

### Demo Credentials

| Field | Value |
|---|---|
| Username | demo |
| Password | demo123 |

This is an educational simulation and does not interact with real AWS infrastructure or perform actual DNS resolution. Do not enter real AWS credentials.

## Features

### Authentication

- Mock authentication with login and logout.
- Persistent cookie-based sessions.
- HTTP-only session cookies.
- Protected frontend routes and authenticated backend endpoints.
- Hosted zone and DNS record ownership verification.

### Hosted Zone Management

- Create, retrieve, update and delete hosted zones.
- Public and private hosted zone support.
- Automatic NS and SOA record generation.
- Search, filtering, sorting and pagination.
- Hosted zone deletion protection when custom records exist.

### DNS Record Management

- Full CRUD operations for DNS records.
- Support for A, AAAA, CNAME, TXT, MX, NS, PTR, SRV and CAA records.
- DNS record value validation.
- Configurable TTL and multiple record values.
- Duplicate record prevention.
- CNAME conflict prevention.
- Protected default NS and SOA records.
- Search, filtering, sorting and pagination.

### User Interface

- AWS-inspired management console.
- Cloudscape Design System components.
- Collapsible navigation sidebar.
- Breadcrumb navigation.
- Interactive tables and forms.
- Confirmation modals.
- Success and error notifications.
- Placeholder pages for Dashboard, Health Checks, Traffic Policies, Resolver and Profiles.

### Bonus Features

- Persistent light and dark mode.
- JSON export of hosted zones and DNS records.
- Transactional bulk DNS record deletion.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js, React, TypeScript |
| UI Library | Cloudscape Design System |
| Backend | FastAPI, Python |
| ORM | SQLAlchemy |
| Database | SQLite |
| Validation | Pydantic |
| Authentication | Cookie-based sessions |
| Testing | Pytest, FastAPI TestClient |
| Version Control | Git, GitHub |
| Deployment | Vercel, Railway (planned) |

## System Architecture

The application follows a separated frontend-backend architecture.

```text
Browser
   |
   v
Next.js Frontend
   |
   | /api/* requests
   v
Next.js API Rewrite
   |
   v
FastAPI REST API
   |
   +-- Authentication
   +-- Hosted Zone Management
   +-- DNS Record Management
   +-- Validation and Authorization
   |
   v
SQLAlchemy ORM
   |
   v
SQLite Database
```

Next.js forwards API requests to FastAPI through configurable rewrites. This provides a same-origin API interface for the browser and simplifies session cookie management.

## Database Design

### Entity Relationships

```text
Users
  |
  | 1:N
  +------ Sessions
  |
  | 1:N
  +------ Hosted Zones
              |
              | 1:N
              +------ DNS Records
```

### Tables

**users**

- id: Primary key
- username: Unique username
- display_name: User display name

**sessions**

- id: Hashed session token, primary key
- user_id: Foreign key referencing users
- expires_at: Session expiration timestamp

**hosted_zones**

- id: Unique hosted zone identifier
- user_id: Foreign key referencing users
- domain_name: Hosted domain name
- zone_type: Public or Private
- description: Optional hosted zone description
- created_at: Creation timestamp

**dns_records**

- id: Unique DNS record identifier
- zone_id: Foreign key referencing hosted_zones
- name: Fully qualified record name
- type: DNS record type
- values: JSON array containing record values
- ttl: Time to live in seconds
- created_at: Creation timestamp

Foreign key constraints and cascading deletion maintain referential integrity.

## API Reference

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | /auth/login | Authenticate demo user |
| GET | /auth/me | Retrieve authenticated user |
| POST | /auth/logout | Invalidate session |

### Hosted Zones

| Method | Endpoint | Description |
|---|---|---|
| GET | /zones | List and search hosted zones |
| POST | /zones | Create hosted zone |
| GET | /zones/{zone_id} | Retrieve hosted zone |
| PATCH | /zones/{zone_id} | Update description |
| DELETE | /zones/{zone_id} | Delete hosted zone |

### DNS Records

| Method | Endpoint | Description |
|---|---|---|
| GET | /zones/{zone_id}/records | List and search records |
| POST | /zones/{zone_id}/records | Create DNS record |
| GET | /records/{record_id} | Retrieve DNS record |
| PATCH | /records/{record_id} | Update DNS record |
| DELETE | /records/{record_id} | Delete DNS record |
| POST | /zones/{zone_id}/records/bulk-delete | Delete multiple records transactionally |

### Health

| Method | Endpoint | Description |
|---|---|---|
| GET | / | API status |
| GET | /health | Health check |

Interactive API documentation is available through FastAPI Swagger UI at `/docs`.

## Local Installation

### Prerequisites

- Python compatible with the pinned backend dependencies
- Node.js compatible with the installed Next.js version
- npm
- Git

### Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd route53-clone
```

### Backend Setup

```bash
cd backend
python -m venv venv
```

Activate the virtual environment.

Windows Git Bash:

```bash
source venv/Scripts/activate
```

Windows PowerShell:

```powershell
.\venv\Scripts\Activate.ps1
```

Linux/macOS:

```bash
source venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Start the backend:

```bash
python -m uvicorn app.main:app --reload
```

The backend runs at `http://localhost:8000`.

Swagger documentation is available at `http://localhost:8000/docs`.

SQLite tables are initialized automatically on backend startup.

### Frontend Setup

Open a separate terminal from the project root:

```bash
cd frontend
npm ci
npm run dev
```

Open `http://localhost:3000`.

## Environment Variables

| Variable | Service | Description |
|---|---|---|
| BACKEND_URL | Frontend | FastAPI base URL |
| ROUTE53_DB_PATH | Backend | Path to SQLite database |
| COOKIE_SECURE | Backend | Enable secure session cookies over HTTPS |

Local development defaults to `http://127.0.0.1:8000` for the backend connection and `backend/route53.db` for database storage.

Production deployments should configure secure cookies and persistent database storage.

## Testing

### Backend

```bash
cd backend
python -m pytest -v
```

Automated tests cover authentication, hosted zone CRUD, all nine required DNS record types, input validation, protected records and transactional bulk deletion.

Tests use an isolated in-memory SQLite database.

### Frontend

```bash
cd frontend
npx tsc --noEmit
npx eslint .
npm run build
```

## Security Considerations

- HTTP-only session cookies.
- Random session tokens stored as hashes.
- Session expiration.
- Server-side resource ownership validation.
- Input validation using Pydantic.
- Protected system DNS records.
- Atomic bulk deletion.
- Secure cookies configurable for HTTPS deployments.

The application uses a shared demo account for evaluation purposes and is not intended as a production-grade identity management system.

## Limitations

- No actual DNS resolution or DNS propagation.
- No connection to AWS APIs.
- Simple routing policy only.
- VPC associations and IAM functionality are simulated.
- Dashboard and other non-core sections are placeholders.
- Search and pagination on the frontend operate on loaded collections.
- UI is AWS-inspired rather than a guaranteed pixel-perfect reproduction.
- BIND file import and keyboard shortcuts are not implemented.

## Author

**Anurag Goyal**

Developed as part of the Arcfront Round 2 Software Engineering assignment.

## Disclaimer

This project is an independent educational implementation and is not affiliated with or endorsed by Amazon Web Services.