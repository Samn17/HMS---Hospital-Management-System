# Hospital Management System (HMS)
## Product Requirements Document (PRD)
**Version:** 1.0  
**Prepared:** 29 October 2026  
**Source basis:** *HMS Developer Handoff: Technical Specification* (dated 21 October 2026)  
**Intended audience:** Product owner, software developers, QA, and AI coding agents (Claude, Antigravity, or equivalent)

---

## 1. Purpose and Instructions for AI Coding Agents

Build a production-minded Hospital Management System (HMS) for a single hospital deployment initially. The application must connect Reception, Doctor, Laboratory, Pharmacy, and Admin workflows through one backend and one PostgreSQL database.

This PRD is the primary product-level implementation brief. The companion technical handoff defines endpoint examples, implementation conventions, and detailed business rules. If a requirement is ambiguous or contradictory, do not silently invent a business rule. Record the ambiguity, use the safe default specified in this PRD where one exists, and request product-owner confirmation for decisions marked **OPEN DECISION**.

### Instructions to the coding agent
1. First inspect the repository and existing code. Do not overwrite working code without explaining why.
2. If the repository is empty, scaffold the monorepo and implement the system in the phases in Section 13.
3. Before each phase, provide a short implementation plan and list files/modules to be created or changed.
4. Build complete vertical slices: UI, API, database, validation, authorization, error handling, and tests. Do not create placeholder buttons or fake success states.
5. Use real persistence. Do not use local arrays or mock data as the final implementation.
6. Follow the stack in Section 5 unless the project owner explicitly approves a change.
7. Keep secrets in environment variables. Never commit real credentials.
8. Add database migrations, seed data, and a clear README with exact setup/run/test commands.
9. After each phase, run available linting, type checks, migrations, and tests; fix failures before proceeding.
10. Do not claim a feature is complete unless it works end-to-end and has tests or a documented reason a test is not possible.
11. Use realistic demo data only. Never use real patient data in seed files.
12. At the end of each phase, report: implemented features, routes/screens, migrations, tests run and results, known gaps, and next steps.

---

## 2. Product Vision

Provide a reliable, secure, easy-to-use system that manages a patient's journey from registration and appointment through consultation, laboratory tests, pharmacy purchases, admission, discharge, and final settlement.

### Primary outcomes
- Register a patient once and identify them consistently using a unique Medical Record (MR) number.
- Give each staff role only the access required for its work.
- Connect clinical, laboratory, pharmacy, admission, and billing workflows.
- Consolidate charges into a patient account and produce accurate receipts and final bills.
- Reduce duplicate entry, prevent double-booking/stock errors, and preserve an audit trail.
- Support fast desk workflows, keyboard-friendly forms, tablet-friendly layouts, and printable documents.

## 3. Goals and Non-Goals

### 3.1 Goals
- Five roles: Admin, Reception, Doctor, Lab, Pharmacy.
- Global patient search across portals.
- Patient registration and history summary.
- Doctor schedules, appointments, daily token numbers, consultations, prescriptions, and lab orders.
- Lab order processing, results, report printing, and billing choice.
- Pharmacy point of sale (POS), prescription loading, batch-based stock, low-stock and expiry alerts.
- Admission, bed allocation, transfer, discharge, and automatic room-rent calculation.
- Unified patient billing, partial payments, discounts/refunds with authorization, checkout controls, receipts, and reports.
- Audit logs, secure authentication, backups, and automated tests.

### 3.2 Non-goals for initial release
Unless separately approved, do not include:
- Multiple hospital branches or multi-tenant support.
- Patient-facing mobile app or patient portal.
- Insurance claims, insurer integrations, or third-party payment gateway.
- Telemedicine, video consultations, or online appointment booking by patients.
- Payroll, HR, procurement, accounting ledger, or advanced financial accounting.
- Integration with external laboratory machines, national health systems, or pharmacy suppliers.
- Silent thermal printing through a local print agent. Standard browser printing is the baseline; add a local ESC/POS agent only if explicitly required.
- Tax calculations until tax requirements are confirmed.

## 4. Users, Roles, and Permissions

Authorization must be enforced by the backend on every protected route. Hiding a UI control is not security.

### 4.1 Admin
Can:
- Manage users, roles/permissions, activation status, and password resets.
- Manage doctor profiles, schedules, and consultation fees.
- Manage lab test catalog and prices.
- Manage services, rooms, beds, medicines, settings, and reports.
- View overall operational and collection reports.
- Apply discounts and refunds where permission is granted.
- View audit history as appropriate.

### 4.2 Reception
Can:
- Register and edit patient demographics.
- Search and view patient records.
- Book, reschedule, and cancel appointments.
- Collect doctor fees and record payments.
- View today's queue and permitted patient timeline.
- Admit, transfer, and discharge patients.
- Add authorized extra items to patient accounts.
- Manage bed board and checkout.
- View own cash/collection reports.
- Apply discounts/refunds only when explicitly granted permission.

### 4.3 Doctor
Can:
- View only appointments and visits associated with their own doctor profile.
- View permitted patient history and lab results.
- Record symptoms, vitals, diagnosis, and clinical notes.
- Create prescriptions with medicine, dose, frequency, and duration.
- Order laboratory tests.
- Request admission through Reception.
- Print prescriptions in A4 format.

### 4.4 Lab
Can:
- Search and view patient details.
- View pending and in-progress lab orders.
- Create a walk-in lab order for an existing patient.
- Enter test results, flags, and attachments.
- Generate A4 lab reports.
- Create lab bills and choose direct payment or patient-account billing.
- View its own reports/collections as permitted.
- Manage test catalog only if Admin permission is explicitly granted; default catalog management belongs to Admin.

