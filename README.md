# HMS — Hospital Management System

[![Next.js 14](https://img.shields.io/badge/Next.js-14.2-black?logo=next.js)](https://nextjs.org/)
[![NestJS](https://img.shields.io/badge/NestJS-10.0-E0234E?logo=nestjs)](https://nestjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-336791?logo=postgresql)](https://www.postgresql.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Supported-3ECF8E?logo=supabase)](https://supabase.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Turborepo](https://img.shields.io/badge/Turborepo-Monorepo-EF4444?logo=turborepo)](https://turbo.build/)
[![License: Private](https://img.shields.io/badge/License-Proprietary-yellow.svg)](#license)

A modern, production-ready, full-stack Hospital Management System (HMS) connecting **Reception (Front Desk)**, **Doctors (OPD Consultation)**, **Diagnostic Laboratory**, **Pharmacy & Dispensary POS**, and **Hospital Administration** into an integrated, role-governed clinical workflow.

---

## Table of Contents

1. [Project Overview & Purpose](#1-project-overview--purpose)
2. [Key Features](#2-key-features)
3. [Complete List of Modules](#3-complete-list-of-modules)
4. [Roles & Permissions (RBAC)](#4-roles--permissions-rbac)
5. [Technology Stack](#5-technology-stack)
6. [System Architecture](#6-system-architecture)
7. [Repository Folder Structure](#7-repository-folder-structure)
8. [Prerequisites](#8-prerequisites)
9. [Installation & Step-by-Step Local Setup](#9-installation--step-by-step-local-setup)
10. [Docker & PostgreSQL Setup](#10-docker--postgresql-setup)
11. [Supabase Backend Setup](#11-supabase-backend-setup)
12. [Environment Variables Configuration](#12-environment-variables-configuration)
13. [Database Migrations & Seeding](#13-database-migrations--seeding)
14. [Default Demo Credentials](#14-default-demo-credentials)
15. [Starting the Application](#15-starting-the-application)
16. [All Available Commands](#16-all-available-commands)
17. [API Endpoints & Documentation](#17-api-endpoints--documentation)
18. [Testing & Quality Verification](#18-testing--quality-verification)
19. [Build & Production Instructions](#19-build--production-instructions)
20. [Deployment Guide](#20-deployment-guide)
21. [Security Architecture](#21-security-architecture)
22. [CORS & Network Configuration](#22-cors--network-configuration)
23. [Troubleshooting & Common Solutions](#23-troubleshooting--common-solutions)
24. [Database Backup & Restore](#24-database-backup--restore)
25. [Deployment Checklist](#25-deployment-checklist)
26. [Development Workflow & Future Roadmap](#26-development-workflow--future-roadmap)

---

## 1. Project Overview & Purpose

Hospitals operate across multiple departments that often suffer from data silos: patients queue at reception, wait for physician consultations, get diagnostic tests ordered, receive medications from the pharmacy, and occupy inpatient ward beds. 

**HMS** eliminates paperwork and fragmentation by delivering:
- A unified single source of truth across all 5 operational roles.
- Real-time financial ledger tracking (charges automatically post from OPD appointments, lab orders, inpatient bed stays, and pharmacy bills directly to patient accounts).
- Full auditability, tracking actor identities, IP addresses, and state changes for security and compliance.
- Dual-backend flexibility: run locally with a high-performance **NestJS + Prisma + PostgreSQL** stack or deploy serverlessly using cloud-managed **Supabase**.

---

## 2. Key Features

- **Sequential Token & Queue Management:** Daily doctor OPD tokens with live status tracking (`BOOKED`, `CHECKED_IN`, `IN_CONSULTATION`, `COMPLETED`, `CANCELLED`).
- **Standardized Medical Records (MR#):** Auto-generated zero-padded sequence numbers (e.g., `MR-24-0001`) with CNIC uniqueness enforcement.
- **Inpatient Ward & Bed Board:** Visual real-time bed board (Available, Occupied, Cleaning) with accrued 24-hour cycle room rent calculation, bed transfers, inpatient clinical services, and discharge settlements.
- **Consultation Room & Electronic Prescriptions:** Doctor vitals capture, diagnosis, multi-line medication prescriptions with dosage/frequency, and direct lab test ordering.
- **Laboratory Workflow:** Diagnostic test catalog, specimen collection, result entry with normal ranges and critical flags (`LOW`, `NORMAL`, `HIGH`, `CRITICAL`), and printable official diagnostic reports.
- **Pharmacy POS & FEFO Inventory:** Formulary stock management, First-Expiry-First-Out (FEFO) batch tracking, stock intake receipts, POS dispensing with inventory ledger deductions.
- **Single-Account Patient Billing:** Centralized patient ledger supporting direct cash payments, account debits, custom line-item adjustments, authorized discounts, and 80mm thermal receipt printing.
- **Comprehensive RBAC & Audit Trail:** Granular role-based access control with Argon2id password hashing and structured security audit logging.

---

## 3. Complete List of Modules

| Module | Location | Description |
|---|---|---|
| **Auth & Security** | `apps/api/src/auth`<br>`apps/web/src/lib/auth.ts` | JWT access/refresh token generation, Argon2id hashing, role guards, cookies. |
| **Patients** | `apps/api/src/patients`<br>`apps/web/src/app/reception/patients` | Patient demographics, CNIC uniqueness validation, MR number generation, medical history timeline. |
| **Appointments & Queue** | `apps/api/src/appointments`<br>`apps/web/src/app/reception/appointments` | Doctor daily scheduling, token generation, consultation queue state management. |
| **Clinical Visits** | `apps/api/src/visits`<br>`apps/web/src/app/doctor/appointments/[id]` | Vitals recording (BP, Pulse, Temp, Resp, SpO2), clinical notes, prescriptions, lab referrals. |
| **Admissions & Beds** | `apps/api/src/admissions`<br>`apps/web/src/app/reception/admissions` | Ward beds, live stay duration, room rent calculations, bed transfers, cleaning status, discharge. |
| **Billing & Accounts** | `apps/api/src/billing`<br>`apps/web/src/app/reception/billing` | Unified patient accounts, automatic charge posting, partial/full settlements, discount authorization, thermal receipts. |
| **Laboratory** | `apps/api/src/lab`<br>`apps/web/src/app/lab` | Diagnostic test catalog CRUD, sample tracking, order queue & priority filters, auto-flagged result entry, verification lock & controlled correction, A4 reports, and abnormal/history reports. |
| **Pharmacy** | `apps/api/src/pharmacy`<br>`apps/web/src/app/pharmacy` | Medicine catalog CRUD, true FEFO non-expired batch deduction, doctor prescription dispensing (with duplicate guard), POS with discounts & receipts, damaged/stock adjustments, returns, and sales reports. |
| **Admin & Reports** | `apps/api/src/users`, `reports`, `audit`, `settings`<br>`apps/web/src/app/admin` | Staff account provisioning (auto-synced with `DOCTOR` profiles), doctor tariff management, ward/room/bed management (`/admin/wards`, `/admin/rooms`, `/admin/beds`), audit logs, and daily cashier collection reports. |

---

## 4. Roles & Permissions (RBAC)

HMS enforces strict separation of duties across 5 core roles:

```mermaid
graph TD
    Admin[Admin: System Control, Users, Reports, Audit]
    Reception[Reception: Registration, Tokens, Wards, Billing]
    Doctor[Doctor: Consultations, Vitals, Rx, Lab Orders]
    Lab[Laboratory: Test Orders, Results, Reports]
    Pharmacy[Pharmacy: POS, Batches, Stock In/Out]

    Reception -->|Registers Patient & Books| Doctor
    Doctor -->|Orders Diagnostic Tests| Lab
    Doctor -->|Prescribes Medications| Pharmacy
    Doctor -->|Refers Inpatient Stay| Reception
    Lab -->|Posts Lab Charges| Reception
    Pharmacy -->|Posts Rx Charges| Reception
```

- **ADMIN:** Full system access. Staff management, doctor schedules, ward/room/bed configuration, audit trails, system settings, and daily financial revenue reports.
- **RECEPTION:** Patient registration, appointment scheduling, queue management, bed board admissions, inpatient bed transfers, discharge finalization, fee collection, and receipts.
- **DOCTOR:** Access to their own daily patient queue, consultation room, patient vitals recording, diagnosis, prescription items, lab test ordering, and inpatient admission referrals.
- **LABORATORY:** Laboratory orders queue, test parameter result entry, reference ranges, critical flag assignments, diagnostic report generation.
- **PHARMACY:** Medicine catalog, batch intake receipts with expiry dates, stock movements, POS prescription dispensing, cash and account sales.

---

## 5. Technology Stack

### Monorepo & Architecture
- **Package Manager:** `pnpm` (v9.x - v12.x) with workspaces
- **Build Orchestrator:** Turborepo (`turbo` v2.x)
- **Language:** TypeScript 5.x throughout all packages

### Frontend (`apps/web`)
- **Framework:** Next.js 14 (App Router)
- **UI & Components:** React 18, Tailwind CSS, Lucide Icons, Headless UI patterns
- **Data Fetching:** SWR (Stale-While-Revalidate) with custom caching
- **Forms & Validation:** React Hook Form + Zod resolvers
- **Print Support:** Native thermal print styling (80mm receipts, A4 laboratory reports)

### Backend Option A: Dedicated API (`apps/api`)
- **Framework:** NestJS 10 (Node.js runtime)
- **ORM:** Prisma ORM 5.x
- **Database:** PostgreSQL 15+
- **Security:** Argon2id password hashing, Passport.js, JWT (`@nestjs/jwt`), Helmet, Rate Throttling

### Backend Option B: Cloud Database (`supabase`)
- **Database:** Supabase Cloud PostgreSQL
- **Security:** Row Level Security (RLS) policies on all 26 tables
- **Integration:** Official `@supabase/supabase-js` client SDK adapter with client-side session handling

### Shared Library (`packages/shared`)
- Shared TypeScript interfaces, permission strings, validation rules, and business enums.

---

## 6. System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Web Client (Next.js 14)                  │
│       Tailwind CSS • SWR • Zod • App Router (Port 3000)     │
└──────────────┬──────────────────────────────┬───────────────┘
               │                              │
       (HTTP / REST / Cookies)         (@supabase/supabase-js)
               │                              │
               ▼                              ▼
┌──────────────────────────────┐ ┌────────────────────────────┐
│      NestJS REST API         │ │       Supabase Cloud       │
│  Argon2id • JWT • Throttler  │ │   PostgreSQL 15 with RLS   │
│  Prisma ORM (Port 3001)      │ │   Real-time Database       │
└──────────────┬───────────────┘ └────────────────────────────┘
               │
               ▼
┌──────────────────────────────┐
│  Local PostgreSQL 15 Database│
│  (Docker / Standalone DB)    │
└──────────────────────────────┘
```

---

## 7. Repository Folder Structure

```
hms/
├── .github/
│   └── workflows/
│       └── deploy.yml          # GitHub Pages CI/CD workflow
├── apps/
│   ├── api/                    # NestJS Backend API
│   │   ├── src/
│   │   │   ├── admissions/     # Inpatient wards & bed board services
│   │   │   ├── appointments/   # Token scheduling & doctor queues
│   │   │   ├── audit/          # Audit logging interceptor & service
│   │   │   ├── auth/           # Argon2id, JWT guards, Passport strategies
│   │   │   ├── billing/        # Single patient account ledger & payments
│   │   │   ├── common/         # Filters, guards, pipes, pagination
│   │   │   ├── doctors/        # Doctor profiles, schedules & fees
│   │   │   ├── lab/            # Lab test catalog & order processing
│   │   │   ├── patients/       # MR# generator & patient registry
│   │   │   ├── pharmacy/       # Stock batches, FEFO & POS sales
│   │   │   ├── prisma/         # Prisma client service
│   │   │   ├── reports/        # Cashier collection analytics
│   │   │   ├── settings/       # Hospital branding & configuration
│   │   │   └── users/          # Staff account management
│   │   └── test/               # E2E integration test suite
│   └── web/                    # Next.js Frontend
│       ├── public/             # Static logos, icons, assets
│       └── src/
│           ├── app/            # App Router pages (admin, doctor, lab, pharmacy, reception)
│           ├── components/     # UI cards, tables, modals, badges, layout
│           ├── lib/            # Supabase service, API client, hooks, utils
│           └── types/          # Frontend domain interfaces
├── packages/
│   └── shared/                 # Shared domain enums & TypeScript definitions
├── prisma/
│   ├── schema.prisma           # Complete PostgreSQL schema (tables, relations, indexes)
│   └── seed.ts                 # Full database seeder with demo accounts & catalogs
├── supabase/
│   └── migrations/             # SQL migration files with RLS policies
├── docker-compose.yml          # PostgreSQL 15 Docker container
├── package.json                # Monorepo root scripts
├── pnpm-workspace.yaml         # Monorepo workspace configuration
├── turbo.json                  # Turborepo task pipeline
└── vercel.json                 # Vercel deployment configuration
```

---

## 8. Prerequisites

Ensure you have the following installed on your machine:
- **Node.js:** `v20.x` or `v22.x` (LTS recommended)
- **pnpm:** `v9.x` or higher (`npm install -g pnpm`)
- **Docker Desktop:** (Required if running PostgreSQL locally via Docker)
- **Git:** For source control and cloning

---

## 9. Installation & Step-by-Step Local Setup

### Step 1: Clone the repository
```bash
git clone https://github.com/<your-username>/HMS.git
cd HMS
```

### Step 2: Install dependencies
```bash
pnpm install
```

### Step 3: Configure Environment Variables
Copy the sample environment file in the root:
```bash
cp .env.example .env
```
Copy the frontend environment file:
```bash
cp apps/web/.env.example apps/web/.env.local
```

---

## 10. Docker & PostgreSQL Setup

To run PostgreSQL locally using the included Docker configuration:

```bash
# Start the PostgreSQL container in the background
docker compose up -d postgres

# Check that the container is healthy
docker compose ps
```

The database container runs on:
- **Host:** `localhost`
- **Port:** `5432`
- **Database:** `hms_db`
- **Username:** `postgres`
- **Password:** `postgres`
- **Connection URL:** `postgresql://postgres:postgres@localhost:5432/hms_db?schema=public`

To stop the database:
```bash
docker compose down
```

---

## 11. Supabase Backend Setup

If you prefer using **Supabase** instead of a local Docker database:

1. Create a free project at [supabase.com](https://supabase.com).
2. Go to your Supabase project dashboard > **SQL Editor**.
3. Open `SUPABASE_SETUP.sql` from this repository and run it in the SQL Editor.
   - This single consolidated script creates all tables (including `wards`, `rooms`, and `beds`), relationships, indexes, RLS policies, and seed data.
4. Copy your project URL and publishable/anon key from **Project Settings > API**.
5. Update `apps/web/.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://<your-project-id>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-publishable-key>
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your-anon-publishable-key>
   ```

---

## 12. Environment Variables Configuration

Complete `.env.example` reference for local and production deployments:

```env
# ==============================================================================
# HMS Environment Configuration
# ==============================================================================

# Database Connection (Local Docker or Hosted PostgreSQL)
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/hms_db?schema=public"

# NestJS API Server
API_PORT=3001
NODE_ENV=development
WEB_ORIGIN="http://localhost:3000"

# JWT Authentication Secrets (Generate 64+ char random strings in production)
JWT_ACCESS_SECRET="super-secret-jwt-access-key-replace-in-production-min-32-chars"
JWT_ACCESS_EXPIRES_IN="15m"
JWT_REFRESH_SECRET="super-secret-jwt-refresh-key-replace-in-production-min-32-chars"
JWT_REFRESH_EXPIRES_IN="7d"

# Hospital Policy Defaults
TIMEZONE="Asia/Karachi"
RENT_MODE="HOURS_24"
NEAR_EXPIRY_DAYS=90
LOW_STOCK_THRESHOLD=20

# Frontend Configuration (apps/web/.env.local)
NEXT_PUBLIC_API_URL="http://localhost:3001/api/v1"

# Supabase Cloud Configuration (when using Supabase client mode)
NEXT_PUBLIC_SUPABASE_URL="https://ngutxamtoffwrireyeqb.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="your-anon-publishable-key"
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="your-anon-publishable-key"
```

---

## 13. Database Migrations & Seeding

When using the **Prisma + PostgreSQL** backend:

```bash
# 1. Generate Prisma Client
pnpm prisma:generate

# 2. Run migrations to create schema
pnpm prisma:migrate

# 3. Seed database with demo staff, doctors, rooms, medicines, and permissions
pnpm prisma:seed

# Optional: Open Prisma Studio web visualizer
pnpm db:studio
```

---

## 14. Default Demo Credentials

The seeded database includes pre-configured staff accounts across all roles:

| Role | Username | Seed Password | Quick-Fill Demo Password | Assigned Full Name |
|---|---|---|---|---|
| **Admin** | `admin` | `Admin@HMS#2024` | `Admin123!` | Dr. Tariq Mahmood (Administrator) |
| **Reception** | `reception` | `Staff@HMS#2024` | `Admin123!` | Ayesha Khan (Front Desk) |
| **Doctor** | `dr.ahmed` | `Doctor@HMS#2024` | `Admin123!` | Dr. Ahmed Khan (Cardiology) |
| **Doctor** | `dr.fatima` | `Doctor@HMS#2024` | `Admin123!` | Dr. Fatima Zahra (Pediatrics) |
| **Doctor** | `dr.kamran` | `Doctor@HMS#2024` | `Admin123!` | Dr. Kamran Ali (Surgery) |
| **Laboratory** | `lab_tech` | `Staff@HMS#2024` | `Admin123!` | Muhammad Usman (Senior Lab Tech) |
| **Pharmacy** | `pharmacist` | `Staff@HMS#2024` | `Admin123!` | Sana Rauf (Chief Pharmacist) |

> [!NOTE]
> Staff sign in at `/login` with their assigned username and password. Quick test-login buttons have been removed for production security.

---

## 15. Starting the Application

### Option 1: Full Monorepo Development (All Apps)
```bash
pnpm dev
```
Starts Turborepo watching both `apps/web` (port 3000) and `apps/api` (port 3001).

### Option 2: Individual Application Startup
```bash
# Start only the NestJS API server (http://localhost:3001)
pnpm --filter @hms/api start:dev

# Start only the Next.js Web frontend (http://localhost:3000)
pnpm --filter @hms/web dev
```

Open your browser and navigate to: **[http://localhost:3000](http://localhost:3000)**

---

## 16. All Available Commands

| Command | Action |
|---|---|
| `pnpm dev` | Start development servers across the entire monorepo |
| `pnpm build` | Compile and build all applications and packages |
| `pnpm lint` | Run ESLint checks across all apps and shared libraries |
| `pnpm typecheck` | Run TypeScript validation without emitting code |
| `pnpm test` | Run unit tests across all projects |
| `pnpm --filter @hms/api test:e2e` | Run API End-to-End integration test suite |
| `pnpm db:generate` | Regenerate Prisma Client types from `schema.prisma` |
| `pnpm db:migrate` | Execute pending database migrations |
| `pnpm db:seed` | Populate database with default staff, doctors, and catalogs |
| `pnpm db:studio` | Launch browser-based Prisma database inspection GUI |
| `pnpm db:reset` | Drop database, re-run all migrations, and re-seed |

---

## 17. API Endpoints & Documentation

Base API URL: `http://localhost:3001/api/v1`

### Authentication & Users
- `POST /api/v1/auth/login` — Staff sign-in; returns access and refresh JWTs
- `POST /api/v1/auth/refresh` — Refresh access token
- `POST /api/v1/auth/logout` — Revoke session cookie
- `GET  /api/v1/auth/me` — Retrieve active authenticated user profile
- `GET  /api/v1/users` — List staff accounts *(Admin only)*
- `POST /api/v1/users` — Provision new staff account *(Admin only)*

### Patients & Registration
- `GET  /api/v1/patients` — Paginated list of registered patients
- `POST /api/v1/patients` — Register patient, auto-generate sequential `MR#`
- `GET  /api/v1/patients/search?q={term}` — Search by MR#, CNIC, Phone, or Name
- `GET  /api/v1/patients/:id` — Patient profile with contact info & allergies
- `GET  /api/v1/patients/:id/timeline` — Patient comprehensive clinical visit timeline

### Appointments & Queue
- `GET  /api/v1/appointments` — Active appointments queue
- `POST /api/v1/appointments` — Book appointment & generate physician daily token
- `GET  /api/v1/appointments/my-today` — Doctor's personal today queue
- `PATCH /api/v1/appointments/:id/status` — Progress appointment (`CHECKED_IN`, `IN_CONSULTATION`, etc.)

### Consultations & Visits
- `POST /api/v1/visits` — Open clinical visit session for appointment
- `PATCH /api/v1/visits/:id` — Record vitals, symptoms, diagnosis, clinical notes
- `POST /api/v1/visits/:id/prescription` — Attach multi-item medication prescription
- `POST /api/v1/visits/:id/lab-orders` — Issue diagnostic lab order directly from visit

### Wards & Admissions
- `GET  /api/v1/beds` — Bed board statuses (`AVAILABLE`, `OCCUPIED`, `CLEANING`)
- `POST /api/v1/admissions` — Admit patient to available bed & initiate room rent
- `POST /api/v1/admissions/:id/transfer` — Transfer patient to new bed; mark old bed `CLEANING`
- `POST /api/v1/admissions/:id/services` — Add inpatient nursing/clinical service charge
- `POST /api/v1/admissions/:id/discharge` — Finalize stay rent, post to ledger, discharge patient

### Laboratory
- `GET  /api/v1/lab/catalog` — Diagnostic test formulary
- `GET  /api/v1/lab/orders` — Orders queue with status filter
- `PATCH /api/v1/lab/orders/:id/results` — Record parameter values, units, normal ranges & flags
- `POST /api/v1/lab/orders/:id/attachments` — Upload diagnostic imagery/PDF reports

### Pharmacy & POS
- `GET  /api/v1/pharmacy/inventory` — Stock levels and low-stock alerts
- `POST /api/v1/pharmacy/batches` — Receive stock batch with expiry date & cost
- `POST /api/v1/pharmacy/dispense` — Process medication sale, deduct stock, generate bill

### Billing & Accounts
- `GET  /api/v1/accounts/by-patient/:id` — Retrieve patient financial account ledger
- `POST /api/v1/accounts/:id/items` — Post manual charge item to ledger
- `POST /api/v1/accounts/:id/discount` — Apply authorized percentage/fixed discount
- `POST /api/v1/accounts/:id/payments` — Record cash/card payment; generate thermal receipt
- `POST /api/v1/accounts/:id/checkout` — Finalize account balance for discharge

---

## 18. Testing & Quality Verification

All tests are verified and passing across packages:

```bash
# 1. Run all unit test suites
pnpm test

# 2. Run backend API E2E integration test suite
pnpm --filter @hms/api test:e2e

# 3. Run TypeScript type checks across all packages
pnpm typecheck

# 4. Run ESLint code quality checks
pnpm lint
```

### Verified Test Summary
- **API Unit Tests (`apps/api`):** 7 suites, 30 tests passed (`permission.guard`, `patients.service`, `appointments.service`, `admissions.service`, `billing.service`, `pharmacy.service`, `auth.controller`).
- **API E2E Tests (`apps/api`):** 1 suite, 9 tests passed (Login, Protected routes, Reception patient creation, Duplicate CNIC prevention, Queue tokens, Doctor access boundaries).
- **TypeScript Static Verification:** 0 errors across `@hms/shared`, `@hms/api`, and `@hms/web`.
- **ESLint Code Quality:** 0 warnings, 0 errors.

---

## 19. Build & Production Instructions

To create production builds of all packages:

```bash
pnpm build
```

This compiles:
- `packages/shared/dist` (TypeScript declarations and compiled JS)
- `apps/api/dist` (NestJS production bundle)
- `apps/web/.next` (Next.js production-optimized bundle)

---

## 20. Deployment Guide

### A. Frontend Deployment (Vercel — Recommended for Next.js)
1. Push your repository to GitHub.
2. Sign in to [vercel.com](https://vercel.com) and click **Add New > Project**.
3. Select your `HMS` repository.
4. Set **Root Directory** to `apps/web`.
5. Under **Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
6. Click **Deploy**. Vercel will build and assign an SSL-enabled production URL.

### B. Frontend Deployment (GitHub Pages — Static Mode)
A pre-configured GitHub Actions workflow is included at `.github/workflows/deploy.yml`:
1. In your GitHub repository, navigate to **Settings > Pages**.
2. Under **Build and deployment > Source**, choose **GitHub Actions**.
3. Push to `main`; the workflow will compile the static export and deploy to `https://<username>.github.io/<repo-name>/`.

### C. Backend Deployment (Render / Railway / VPS)
1. Set up a PostgreSQL instance (e.g., Supabase, Neon, AWS RDS, or Render Postgres).
2. Deploy `apps/api` using the following settings:
   - **Build Command:** `pnpm install && pnpm --filter @hms/shared build && pnpm --filter @hms/api build`
   - **Start Command:** `node apps/api/dist/main`
   - **Environment Variables:** `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `WEB_ORIGIN` (set to your frontend domain).
3. Run migrations on the production database: `npx prisma migrate deploy --schema=prisma/schema.prisma`.

---

## 21. Security Architecture

- **Argon2id Password Hashing:** Passwords hashed with high-memory, multi-pass Argon2id algorithm, resisting GPU/ASIC rainbow attacks.
- **Short-Lived JWT Access Tokens:** 15-minute access tokens paired with 7-day cryptographically secure refresh tokens.
- **HTTP-Only Session Cookies:** Sensitive tokens stored in `SameSite=Lax` cookies, preventing XSS-based credential theft.
- **Server-Side RBAC Enforcement:** Controller endpoints guarded by NestJS `@RequirePermission(...)` and `PermissionGuard` reflection.
- **Helmet Security Headers:** Defends against clickjacking (`X-Frame-Options`), MIME sniffing, and cross-site scripting.
- **Rate Throttling:** Defends against credential brute-force attacks via `@nestjs/throttler`.
- **Zero Sensitive Data Exposure:** All production `.env` files are ignored by git; schema rejects returning password hashes.

---

## 22. CORS & Network Configuration

- In development, the backend accepts requests from `http://localhost:3000` with `credentials: true`.
- In production, configure `WEB_ORIGIN` in your backend `.env` to match your frontend domain (e.g., `https://hms.yourdomain.com`).
- When deploying to platforms like Vercel or Render, ensure no trailing slash is included in `WEB_ORIGIN`.

---

## 23. Troubleshooting & Common Solutions

| Issue | Cause | Solution |
|---|---|---|
| `EPERM: operation not permitted` on Windows | OneDrive or file indexer locking `.next` during webpack build | Run build outside OneDrive, or delete `.next` folder (`rmdir /s /q apps\web\.next`) and rerun. |
| `connect ECONNREFUSED 127.0.0.1:5432` | PostgreSQL is not running | Start the database with `docker compose up -d postgres`. |
| `Invalid username or password` | Unseeded database | Run `pnpm db:seed` or run `SUPABASE_SETUP.sql` in the Supabase SQL Editor. |
| Next.js assets return 404 on GitHub Pages | Incorrect asset subpath | Ensure `NEXT_PUBLIC_BASE_PATH` is passed in GitHub Actions matching your repo name. |
| `P2002: Unique constraint failed on cnic` | A patient with the same CNIC already exists | Search for the patient by CNIC in Reception to view their existing medical record. |

---

## 24. Database Backup & Restore

### Backup PostgreSQL (Docker)
```bash
docker exec -t hms-postgres pg_dump -U postgres hms_db > hms_backup_$(date +%Y%m%d).sql
```

### Restore PostgreSQL (Docker)
```bash
docker exec -i hms-postgres psql -U postgres hms_db < hms_backup.sql
```

---

## 25. Deployment Checklist

- [ ] All unit, e2e, and lint tests pass (`pnpm test`, `pnpm lint`, `pnpm typecheck`).
- [ ] Database migrated and seeded with necessary medical catalogs.
- [ ] Production `.env` configured with 64+ char random keys for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`.
- [ ] Default `admin` user password changed immediately upon first login.
- [ ] CORS `WEB_ORIGIN` set to exact production frontend domain.
- [ ] SSL certificates enabled (HTTPS required for production cookie security).

---

## 26. Development Workflow & Future Roadmap

### Development Workflow
1. Create a feature branch: `git checkout -b feature/your-feature`.
2. Implement changes in `apps/web` or `apps/api`.
3. Validate: `pnpm typecheck && pnpm test && pnpm lint`.
4. Commit: `git commit -m "feat: description"`.
5. Open a Pull Request for review.

### Roadmap
- [ ] Multi-branch hospital management with inter-facility transfers.
- [ ] SMS / WhatsApp appointment confirmation and token notifications via Twilio.
- [ ] HL7 / FHIR compliance for third-party lab analyzer device integration.
- [ ] Telemedicine consultation module with WebRTC video calling.
- [ ] Patient mobile portal for accessing lab test reports and prescription histories.

---

## License

Proprietary — All rights reserved. Hospital Management System (HMS).
