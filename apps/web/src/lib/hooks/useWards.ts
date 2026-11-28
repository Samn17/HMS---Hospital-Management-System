import useSWR from 'swr';
import { api } from '../api';
import { Ward, Room, Bed } from '@/types';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

export function useWards() {
  const { data, error, isLoading, mutate } = useSWR<Ward[]>('/wards', fetcher);
  return { wards: data || [], isLoading, isError: error, mutate };
}

export function useRooms(wardId?: string) {
  const url = wardId && wardId !== 'ALL' ? `/rooms?wardId=${wardId}` : '/rooms';
  const { data, error, isLoading, mutate } = useSWR<Room[]>(url, fetcher);
  return { rooms: data || [], isLoading, isError: error, mutate };
}

export function useAdminStats() {
  const { data, error, isLoading, mutate } = useSWR('/admin/stats', fetcher);
  return { stats: data, isLoading, isError: error, mutate };
}

export async function createWard(payload: {
  name: string;
  code: string;
  type: string;
  description?: string;
  isActive?: boolean;
}): Promise<Ward> {
  const { data } = await api.post('/wards', payload);
  return data;
}

export async function updateWard(id: string, payload: Partial<Ward>): Promise<Ward> {
  const { data } = await api.put(`/wards/${id}`, payload);
  return data;
}

export async function deleteWard(id: string): Promise<void> {
  await api.delete(`/wards/${id}`);
}

export async function createRoom(payload: {
  name: string;
  code?: string;
  type: string;
  wardId?: string;
  floor?: string;
  description?: string;
  isActive?: boolean;
}): Promise<Room> {
  const { data } = await api.post('/rooms', payload);
  return data;
}

export async function updateRoom(id: string, payload: Partial<Room>): Promise<Room> {
  const { data } = await api.put(`/rooms/${id}`, payload);
  return data;
}

export async function deleteRoom(id: string): Promise<void> {
  await api.delete(`/rooms/${id}`);
}

export async function createBed(payload: {
  bedNumber: string;
  roomId: string;
  dailyRate: number;
  description?: string;
  status?: string;
  isActive?: boolean;
}): Promise<Bed> {
  const { data } = await api.post('/beds', payload);
  return data;
}

export async function updateBed(id: string, payload: Partial<Bed>): Promise<Bed> {
  const { data } = await api.put(`/beds/${id}`, payload);
  return data;
}

export async function deleteBed(id: string): Promise<void> {
  await api.delete(`/beds/${id}`);
}
