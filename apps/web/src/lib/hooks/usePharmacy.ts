import useSWR from 'swr';
import { api } from '../api';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

export function useMedicines(q?: string, page = 1, limit = 20) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (q) params.set('q', q);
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
    alerts: data || { lowStock: [], nearExpiry: [] },
    isLoading,
    isError: error,
    mutate,
  };
}

export function usePharmacySales(page = 1, limit = 20) {
  const { data, error, isLoading, mutate } = useSWR(
    `/pharmacy/sales?page=${page}&limit=${limit}`,
    fetcher
  );
  return {
    sales: data?.data || [],
    total: data?.total || 0,
    totalPages: data?.totalPages || 1,
    isLoading,
    isError: error,
    mutate,
  };
}

export function usePatientPrescriptions(patientId: string | null | undefined) {
  const { data, error, isLoading, mutate } = useSWR(
    patientId ? `/pharmacy/patients/${patientId}/prescriptions` : null,
    fetcher
  );
  return {
    prescriptions: data || [],
    isLoading,
    isError: error,
    mutate,
  };
}

export async function receiveBatch(payload: {
  medicineId: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  sellPrice: number;
  costPrice?: number;
}) {
  const { data } = await api.post('/pharmacy/batches', payload);
  return data;
}

export async function createSale(payload: {
  billingMode: 'DIRECT' | 'ACCOUNT';
  patientId?: string;
  prescriptionId?: string;
  items: Array<{ medicineId: string; quantity: number }>;
}) {
  const { data } = await api.post('/pharmacy/sales', payload);
  return data;
}
