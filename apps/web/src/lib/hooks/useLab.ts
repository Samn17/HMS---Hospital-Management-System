import useSWR from 'swr';
import { api } from '../api';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

export function useLabOrders(status?: string, page = 1, limit = 50) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (status) params.set('status', status);
  const { data, error, isLoading, mutate } = useSWR(`/lab/orders?${params}`, fetcher);
  return {
    orders: Array.isArray(data) ? data : data?.data || [],
    total: data?.total || 0,
    totalPages: data?.totalPages || 1,
    isLoading,
    isError: error,
    mutate,
  };
}

export function useLabOrder(id: string | null | undefined) {
  const { data, error, isLoading, mutate } = useSWR(
    id ? `/lab/orders/${id}` : null,
    fetcher
  );
  return { order: data, isLoading, isError: error, mutate };
}

export function useLabTests(q?: string, includeInactive = false) {
  const params = new URLSearchParams({ limit: '100' });
  if (q) params.set('q', q);
  if (includeInactive) params.set('includeInactive', 'true');
  const { data, error, isLoading, mutate } = useSWR(`/lab/tests?${params}`, fetcher);
  return {
    tests: Array.isArray(data) ? data : data?.data || [],
    isLoading,
    isError: error,
    mutate,
  };
}

export async function createWalkInOrder(payload: {
  patientId: string;
  items: Array<{ labTestId: string }>;
  notes?: string;
}) {
  const { data } = await api.post('/lab/orders', payload);
  return data;
}

export async function createLabTest(payload: {
  testName: string;
  code?: string;
  category?: string;
  price: number;
  normalRange?: string;
  unit?: string;
  specimenType?: string;
  isActive?: boolean;
}) {
  const { data } = await api.post('/lab/tests', payload);
  return data;
}

export async function updateLabTest(id: string, payload: Record<string, any>) {
  const { data } = await api.patch(`/lab/tests/${id}`, payload);
  return data;
}

export async function updateLabOrderSample(
  orderId: string,
  payload: {
    sampleStatus: string;
    specimenType?: string;
    priority?: string;
    rejectionReason?: string;
  }
) {
  const { data } = await api.patch(`/lab/orders/${orderId}/sample`, payload);
  return data;
}

export async function updateLabOrderItem(
  orderId: string,
  itemId: string,
  payload: { result?: string; resultFlag?: string; notes?: string }
) {
  const { data } = await api.patch(`/lab/orders/${orderId}/items/${itemId}`, payload);
  return data;
}

export async function updateLabOrderStatus(orderId: string, status: string) {
  const { data } = await api.patch(`/lab/orders/${orderId}/status`, { status });
  return data;
}

export async function verifyLabOrder(orderId: string, verifiedBy: string) {
  const { data } = await api.post(`/lab/orders/${orderId}/verify`, { verifiedBy });
  return data;
}

export async function unlockLabOrder(orderId: string, reason: string, actorName: string) {
  const { data } = await api.post(`/lab/orders/${orderId}/unlock`, { reason, actorName });
  return data;
}

export async function billLabOrder(orderId: string, billingMode: 'DIRECT' | 'ACCOUNT') {
  const { data } = await api.post(`/lab/orders/${orderId}/bill`, { billingMode });
  return data;
}

export async function getLabOrderReport(orderId: string) {
  const { data } = await api.get(`/lab/orders/${orderId}/report`);
  return data;
}
