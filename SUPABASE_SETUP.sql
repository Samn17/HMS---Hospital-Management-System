-- ==============================================================================
-- HOSPITAL MANAGEMENT SYSTEM (HMS) - COMPLETE SUPABASE POSTGRESQL SCHEMA & SEED
-- Project URL: https://ngutxamtoffwrireyeqb.supabase.co
-- ==============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. DROP EXISTING TABLES (IF RE-RUNNING)
DROP TABLE IF EXISTS audit_logs CASCADE;
DROP TABLE IF EXISTS payments CASCADE;
DROP TABLE IF EXISTS account_items CASCADE;
DROP TABLE IF EXISTS patient_accounts CASCADE;
DROP TABLE IF EXISTS admission_services CASCADE;
DROP TABLE IF EXISTS bed_stays CASCADE;
DROP TABLE IF EXISTS admissions CASCADE;
DROP TABLE IF EXISTS beds CASCADE;
DROP TABLE IF EXISTS rooms CASCADE;
DROP TABLE IF EXISTS pharmacy_sale_items CASCADE;
DROP TABLE IF EXISTS pharmacy_sales CASCADE;
DROP TABLE IF EXISTS stock_movements CASCADE;
DROP TABLE IF EXISTS stock_batches CASCADE;
DROP TABLE IF EXISTS medicines CASCADE;
DROP TABLE IF EXISTS lab_attachments CASCADE;
DROP TABLE IF EXISTS lab_order_items CASCADE;
DROP TABLE IF EXISTS lab_orders CASCADE;
DROP TABLE IF EXISTS lab_tests CASCADE;
DROP TABLE IF EXISTS prescription_items CASCADE;
DROP TABLE IF EXISTS prescriptions CASCADE;
DROP TABLE IF EXISTS visits CASCADE;
DROP TABLE IF EXISTS appointments CASCADE;
DROP TABLE IF EXISTS patients CASCADE;
DROP TABLE IF EXISTS doctors CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS system_settings CASCADE;

-- ==============================================================================
-- 3. CORE TABLES
-- ==============================================================================

-- Users (Staff & Practitioners)
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  "fullName" TEXT NOT NULL,
  email TEXT UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('ADMIN', 'RECEPTION', 'DOCTOR', 'LAB', 'PHARMACY')),
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Doctors & Clinical Fees
CREATE TABLE doctors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "userId" UUID REFERENCES users(id) ON DELETE SET NULL,
  "fullName" TEXT NOT NULL,
  specialization TEXT NOT NULL,
  "consultationFee" NUMERIC(12, 2) NOT NULL DEFAULT 1500.00,
  phone TEXT,
  email TEXT,
  "availableDays" TEXT[] DEFAULT ARRAY['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'],
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Patients Registry
CREATE TABLE patients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "mrNumber" TEXT UNIQUE NOT NULL,
  "fullName" TEXT NOT NULL,
  phone TEXT NOT NULL,
  cnic TEXT,
  dob DATE,
  gender TEXT CHECK (gender IN ('MALE', 'FEMALE', 'OTHER')),
  "bloodGroup" TEXT,
  address TEXT,
  allergies TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Appointments Queue & Token
CREATE TABLE appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "patientId" UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  "doctorId" UUID NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  "tokenNo" INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'BOOKED' CHECK (status IN ('BOOKED', 'CHECKED_IN', 'IN_CONSULTATION', 'COMPLETED', 'CANCELLED', 'NO_SHOW')),
  "cancellationReason" TEXT,
  notes TEXT,
  "feeAmount" NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Clinical Visits & Vitals
CREATE TABLE visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "appointmentId" UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  "patientId" UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  "doctorId" UUID NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  symptoms TEXT,
  diagnosis TEXT,
  vitals JSONB DEFAULT '{}'::jsonb,
  notes TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Prescriptions
CREATE TABLE prescriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "visitId" UUID NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
  "patientId" UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  "doctorId" UUID NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  instructions TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Prescription Medication Items
CREATE TABLE prescription_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "prescriptionId" UUID NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
  "medicineName" TEXT NOT NULL,
  dosage TEXT NOT NULL,
  frequency TEXT NOT NULL,
  "durationDays" INTEGER NOT NULL DEFAULT 5,
  instructions TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Diagnostic Laboratory Catalog
