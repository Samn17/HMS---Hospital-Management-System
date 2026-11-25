import useSWR from 'swr';
import { api } from '../api';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

export function useVisit(visitId: string | null | undefined) {
  const { data, error, isLoading, mutate } = useSWR(
    visitId ? `/visits/${visitId}` : null,
    fetcher
  );
  return { visit: data, isLoading, isError: error, mutate };
}

export function usePrescription(visitId: string | null | undefined) {
  const { data, error, isLoading, mutate } = useSWR(
    visitId ? `/visits/${visitId}/prescription` : null,
    fetcher
  );
  return { prescription: data, isLoading, isError: error, mutate };
}

export function useLabTests(q?: string) {
  const url = q ? `/lab/tests?q=${encodeURIComponent(q)}` : '/lab/tests?limit=100';
  const { data, error, isLoading, mutate } = useSWR(url, fetcher);
  return {
    tests: data?.data || data || [],
    isLoading,
    isError: error,
    mutate,
  };
}

export async function startVisit(payload: { appointmentId: string }) {
  const { data } = await api.post('/visits', payload);
  return data;
}

export async function updateVisit(
  visitId: string,
  payload: { symptoms?: string; vitals?: Record<string, any>; diagnosis?: string; notes?: string }
) {
  const { data } = await api.patch(`/visits/${visitId}`, payload);
  return data;
}

export async function savePrescription(
  visitId: string,
  payload: {
    items: Array<{
      medicineName: string;
      dose: string;
      frequency: string;
      durationDays?: number;
      instructions?: string;
    }>;
    notes?: string;
  }
) {
  const { data } = await api.post(`/visits/${visitId}/prescription`, payload);
  return data;
}

export async function orderLabTests(
  visitId: string,
  payload: { items: Array<{ labTestId: string }>; notes?: string }
) {
  const { data } = await api.post(`/visits/${visitId}/lab-orders`, payload);
  return data;
}

export async function requestAdmission(visitId: string, reason: string) {
  const { data } = await api.post(`/visits/${visitId}/admission-request`, { reason });
  return data;
}
