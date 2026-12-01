import useSWR from 'swr';
import { api } from '../api';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

export function usePharmacyDashboard() {
  const { data, error, isLoading, mutate } = useSWR('/pharmacy/dashboard', fetcher);
  return { stats: data, isLoading, isError: error, mutate };
}

export function useMedicines(q?: string, includeInactive = false) {
  const params = new URLSearchParams({ limit: '200' });
  if (q) params.set('q', q);
  if (includeInactive) params.set('includeInactive', 'true');
  const { data, error, isLoading, mutate } = useSWR(`/pharmacy/medicines?${params}`, fetcher);
  return {
    medicines: data?.data || data || [],
    total: data?.total || 0,
    isLoading,
    isError: error,
    mutate,
  };
}

export function usePharmacyAlerts() {
  const { data, error, isLoading, mutate } = useSWR('/pharmacy/alerts', fetcher);
  return {
    alerts: data || { lowStock: [], outOfStock: [], nearExpiry: [], expired: [] },
    isLoading,
    isError: error,
    mutate,
  };
}

export function useStockBatches(medicineId?: string, includeZero = false) {
  const params = new URLSearchParams();
  if (medicineId) params.set('medicineId', medicineId);
  if (includeZero) params.set('includeZero', 'true');
  const { data, error, isLoading, mutate } = useSWR(`/pharmacy/batches?${params}`, fetcher);
  return {
    batches: Array.isArray(data) ? data : [],
    isLoading,
    isError: error,
    mutate,
  };
}

export function useStockMovements(limit = 100) {
  const { data, error, isLoading, mutate } = useSWR(`/pharmacy/movements?limit=${limit}`, fetcher);
  return {
    movements: Array.isArray(data) ? data : [],
    isLoading,
    isError: error,
    mutate,
  };
}

export function usePharmacySales(page = 1, limit = 50) {
  const { data, error, isLoading, mutate } = useSWR(`/pharmacy/sales?page=${page}&limit=${limit}`, fetcher);
  return {
    sales: data?.data || [],
    total: data?.total || 0,
    totalPages: data?.totalPages || 1,
    isLoading,
    isError: error,
    mutate,
  };
}

export function usePendingPrescriptions() {
  const { data, error, isLoading, mutate } = useSWR('/pharmacy/prescriptions/pending', fetcher);
  return {
    prescriptions: Array.isArray(data) ? data : [],
    isLoading,
    isError: error,
    mutate,
  };
}

export async function createMedicine(payload: Record<string, any>) {
  const { data } = await api.post('/pharmacy/medicines', payload);
  return data;
}

export async function updateMedicine(id: string, payload: Record<string, any>) {
  const { data } = await api.patch(`/pharmacy/medicines/${id}`, payload);
  return data;
}

export async function receiveBatch(payload: {
  medicineId: string;
  batchNumber: string;
  expiryDate: string;
  manufacturingDate?: string;
  supplier?: string;
  quantity: number;
  sellPrice: number;
  costPrice?: number;
}) {
  const { data } = await api.post('/pharmacy/batches', payload);
  return data;
}

export async function adjustStockBatch(payload: {
  medicineId: string;
  batchId: string;
  movementType: 'ADJUSTMENT' | 'DAMAGED';
  quantity: number;
  reason: string;
}) {
  const { data } = await api.post('/pharmacy/batches/adjust', payload);
  return data;
}

export async function createSale(payload: {
  billingMode: 'DIRECT' | 'ACCOUNT';
  patientId?: string;
  patientMR?: string;
  prescriptionId?: string;
  discount?: number;
  items: Array<{ medicineId: string; quantity: number; unitPrice: number }>;
}) {
  const { data } = await api.post('/pharmacy/sales', payload);
  return data;
}

export async function returnPharmacySale(saleId: string, reason: string) {
  const { data } = await api.post(`/pharmacy/sales/${saleId}/return`, { reason });
  return data;
}
