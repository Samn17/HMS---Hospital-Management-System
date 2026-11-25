import useSWR from 'swr';
import { api } from '../api';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

export function useLabOrders(status?: string, page = 1, limit = 20) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (status) params.set('status', status);
  const { data, error, isLoading, mutate } = useSWR(`/lab/orders?${params}`, fetcher);
  return {
    orders: data?.data || [],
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

export function useLabTests(q?: string) {
  const url = q ? `/lab/tests?q=${encodeURIComponent(q)}&limit=100` : '/lab/tests?limit=100';
  const { data, error, isLoading, mutate } = useSWR(url, fetcher);
  return {
    tests: data?.data || data || [],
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

export async function billLabOrder(orderId: string, billingMode: 'DIRECT' | 'ACCOUNT') {
  const { data } = await api.post(`/lab/orders/${orderId}/bill`, { billingMode });
  return data;
}

export async function getLabOrderReport(orderId: string) {
  const { data } = await api.get(`/lab/orders/${orderId}/report`);
  return data;
}