CREATE TABLE lab_tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "testName" TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL,
  price NUMERIC(12, 2) NOT NULL,
  "normalRange" TEXT,
  unit TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Lab Diagnostic Orders
CREATE TABLE lab_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "orderNumber" TEXT UNIQUE NOT NULL,
  "patientId" UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  "doctorId" UUID REFERENCES doctors(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
  "billingMode" TEXT NOT NULL DEFAULT 'DIRECT' CHECK ("billingMode" IN ('DIRECT', 'ACCOUNT')),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Lab Order Test Line Items
CREATE TABLE lab_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "labOrderId" UUID NOT NULL REFERENCES lab_orders(id) ON DELETE CASCADE,
  "testId" UUID REFERENCES lab_tests(id) ON DELETE SET NULL,
  "testName" TEXT NOT NULL,
  price NUMERIC(12, 2) NOT NULL,
  "resultValue" TEXT,
  "normalRange" TEXT,
  unit TEXT,
  flag TEXT CHECK (flag IN ('NORMAL', 'LOW', 'HIGH', 'CRITICAL', 'ABNORMAL')),
  notes TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Lab Document/Scan Attachments
CREATE TABLE lab_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "labOrderId" UUID NOT NULL REFERENCES lab_orders(id) ON DELETE CASCADE,
  "fileName" TEXT NOT NULL,
  "fileUrl" TEXT NOT NULL,
  "fileSize" INTEGER,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Pharmacy Formulary & Medicines
CREATE TABLE medicines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  "genericName" TEXT,
  category TEXT,
  unit TEXT NOT NULL DEFAULT 'TABLET',
  "lowStockThreshold" INTEGER NOT NULL DEFAULT 20,
  "totalStock" INTEGER NOT NULL DEFAULT 0,
  "unitPrice" NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Stock Batches (FEFO Tracking)
CREATE TABLE stock_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "medicineId" UUID NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
  "batchNumber" TEXT NOT NULL,
  "expiryDate" DATE NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 0,
  "costPrice" NUMERIC(12, 2),
  "sellPrice" NUMERIC(12, 2) NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Stock Movements (Inventory Ledger)
CREATE TABLE stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "medicineId" UUID NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
  "batchId" UUID REFERENCES stock_batches(id) ON DELETE SET NULL,
  "movementType" TEXT NOT NULL CHECK ("movementType" IN ('IN', 'OUT', 'ADJUSTMENT')),
  quantity INTEGER NOT NULL,
  reason TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Pharmacy Sales / Dispensary Invoices
CREATE TABLE pharmacy_sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "saleNumber" TEXT UNIQUE NOT NULL,
  "patientId" UUID REFERENCES patients(id) ON DELETE SET NULL,
  "totalAmount" NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  "billingMode" TEXT NOT NULL DEFAULT 'DIRECT' CHECK ("billingMode" IN ('DIRECT', 'ACCOUNT')),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Pharmacy Sale Items
CREATE TABLE pharmacy_sale_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "pharmacySaleId" UUID NOT NULL REFERENCES pharmacy_sales(id) ON DELETE CASCADE,
  "medicineId" UUID NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
  "batchId" UUID REFERENCES stock_batches(id) ON DELETE SET NULL,
  quantity INTEGER NOT NULL,
  "unitPrice" NUMERIC(12, 2) NOT NULL,
  "totalPrice" NUMERIC(12, 2) NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Inpatient Rooms
CREATE TABLE rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  floor TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Inpatient Beds
CREATE TABLE beds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "roomId" UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  "bedNumber" TEXT NOT NULL,
  "dailyRate" NUMERIC(12, 2) NOT NULL DEFAULT 1500.00,
  status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'OCCUPIED', 'CLEANING')),
  "currentPatientId" UUID REFERENCES patients(id) ON DELETE SET NULL,
  "currentStayId" UUID,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Patient Admissions
CREATE TABLE admissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "patientId" UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'ADMITTED' CHECK (status IN ('ADMITTED', 'DISCHARGED')),
  "rentMode" TEXT NOT NULL DEFAULT 'HOURS_24' CHECK ("rentMode" IN ('HOURS_24', 'CALENDAR')),
  "accountId" UUID,
  "dischargedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Bed Stay Periods
