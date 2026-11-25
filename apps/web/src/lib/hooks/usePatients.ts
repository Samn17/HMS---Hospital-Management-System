import useSWR from 'swr';
import { api } from '../api';
import { Patient } from '@/types';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

export function usePatients(page = 1, limit = 50) {
  const { data, error, isLoading, mutate } = useSWR<{ data: Patient[]; meta: any } | Patient[]>(
    `/patients?page=${page}&limit=${limit}`,
    fetcher
  );

  const patients = Array.isArray(data) ? data : data?.data || [];

  return {
    patients,
    meta: !Array.isArray(data) ? data?.meta : undefined,
    isLoading,
    isError: error,
    mutate,
  };
}

export function usePatientSearch(query: string) {
  const shouldFetch = Boolean(query && query.trim().length >= 2);
  const { data, error, isLoading, mutate } = useSWR<Patient[]>(
    shouldFetch ? `/patients/search?q=${encodeURIComponent(query.trim())}` : null,
    fetcher,
    { keepPreviousData: true }
  );

  return {
    patients: data || [],
    isLoading,
    isError: error,
    mutate,
  };
}

export function usePatient(id: string | null | undefined) {
  const { data, error, isLoading, mutate } = useSWR<Patient>(
    id ? `/patients/${id}` : null,
    fetcher
  );

  return {
    patient: data,
    isLoading,
    isError: error,
    mutate,
  };
}

export function usePatientTimeline(id: string | null | undefined) {
  const { data, error, isLoading, mutate } = useSWR(
    id ? `/patients/${id}/timeline` : null,
    fetcher
  );

  return {
    timeline: data || [],
    isLoading,
    isError: error,
    mutate,
  };
}

export async function createPatient(payload: {
  fullName: string;
  phone: string;
  cnic?: string;
  dob?: string;
  gender?: string;
  bloodGroup?: string;
  address?: string;
  allergies?: string;
}): Promise<Patient> {
  const { data } = await api.post('/patients', payload);
  return data;
}

export async function updatePatient(
  id: string,
  payload: Partial<Patient>
): Promise<Patient> {
  const { data } = await api.patch(`/patients/${id}`, payload);
  return data;
}
