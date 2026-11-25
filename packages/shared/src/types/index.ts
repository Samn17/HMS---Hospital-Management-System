import { UserStatus, AppointmentStatus, AccountItemStatus, RoleName } from '../enums';

export interface JwtPayload {
  sub: string;
  username: string;
  roleId: string;
  roleName: string;
  iat?: number;
  exp?: number;
}

export interface AuthUser {
  id: string;
  username: string;
  fullName: string;
  email?: string | null;
  roleId: string;
  roleName: string;
  permissions: string[];
  doctorId?: string | null;
  status: UserStatus;
  mustChangePassword: boolean;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiErrorResponse {
  statusCode: number;
  error: string;
  message: string | string[];
}

export interface AccountBalanceSummary {
  charges: string;
  directPaid: string;
  accountPaid: string;
  totalPaid: string;
  refunded: string;
  balance: string;
}

export interface AuditContext {
  actorId?: string;
  ip?: string;
  userAgent?: string;
}

export interface SystemSettingsDto {
  hospitalName: string;
  hospitalAddress?: string | null;
  hospitalPhone?: string | null;
  timezone: string;
  rentMode: string;
  rentCompletedPeriodsOnly: boolean;
  nearExpiryDays: number;
  lowStockGlobalThreshold: number;
  checkoutRequiresZeroBalance: boolean;
  taxEnabled: boolean;
  taxRate: string;
  taxLabel: string;
  taxInclusive: boolean;
}