### 4.5 Pharmacy
Can:
- Search medicines and available stock.
- Load a patient's prescription into the sales cart.
- Sell medicines through POS.
- Receive stock into batches.
- View low-stock and near-expiry alerts.
- Choose direct payment or patient-account billing for eligible sales.
- View its own sales/collection history.

### 4.6 Permission matrix (baseline)

| Action | Admin | Reception | Doctor | Lab | Pharmacy |
|---|---|---|---|---|---|
| Register/edit patient | Yes | Yes | No | No | No |
| Search/view patient | Yes | Yes | Own patients / permitted history | Yes | Yes |
| Book/cancel appointment | Yes | Yes | No | No | No |
| Collect doctor fee | Yes | Yes | No | No | No |
| Diagnosis/prescription | No by default | No | Yes | No | No |
| Order lab tests | No by default | No | Yes | Walk-in only | No |
| Enter lab results | No | No | No | Yes | No |
| Pharmacy POS sale | No | No | No | No | Yes |
| Admit/transfer/discharge | Yes | Yes | Request only | No | No |
| Add extra account item | Yes | Yes | No | Lab bill flow only | Pharmacy sale flow only |
| Discount/refund | Authorized only | Authorized only | No | No | No |
| Manage users/prices/rooms | Yes | No | No | No | No |
| View reports | All permitted | Own cash/collections | No by default | Own | Own |

Treat this matrix as the minimum. Implement permissions centrally and test denied access with HTTP 403. Do not rely solely on role names in frontend code.

**OPEN DECISION:** Can a doctor view notes created by another doctor for the same patient? Default to least privilege: do not expose another doctor's private notes unless the product owner approves a policy.

---

## 5. Technology and Architecture

### 5.1 Required stack
- Language/runtime: TypeScript, Node.js 20 or newer.
- Backend: NestJS, REST API, JSON, `class-validator` for request validation.
- Frontend: React with Next.js and Tailwind CSS.
- Database: PostgreSQL 15 or newer.
- ORM/migrations: Prisma.
- Authentication: JWT access token (15 minutes) plus refresh token.
- Repository: monorepo with `apps/api`, `apps/web`, and `packages/shared`.
- Local orchestration: Docker Compose for API, web, and PostgreSQL.

### 5.2 Suggested project structure
```text
hms/
  apps/
    api/
      src/
        auth/
        users/
        patients/
        doctors/
        appointments/
        visits/
        lab/
        pharmacy/
        admissions/
        billing/
        reports/
        audit/
    web/
      app/
      components/
      features/
      lib/
  packages/
    shared/
      src/
        enums/
        types/
        validation/
  prisma/
    schema.prisma
    migrations/
    seed.ts
  docker-compose.yml
  .env.example
  README.md
```
Adapt the exact structure to framework conventions, but preserve clear separation by feature/module.

### 5.3 Architectural requirements
- Use a modular monolith initially; separate services are not required.
- All business rules and authorization checks must be enforced server-side.
- Use database transactions for operations that must be atomic, including registration/MR number generation, appointment token assignment, pharmacy sale/stock deduction, and payment/billing updates.
- Use PostgreSQL constraints and unique indexes to protect invariants under concurrent requests.
- Validate all incoming data; return consistent, non-sensitive error responses.
- Use pagination on list endpoints. Support `page`, `limit`, and `q` where relevant.
- Store monetary values using PostgreSQL `Decimal(12,2)` / Prisma `Decimal`, never binary floating-point.
- Use enums or shared validated constants for statuses.
- Use UTC for stored timestamps and display in the hospital's configured local timezone. **OPEN DECISION:** confirm timezone; default to `Asia/Karachi`.
- Keep secrets and connection strings in `.env`; provide `.env.example` with placeholders.

---

## 6. Core User Journeys

### 6.1 Register and book a patient
1. Reception searches by MR number, CNIC, phone, or name to avoid duplicate registration.
2. If no matching patient exists, Reception enters required demographic information.
3. Backend creates the patient and assigns a unique MR number such as `MR-000184`.
4. Reception selects a doctor and date, views available slots, and books an appointment.
5. Backend assigns a daily token unique to that doctor and date.
6. The appointment creates a doctor-fee line item in the patient's account.
7. Reception can collect full or partial payment according to billing rules and print a receipt.
8. The appointment appears only in the assigned doctor's list.

### 6.2 Consultation and lab order
1. Doctor opens today's appointment list.
2. Doctor opens a permitted patient profile/history and starts a visit from an appointment.
3. Doctor records symptoms, vitals, diagnosis, and notes.
4. Doctor creates a prescription and/or laboratory order.
5. Prescription can be printed on A4.
6. Lab order becomes visible in the Lab portal.
7. If the doctor believes admission is required, they submit an admission request for Reception to process.

### 6.3 Lab workflow
1. Lab opens pending/in-progress orders or creates a walk-in order for an existing patient.
2. Lab enters results, flags abnormal results where applicable, and attaches supporting files if enabled.
3. Lab generates an A4 report.
4. Lab chooses a billing mode:
   - **Direct:** mark the charge paid by creating a payment record and receipt.
   - **Account:** add a pending charge to the patient's account.
5. A charge must never be both directly paid and pending on the patient account.

### 6.4 Pharmacy workflow
1. Pharmacy searches a medicine or loads a patient's prescription.
2. Pharmacy confirms quantities and prices in the cart.
3. Backend allocates stock from the batch expiring first (FEFO: first expiry, first out).
4. Sale and stock deductions occur in one transaction.
5. Reject the sale if sufficient valid stock is unavailable or any batch would become negative.
6. Pharmacy selects direct payment or account billing, where supported.
7. System produces a receipt and records the sale.
8. Low-stock and near-expiry alerts are visible to Pharmacy.