CREATE TABLE bed_stays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "admissionId" UUID NOT NULL REFERENCES admissions(id) ON DELETE CASCADE,
  "bedId" UUID NOT NULL REFERENCES beds(id) ON DELETE CASCADE,
  "startAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "endAt" TIMESTAMPTZ,
  "dailyRentSnapshot" NUMERIC(12, 2) NOT NULL,
  "calculatedRent" NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Inpatient Clinical / Nursing Services
CREATE TABLE admission_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "admissionId" UUID NOT NULL REFERENCES admissions(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'NURSING',
  "unitPrice" NUMERIC(12, 2) NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  amount NUMERIC(12, 2) NOT NULL,
  "addedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Patient Ledger Accounts
CREATE TABLE patient_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "patientId" UUID UNIQUE NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  balance NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  "totalCharges" NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  "directPaid" NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  "accountPaid" NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Patient Ledger Billing Items
CREATE TABLE account_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "patientAccountId" UUID NOT NULL REFERENCES patient_accounts(id) ON DELETE CASCADE,
  source TEXT NOT NULL CHECK (source IN ('CONSULTATION', 'LAB', 'PHARMACY', 'ROOM_RENT', 'SERVICE', 'PROCEDURE')),
  description TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  "unitPrice" NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  discount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'DIRECTLY_PAID', 'PAID', 'CANCELLED')),
  "createdBy" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Front Desk Payments & Thermal Receipts
CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "patientAccountId" UUID NOT NULL REFERENCES patient_accounts(id) ON DELETE CASCADE,
  amount NUMERIC(12, 2) NOT NULL,
  "paymentMethod" TEXT NOT NULL CHECK ("paymentMethod" IN ('CASH', 'CARD', 'BANK_TRANSFER', 'ONLINE')),
  "receiptNumber" TEXT UNIQUE NOT NULL,
  "referenceNote" TEXT,
  "receivedBy" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Audit Trail
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  "entityId" TEXT,
  "actorId" TEXT,
  "oldValues" JSONB,
  "newValues" JSONB,
  ip TEXT,
  "userAgent" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- System Settings
CREATE TABLE system_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT UNIQUE NOT NULL,
  value JSONB NOT NULL,
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- 4. ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE doctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE prescription_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE lab_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE lab_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE lab_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE lab_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE medicines ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE pharmacy_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE pharmacy_sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE beds ENABLE ROW LEVEL SECURITY;
ALTER TABLE admissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE bed_stays ENABLE ROW LEVEL SECURITY;
ALTER TABLE admission_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;

-- Create Open Permissive Policies for Authenticated & Anon Roles
CREATE POLICY "Public full access users" ON users FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access doctors" ON doctors FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access patients" ON patients FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access appointments" ON appointments FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access visits" ON visits FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access prescriptions" ON prescriptions FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access prescription_items" ON prescription_items FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access lab_tests" ON lab_tests FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access lab_orders" ON lab_orders FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access lab_order_items" ON lab_order_items FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access lab_attachments" ON lab_attachments FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access medicines" ON medicines FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access stock_batches" ON stock_batches FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access stock_movements" ON stock_movements FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access pharmacy_sales" ON pharmacy_sales FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access pharmacy_sale_items" ON pharmacy_sale_items FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access rooms" ON rooms FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access beds" ON beds FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access admissions" ON admissions FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access bed_stays" ON bed_stays FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access admission_services" ON admission_services FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access patient_accounts" ON patient_accounts FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access account_items" ON account_items FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access payments" ON payments FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access audit_logs" ON audit_logs FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access system_settings" ON system_settings FOR ALL USING (true) WITH CHECK (true);

-- ==============================================================================
-- 5. COMPLETE SEED DATA (Valid Hexadecimal UUIDs: 0-9, a-f)
-- ==============================================================================

