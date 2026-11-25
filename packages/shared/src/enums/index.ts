// ─── User & Auth ─────────────────────────────────────────────────────────────

export enum UserStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
}

export enum RoleName {
  ADMIN = 'ADMIN',
  RECEPTION = 'RECEPTION',
  DOCTOR = 'DOCTOR',
  LAB = 'LAB',
  PHARMACY = 'PHARMACY',
}

// ─── Appointment ─────────────────────────────────────────────────────────────

export enum AppointmentStatus {
  BOOKED = 'BOOKED',
  CHECKED_IN = 'CHECKED_IN',
  IN_CONSULTATION = 'IN_CONSULTATION',
  COMPLETED = 'COMPLETED',
  NO_SHOW = 'NO_SHOW',
  CANCELLED = 'CANCELLED',
}

// ─── Billing ─────────────────────────────────────────────────────────────────

export enum AccountItemStatus {
  PENDING = 'PENDING',
  DIRECTLY_PAID = 'DIRECTLY_PAID',
  CANCELLED = 'CANCELLED',
}

export enum AccountItemSource {
  CONSULTATION = 'CONSULTATION',
  LAB = 'LAB',
  PHARMACY = 'PHARMACY',
  ROOM_RENT = 'ROOM_RENT',
  SERVICE = 'SERVICE',
  OTHER = 'OTHER',
}

export enum SaleBillingMode {
  DIRECT = 'DIRECT',
  ACCOUNT = 'ACCOUNT',
}

export enum LabBillingMode {
  DIRECT = 'DIRECT',
  ACCOUNT = 'ACCOUNT',
}

// ─── Lab ─────────────────────────────────────────────────────────────────────

export enum LabOrderStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export enum ResultFlag {
  NORMAL = 'NORMAL',
  LOW = 'LOW',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}

// ─── Admissions & Beds ───────────────────────────────────────────────────────

export enum BedStatus {
  AVAILABLE = 'AVAILABLE',
  OCCUPIED = 'OCCUPIED',
  CLEANING = 'CLEANING',
}

export enum AdmissionStatus {
  ADMITTED = 'ADMITTED',
  DISCHARGED = 'DISCHARGED',
}

export enum AdmissionRequestStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum RentMode {
  HOURS_24 = 'HOURS_24',
  CALENDAR = 'CALENDAR',
}

// ─── Stock ───────────────────────────────────────────────────────────────────

export enum StockMovementType {
  IN = 'IN',
  OUT = 'OUT',
  ADJUSTMENT = 'ADJUSTMENT',
}

// ─── Permissions ─────────────────────────────────────────────────────────────

export enum Permission {
  PATIENTS_CREATE = 'patients:create',
  PATIENTS_READ = 'patients:read',
  PATIENTS_UPDATE = 'patients:update',

  APPOINTMENTS_CREATE = 'appointments:create',
  APPOINTMENTS_READ = 'appointments:read',
  APPOINTMENTS_UPDATE = 'appointments:update',
  APPOINTMENTS_CANCEL = 'appointments:cancel',

  VISITS_CREATE = 'visits:create',
  VISITS_UPDATE = 'visits:update',
  VISITS_READ = 'visits:read',

  PRESCRIPTIONS_CREATE = 'prescriptions:create',
  PRESCRIPTIONS_READ = 'prescriptions:read',

  LAB_ORDERS_CREATE = 'lab-orders:create',
  LAB_ORDERS_READ = 'lab-orders:read',
  LAB_ORDERS_UPDATE = 'lab-orders:update',
  LAB_ORDERS_BILL = 'lab-orders:bill',

  LAB_TESTS_MANAGE = 'lab-tests:manage',

  PHARMACY_SELL = 'pharmacy:sell',
  PHARMACY_STOCK = 'pharmacy:stock',
  PHARMACY_READ = 'pharmacy:read',

  ADMISSIONS_CREATE = 'admissions:create',
  ADMISSIONS_UPDATE = 'admissions:update',
  ADMISSIONS_READ = 'admissions:read',

  BILLING_READ = 'billing:read',
  BILLING_COLLECT = 'billing:collect',
  BILLING_DISCOUNT = 'billing:discount',
  BILLING_REFUND = 'billing:refund',
  BILLING_CHECKOUT = 'billing:checkout',

  REPORTS_READ = 'reports:read',
  REPORTS_OWN = 'reports:own',

  USERS_MANAGE = 'users:manage',
  DOCTORS_MANAGE = 'doctors:manage',
  SETTINGS_MANAGE = 'settings:manage',
  AUDIT_READ = 'audit:read',
}

// Role → permission mappings
export const ROLE_PERMISSIONS: Record<RoleName, Permission[]> = {
  [RoleName.ADMIN]: Object.values(Permission),

  [RoleName.RECEPTION]: [
    Permission.PATIENTS_CREATE,
    Permission.PATIENTS_READ,
    Permission.PATIENTS_UPDATE,
    Permission.APPOINTMENTS_CREATE,
    Permission.APPOINTMENTS_READ,
    Permission.APPOINTMENTS_UPDATE,
    Permission.APPOINTMENTS_CANCEL,
    Permission.ADMISSIONS_CREATE,
    Permission.ADMISSIONS_UPDATE,
    Permission.ADMISSIONS_READ,
    Permission.BILLING_READ,
    Permission.BILLING_COLLECT,
    Permission.BILLING_CHECKOUT,
    Permission.REPORTS_OWN,
  ],

  [RoleName.DOCTOR]: [
    Permission.PATIENTS_READ,
    Permission.APPOINTMENTS_READ,
    Permission.APPOINTMENTS_UPDATE,
    Permission.VISITS_CREATE,
    Permission.VISITS_UPDATE,
    Permission.VISITS_READ,
    Permission.PRESCRIPTIONS_CREATE,
    Permission.PRESCRIPTIONS_READ,
    Permission.LAB_ORDERS_CREATE,
    Permission.LAB_ORDERS_READ,
    Permission.ADMISSIONS_CREATE, // request only
  ],

  [RoleName.LAB]: [
    Permission.PATIENTS_READ,
    Permission.LAB_ORDERS_CREATE,
    Permission.LAB_ORDERS_READ,
    Permission.LAB_ORDERS_UPDATE,
    Permission.LAB_ORDERS_BILL,
    Permission.LAB_TESTS_MANAGE,
    Permission.PRESCRIPTIONS_READ,
    Permission.REPORTS_OWN,
  ],

  [RoleName.PHARMACY]: [
    Permission.PATIENTS_READ,
    Permission.PRESCRIPTIONS_READ,
    Permission.PHARMACY_SELL,
    Permission.PHARMACY_STOCK,
    Permission.PHARMACY_READ,
    Permission.REPORTS_OWN,
  ],
};

export { Permission as PermissionAction };