### 6.5 Admission and discharge
1. Reception reviews a doctor's admission request or initiates an authorized admission.
2. Only available beds are selectable.
3. Admission assigns a bed, marks it occupied, opens a bed-stay record, and snapshots the current daily rent.
4. Room rent accrues while the stay is open.
5. For a transfer, close the old bed stay and create a new stay for the new bed; calculate rent for both stays.
6. At discharge, close the stay, calculate final rent, update the account, and set the bed to `cleaning`.
7. Reception marks the bed `available` after cleaning is complete.

### 6.6 Checkout and final billing
1. Reception opens the patient's account and reviews all line items, discounts, payments, refunds, and balance.
2. Reception records any final payment.
3. Checkout is blocked if balance is not zero unless an authorized due/credit approval exists.
4. System finalizes the bill and generates the required receipt/final bill.
5. The final printed total must exactly match the account calculations.

---

## 7. Functional Requirements

Priority definitions: **P0 = release blocker**, **P1 = important for initial operational release**, **P2 = optional/follow-up**.

### 7.1 Authentication and users
- **AUTH-01 (P0):** Login with valid credentials returns a short-lived access token and refresh token.
- **AUTH-02 (P0):** Refresh endpoint issues a new access token according to secure token policy.
- **AUTH-03 (P0):** `GET /auth/me` returns current user, role, and effective permissions.
- **AUTH-04 (P0):** Passwords are hashed with Argon2 or bcrypt; never store plaintext passwords.
- **AUTH-05 (P0):** Login is rate-limited; sessions expire after inactivity.
- **AUTH-06 (P0):** Admin can list/create/update/deactivate users and reset passwords.
- **AUTH-07 (P0):** Protected endpoints enforce authorization on the server.
- **AUTH-08 (P1):** Seed setup creates roles, permissions, one initial Admin, and sample configuration. Require a password change after first login.
- **AUTH-09 (P0):** Never return password hashes, refresh-token secrets, or sensitive internal errors in API responses.

### 7.2 Patient registry
- **PAT-01 (P0):** Reception/Admin can register a patient with a unique MR number.
- **PAT-02 (P0):** MR number format is `MR-` followed by six digits (e.g., `MR-000184`); use a database sequence, never reuse numbers, and generate inside a transaction.
- **PAT-03 (P0):** Reject duplicate CNIC with HTTP 409 where a CNIC is provided.
- **PAT-04 (P0):** Search supports MR number, CNIC, phone, and partial name from every portal permitted to search.
- **PAT-05 (P0):** Search results should return in under 2 seconds under the agreed test dataset and environment.
- **PAT-06 (P0):** Reception can update patient demographics; medical and financial history must not be hard-deleted.
- **PAT-07 (P1):** Patient profile displays a history summary.
- **PAT-08 (P1):** Patient timeline includes visits, lab activity, admissions, and bills, subject to permissions.
- **PAT-09 (P0):** Add indexes for common lookup fields and enforce appropriate uniqueness at database level.
- **PAT-10 (P0):** Patient information is only returned to authorized users.

### 7.3 Doctors and appointments
- **APT-01 (P0):** List doctors with consultation fee and schedule.
- **APT-02 (P0):** Reception can retrieve available doctor slots for a selected date.
- **APT-03 (P0):** Reception can book an appointment for an existing patient.
- **APT-04 (P0):** Each appointment receives a token number that resets daily per doctor.
- **APT-05 (P0):** Use a transaction and unique constraint on `(doctor_id, date, token_no)` to prevent duplicate tokens under concurrency.
- **APT-06 (P0):** Booking creates the doctor-fee line item on the patient's account.
- **APT-07 (P1):** Reception can reschedule or cancel an appointment; cancellation requires a reason.
- **APT-08 (P0):** Appointment statuses include `booked`, `checked_in`, `in_consultation`, `completed`, and `no_show`; cancellation status/reason must also be represented.
- **APT-09 (P0):** Doctor's “today” list includes only appointments assigned to the logged-in doctor's profile.
- **APT-10 (P0):** Cross-doctor access attempts are rejected with HTTP 403.
- **APT-11 (P1):** Appointment status updates are restricted to Doctor and Reception as specified in the permission matrix.

### 7.4 Consultation and prescriptions
- **VIS-01 (P0):** Doctor can start a visit from an appointment.
- **VIS-02 (P0):** Doctor can record symptoms, diagnosis, vitals, and notes.
- **VIS-03 (P0):** Doctor can create a prescription containing medicine, dose, frequency, and duration/days.
- **VIS-04 (P0):** Doctor can order one or more lab tests from a visit.
- **VIS-05 (P1):** Doctor can submit an admission request to Reception.
- **VIS-06 (P0):** Prescription is printable in A4 layout.
- **VIS-07 (P0):** A doctor cannot modify another doctor's visit unless explicitly authorized by policy.
- **VIS-08 (P1):** Patient clinical history is shown only to roles and users authorized by the confirmed privacy policy.

### 7.5 Laboratory
- **LAB-01 (P0):** Lab can list pending/in-progress orders and open order details.
- **LAB-02 (P0):** Lab can create a walk-in order for an existing patient.
- **LAB-03 (P0):** Lab can enter results, result flags, and optional attachments.
- **LAB-04 (P0):** Lab report is printable in A4 layout.
- **LAB-05 (P0):** Lab can bill an order using `direct` or `account` payment mode.
- **LAB-06 (P0):** Direct mode creates a paid item, payment record, and receipt.
- **LAB-07 (P0):** Account mode creates a pending item on the patient account.
- **LAB-08 (P0):** Enforce that a single charge cannot be both direct-paid and pending on the patient account.
- **LAB-09 (P1):** Admin manages the test catalog and prices.
- **LAB-10 (P1):** Lab can view its permitted collection/reporting data.