-- A. Users
INSERT INTO users (id, username, password_hash, "fullName", email, role, "isActive")
VALUES
  ('a0000000-0000-0000-0000-000000000001', 'admin', 'Admin@HMS#2024', 'Dr. Tariq Mahmood (Administrator)', 'admin@hms.local', 'ADMIN', true),
  ('a0000000-0000-0000-0000-000000000002', 'reception', 'Staff@HMS#2024', 'Ayesha Khan (Front Desk)', 'reception@hms.local', 'RECEPTION', true),
  ('a0000000-0000-0000-0000-000000000003', 'dr.ahmed', 'Doctor@HMS#2024', 'Dr. Ahmed Khan (Cardiology)', 'dr.ahmed@hms.local', 'DOCTOR', true),
  ('a0000000-0000-0000-0000-000000000004', 'dr.fatima', 'Doctor@HMS#2024', 'Dr. Fatima Zahra (Pediatrics)', 'dr.fatima@hms.local', 'DOCTOR', true),
  ('a0000000-0000-0000-0000-000000000005', 'dr.kamran', 'Doctor@HMS#2024', 'Dr. Kamran Ali (General Surgery)', 'dr.kamran@hms.local', 'DOCTOR', true),
  ('a0000000-0000-0000-0000-000000000006', 'lab_tech', 'Staff@HMS#2024', 'Muhammad Usman (Senior Lab Tech)', 'lab@hms.local', 'LAB', true),
  ('a0000000-0000-0000-0000-000000000007', 'pharmacist', 'Staff@HMS#2024', 'Sana Rauf (Chief Pharmacist)', 'pharmacy@hms.local', 'PHARMACY', true)
ON CONFLICT (username) DO NOTHING;

-- B. Doctors
INSERT INTO doctors (id, "userId", "fullName", specialization, "consultationFee", phone, email)
VALUES
  ('d0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 'Dr. Ahmed Khan', 'Cardiology & Internal Medicine', 2000.00, '0300-1112233', 'dr.ahmed@hms.local'),
  ('d0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000004', 'Dr. Fatima Zahra', 'Pediatrics & Child Care', 1800.00, '0321-2223344', 'dr.fatima@hms.local'),
  ('d0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000005', 'Dr. Kamran Ali', 'General & Laparoscopic Surgery', 2500.00, '0333-3334455', 'dr.kamran@hms.local')
ON CONFLICT (id) DO NOTHING;

-- C. Sample Patients
INSERT INTO patients (id, "mrNumber", "fullName", phone, cnic, dob, gender, "bloodGroup", address, allergies)
VALUES
  ('b0000000-0000-0000-0000-000000000001', 'MR-24-0001', 'Ali Raza', '0300-1234567', '35202-1234567-1', '1988-04-12', 'MALE', 'B+', 'House 42, Street 5, Gulberg III, Lahore', 'Penicillin'),
  ('b0000000-0000-0000-0000-000000000002', 'MR-24-0002', 'Zainab Bibi', '0321-9876543', '35201-9876543-2', '1995-11-20', 'FEMALE', 'O+', 'Flat 12, Block B, Model Town, Lahore', 'None'),
  ('b0000000-0000-0000-0000-000000000003', 'MR-24-0003', 'Bilal Hassan', '0345-5556677', '35200-5556677-3', '2015-08-05', 'MALE', 'A+', 'House 18, Sector Y, DHA Phase 3, Lahore', 'Aspirin')
ON CONFLICT ("mrNumber") DO NOTHING;

-- D. Patient Accounts
INSERT INTO patient_accounts (id, "patientId", balance, "totalCharges", "directPaid", "accountPaid")
VALUES
  ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 0.00, 2000.00, 2000.00, 0.00),
  ('c0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002', 0.00, 1800.00, 1800.00, 0.00),
  ('c0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000003', 500.00, 2500.00, 0.00, 2000.00)
ON CONFLICT ("patientId") DO NOTHING;

-- E. Appointments
INSERT INTO appointments (id, "patientId", "doctorId", date, "tokenNo", status, "feeAmount")
VALUES
  ('e0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', CURRENT_DATE, 1, 'CHECKED_IN', 2000.00),
  ('e0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000002', CURRENT_DATE, 2, 'BOOKED', 1800.00),
  ('e0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000003', CURRENT_DATE, 3, 'IN_CONSULTATION', 2500.00)
ON CONFLICT (id) DO NOTHING;

