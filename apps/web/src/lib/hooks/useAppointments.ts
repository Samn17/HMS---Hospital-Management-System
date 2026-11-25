import useSWR from 'swr';
import { api } from '../api';
import { Appointment, AppointmentStatus } from '@/types';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

export function useAppointments(params?: { date?: string; doctorId?: string; status?: string }) {
  const query = new URLSearchParams();
  if (params?.date) query.set('date', params.date);
  if (params?.doctorId) query.set('doctorId', params.doctorId);
  if (params?.status) query.set('status', params.status);

  const key = `/appointments?${query.toString()}`;
  const { data, error, isLoading, mutate } = useSWR<Appointment[]>(key, fetcher);

  return {
    appointments: data || [],
    isLoading,
    isError: error,
    mutate,
  };
}

export function useDoctorTodayAppointments() {
  const { data, error, isLoading, mutate } = useSWR<Appointment[]>(
    '/appointments/my-today',
    fetcher,
    { refreshInterval: 15000 } // Auto refresh queue every 15s
  );

  return {
    appointments: data || [],
    isLoading,
    isError: error,
    mutate,
  };
}

export function useTodayQueue(date?: string) {
  const targetDate = date || new Date().toISOString().split('T')[0];
  const { data, error, isLoading, mutate } = useSWR<Appointment[]>(
    `/appointments?date=${targetDate}`,
    fetcher,
    { refreshInterval: 15000 }
  );

  return {
    queue: data || [],
    isLoading,
    isError: error,
    mutate,
  };
}

export async function bookAppointment(payload: {
  patientId: string;
  doctorId: string;
  date: string;
  notes?: string;
}): Promise<Appointment> {
  const { data } = await api.post('/appointments', payload);
  return data;
}

export async function updateAppointmentStatus(
  id: string,
  status: AppointmentStatus,
  cancellationReason?: string
): Promise<Appointment> {
  const { data } = await api.patch(`/appointments/${id}/status`, {
    status,
    cancellationReason,
  });
  return data;
}

export async function cancelAppointment(
  id: string,
  cancellationReason: string
): Promise<Appointment> {
  const { data } = await api.patch(`/appointments/${id}`, {
    status: 'CANCELLED',
    cancellationReason,
  });
  return data;
}