### 7.6 Pharmacy and inventory
- **PHR-01 (P0):** Pharmacy can search medicines and see available stock.
- **PHR-02 (P0):** Pharmacy can load a patient's prescription into a cart.
- **PHR-03 (P0):** Pharmacy can create a sale and deduct stock in one database transaction.
- **PHR-04 (P0):** Allocate sale quantities from batches in earliest-expiry order (FEFO).
- **PHR-05 (P0):** Reject sales that would make any batch or total stock negative.
- **PHR-06 (P0):** Pharmacy can receive stock into batches with quantity and expiry information.
- **PHR-07 (P0):** Show low-stock alerts based on configurable thresholds.
- **PHR-08 (P0):** Warn for batches expiring within 90 days by default; threshold must be configurable.
- **PHR-09 (P0):** Pharmacy sale supports direct payment or patient-account billing if the sale is patient-linked.
- **PHR-10 (P0):** Record sale items, batch deductions, billing mode, user, time, and receipt details.
- **PHR-11 (P1):** Provide sales history and stock movement visibility.
- **PHR-12 (P0):** Protect stock operations against concurrent sales and duplicate submission.

### 7.7 Admission, beds, and room rent
- **ADM-01 (P0):** Reception can list beds filtered by status; admission forms show only `available` beds.
- **ADM-02 (P0):** Creating an admission marks the selected bed occupied and opens a bed stay.
- **ADM-03 (P0):** Store a `daily_rent_snapshot` on each bed stay so historical rent is not affected by later price changes.
- **ADM-04 (P0):** Enforce no more than one open bed stay per bed using a database-level constraint/index.
- **ADM-05 (P0):** Support transfers by closing the previous stay and opening a new stay.
- **ADM-06 (P0):** Support adding authorized service/medicine/procedure items during admission.
- **ADM-07 (P0):** Calculate room rent automatically while admitted and refresh the account room-rent line item via a scheduled job.
- **ADM-08 (P0):** Support both rent modes:
  - `24H`: count each started 24-hour block.
  - `CALENDAR`: count each calendar day touched.
- **ADM-09 (P0):** Default rent mode to `24H` until the product owner confirms otherwise.
- **ADM-10 (P0):** At discharge, close stay, finalize rent, and set bed status to `cleaning`.
- **ADM-11 (P1):** Reception can mark a cleaned bed as `available`.
- **ADM-12 (P0):** Provide live admission charges.
- **ADM-13 (P0):** Test rent calculations for both modes, including transfers, boundary times, and discharge.

### 7.8 Billing, accounts, payments, and refunds
- **BIL-01 (P0):** Maintain a patient account with line items from consultation, lab, pharmacy, room rent, and extra services.
- **BIL-02 (P0):** Every account line item includes source, description, quantity, unit price, amount, discount, status, user who added it, and timestamp.
- **BIL-03 (P0):** Allow direct payment or account billing for Lab and Pharmacy as specified.
- **BIL-04 (P0):** Reception can view all line items and current balance for a patient account.
- **BIL-05 (P0):** Allow full and partial payments.
- **BIL-06 (P0):** Record discounts with a reason and authorized user.
- **BIL-07 (P0):** Record refunds with a reason and authorized user.
- **BIL-08 (P0):** Checkout is blocked when balance is non-zero unless an approved due/credit exception exists.
- **BIL-09 (P0):** Final bill total must match account calculations exactly.
- **BIL-10 (P0):** All monetary calculations use decimal-safe arithmetic and 2 decimal places.
- **BIL-11 (P0):** Cancelled line items are excluded from charges but retained for audit.
- **BIL-12 (P0):** Never hard-delete payment, refund, or medical/financial records.
- **BIL-13 (P1):** Daily collection report can group collections by user and department.
- **BIL-14 (P0):** Every charge must be accounted for exactly once; prevent duplicate charge posting on retries.
- **BIL-15 (P0):** Balance formula: `balance = charges - paid + refunded`, where `charges = sum(amount - discount)` for non-cancelled items, `paid = sum(payment.amount)`, and `refunded = sum(refund.amount)`. Ensure payment/refund statuses are handled consistently.

### 7.9 Receipts and printing
- **PRN-01 (P0):** Provide browser-printable thermal receipt/bill layouts for 80 mm and optional 58 mm widths.
- **PRN-02 (P0):** Provide A4 prescription, lab report, and final bill layouts as specified.
- **PRN-03 (P0):** Printed totals must match persisted records.
- **PRN-04 (P1):** Print views should hide navigation, buttons, and non-print content.
- **PRN-05 (P1):** If silent printing is later required, assess a local ESC/POS print agent as a separate enhancement.

### 7.10 Admin configuration and reports
- **ADMUI-01 (P0):** Admin can manage staff users and their active status.
- **ADMUI-02 (P0):** Admin can manage doctor profiles, fees, and schedules.
- **ADMUI-03 (P0):** Admin can manage lab test catalog and prices.
- **ADMUI-04 (P0):** Admin can manage services, rooms, beds, medicines, and system settings.
- **REP-01 (P1):** Admin can view operational and daily collection reports.
- **REP-02 (P1):** Reception can view own cash/collection reports.
- **REP-03 (P1):** Lab and Pharmacy can view their own permitted reports.
- **REP-04 (P1):** Report access must be scoped by role and, where applicable, current user/department.

