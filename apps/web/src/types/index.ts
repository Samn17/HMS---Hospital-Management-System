export type Role = 'ADMIN' | 'RECEPTION' | 'DOCTOR' | 'LAB' | 'PHARMACY';

export interface User {
  id: string;
  username: string;
  fullName: string;
  email?: string;
  role: Role;
  isActive: boolean;
  createdAt?: string;
}

export interface Doctor {
  id: string;
  userId?: string;
  fullName: string;
  specialization: string;
  consultationFee: number;
  phone?: string;
  email?: string;
  availableDays?: string[];
  isActive?: boolean;
  username?: string | null;
  isProfileComplete?: boolean;
  user?: User;
}

export type Gender = 'MALE' | 'FEMALE' | 'OTHER';

export interface Patient {
  id: string;
  mrNumber: string;
  fullName: string;
  phone: string;
  cnic?: string;
  dob?: string;
  gender?: Gender;
  bloodGroup?: string;
  address?: string;
  allergies?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type AppointmentStatus =
  | 'BOOKED'
  | 'CHECKED_IN'
  | 'IN_CONSULTATION'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'NO_SHOW';

export interface Appointment {
  id: string;
  patientId: string;
  doctorId: string;
  date: string;
  tokenNo: number;
  status: AppointmentStatus;
  cancellationReason?: string;
  notes?: string;
  feeAmount: number;
  patient?: Patient;
  doctor?: Doctor;
  createdAt?: string;
}

export interface PrescriptionItem {
  id?: string;
  medicineName: string;
  dosage: string;
  frequency: string;
  durationDays: number;
  instructions?: string;
}

export interface Prescription {
  id: string;
  visitId: string;
  patientId: string;
  doctorId: string;
  items: PrescriptionItem[];
  instructions?: string;
  createdAt: string;
}

export interface Vitals {
  bloodPressure?: string;
  heartRate?: string;
  temperature?: string;
  weight?: string;
  respiratoryRate?: string;
  spO2?: string;
}

export interface Visit {
  id: string;
  appointmentId: string;
  patientId: string;
  doctorId: string;
  symptoms?: string;
  diagnosis?: string;
  vitals?: Vitals;
  notes?: string;
  createdAt: string;
  patient?: Patient;
  doctor?: Doctor;
  prescription?: Prescription;
}

export type LabOrderStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type BillingMode = 'DIRECT' | 'ACCOUNT';

export interface LabOrderItem {
  id: string;
  testName: string;
  price: number;
  resultValue?: string;
  normalRange?: string;
  unit?: string;
  flag?: 'NORMAL' | 'ABNORMAL' | 'CRITICAL';
}

export interface LabOrder {
  id: string;
  orderNumber: string;
  patientId: string;
  patient?: Patient;
  doctorId?: string;
  doctor?: Doctor;
  status: LabOrderStatus;
  billingMode: BillingMode;
  items: LabOrderItem[];
  createdAt: string;
}

export type AccountItemStatus = 'PENDING' | 'DIRECTLY_PAID' | 'PAID' | 'CANCELLED';

export interface AccountItem {
  id: string;
  patientAccountId?: string;
  source: 'CONSULTATION' | 'LAB' | 'PHARMACY' | 'ROOM_RENT' | 'SERVICE' | 'PROCEDURE';
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  discount: number;
  status: AccountItemStatus;
  createdBy?: string;
  createdAt: string;
}

export type PaymentMethod = 'CASH' | 'CARD' | 'BANK_TRANSFER' | 'ONLINE';

export interface Payment {
  id: string;
  patientAccountId: string;
  amount: number;
  paymentMethod: PaymentMethod;
  referenceNote?: string;
  receiptNumber?: string;
  receivedBy?: string;
  createdAt: string;
}

export interface PatientAccount {
  id: string;
  patientId: string;
  balance: number;
  totalCharges: number;
  directPaid: number;
  accountPaid: number;
  patient?: Patient;
  items: AccountItem[];
  payments: Payment[];
}

export type BedStatus = 'AVAILABLE' | 'OCCUPIED' | 'CLEANING' | 'INACTIVE';
export type AdmissionStatus = 'ADMITTED' | 'DISCHARGED';

export type WardType =
  | 'GENERAL_MALE'
  | 'GENERAL_FEMALE'
  | 'SEMI_PRIVATE'
  | 'PRIVATE'
  | 'ICU'
  | 'EMERGENCY'
  | 'PEDIATRIC'
  | 'MATERNITY'
  | 'GENERAL';

export interface Ward {
  id: string;
  name: string;
  code: string;
  type: string;
  description?: string;
  isActive: boolean;
  rooms?: Room[];
  totalRooms?: number;
  totalBeds?: number;
  availableBeds?: number;
  occupiedBeds?: number;
  cleaningBeds?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Room {
  id: string;
  name: string;
  code?: string;
  type: string;
  floor?: string;
  wardId?: string;
  ward?: Ward;
  description?: string;
  isActive: boolean;
  beds?: Bed[];
  totalBeds?: number;
  availableBeds?: number;
  occupiedBeds?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Bed {
  id: string;
  bedNumber: string;
  roomId: string;
  roomName?: string;
  roomType?: string;
  wardName?: string;
  wardId?: string;
  ward?: Ward;
  floor?: string;
  dailyRate: number;
  status: BedStatus;
  isActive?: boolean;
  description?: string;
  currentPatient?: Patient | null;
  currentStayId?: string | null;
  room?: Room;
}

export interface BedStay {
  id: string;
  admissionId: string;
  bedId: string;
  bed?: Bed;
  startAt: string;
  endAt?: string | null;
  dailyRentSnapshot: number;
  calculatedRent: number;
}

export interface AdmissionService {
  id: string;
  admissionId: string;
  description: string;
  category: string;
  unitPrice: number;
  quantity: number;
  amount: number;
  addedAt: string;
}

export interface Admission {
  id: string;
  patientId: string;
  patient?: Patient;
  status: AdmissionStatus;
  accountId: string;
  createdAt: string;
  dischargedAt?: string | null;
  stays: BedStay[];
  services: AdmissionService[];
}

export interface Medicine {
  id: string;
  name: string;
  genericName?: string;
  category?: string;
  unit: string;
  lowStockThreshold: number;
  totalStock: number;
  unitPrice: number;
}

export interface StockBatch {
  id: string;
  medicineId: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  sellPrice: number;
  costPrice?: number;
}