-- F. Diagnostic Lab Catalog (valid hex UUID prefix: f0000000)
INSERT INTO lab_tests (id, "testName", code, category, price, "normalRange", unit)
VALUES
  ('f0000000-0000-0000-0000-000000000001', 'Complete Blood Count (CBC)', 'CBC-01', 'Hematology', 850.00, 'Hemoglobin: 13.5-17.5', 'g/dL'),
  ('f0000000-0000-0000-0000-000000000002', 'Fasting Blood Sugar (FBS)', 'GLU-01', 'Biochemistry', 400.00, '70 - 100', 'mg/dL'),
  ('f0000000-0000-0000-0000-000000000003', 'Lipid Profile', 'LIP-01', 'Biochemistry', 1800.00, 'Total Cholesterol < 200', 'mg/dL'),
  ('f0000000-0000-0000-0000-000000000004', 'Liver Function Test (LFT)', 'LFT-01', 'Biochemistry', 1500.00, 'ALT: 7 - 56', 'U/L'),
  ('f0000000-0000-0000-0000-000000000005', 'Renal Function Test (RFT)', 'RFT-01', 'Biochemistry', 1200.00, 'Creatinine: 0.6 - 1.2', 'mg/dL'),
  ('f0000000-0000-0000-0000-000000000006', 'Serum Electrolytes (Na/K/Cl)', 'ELE-01', 'Biochemistry', 950.00, 'Sodium: 135 - 145', 'mEq/L'),
  ('f0000000-0000-0000-0000-000000000007', 'Urine Routine Examination', 'URI-01', 'Clinical Pathology', 450.00, 'Pus cells: 0 - 5', '/HPF'),
  ('f0000000-0000-0000-0000-000000000008', 'Chest X-Ray PA View', 'RAD-01', 'Radiology', 1200.00, 'Normal lung fields & heart size', 'N/A')
ON CONFLICT (code) DO NOTHING;

-- G. Pharmacy Formulary (valid hex UUID prefix: 11000000)
INSERT INTO medicines (id, name, "genericName", category, unit, "lowStockThreshold", "totalStock", "unitPrice")
VALUES
  ('11000000-0000-0000-0000-000000000001', 'Panadol 500mg', 'Paracetamol', 'Analgesic', 'TABLET', 100, 850, 4.50),
  ('11000000-0000-0000-0000-000000000002', 'Augmentin 625mg', 'Co-Amoxiclav', 'Antibiotic', 'TABLET', 50, 240, 45.00),
  ('11000000-0000-0000-0000-000000000003', 'Risek 20mg', 'Omeprazole', 'Anti-Ulcerant', 'CAPSULE', 60, 310, 28.00),
  ('11000000-0000-0000-0000-000000000004', 'Softin 10mg', 'Loratadine', 'Antihistamine', 'TABLET', 40, 180, 12.00),
  ('11000000-0000-0000-0000-000000000005', 'Brufen 400mg', 'Ibuprofen', 'NSAID', 'TABLET', 80, 420, 8.50),
  ('11000000-0000-0000-0000-000000000006', 'Cravit 500mg', 'Levofloxacin', 'Antibiotic', 'TABLET', 30, 95, 65.00),
  ('11000000-0000-0000-0000-000000000007', 'Loprin 75mg', 'Aspirin', 'Antiplatelet', 'TABLET', 50, 500, 3.20)
ON CONFLICT (id) DO NOTHING;

-- H. Stock Batches (valid hex UUID prefix: 22000000)
INSERT INTO stock_batches (id, "medicineId", "batchNumber", "expiryDate", quantity, "costPrice", "sellPrice")
VALUES
  ('22000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000001', 'PND-24A', '2027-06-30', 500, 3.00, 4.50),
  ('22000000-0000-0000-0000-000000000002', '11000000-0000-0000-0000-000000000001', 'PND-24B', '2027-12-31', 350, 3.10, 4.50),
  ('22000000-0000-0000-0000-000000000003', '11000000-0000-0000-0000-000000000002', 'AUG-24X', '2026-08-31', 240, 35.00, 45.00),
  ('22000000-0000-0000-0000-000000000004', '11000000-0000-0000-0000-000000000003', 'RSK-24M', '2027-03-31', 310, 20.00, 28.00)
ON CONFLICT (id) DO NOTHING;

