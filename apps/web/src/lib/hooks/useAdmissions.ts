import useSWR from 'swr';
import { api } from '../api';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

export function useBeds(status?: string) {
  const url = status ? `/beds?status=${status}` : '/beds';
  const { data, error, isLoading, mutate } = useSWR(url, fetcher);
  return { beds: data || [], isLoading, isError: error, mutate };
}

export function useAdmission(id: string | null | undefined) {
  const { data, error, isLoading, mutate } = useSWR(
    id ? `/admissions/${id}` : null,
    fetcher
  );
  return { admission: data, isLoading, isError: error, mutate };
}

export function useActiveAdmission(patientId: string | null | undefined) {
  const { data, error, isLoading, mutate } = useSWR(
    patientId ? `/admissions/patient/${patientId}` : null,
    fetcher
  );
  return { admission: data, isLoading, isError: error, mutate };
}

export function useLiveCharges(admissionId: string | null | undefined) {
  const { data, error, isLoading, mutate } = useSWR(
    admissionId ? `/admissions/${admissionId}/charges` : null,
    fetcher,
    { refreshInterval: 30000 } // refresh every 30s
  );
  return { charges: data, isLoading, isError: error, mutate };
}

export async function createAdmission(payload: {
  patientId: string;
  bedId: string;
  notes?: string;
}) {
  const { data } = await api.post('/admissions', payload);
  return data;
}

export async function transferBed(admissionId: string, payload: { newBedId: string; reason?: string }) {
  const { data } = await api.post(`/admissions/${admissionId}/transfer`, payload);
  return data;
}

export async function addAdmissionService(
  admissionId: string,
  payload: { description: string; category: string; unitPrice: number; quantity?: number }
) {
  const { data } = await api.post(`/admissions/${admissionId}/services`, payload);
  return data;
}

export async function dischargePatient(admissionId: string, notes?: string) {
  const { data } = await api.post(`/admissions/${admissionId}/discharge`, { notes });
  return data;
}

export async function updateBedStatus(bedId: string, status: string) {
  const { data } = await api.patch(`/beds/${bedId}/status`, { status });
  return data;
}