### 7.11 Audit trail
- **AUD-01 (P0):** Log create, update, cancel, discount, refund, admission/bed changes, and important stock/payment operations.
- **AUD-02 (P0):** Each audit entry records actor, timestamp, entity/action, and old/new values where appropriate.
- **AUD-03 (P0):** Audit records are append-only for ordinary users and cannot be removed through normal application flows.
- **AUD-04 (P0):** Do not log passwords, access tokens, or other secrets.

---

## 8. Data Model Requirements

The technical handoff references 33 tables in a companion PRD/ERD, but this handoff contains only a condensed model sketch. The coding agent must produce a complete Prisma schema and migration set covering the requirements below. Do not assume the following list is the full 33-table schema.

### 8.1 Required domain entities
At minimum, model the following concepts and relationships:
- User, Role, Permission, RolePermission or equivalent authorization model.
- AuditLog.
- Patient.
- Doctor profile and schedule/availability.
- Appointment.
- Visit/consultation.
- Prescription and prescription items.
- Lab test catalog, lab order, lab order items/results, attachments if supported.
- Medicine catalog, stock batch, stock movement, pharmacy sale, sale items.
- Room, bed, admission, bed stay, admission service/extra item.
- PatientAccount, AccountItem, Payment, Refund.
- System settings for rent mode, expiry warning threshold, and other configurable behavior.

### 8.2 Data conventions
- Use primary keys and foreign keys consistently; foreign keys should restrict deletion of referenced clinical/financial records.
- Use `Decimal(12,2)` for monetary values; never use `float` for money.
- Use database constraints for unique MR number, optional unique CNIC, and unique appointment token per doctor/date.
- Use explicit status enums or centrally validated constants.
- Add `createdAt`, `updatedAt`, and actor references where appropriate.
- Store enough historical data to preserve the values used at transaction time (for example, bed daily-rent snapshot and sale price snapshot).
- Medical and financial records must be deactivated/cancelled rather than hard-deleted.
- Define indexes for common search and list paths.

### 8.3 Suggested statuses
Use consistent enums and document transitions. Examples:
- Appointment: `booked`, `checked_in`, `in_consultation`, `completed`, `no_show`, `cancelled`.
- Account item: `pending`, `paid`, `cancelled` (adjust carefully for direct/account billing design).
- Bed: `available`, `occupied`, `cleaning`.
- Lab order: `pending`, `in_progress`, `completed`, `cancelled`.
- Admission: `admitted`, `discharged`.
- User: `active`, `inactive`.
These are proposed baseline values; do not invent extra workflow states without documenting them.

---

## 9. API Requirements

Base path: `/api/v1`. All routes require a valid token except login and any explicitly public authentication operation. Use REST/JSON, request validation, pagination (`page`, `limit`, `q`) on lists, and consistent error formats.

The following endpoint inventory is derived from the technical handoff. Add endpoints where needed to complete workflows, but document additions and maintain consistent authorization.

| Method | Path | Role | Purpose |
|---|---|---|---|
| POST | `/auth/login` | Public | Login; return access and refresh tokens |
| POST | `/auth/refresh` | Refresh-token flow | Issue a new access token |
| GET | `/auth/me` | Any authenticated user | Current user, role, permissions |
| GET, POST | `/users` | Admin | List/create staff |
| PATCH | `/users/:id` | Admin | Edit/deactivate/reset password |
| POST | `/patients` | Reception/Admin | Register; generate MR; duplicate CNIC returns 409 |
| GET | `/patients/search?q=` | Authorized roles | Search MR, CNIC, phone, name |
| GET | `/patients/:id` | Authorized roles | Profile and history summary |
| PATCH | `/patients/:id` | Reception/Admin | Edit demographics |
| GET | `/patients/:id/timeline` | Doctor/Reception, subject to policy | Visits, labs, admissions, bills |
| GET | `/doctors` | Authorized roles | Doctors, fees, schedules |
| GET | `/doctors/:id/slots?date=` | Reception | Available appointment slots |
| POST | `/appointments` | Reception | Book; create fee item; return token |
| PATCH | `/appointments/:id` | Reception | Reschedule/cancel; cancellation reason required |
| GET | `/appointments/my-today` | Doctor | Only logged-in doctor's appointments |
| PATCH | `/appointments/:id/status` | Doctor/Reception | Update permitted appointment status |
| POST | `/visits` | Doctor | Start visit from appointment |
| PATCH | `/visits/:id` | Assigned Doctor | Update symptoms, diagnosis, vitals, notes |
| POST | `/visits/:id/prescription` | Doctor | Create prescription |
| POST | `/visits/:id/lab-orders` | Doctor | Order tests |
| POST | `/visits/:id/admission-request` | Doctor | Request admission |
| GET | `/visits/:id/prescription/pdf` | Doctor/Pharmacy | A4 prescription |
| GET | `/lab/orders?status=` | Lab | Pending/in-progress orders |
| POST | `/lab/orders` | Lab | Walk-in order for existing patient |
| PATCH | `/lab/orders/:id/items/:itemId` | Lab | Enter result, flag, attach file |
| POST | `/lab/orders/:id/bill` | Lab | Direct/account billing |
| GET | `/lab/orders/:id/report/pdf` | Lab/Doctor | A4 report |
| GET, POST, PATCH | `/lab/tests` | Admin | Test catalog and prices |
| GET | `/pharmacy/medicines?q=` | Pharmacy/Doctor | Search medicines/stock |
| POST | `/pharmacy/sales` | Pharmacy | Create sale and deduct stock atomically |
| GET | `/pharmacy/patients/:id/prescriptions` | Pharmacy | Load prescription into cart |
| POST | `/pharmacy/batches` | Pharmacy | Receive stock |
| GET | `/pharmacy/alerts` | Pharmacy | Low-stock and near-expiry alerts |
| GET | `/beds?status=available` | Reception | Available beds, type, rate |
| POST | `/admissions` | Reception | Admit; occupy bed; open stay |
| POST | `/admissions/:id/transfer` | Reception | Close old stay/open new stay |
| POST | `/admissions/:id/services` | Reception | Add medicine/procedure/other item |
| POST | `/admissions/:id/discharge` | Reception | Close stay, finalize rent, start bed cleaning |
| GET | `/admissions/:id/charges` | Reception | Live running total |
| GET | `/accounts/by-patient/:patientId` | Reception | Account line items and balance |
| POST | `/accounts/:id/items` | Reception | Add manual item |
| POST | `/accounts/:id/payments` | Reception | Record full/partial payment |
| POST | `/accounts/:id/discount` | Authorized Admin/Reception | Discount with reason |
| POST | `/payments/:id/refund` | Authorized Admin/Reception | Refund with reason |
| POST | `/accounts/:id/checkout` | Reception | Block if balance unpaid unless approved due |
| GET | `/receipts/:id/thermal` | Authorized user | Thermal receipt HTML |
| GET | `/accounts/:id/bill/pdf` | Reception | Final A4 bill |
| GET | `/reports/daily-collection` | Admin/Reception | Collections by user/department |

