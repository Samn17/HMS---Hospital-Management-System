import { clsx, type ClassValue } from 'clsx';
import { format, parseISO } from 'date-fns';

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

/**
 * Format monetary amount with standard 2 decimal places and commas
 */
export function formatMoney(amount: number | string | null | undefined, includeCurrency = true): string {
  const numeric = typeof amount === 'string' ? parseFloat(amount) : Number(amount || 0);
  if (isNaN(numeric)) {
    return includeCurrency ? 'Rs. 0.00' : '0.00';
  }
  const formatted = numeric.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return includeCurrency ? `Rs. ${formatted}` : formatted;
}

/**
 * Safely format ISO date string or Date object
 */
export function formatDate(date: string | Date | null | undefined, formatString = 'dd MMM yyyy'): string {
  if (!date) return '-';
  try {
    const d = typeof date === 'string' ? parseISO(date) : date;
    return format(d, formatString);
  } catch {
    return String(date);
  }
}

/**
 * Format date with time
 */
export function formatDateTime(date: string | Date | null | undefined): string {
  return formatDate(date, 'dd MMM yyyy, hh:mm a');
}

/**
 * Format standard Pakistan CNIC: XXXXX-XXXXXXX-X
 */
export function formatCNIC(val: string | null | undefined): string {
  if (!val) return '';
  const cleaned = val.replace(/\D/g, '');
  if (cleaned.length <= 5) return cleaned;
  if (cleaned.length <= 12) return `${cleaned.slice(0, 5)}-${cleaned.slice(5)}`;
  return `${cleaned.slice(0, 5)}-${cleaned.slice(5, 12)}-${cleaned.slice(12, 13)}`;
}

/**
 * Format time portion of an ISO datetime string (e.g. "2:30 PM")
 */
export function formatTime(date: string | Date | null | undefined): string {
  return formatDate(date, 'hh:mm a');
}

/**
 * Format Pakistani phone number cleanly
 */
export function formatPhone(val: string | null | undefined): string {
  if (!val) return '';
  const cleaned = val.replace(/\D/g, '');
  if (cleaned.length === 11 && cleaned.startsWith('03')) {
    return `${cleaned.slice(0, 4)}-${cleaned.slice(4)}`;
  }
  return val;
}
