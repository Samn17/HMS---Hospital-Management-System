# Hospital Management System (HMS) — Setup & Execution Guide

This document outlines the complete setup, configuration, and execution instructions for the Hospital Management System (HMS).

---

## 1. System Architecture Overview

The system is built as a high-performance modern web application powered by **Next.js 14**, **Tailwind CSS**, and **Supabase (PostgreSQL)**:

- **Frontend**: Next.js 14 (App Router) + TypeScript + Tailwind CSS + Lucide Icons + SWR
- **Backend & Database**: Hosted Supabase PostgreSQL + PostgREST + Row Level Security (RLS)
- **Authentication**: Role-Based Access Control (RBAC) supporting 5 distinct clinical and administrative roles
- **Monorepo Structure**: Managed with `pnpm` workspaces

---

## 2. Prerequisites

- **Node.js**: v18.x, v20.x, or v24.x (tested on v24.13.1)
- **pnpm**: v9+ (tested on v12.18.0) — install via: `npm install -g pnpm`
- **Supabase Account**: Free or Pro tier at [supabase.com](https://supabase.com)

---

## 3. Environment Configuration

The application is pre-configured with your Supabase cloud project. Ensure your `.env` and `apps/web/.env.local` files contain:

```env
NEXT_PUBLIC_SUPABASE_URL=https://ngutxamtoffwrireyeqb.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_HDCLeAjchU8ks7LCC8H2Vg_x001_5vO
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_HDCLeAjchU8ks7LCC8H2Vg_x001_5vO
```

---

## 4. Install Dependencies

In the project root directory, install all workspace packages:

```bash
pnpm install
```

---

## 5. Database Initialization (Supabase Cloud)

The complete PostgreSQL database schema, tables, foreign keys, RLS policies, and demo data are packaged in **`SUPABASE_SETUP.sql`**.

If you need to initialize or reset the database:
1. Open your [Supabase SQL Editor](https://supabase.com/dashboard/project/ngutxamtoffwrireyeqb).
2. Copy the entire contents of `SUPABASE_SETUP.sql`.
3. Paste into the SQL query window and click **Run**.
4. The database is immediately initialized with all core tables, RLS security policies, and seed data.

### Optional: Native Wards, Rooms & Beds Migration
Ward, Room, and Bed management works out of the box using a dual-layer persistence strategy (native tables when present, automatic `system_settings` JSONB fallback otherwise). To also enable the native `public.wards` table and extended `rooms`/`beds` columns in PostgreSQL:
1. Open your Supabase **SQL Editor**.
2. Paste and run **`MIGRATION_WARDS_ROOMS_BEDS.sql`**.

---

## 6. Run the Application

Start the development server:

```bash
pnpm --filter @hms/web dev
```

Or from the root directory:
```bash
pnpm dev
```

- **Web Application Portal**: [http://localhost:3000](http://localhost:3000)

---

## 7. Build & Verify for Production

To verify TypeScript types, ESLint rules, and generate the optimized production build:

```bash
# Type-check
pnpm --filter @hms/web typecheck

# Lint check
pnpm --filter @hms/web lint

# Production build
pnpm --filter @hms/web build
```

---

## 8. Demo User Credentials

The system initializes pre-configured accounts for each role:

| Role | Username | Password | Purpose |
|------|----------|----------|---------|
| **Admin** | `admin` | `Admin@HMS#2024` | Hospital overview, user management, doctors, audit trail, reports |
| **Reception** | `reception` | `Staff@HMS#2024` | Patient intake, token queue, bed board, billing & checkout |
| **Doctor** | `dr.ahmed` | `Doctor@HMS#2024` | Cardiology consultations, vitals, prescriptions, lab orders |
| **Doctor** | `dr.fatima` | `Doctor@HMS#2024` | Pediatrics & child care consultations |
| **Doctor** | `dr.kamran` | `Doctor@HMS#2024` | General surgery consultations |
| **Laboratory** | `lab_tech` | `Staff@HMS#2024` | Pathology orders, diagnostic results, test catalog, lab billing |
| **Pharmacy** | `pharmacist` | `Staff@HMS#2024` | Dispensary POS, FEFO stock deduction, batch intake, inventory |

> [!TIP]
> On the login page, you can also click any of the **Quick Fill** role buttons to automatically log in.

---

## 9. End-to-End Operational Testing

### Flow 1: Outpatient Patient Intake & Consultation
1. Sign in as **`reception`** → Click **Register Patient** (`/reception/patients/new`).
2. Register a new patient — a unique `MR-24-XXXX` number is generated.
3. Click **Book Appointment** (`/reception/appointments`) → Select physician and book. A daily token is issued, and consultation fee is posted to the patient's ledger.
4. Sign in as **`dr.ahmed`** → Open today's appointment list (`/doctor`).
5. Open the patient consultation → Record vitals, diagnosis, prescribe medicines, and order lab tests.
6. Print the A4 Prescription.

### Flow 2: Diagnostic Laboratory
1. Sign in as **`lab_tech`** → View incoming orders (`/lab`).
2. Open the pending order → Enter parameter values with reference flags (`NORMAL`, `HIGH`, `CRITICAL`).
3. Complete report and print the official diagnostic report.

### Flow 3: Pharmacy POS Dispensary
1. Sign in as **`pharmacist`** → Point of Sale dispensary (`/pharmacy`).
2. Enter patient MR number to charge to patient account or select Walk-in POS.
3. Add medicines to the cart (stock is deducted automatically using earliest-expiry **FEFO** logic).
4. Receive new stock batches via the **Receive Stock Batch** modal.

### Flow 4: Inpatient Wards, Rooms & Beds
1. Sign in as **`admin`** → Manage **Wards** (`/admin/wards`), **Rooms** (`/admin/rooms`), and **Beds** (`/admin/beds`) with daily tariffs.
2. Sign in as **`reception`** → Go to **Wards & Beds** (`/reception/admissions`).
3. Admit patient to an available bed segment (General, Semi-Private, Private, ICU).
4. Open active stay modal to view accrued room rent (24-hour cycle) and post nursing/clinical services.
5. Transfer patient bed or finalize stay via **Discharge Patient**.

### Flow 5: Billing & Collections
1. Sign in as **`reception`** → Open **Patient Account & Billing** (`/reception/billing/[patientId]`).
2. View consolidated charges (Consultation + Lab + Pharmacy + Bed Rent + Services).
3. Collect payments, authorize discounts, and print **80mm thermal cash receipts**.
4. Print the consolidated **A4 Hospital Final Bill**.
5. Sign in as **`admin`** → View **Collections Report** (`/admin/reports`) and **Audit Logs** (`/admin/audit`).