-- I. Inpatient Rooms & Beds (valid hex UUID prefix: 33000000 for rooms, 44000000 for beds)
INSERT INTO rooms (id, name, type, floor, "isActive")
VALUES
  ('33000000-0000-0000-0000-000000000001', 'General Male Ward', 'GENERAL', '1st Floor', true),
  ('33000000-0000-0000-0000-000000000002', 'General Female Ward', 'GENERAL', '1st Floor', true),
  ('33000000-0000-0000-0000-000000000003', 'Semi-Private Room 101', 'SEMI_PRIVATE', '2nd Floor', true),
  ('33000000-0000-0000-0000-000000000004', 'Executive Private Room 201', 'PRIVATE', '2nd Floor', true),
  ('33000000-0000-0000-0000-000000000005', 'Intensive Care Unit (ICU)', 'ICU', 'Ground Floor', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO beds (id, "roomId", "bedNumber", "dailyRate", status)
VALUES
  ('44000000-0000-0000-0000-000000000001', '33000000-0000-0000-0000-000000000001', 'GMW-01', 1200.00, 'AVAILABLE'),
  ('44000000-0000-0000-0000-000000000002', '33000000-0000-0000-0000-000000000001', 'GMW-02', 1200.00, 'AVAILABLE'),
  ('44000000-0000-0000-0000-000000000003', '33000000-0000-0000-0000-000000000001', 'GMW-03', 1200.00, 'AVAILABLE'),
  ('44000000-0000-0000-0000-000000000004', '33000000-0000-0000-0000-000000000002', 'GFW-01', 1200.00, 'AVAILABLE'),
  ('44000000-0000-0000-0000-000000000005', '33000000-0000-0000-0000-000000000002', 'GFW-02', 1200.00, 'AVAILABLE'),
  ('44000000-0000-0000-0000-000000000006', '33000000-0000-0000-0000-000000000003', 'SP-101-A', 2500.00, 'AVAILABLE'),
  ('44000000-0000-0000-0000-000000000007', '33000000-0000-0000-0000-000000000003', 'SP-101-B', 2500.00, 'AVAILABLE'),
  ('44000000-0000-0000-0000-000000000008', '33000000-0000-0000-0000-000000000004', 'PRV-201', 5000.00, 'AVAILABLE'),
  ('44000000-0000-0000-0000-000000000009', '33000000-0000-0000-0000-000000000005', 'ICU-01', 10000.00, 'AVAILABLE'),
  ('44000000-0000-0000-0000-000000000010', '33000000-0000-0000-0000-000000000005', 'ICU-02', 10000.00, 'AVAILABLE')
ON CONFLICT (id) DO NOTHING;

-- J. Sample Lab Order (valid hex UUID prefix: 55000000 for order, 66000000 for items)
INSERT INTO lab_orders (id, "orderNumber", "patientId", "doctorId", status, "billingMode")
VALUES
  ('55000000-0000-0000-0000-000000000001', 'LAB-24-0001', 'b0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'PENDING', 'DIRECT')
ON CONFLICT ("orderNumber") DO NOTHING;

INSERT INTO lab_order_items (id, "labOrderId", "testId", "testName", price, "normalRange", unit)
VALUES
  ('66000000-0000-0000-0000-000000000001', '55000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'Complete Blood Count (CBC)', 850.00, 'Hemoglobin: 13.5-17.5', 'g/dL'),
  ('66000000-0000-0000-0000-000000000002', '55000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000002', 'Fasting Blood Sugar (FBS)', 400.00, '70 - 100', 'mg/dL')
ON CONFLICT (id) DO NOTHING;

-- K. Sample Account Items & Payments (valid hex UUID prefix: 77000000 for items, 88000000 for payments)
INSERT INTO account_items (id, "patientAccountId", source, description, quantity, "unitPrice", amount, discount, status, "createdBy")
VALUES
  ('77000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'CONSULTATION', 'OPD Consultation - Dr. Ahmed Khan', 1, 2000.00, 2000.00, 0.00, 'DIRECTLY_PAID', 'reception'),
  ('77000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000002', 'CONSULTATION', 'OPD Consultation - Dr. Fatima Zahra', 1, 1800.00, 1800.00, 0.00, 'DIRECTLY_PAID', 'reception'),
  ('77000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000003', 'CONSULTATION', 'OPD Consultation - Dr. Kamran Ali', 1, 2500.00, 2500.00, 0.00, 'PENDING', 'reception')
ON CONFLICT (id) DO NOTHING;

INSERT INTO payments (id, "patientAccountId", amount, "paymentMethod", "receiptNumber", "referenceNote", "receivedBy")
VALUES
  ('88000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000003', 2000.00, 'CASH', 'RCP-24-0001', 'Partial Consultation Deposit', 'reception')
ON CONFLICT ("receiptNumber") DO NOTHING;

-- L. System Settings Default
INSERT INTO system_settings (key, value)
VALUES
  ('hospital_profile', '{"hospitalName": "City Hospital Management System", "phone": "042-111-222-333", "address": "Jail Road, Main Boulevard, Lahore", "email": "info@cityhospital.pk", "currency": "PKR", "taxRate": 0}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- ==============================================================================
-- M. WARD, ROOM & BED MANAGEMENT MODULE (CONSOLIDATED)
-- ==============================================================================

-- 1. Create Wards Table
CREATE TABLE IF NOT EXISTS public.wards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL,
  type TEXT NOT NULL DEFAULT 'GENERAL',
  description TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Enhance Rooms Table with Ward Foreign Key and Additional Metadata
ALTER TABLE public.rooms ADD COLUMN IF NOT EXISTS "wardId" UUID REFERENCES public.wards(id) ON DELETE SET NULL;
ALTER TABLE public.rooms ADD COLUMN IF NOT EXISTS code TEXT;
ALTER TABLE public.rooms ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE public.rooms ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMPTZ DEFAULT NOW();

-- 3. Enhance Beds Table with Description and Active Status
ALTER TABLE public.beds ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE public.beds ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.beds ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMPTZ DEFAULT NOW();

-- 4. Enable Row Level Security (RLS) & Permissive Policy for Wards
ALTER TABLE public.wards ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public full access wards" ON public.wards;
CREATE POLICY "Public full access wards" ON public.wards FOR ALL USING (true) WITH CHECK (true);

-- 5. Seed Default Wards
INSERT INTO public.wards (id, name, code, type, description, "isActive")
VALUES
  ('11000000-0000-0000-0000-000000000001', 'General Male Ward', 'GMW-01', 'GENERAL_MALE', 'General inpatient ward for male adult patients', true),
  ('11000000-0000-0000-0000-000000000002', 'General Female Ward', 'GFW-01', 'GENERAL_FEMALE', 'General inpatient ward for female adult patients', true),
  ('11000000-0000-0000-0000-000000000003', 'Intensive Care Unit (ICU)', 'ICU-01', 'ICU', 'Critical care and ventilator support unit', true),
  ('11000000-0000-0000-0000-000000000004', 'Emergency Observation', 'EMG-01', 'EMERGENCY', 'Short-stay acute emergency monitoring ward', true),
  ('11000000-0000-0000-0000-000000000005', 'Private Deluxe Suite', 'PVT-01', 'PRIVATE', 'Single occupancy luxury private room suite', true)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  type = EXCLUDED.type,
  description = EXCLUDED.description;

-- 6. Link Existing Rooms to Appropriate Wards
UPDATE public.rooms SET "wardId" = '11000000-0000-0000-0000-000000000001'
WHERE ("wardId" IS NULL AND (name ILIKE '%male%' OR type ILIKE '%male%'));

UPDATE public.rooms SET "wardId" = '11000000-0000-0000-0000-000000000002'
WHERE ("wardId" IS NULL AND (name ILIKE '%female%' OR type ILIKE '%female%'));

UPDATE public.rooms SET "wardId" = '11000000-0000-0000-0000-000000000003'
WHERE ("wardId" IS NULL AND (name ILIKE '%icu%' OR type ILIKE '%icu%'));

UPDATE public.rooms SET "wardId" = '11000000-0000-0000-0000-000000000005'
WHERE ("wardId" IS NULL AND (name ILIKE '%private%' OR type ILIKE '%private%'));

UPDATE public.rooms SET "wardId" = '11000000-0000-0000-0000-000000000001'
WHERE "wardId" IS NULL;

-- 7. Performance Indexes for Wards, Rooms & Beds
CREATE INDEX IF NOT EXISTS idx_rooms_ward_id ON public.rooms("wardId");
CREATE INDEX IF NOT EXISTS idx_beds_room_id ON public.beds("roomId");
CREATE INDEX IF NOT EXISTS idx_beds_status ON public.beds(status);