### API behavior
- Return appropriate HTTP statuses, including 400 for validation errors, 401 for unauthenticated requests, 403 for forbidden actions, 404 for missing resources, and 409 for uniqueness/concurrency conflicts.
- Do not expose stack traces or secrets in production responses.
- Use idempotency protection or duplicate-submit safeguards for financial and stock-changing requests.
- Document request/response schemas and example error responses.
- Use transactions for cross-entity changes.

---

## 10. User Interface and Screen Requirements

### Global UI
- Role-specific navigation.
- Global patient search in the header of every portal where the role has search permission.
- Responsive, tablet-friendly layout.
- Keyboard-friendly forms suitable for fast reception-desk entry.
- Accessible labels, clear validation messages, loading states, empty states, and error states.
- Money tables right-aligned and displayed to two decimal places.
- Do not display actions that the current user cannot perform; still enforce authorization on the backend.
- Use a consistent design system for buttons, forms, tables, dialogs, badges, and alerts.

### Required screens
**Shared**
- Login.
- Change password.
- Profile/session information where useful.
- Unauthorized/forbidden and not-found states.

**Reception**
- Dashboard.
- Patient search and registration.
- Patient profile and permitted timeline.
- Doctor selection and appointment booking.
- Today's queue.
- Patient account, line items, payments, discounts where authorized.
- Bed board and admission form.
- Admission details, transfer, services, discharge.
- Checkout and final bill.
- Daily cash/collection report.

**Doctor**
- Today's appointments.
- Patient consultation with history, vitals, symptoms, diagnosis, and notes.
- Prescription builder and A4 print.
- Lab order creation and lab results view.
- Admission request.

**Lab**
- Pending/in-progress orders.
- Order detail and result entry.
- Walk-in order.
- Billing mode selection.
- Report preview and A4 print.
- Lab collection/report view where authorized.

**Pharmacy**
- POS/sales cart.
- Prescription loader.
- Medicine search and stock list.
- Receive stock/batch.
- Low-stock and near-expiry alerts.
- Sales history.

**Admin**
- Users, roles, and permissions.
- Doctor profiles, schedules, and fees.
- Lab tests and prices.
- Services.
- Rooms and beds.
- Medicines and stock configuration.
- System settings.
- Reports and audit view as authorized.

---

## 11. Business Rules and Calculations

### 11.1 MR number
- Format: `MR-` plus six digits.
- Generate with a database sequence inside the registration transaction.
- Never reuse or reset a previously issued MR number.
- Duplicate CNIC must be rejected if CNIC is supplied.

### 11.2 Appointment token
- Resets each day per doctor.
- Next token is the next available integer for that doctor and date.
- Use a transaction plus unique index `(doctor_id, date, token_no)`.
- Handle concurrent booking attempts safely.

### 11.3 Room rent
For each bed stay:
```text
end = stay.end_at OR current time
days = rentDays(stay.start_at, end, RENT_MODE)
rent += stay.daily_rent_snapshot * days
```
- `24H` mode counts started 24-hour blocks.
- `CALENDAR` mode counts every calendar day touched.
- Default to `24H`.
- Store the rent rate snapshot at the start of each stay.
- A scheduled nightly job refreshes the room-rent line item on the account.
- Transfers must close one stay and open another; rent sums across all stays.
- Define and test exact boundary behavior for zero-duration stays, exact 24-hour boundaries, midnight crossings, and timezone handling.

### 11.4 Account balance
```text
charges  = sum(account_items.amount - account_items.discount)
           for items whose status is not cancelled
paid     = sum(payment.amount)
refunded = sum(refund.amount)
balance  = charges - paid + refunded
```
- Use decimal-safe arithmetic.
- Prevent duplicate charge creation on retries.
- Ensure refund and payment statuses are included/excluded consistently.
- Final bill must use the same source-of-truth calculation as the account screen.

### 11.5 Direct payment vs patient account
- `direct`: create the bill item as paid, create a payment record, and produce a receipt.
- `account`: create a pending item on the patient's account.
- The same item must never be both direct-paid and pending on the account.
- Ensure direct mode does not accidentally create a second outstanding charge at checkout.

