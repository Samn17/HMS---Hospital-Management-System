# Hospital Management System (HMS) — Roles, Features & Architecture Guide

A comprehensive architectural and functional reference guide for the Hospital Management System (HMS), detailing system design, user roles, core workflows, clinical business logic, and database schemas.

---

## Table of Contents

1. [Executive Summary & Architecture](#1-executive-summary--architecture)
2. [Role-Based Access Control (RBAC)](#2-role-based-access-control-rbac)
3. [Detailed Breakdown of Roles & Features](#3-detailed-breakdown-of-roles--features)
   - [3.1 Administrator (ADMIN)](#31-administrator-admin)
   - [3.2 Front Desk Receptionist (RECEPTION)](#32-front-desk-receptionist-reception)
   - [3.3 Clinical Physician / Doctor (DOCTOR)](#33-clinical-physician--doctor-doctor)
   - [3.4 Diagnostic Laboratory Technologist (LAB)](#34-diagnostic-laboratory-technologist-lab)
   - [3.5 Dispensary Pharmacist (PHARMACY)](#35-dispensary-pharmacist-pharmacy)
4. [Cross-Module Workflows](#4-cross-module-workflows)
5. [Clinical & Financial Business Logic](#5-clinical--financial-business-logic)
6. [Database Schema Reference](#6-database-schema-reference)
7. [Print Document Specifications](#7-print-document-specifications)

---

## 1. Executive Summary & Architecture

The **Hospital Management System (HMS)** is a full-featured hospital information and clinical workflow platform engineered to streamline healthcare operations across outpatient intake, consultations, inpatient ward management, laboratory diagnostics, pharmacy dispensing, cashier billing, and system auditing.

### Technology Stack
- **Frontend Framework**: Next.js 14 (App Router) with React 18 and TypeScript.
- **Styling**: Tailwind CSS with custom medical theme variables, responsive design, and CSS `@media print` layouts.
- **State & Data Fetching**: SWR (Stale-While-Revalidate) for reactive updates and caching.
- **Database & Backend Services**: Supabase cloud PostgreSQL with PostgREST APIs and Row-Level Security (RLS).
- **Icons & UI Elements**: Lucide React icons, Tailwind CSS modals, alert banners, and form controls.

```mermaid
flowchart TD
    subgraph Frontend["Next.js 14 Frontend Portal (Port 3000)"]
        A[Auth Guard / Session]
        R[Reception Portal]
        D[Doctor Portal]
        L[Laboratory Portal]
        P[Pharmacy Portal]
        AD[Admin Portal]
    end

    subgraph Backend["Supabase Cloud Backend"]
        SB[(PostgreSQL 15 Database)]
        RLS[Row Level Security]
        REST[PostgREST Auto-APIs]
    end

    A --> R & D & L & P & AD
    R & D & L & P & AD --> REST
    REST --> RLS --> SB
```

---

## 2. Role-Based Access Control (RBAC)

The system enforces strict role-based access. Users belong to one of five designated clinical or administrative roles:

| Role Code | Title | Core Mission | Default Landing Route |
|---|---|---|---|
| **`ADMIN`** | System Administrator | System governance, user creation, fee rosters, audit logs, financial reporting | `/admin` |
| **`RECEPTION`** | Front Desk Receptionist | Patient registration, appointments, bed admissions, cashier billing & thermal receipts | `/reception` |
| **`DOCTOR`** | Consulting Physician | Appointment queue, vitals, clinical consultation, e-prescriptions, lab ordering | `/doctor` |
| **`LAB`** | Laboratory Technologist | Diagnostic order fulfillment, test catalog, reference ranges, flag alerts, result entry | `/lab` |
| **`PHARMACY`** | Dispensary Pharmacist | Point of Sale dispensary, stock batch intake, FEFO deduction, inventory alerts | `/pharmacy` |

---

## 3. Detailed Breakdown of Roles & Features

---

### 3.1 Administrator (ADMIN)

The Administrator role provides top-level governance, financial oversight, user administration, and system audit logging.

```
/admin
  ├── /admin/users        (Staff and system user accounts)
  ├── /admin/doctors      (Doctors roster, specialties & consultation fees)
  ├── /admin/wards        (Hospital wards: General, Private, ICU, Pediatric, Maternity)
  ├── /admin/rooms        (Rooms mapped to wards with floor & room type)
  ├── /admin/beds         (Beds mapped to rooms with daily tariff & occupancy status)
  ├── /admin/audit        (System-wide immutable security audit log)
  ├── /admin/reports      (Daily cashier collection & revenue register)
  └── /admin/settings     (Hospital name, address, tax, currency profile)
```

#### Key Capabilities & Features:
1. **Executive Dashboard (`/admin`)**:
   - High-level KPIs: Total Patient Registrations, Today's Active Consultations, Inpatient Wards, Rooms & Occupied Beds, Low-Stock Medication Warnings, and Today's Gross Collections.
   - Quick navigational shortcuts to ward/room/bed management, user administration, audit trail, and revenue registers.
2. **Ward, Room & Bed Management (`/admin/wards`, `/admin/rooms`, `/admin/beds`)**:
   - **Ward Management (`/admin/wards`)**: Create, edit, search, activate/deactivate, and safely delete wards (blocked if dependent rooms exist), with live room/bed occupancy counts. Supports dual-layer persistence (`public.wards` from `SUPABASE_SETUP.sql`, with automatic `system_settings` JSONB fallback).
   - **Room Management (`/admin/rooms`)**: Create, edit, filter by ward, activate/deactivate, and safely delete rooms (blocked if dependent beds exist).
   - **Bed Management (`/admin/beds`)**: Create, edit, assign bed numbers, configure daily bed rent (`PKR`), filter by ward/room/occupancy status (`AVAILABLE`, `OCCUPIED`, `CLEANING`), and protect occupied beds from deletion.
3. **Staff & User Management (`/admin/users`)**:
   - Create and edit staff accounts with assigned roles (`ADMIN`, `RECEPTION`, `DOCTOR`, `LAB`, `PHARMACY`).
   - Assigning the `DOCTOR` role automatically creates and links a single corresponding doctor profile (`userId`) in **Doctors & Consultation Fees**.
   - Instant activation/deactivation toggle synchronized across both Staff & Users and Doctors & Consultation Fees.
   - Logged-in staff can also update their own password via the TopBar **Change Security Password** modal (verifies current password).
4. **Doctors & Fee Schedule (`/admin/doctors`)**:
   - Automatically displays all users with the `DOCTOR` role (single source of truth linked by `userId`).
   - Shows **Account Status** (`Active`/`Inactive`) and **Profile Status** (`Complete` or `Profile Incomplete`).
   - Use **Complete Doctor Profile** or **Edit / Tariff** to set specialty, OPD consultation fee, phone, and available days.
   - Deactivating a doctor immediately excludes them from new appointment bookings without affecting historical records.
4. **Audit Trail Viewer (`/admin/audit`)**:
   - Inspects the immutable audit log table (`audit_logs`).
   - Displays timestamp, actor username, action type (`LOGIN`, `CREATE`, `UPDATE`, `DELETE`), target entity (`USER`, `PATIENT`, `ADMISSION`, `BILLING`), and client IP address.
   - Expandable JSON payload inspector showing `oldValues` vs `newValues` for forensic auditing.
5. **Cashier Collections Report (`/admin/reports`)**:
   - Daily financial closing register.
   - Filter by date with summary cards: **Total Revenue**, **Cash Collections**, **Credit/Debit Card Collections**, and **Bank Transfer/Online**.
   - Itemized transaction table with receipt numbers, patient names, payment methods, and timestamps.
   - Dedicated print button to produce an audit-ready register printout.
6. **Hospital Profile Settings (`/admin/settings`)**:
   - Configures the official Hospital Name, Contact Phone, Physical Address, Email, Currency Symbol (`PKR`), and Tax Rates.
   - Dynamic data appears on all printed A4 Prescriptions, Diagnostic Reports, and 80mm Thermal Receipts.

---

### 3.2 Front Desk Receptionist (RECEPTION)

The Reception role is the operational engine of the hospital, managing the complete patient journey from intake to appointment queueing, inpatient admission, bed management, and checkout.

```
/reception
  ├── /reception/patients                 (Patient directory & smart search)
  ├── /reception/patients/new             (New patient intake & MR generation)
  ├── /reception/patients/[id]            (Comprehensive patient medical timeline)
  ├── /reception/appointments             (Physician booking desk & token issue)
  ├── /reception/appointments/queue       (Live today's token queue board)
  ├── /reception/admissions               (Inpatient bed board & ward management)
  ├── /reception/billing/[patientId]      (Consolidated patient ledger & checkout)
  └── /reception/billing/receipt/[payId]  (80mm thermal receipt printer view)
```

#### Key Capabilities & Features:
1. **Patient Registration & Smart Search (`/reception/patients`, `/reception/patients/new`)**:
   - Live search by Name, Phone Number, CNIC (`XXXXX-XXXXXXX-X`), or Medical Record (`MR-24-XXXX`).
   - Intake form capturing Full Name, Phone, CNIC, Date of Birth, Gender, Blood Group (`A+`, `B+`, `AB+`, `O+`, `A-`, `B-`, `AB-`, `O-`), Address, and Known Drug Allergies.
   - **Automated MR Numbering**: Formats as `MR-YY-XXXX` (e.g., `MR-24-0001`).
   - Automatically initializes an empty financial ledger account (`patient_accounts`) upon registration.
2. **Patient Medical Record & History (`/reception/patients/[id]`)**:
   - 360-degree timeline view displaying all consultations, vital signs, written prescriptions, lab tests, and inpatient admissions.
3. **Appointment Booking Desk (`/reception/appointments`)**:
   - Select physician and consultation date.
   - Automatically loads the physician's fee schedule.
   - Calculates the next sequential token number for that physician for the day.
   - Automatically creates a `CONSULTATION` line item in the patient's billing ledger (`account_items`).
4. **Live Today's Queue Board (`/reception/appointments/queue`)**:
   - Displays all appointments for the current date.
   - Token badges with status indicators (`BOOKED`, `CHECKED_IN`, `IN_CONSULTATION`, `COMPLETED`, `CANCELLED`).
   - Receptionists can check in patients, call tokens, or mark cancellations with reasons.
5. **Inpatient Bed Board & Ward Management (`/reception/admissions`)**:
   - Visual bed board categorized by Ward: General Male, General Female, Semi-Private, Private, and ICU.
   - Color-coded bed statuses:
     - 🟢 **Available**: Ready for admission with daily rate badge.
     - 🔴 **Occupied**: Shows current admitted patient name, MR number, and stay duration.
     - 🟡 **Cleaning / Sanitizing**: Bed vacant but awaiting housekeeping clearance.
   - **Patient Admission Modal**: Select patient, target bed, and rent calculation mode (**24-Hour Cycle** vs **Calendar Day**).
   - **Active Stay Inspection Modal**: View accrued hourly/daily bed rent in real time.
   - **Inter-Ward Bed Transfer**: Moves a patient to another bed (e.g., Ward to ICU), closes the previous stay, and starts a new stay.
   - **Post Clinical / Nursing Services**: Add extra procedures, oxygen charges, or nursing fees directly to the stay.
   - **Discharge Patient**: Finalizes bed charges, releases the bed to `CLEANING` status, and marks the admission `DISCHARGED`.
6. **Consolidated Billing & Checkout (`/reception/billing/[patientId]`)**:
   - Aggregates all hospital charges in real time: Consultation fees + Lab tests + Pharmacy sales + Room rent + Nursing services.
   - **Item Discounts**: Authorize line-item discounts with supervisor notes.
   - **Record Payments**: Accept payments via Cash, Credit Card, Bank Transfer, or Online with receipt generation.
   - **80mm Thermal Cash Receipt**: Dedicated POS receipt layout formatted specifically for standard 80mm ESC/POS thermal printers.
   - **A4 Hospital Final Bill**: Clean, print-ready consolidated hospital statement with header, breakdown, tax, and authorized signature lines.

---

### 3.3 Clinical Physician / Doctor (DOCTOR)

The Doctor portal is an Electronic Health Record (EHR) workstation designed for clinical consultations, vitals capture, e-prescribing, and diagnostic test ordering.

```
/doctor
  ├── /doctor                      (Today's waiting patient queue)
  └── /doctor/appointments/[id]    (Active clinical consultation workstation)
```

#### Key Capabilities & Features:
1. **Physician Workstation & Queue (`/doctor`)**:
   - Displays today's queue filtered for the logged-in physician.
   - Instant counters: Total Scheduled, Waiting in Waiting Room, Completed.
   - Fast filter tabs: All, Waiting, and Completed.
   - "Start Consultation" button transitions appointment to `IN_CONSULTATION`.
2. **Clinical Consultation Workstation (`/doctor/appointments/[id]`)**:
   - **Patient Summary Header**: Patient Name, MR Number, Age, Gender, and Known Allergies banner.
   - **Vital Signs Capture**:
     - Blood Pressure (mmHg, e.g., `120/80`)
     - Pulse / Heart Rate (bpm)
     - Body Temperature (°F)
     - Body Weight (kg)
     - Respiratory Rate (breaths/min)
     - Oxygen Saturation (SpO2 %)
   - **Clinical Notes**:
     - Chief Complaints & Presenting Symptoms
     - Clinical Findings & Differential Diagnosis
     - Physician's confidential consultation notes
3. **Electronic Medical Prescription (e-Rx)**:
   - Search hospital pharmacy formulary.
   - Define custom dosage (e.g., `500mg`, `1 tablet`), frequency (`Once daily`, `Twice daily`, `TDS`, `SOS`), duration in days, and special instructions (`After meals`, `Before sleep`).
   - Add multiple medication line items.
4. **Diagnostic Laboratory Test Ordering**:
   - Multi-select from the hospital lab catalog (CBC, Blood Sugar, Lipid Profile, LFT, RFT, Chest X-Ray, etc.).
   - Automatically generates an electronic lab order sent directly to the Laboratory portal.
5. **Printable A4 Prescription**:
   - Generates an official, clean medical prescription with:
     - Hospital header & Doctor credentials
     - Patient demographics, MR number, and vitals snapshot
     - **Rx Symbol** with prescribed medicines, dosage, and duration
     - Diagnostic tests requested
     - Doctor's signature and registration number block

---

### 3.4 Diagnostic Laboratory Technologist (LAB)

The Laboratory portal manages diagnostic pathology orders, test catalogs, qualitative and quantitative result entry, and diagnostic report generation.

```
/lab
  ├── /lab                         (Incoming orders queue & test catalog)
  ├── /lab/orders/[id]             (Order results entry & flag analysis)
  └── /lab/orders/[id]/report      (Printable official A4 diagnostic report)
```

#### Key Capabilities & Features:
1. **Lab Dashboard, Orders Queue & Sample Tracking (`/lab`)**:
   - Live KPIs: Today's Orders, Pending, In-Progress, Completed, and Abnormal Results.
   - Real-time queue of doctor-requested and walk-in lab orders with search and filters by status (`PENDING`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`) and priority (`ROUTINE`, `URGENT`, `STAT`).
   - **Sample Management**: Track specimen type, sample status (`PENDING_COLLECTION`, `COLLECTED`, `RECEIVED`, `REJECTED`, `RECOLLECTION_REQUIRED`), collection/received timestamps, and rejection reasons.
   - **New Lab Order**: Create direct walk-in lab orders for registered patients.
2. **Test Catalog Management (`lab_tests`)**:
   - Add and edit laboratory tests with code, category, specimen type, unit, reference range, price, and active/inactive status.
3. **Parameter Result Entry, Auto-Flagging & Verification (`/lab/orders/[id]`)**:
   - Enter numeric or text result values for each ordered test with technologist notes.
   - Automatic reference range comparison suggests `NORMAL`, `LOW`, or `HIGH` flags, plus manual `CRITICAL` flagging.
   - **Verification & Controlled Correction**: **Verify & Complete Order** locks results with verifier name and timestamp; **Unlock for Correction** requires a mandatory reason logged to `audit_logs`.
   - Integrated Lab Billing (`DIRECT` cash POS or `ACCOUNT` patient ledger).
4. **Official A4 Diagnostic Report (`/lab/orders/[id]/report`)**:
   - Pulls live hospital profile (`system_settings.hospital_profile`), patient name/MR#/age/gender, referring physician, specimen type, results table, flags, and technologist verification status.
5. **Lab Reports Tab (`/lab`)**:
   - Abnormal & Critical Results Register and searchable Patient Test History with direct A4 print links.

---

### 3.5 Dispensary Pharmacist (PHARMACY)

The Pharmacy portal handles medication dispensary, point-of-sale retail, inpatient charge sheets, inventory management, and FEFO stock batch tracking.

```
/pharmacy
  ├── /pharmacy                    (Dispensary POS & inventory overview)
```

#### Key Capabilities & Features:
1. **Pharmacy Dashboard & Alerts (`/pharmacy`)**:
   - Live KPIs: Today's Sales (`PKR` & count), Total Medicines, Available Stock Units, Low/Out-of-Stock count, Near-Expiry (90d) & Expired batches, and Pending Prescriptions.
2. **Point of Sale (POS) Dispensary & Receipt Printing**:
   - Search medicines by name, generic name, brand, or barcode; filter by category.
   - Cart with quantity controls, authorized discount (`PKR`), and printable sale receipt modal.
   - **Dual Billing Modes**: Direct Walk-In Cash POS or Charge to Patient Hospital Account (`patient_accounts` + `account_items`).
3. **Doctor Prescription Dispensing**:
   - Dedicated **Prescriptions** tab loading `prescriptions` + `prescription_items` with dosage, frequency, and duration.
   - One-click **Load into POS** populates the cart and prevents duplicate dispensing once fulfilled.
4. **Medicine Catalog (`medicines`)**:
   - Add and edit medicines with name, generic name, brand, category, strength, dosage form, unit, barcode, retail price, minimum stock alert threshold, manufacturer, and active/inactive status.
5. **FEFO Stock Deduction, Batch Intake & Adjustments (`stock_batches`, `stock_movements`)**:
   - **True FEFO**: Automatically deducts from the earliest non-expired batch first, spans multiple batches when needed, blocks expired batches from POS, and prevents negative stock.
   - **Receive Stock Batch**: Records supplier, batch number, manufacturing/expiry dates, quantity, purchase price, and sale price.
   - **Stock Adjustment / Damaged Write-off**: Deducts damaged or reconciled units with mandatory reason and logs to `stock_movements`.
6. **Sales History, Returns & Reports**:
   - View sales history, print receipts, process returns (restores stock + `stock_movements` + account credit), and view Medicine-Wise Sales Summary.

---

## 4. Cross-Module Workflows

### Outpatient Consultation Workflow
```mermaid
sequenceDiagram
    autonumber
    actor Patient
    actor Reception
    actor Doctor
    actor Pharmacist

    Patient->>Reception: Arrives at Front Desk
    Reception->>Reception: Register Patient (Generates MR-24-XXXX)
    Reception->>Reception: Book Appointment & Issue Token
    Reception-->>Patient: Receives Daily Token
    Doctor->>Doctor: Opens Today's Queue & Calls Token
    Doctor->>Doctor: Records Vitals, Diagnosis & Prescribes e-Rx
    Doctor->>Doctor: Prints A4 Medical Prescription
    Patient->>Pharmacist: Presents MR / Prescription
    Pharmacist->>Pharmacist: Loads Prescription into POS
    Pharmacist->>Pharmacist: Dispenses Drugs (FEFO stock deduction)
    Pharmacist->>Reception: Charges to Account (or Direct POS)
    Reception->>Reception: Collects Payment & Prints 80mm Receipt
```

---

## 5. Clinical & Financial Business Logic

### 1. Patient MR Number Generation
All Medical Record numbers follow a strict, standardized sequence:
$$\text{MR Number} = \text{"MR-" } + \text{YY} + \text{"-" } + \text{NNNN}$$
- Example: For the 42nd patient registered in 2024, the MR number is **`MR-24-0042`**.
- MR numbers are immutable and serve as the unique medical identifier across all visits, admissions, and billing accounts.

### 2. Consolidated Patient Ledger Balance Equation
The financial balance of any patient account at any moment in time is calculated using the standard hospital billing equation:
$$\text{Outstanding Balance} = \max\left(0, \sum(\text{Line Amount} - \text{Discount}) - \text{Direct Paid} - \text{Account Paid}\right)$$

Where:
- **Total Charges**: Sum of all non-cancelled items across Consultation, Lab, Pharmacy, Room Rent, and Services.
- **Direct Paid**: Sum of line items paid on the spot (e.g., walk-in cash pharmacy or direct lab billing).
- **Account Paid**: Sum of all payments deposited at the reception desk recorded in `payments`.

### 3. FEFO (First-Expiry-First-Out) Inventory Algorithm
When dispensing quantity $Q$ of medicine $M$:
1. Query all active `stock_batches` where `medicineId = M` and `quantity > 0`.
2. Order batches strictly ascending by `expiryDate` ($\text{Batch}_1, \text{Batch}_2, \dots$).
3. Deduct from $\text{Batch}_1$ up to its available quantity. If $Q > \text{Batch}_1.\text{quantity}$, deduct remaining balance from $\text{Batch}_2$, and so on.
4. Record an immutable `stock_movements` record for each batch touched.

### 4. Inpatient Bed Rent Accrual
The hospital supports two distinct rent calculation modes configurable per admission:
- **24-Hour Cycle (`HOURS_24`)**: Rent accrues in discrete 24-hour blocks from the exact minute of admission. A stay of 26 hours is calculated as $\lceil 26 / 24 \rceil = 2 \text{ days}$.
- **Calendar Day (`CALENDAR`)**: Every midnight crossed incurs a new calendar day's room rent, regardless of admission hour.

---

## 6. Database Schema Reference

The database comprises 26 relational tables in the PostgreSQL `public` schema:

| Table Name | Primary Key | Key Foreign Keys | Purpose |
|---|---|---|---|
| `users` | `id` (UUID) | — | Hospital staff accounts, passwords, roles, active flags |
| `doctors` | `id` (UUID) | `userId` | Practitioner credentials, specialties, consultation fee schedule |
| `patients` | `id` (UUID) | — | Patient master index, MR numbers, phone, CNIC, allergies |
| `appointments` | `id` (UUID) | `patientId`, `doctorId` | Outpatient booking desk, daily tokens, appointment statuses |
| `visits` | `id` (UUID) | `appointmentId`, `patientId`, `doctorId` | Clinical encounters, vitals JSON, symptoms, diagnosis notes |
| `prescriptions` | `id` (UUID) | `visitId`, `patientId`, `doctorId` | Electronic prescriptions linked to clinical encounters |
| `prescription_items`| `id` (UUID) | `prescriptionId` | Prescribed drugs, dosage, frequency, duration days |
| `lab_tests` | `id` (UUID) | — | Hospital diagnostic pathology catalog, price, reference ranges |
| `lab_orders` | `id` (UUID) | `patientId`, `doctorId` | Diagnostic order requisitions and overall completion statuses |
| `lab_order_items` | `id` (UUID) | `labOrderId`, `testId` | Individual test parameters, observed values, alert flags |
| `lab_attachments` | `id` (UUID) | `labOrderId` | External diagnostic scans, ultrasound images, X-ray files |
| `medicines` | `id` (UUID) | — | Hospital pharmacy drug formulary, stock levels, thresholds |
| `stock_batches` | `id` (UUID) | `medicineId` | FEFO tracking batches, batch numbers, expiry dates, quantities |
| `stock_movements` | `id` (UUID) | `medicineId`, `batchId` | Audit ledger of all inventory movements (IN, OUT, ADJUSTMENT) |
| `pharmacy_sales` | `id` (UUID) | `patientId` | Dispensary sales invoices, sales numbers, totals |
| `pharmacy_sale_items`| `id` (UUID) | `pharmacySaleId`, `medicineId`, `batchId` | Line items dispensed with unit prices and batch traceability |
| `rooms` | `id` (UUID) | — | Inpatient wards and rooms (General, Semi-Private, ICU) |
| `beds` | `id` (UUID) | `roomId`, `currentPatientId` | Inpatient bed units, daily rates, statuses (Available, Occupied, Cleaning) |
| `admissions` | `id` (UUID) | `patientId`, `accountId` | Inpatient stays, admission dates, discharge dates, rent modes |
| `bed_stays` | `id` (UUID) | `admissionId`, `bedId` | Time intervals spent in specific beds with rent snapshots |
| `admission_services`| `id` (UUID) | `admissionId` | Extra clinical, surgical, or nursing services added to admission |
| `patient_accounts` | `id` (UUID) | `patientId` | Master consolidated financial ledger for each patient |
| `account_items` | `id` (UUID) | `patientAccountId` | Itemized charges (Consultation, Lab, Pharmacy, Bed Rent, Nursing) |
| `payments` | `id` (UUID) | `patientAccountId` | Front desk cash receipts, payment methods, transaction notes |
| `audit_logs` | `id` (UUID) | — | Immutable audit trail capturing user, action, IP, old/new values |
| `system_settings` | `id` (UUID) | — | Key-value store for hospital metadata, tax rate, contact info |

---

## 7. Print Document Specifications

The application includes production CSS `@media print` stylesheets that format printed documents:

### 1. 80mm ESC/POS Thermal Receipt (`/reception/billing/receipt/[paymentId]`)
- **Paper Width**: `80mm` (standard thermal receipt printer).
- **Layout**: Centered hospital name, contact, receipt number, date, patient MR, cashier name, payment method, amount paid, and barcode / footer greeting.

### 2. A4 Medical Prescription (`/doctor/appointments/[id]`)
- **Paper Size**: Standard A4 portrait (`210mm x 297mm`).
- **Layout**: Header with hospital name and doctor specialty; patient demographics strip; vitals table; **Rx** medication table with dosage and duration; signature line.

### 3. A4 Diagnostic Pathology Report (`/lab/orders/[id]/report`)
- **Paper Size**: Standard A4 portrait.
- **Layout**: Pathology department header; patient & referring physician info; test results grid with parameter name, observed result, normal reference range, unit, and alert flag; verified technologist signature.

### 4. A4 Consolidated Hospital Final Bill (`/reception/billing/[patientId]`)
- **Paper Size**: Standard A4 portrait.
- **Layout**: Itemized hospital statement grouping charges by category (Consultation, Lab, Pharmacy, Inpatient Stay, Services), subtotal, discount, net amount, total payments deposited, and final balance due.
