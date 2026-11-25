import useSWR from 'swr';
import { api } from '../api';
import { PatientAccount, Payment, PaymentMethod } from '@/types';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

export function usePatientAccount(patientId: string | null | undefined) {
  const { data, error, isLoading, mutate } = useSWR<PatientAccount>(
    patientId ? `/accounts/by-patient/${patientId}` : null,
    fetcher
  );

  return {
    account: data,
    isLoading,
    isError: error,
    mutate,
  };
}

export async function recordPayment(
  accountId: string,
  payload: {
    amount: number;
    paymentMethod: PaymentMethod;
    referenceNote?: string;
  }
): Promise<Payment> {
  const { data } = await api.post(`/accounts/${accountId}/payments`, payload);
  return data;
}

export async function addAccountItem(
  accountId: string,
  payload: {
    source: 'CONSULTATION' | 'LAB' | 'PHARMACY' | 'ROOM_RENT' | 'SERVICE' | 'PROCEDURE';
    description: string;
    quantity: number;
    unitPrice: number;
    discount?: number;
  }
) {
  const { data } = await api.post(`/accounts/${accountId}/items`, payload);
  return data;
}

export async function applyDiscount(
  accountId: string,
  payload: {
    amount: number;
    reason: string;
  }
) {
  const { data } = await api.post(`/accounts/${accountId}/discount`, payload);
  return data;
}

export async function processRefund(
  paymentId: string,
  payload: {
    amount: number;
    reason: string;
  }
) {
  const { data } = await api.post(`/payments/${paymentId}/refund`, payload);
  return data;
}

export async function checkoutAccount(accountId: string) {
  const { data } = await api.post(`/accounts/${accountId}/checkout`, {});
  return data;
}