### 11.6 Stock management
- Deduct from the batch with earliest expiry first (FEFO).
- Sale and stock deduction must be one transaction.
- Reject insufficient stock; stock must never become negative.
- Default near-expiry alert window is 90 days, configurable.
- Preserve stock movements and sale history for audit.

### 11.7 Beds
- Only `available` beds can be assigned.
- Enforce one open bed stay per bed at database level.
- On discharge, bed becomes `cleaning`; Reception marks it `available` after cleaning.
- Prevent concurrent admissions from assigning the same bed.

### 11.8 Audit and deletion
- Log every create/update/cancel/discount/refund and material stock/admission/payment action.
- Capture actor, timestamp, action, and old/new values where appropriate.
- Never hard-delete medical or financial records; use status or `is_active`.

---

## 12. Non-Functional Requirements

### Security and privacy
- Password hashing with Argon2 or bcrypt.
- Login rate limiting and inactivity timeout.
- HTTPS in production.
- CORS restricted to the configured web application origin.
- Server-side role/permission enforcement on every protected route.
- Least-privilege access to clinical records.
- Validate and sanitize input; protect against common web vulnerabilities.
- Store uploaded files securely, restrict access, and validate file type/size if attachments are implemented.
- Avoid logging clinical details unnecessarily or any credentials/tokens.
- Provide auditability for access-sensitive and financial operations.

### Reliability and data integrity
- Database transactions for atomic workflows.
- Constraints/indexes for uniqueness and invariants.
- Daily automated PostgreSQL `pg_dump` backup stored off-server.
- Test a restore before go-live and document the procedure.
- Graceful error handling; do not lose data on partial failures.

### Performance
- Patient search target under 2 seconds in the agreed test environment.
- Paginate all list endpoints.
- Avoid unbounded queries and N+1 query patterns.
- Add indexes based on search and access patterns.
- **OPEN DECISION:** confirm expected concurrent users, daily patients, and retention volume before formal load-test targets are set.

### Maintainability and quality
- TypeScript strictness where feasible.
- Shared types/enums in `packages/shared`.
- Automated unit tests for rent, balance, stock, and token logic.
- API/integration tests for every permission row in the role matrix.
- End-to-end tests for critical patient journeys.
- Formatting/linting/type-check commands documented and runnable.
- Database migrations committed to version control.

### Printing
- Thermal receipt widths: 80 mm baseline and 58 mm option.
- A4 prescriptions, lab reports, and final bills.
- Browser printing is baseline; silent printing requires a separate print-agent decision.

---

## 13. Delivery Plan and Phase Gates

Implement in this order to respect dependencies.

### Phase 0 — Foundation
- Monorepo, Docker Compose, environment config.
- PostgreSQL and Prisma setup/migrations.
- Authentication, roles, permissions, seed data.
- Audit logging foundation.
- Shared enums/types and consistent API error handling.
**Exit gate:** app starts locally; seeded Admin can log in; authorization tests pass for basic routes.

### Phase 1 — Admin configuration and patient registry
- Users, doctors, fees, schedules, lab test catalog, services, rooms, beds, medicines/settings.
- Patient registration, MR generation, duplicate-CNIC protection, global search, profile.
**Exit gate:** MR uniqueness and search tests pass; permissions are enforced.

### Phase 2 — Appointments, consultation, and basic billing
- Doctor availability/slots, appointments, daily tokens, queue.
- Visit, diagnosis, vitals, notes, prescription and A4 print.
- Patient account, fee line items, payments, thermal receipts.
**Exit gate:** book-to-consult-to-pay journey works end-to-end; token concurrency and doctor data isolation tested.

### Phase 3 — Laboratory
- Lab queue, walk-in orders, results, attachments if enabled, reports.
- Direct/account billing and receipt.
**Exit gate:** lab billing modes behave correctly and appear correctly in the patient account.

### Phase 4 — Pharmacy
- Medicine catalog, batches, stock receipt, POS, prescription loader, FEFO deduction, alerts, sales history.
**Exit gate:** stock never becomes negative under tested concurrent sales; sale and payment/account posting are atomic.

### Phase 5 — Admission and room rent
- Bed board, admissions, transfers, extra services, scheduled rent updates, discharge.
**Exit gate:** both rent modes pass boundary and transfer tests; beds cannot be double-assigned.

### Phase 6 — Checkout, reports, and operational hardening
- Final checkout, due approval flow, final bill, daily collections, audit views.
- Security review, full regression, backup/restore rehearsal, deployment documentation.
**Exit gate:** acceptance criteria in Section 14 pass; known limitations and unresolved product-owner decisions are documented.

Do not start later phases by building mock screens only. Integrate each feature with persistence, authorization, validation, and tests.

---

## 14. Acceptance Criteria / Definition of Done

### Phase 1: Registry, Reception, Doctor, Basic Billing
- Registering a patient returns an MR number.
- Duplicate CNIC is rejected with a conflict response.
- Search by MR number, CNIC, phone, or partial name returns results within the target.
- Appointment booking creates a unique token and doctor-fee line item.
- Appointment is visible only to the assigned doctor.
- Doctor can save diagnosis and prescription; prescription prints on A4.
- Payment of a fee produces a thermal receipt.
- A doctor attempting to open another doctor's appointment list receives HTTP 403.

### Phase 2: Lab and Pharmacy
- Lab can load patient details by MR number without retyping demographics.
- Direct lab billing creates a paid item, payment record, and receipt.
- Account lab billing creates a pending account item.
- Pharmacy sale reduces stock atomically.
- Sale that would make stock negative is rejected.
- Low-stock and near-expiry alerts appear according to configuration.
- Reception sees pending lab and pharmacy items in the patient account.
- Direct and account modes cannot double-charge the same transaction.

