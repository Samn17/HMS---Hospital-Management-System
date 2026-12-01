import useSWR from 'swr';
import { api } from '../api';
import { Doctor } from '@/types';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

export function useDoctors(includeInactive = false) {
  const url = includeInactive ? '/doctors?includeInactive=true' : '/doctors';
  const { data, error, isLoading, mutate } = useSWR<Doctor[]>(url, fetcher);

  return {
    doctors: data || [],
    isLoading,
    isError: error,
    mutate,
  };
}

export function useDoctorSlots(doctorId: string | null | undefined, date: string | null | undefined) {
  const shouldFetch = Boolean(doctorId && date);
  const { data, error, isLoading } = useSWR<{
    availableSlots: string[];
    isAvailable: boolean;
    dayOfWeek?: string;
  }>(shouldFetch ? `/doctors/${doctorId}/slots?date=${date}` : null, fetcher);

  return {
    slots: data?.availableSlots || [],
    isAvailable: data?.isAvailable ?? true,
    dayOfWeek: data?.dayOfWeek,
    isLoading,
    isError: error,
  };
}

export async function createDoctor(payload: Partial<Doctor>): Promise<Doctor> {
  const { data } = await api.post('/doctors', payload);
  return data;
}

export async function updateDoctor(id: string, payload: Partial<Doctor>): Promise<Doctor> {
  const { data } = await api.patch(`/doctors/${id}`, payload);
  return data;
}
