# HMS — Hospital Management System

A production-ready, single-hospital management system connecting Reception, Doctor, Laboratory, Pharmacy, and Admin workflows through a shared PostgreSQL database.

## Quick Start

### Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (for PostgreSQL)
- [Node.js 20+](https://nodejs.org/)
- [pnpm 9+](https://pnpm.io/installation): `npm install -g pnpm`

### 1. Clone and install

```bash
git clone <repo-url>
cd hms
pnpm install
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env and set strong values for JWT_SECRET and JWT_REFRESH_SECRET
```

### 3. Start the database

```bash
docker compose up -d db
# Wait for the healthcheck to pass (≈ 10 seconds)
```

### 4. Run database migrations

```bash
pnpm db:migrate
# When prompted for migration name, enter: init
```

### 5. Seed the database

```bash
pnpm db:seed
```

This creates:
- All roles and permissions
- Admin user: **username:** `admin` | **password:** `Admin@HMS#2024` (must be changed on first login)
- Sample doctors, lab tests, rooms, beds, and medicines

### 6. Start development servers

```bash
# Terminal 1: API server (http://localhost:3001)
cd apps/api && pnpm start:dev

# Terminal 2: Web server (http://localhost:3000)
cd apps/web && pnpm dev
```

Or with Docker (production-like):
```bash
docker compose up
```

### 7. Open the application

Navigate to **http://localhost:3000** and log in with:
- **Username:** `admin`
- **Password:** `Admin@HMS#2024`

---

## Available Commands

| Command | Description |
|---|---|
| `pnpm dev` | Start all apps in development mode |
| `pnpm build` | Build all apps for production |
| `pnpm test` | Run all unit tests |
| `pnpm lint` | Lint all packages |
| `pnpm typecheck` | TypeScript type-check all packages |
| `pnpm db:migrate` | Apply pending Prisma migrations |
| `pnpm db:seed` | Seed the database with demo data |
| `pnpm db:studio` | Open Prisma Studio (database GUI) |
| `pnpm db:reset` | Reset the database and re-seed |

---

## Architecture

```
hms/
├── apps/
│   ├── api/          # NestJS REST API (port 3001)
│   └── web/          # Next.js frontend (port 3000)
├── packages/
│   └── shared/       # Shared TypeScript types, enums, validators
└── prisma/
    ├── schema.prisma  # Database schema (36 tables)
    ├── migrations/    # Versioned migrations
    └── seed.ts        # Demo data seed script
```

### API Endpoints base: `http://localhost:3001/api/v1`

---

## Roles

| Role | Access |
|---|---|
| **Admin** | Full system configuration, user management, reports, audit |
| **Reception** | Patient registration, appointments, billing, admissions |
| **Doctor** | Own appointments, consultations, prescriptions, lab orders |
| **Lab** | Lab orders queue, result entry, lab billing |
| **Pharmacy** | POS sales, stock management, batch receipt |

---

## Running Tests

```bash
# Unit tests (all packages)
pnpm test

# API unit tests only
cd apps/api && pnpm test

# API integration tests
cd apps/api && pnpm test:e2e

# With coverage
cd apps/api && pnpm test:cov
```

---

## Environment Variables

| Variable | Description | Default |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | Required |
| `JWT_SECRET` | Secret for access tokens (≥64 chars) | Required |
| `JWT_EXPIRY` | Access token expiry | `15m` |
| `JWT_REFRESH_SECRET` | Secret for refresh tokens (≥64 chars) | Required |
| `JWT_REFRESH_EXPIRY` | Refresh token expiry | `7d` |
| `API_PORT` | API server port | `3001` |
| `WEB_ORIGIN` | CORS allowed origin | `http://localhost:3000` |
| `NEXT_PUBLIC_API_URL` | API URL (read by browser) | `http://localhost:3001/api/v1` |

---

## Backup and Restore

### Backup
```bash
docker exec hms_db pg_dump -U hms_user hms_db > backup_$(date +%Y%m%d_%H%M%S).sql
```

### Restore
```bash
docker exec -i hms_db psql -U hms_user -d hms_db < backup_20261029_120000.sql
```

---

## Security Notes

- Never commit `.env` to version control
- Use strong, unique values for `JWT_SECRET` and `JWT_REFRESH_SECRET`
- In production, set `NODE_ENV=production` and configure HTTPS
- Passwords are hashed with Argon2id — never stored in plaintext
- All permissions enforced server-side; hiding UI elements is not security

---

## Known Limitations (Open Decisions)

- **Room rent:** Using completed 24H periods (floor) — confirm before go-live
- **Tax:** Disabled by default; configure in Admin → Settings when needed
- **Thermal printing:** Browser print baseline — ESC/POS requires additional setup
- **CNIC validation:** Validated as 13 numeric digits when provided
- **Multiple admissions:** One active admission per patient enforced

---

## Phase Roadmap

| Phase | Status | Features |
|---|---|---|
| Phase 0+1 | ✅ Complete | Auth, patients, appointments, basic billing |
| Phase 3 | 🔜 Next | Lab orders, results, lab billing |
| Phase 4 | 🔜 Planned | Pharmacy POS, FEFO stock |
| Phase 5 | 🔜 Planned | Admissions, room rent |
| Phase 6 | 🔜 Planned | Checkout, reports, hardening |