### Phase 3: Admission and final bill
- Admission form shows only available beds.
- Room rent matches both `24H` and `CALENDAR` rules in tests, including a room transfer.
- Extra items added during admission appear on the account with actor and timestamp.
- Checkout is blocked while balance is above zero unless an authorized due approval exists.
- Final bill prints on thermal and A4 as specified and exactly matches account totals.
- Discharge closes rent and moves the bed to cleaning; the bed cannot be reallocated until marked available.

### Global acceptance
- Every role's permitted and forbidden actions are tested.
- Critical workflows persist correctly after refresh/relogin.
- All lists are paginated.
- No critical secret or password is logged or returned.
- Database migrations and seed process work from a clean checkout.
- README documents setup, environment variables, seed login procedure, tests, backup/restore, and deployment.
- No known critical test failures remain at release.

---

## 15. Open Decisions Requiring Product Owner Confirmation

Do not silently make business decisions for these items.

1. **Room rent mode:** `24H` or `CALENDAR`. Build both; default `24H`.
2. **Doctor access to other doctors' notes:** default deny unless policy approved.
3. **Lab/Pharmacy cash operations:** separate counters and shift closing required or not?
4. **Tax:** are taxes required for any service, medicine, or test? If yes, define rates, inclusive/exclusive pricing, exemptions, and invoice display.
5. **Thermal printer models:** confirm printer models and whether browser print is sufficient or silent ESC/POS printing is required.
6. **Multiple branches:** single branch for initial release; confirm if branch support must be designed now.
7. **Due/credit approval:** who can approve a patient leaving with a balance, what limit/reason is required, and how is approval audited?
8. **Patient data policy:** confirm which roles may see clinical notes and timeline data.
9. **Patient fields:** confirm required fields and local CNIC validation rules; CNIC remains optional in the supplied model but unique when present.
10. **Low-stock threshold:** confirm whether threshold is global, per medicine, or per category.
11. **Timezone:** default proposal `Asia/Karachi`; confirm.
12. **File attachments:** confirm allowed types, size limits, retention, and storage location for lab result attachments.
13. **Deployment environment:** confirm hosting provider, domain, backup retention, and who is responsible for operations.
14. **Expected scale:** confirm users, patient volume, and performance/load expectations.
15. **PRD/ERD alignment:** obtain the companion HMS PRD, flow diagram, and ERD referenced by the technical handoff. Where they conflict with this document or the handoff, pause and request product-owner clarification.

---

## 16. Risks and Mitigations

| Risk | Mitigation |
|---|---|
| Unauthorized access to medical records | Server-side authorization, least privilege, access tests, audit logging |
| Duplicate MR/token numbers under concurrent requests | Database sequence, transactions, unique constraints |
| Incorrect billing or duplicate charges | Decimal arithmetic, transactions, idempotency, centralized balance service, reconciliation tests |
| Negative or inaccurate stock | Atomic stock deduction, FEFO allocation, row locking/appropriate isolation, concurrency tests |
| Two patients assigned to one bed | Database-level open-stay constraint and transactional admission |
| Room rent disputes | Configurable modes, rate snapshots, explicit boundary tests, owner confirmation |
| Lost data or failed deployment | Off-server backups, restore rehearsal, documented migrations and deployment |
| Vibe-coded incomplete UI with fake data | End-to-end acceptance criteria, no mock persistence, phase gates, test evidence |
| Scope creep | Explicit non-goals and open-decision register |

---

## 17. Required Deliverables

The implementation is not complete until the following are delivered:
1. Source code for `apps/api`, `apps/web`, and shared package.
2. Prisma schema and versioned database migrations.
3. Seed script with safe demo users, rooms/beds, tests, medicines, and settings.
4. `.env.example` with placeholder values only.
5. Docker Compose setup for local development.
6. README with exact setup, run, migration, seed, test, and build commands.
7. API documentation with endpoint permissions and request/response examples.
8. Automated unit, integration/API, and critical end-to-end tests.
9. Printable thermal and A4 templates.
10. Backup and restore instructions.
11. Deployment instructions and production security checklist.
12. Known limitations and unresolved product-owner decisions.

---

## 18. Recommended First Prompt for Claude / Antigravity

Paste the following prompt together with this PRD:

> You are the senior full-stack engineer responsible for implementing the Hospital Management System described in the attached PRD. Treat the PRD as the source of truth, and preserve its role permissions, business rules, data integrity constraints, and acceptance criteria.
>
> Start by inspecting the existing repository. If it is empty, scaffold the specified TypeScript monorepo using NestJS, Next.js/React, Tailwind CSS, PostgreSQL, Prisma, and Docker Compose. Do not attempt to build the entire application in one unverified pass.
>
> First, produce:
> 1. A concise architecture and module plan.
> 2. A complete initial Prisma data model and migration plan.
> 3. A permissions matrix implemented server-side.
> 4. A phase-by-phase task list mapped to the PRD acceptance criteria.
> 5. A list of unresolved product-owner decisions, with safe defaults clearly identified.
>
> Then implement Phase 0 only. Add migrations, seed data, environment example, basic UI shell, authentication, authorization, audit foundation, and tests. Run the app and all available checks, fix failures, and report exact commands and results. Do not claim anything passed unless you ran it.
>
> After Phase 0 is verified, continue phase-by-phase in the order specified in the PRD. Each phase must be a working vertical slice with UI, API, persistence, validation, authorization, error handling, and automated tests. Use real database persistence, not mock arrays. Never weaken security or business rules just to make a demo work. Ask for clarification when an open decision blocks safe implementation.

---

**End of PRD**
