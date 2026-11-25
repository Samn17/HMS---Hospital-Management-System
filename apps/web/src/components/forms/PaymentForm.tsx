'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { recordPayment } from '@/lib/hooks/useBilling';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { formatMoney } from '@/lib/utils';
import { DollarSign, Printer, Receipt } from 'lucide-react';
import { PaymentMethod, Payment } from '@/types';

const paymentSchema = z.object({
  amount: z
    .number({ invalid_type_error: 'Please enter a valid amount' })
    .positive('Payment amount must be greater than 0'),
  paymentMethod: z.enum(['CASH', 'CARD', 'BANK_TRANSFER', 'ONLINE']),
  referenceNote: z.string().optional(),
});

type PaymentFormData = z.infer<typeof paymentSchema>;

interface PaymentFormProps {
  accountId: string;
  outstandingBalance: number;
  onPaymentSuccess?: (payment: Payment) => void;
}

export function PaymentForm({
  accountId,
  outstandingBalance,
  onPaymentSuccess,
}: PaymentFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [successPayment, setSuccessPayment] = useState<Payment | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<PaymentFormData>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      amount: outstandingBalance > 0 ? outstandingBalance : 0,
      paymentMethod: 'CASH',
      referenceNote: '',
    },
  });

  const onSubmit = async (data: PaymentFormData) => {
    setIsSubmitting(true);
    setApiError(null);

    try {
      const payment = await recordPayment(accountId, {
        amount: Number(data.amount),
        paymentMethod: data.paymentMethod as PaymentMethod,
        referenceNote: data.referenceNote?.trim() || undefined,
      });

      setSuccessPayment(payment);
      onPaymentSuccess?.(payment);
      reset();
    } catch (err: any) {
      setApiError(
        err.response?.data?.message ||
          'Failed to record payment. Please check network connection and try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrintReceipt = (payment: Payment) => {
    // Open thermal receipt print window
    const printUrl = `/reception/billing/receipt/${payment.id}`;
    window.open(printUrl, '_blank', 'width=420,height=650');
  };

  if (successPayment) {
    return (
      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 text-center space-y-3">
        <div className="w-10 h-10 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto">
          <Receipt className="w-5 h-5" />
        </div>
        <div>
          <h4 className="text-sm font-bold text-gray-900">Payment Recorded Successfully</h4>
          <p className="text-xs text-gray-600 mt-0.5">
            Receipt #{successPayment.receiptNumber || successPayment.id.slice(0, 8)} •{' '}
            <strong className="text-emerald-800">{formatMoney(successPayment.amount)}</strong>
          </p>
        </div>
        <div className="flex items-center justify-center gap-2 pt-2">
          <Button
            size="sm"
            variant="primary"
            leftIcon={<Printer className="w-3.5 h-3.5" />}
            onClick={() => handlePrintReceipt(successPayment)}
          >
            Print Thermal Receipt
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setSuccessPayment(null)}
          >
            Record Another Payment
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {apiError && (
        <Alert
          type="error"
          message={apiError}
          dismissible
          onDismiss={() => setApiError(null)}
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <Input
            label="Payment Amount (PKR)"
            type="number"
            step="0.01"
            required
            leftIcon={<DollarSign className="w-4 h-4" />}
            error={errors.amount?.message}
            {...register('amount', { valueAsNumber: true })}
          />
          {outstandingBalance > 0 && (
            <div className="mt-1 flex items-center gap-2">
              <span className="text-[11px] text-gray-500">Balance: {formatMoney(outstandingBalance)}</span>
              <button
                type="button"
                onClick={() => setValue('amount', outstandingBalance)}
                className="text-[11px] text-teal-700 font-semibold hover:underline"
              >
                Pay Full
              </button>
            </div>
          )}
        </div>

        <div>
          <Select
            label="Payment Method"
            required
            error={errors.paymentMethod?.message}
            {...register('paymentMethod')}
          >
            <option value="CASH">Cash</option>
            <option value="CARD">Debit / Credit Card</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
            <option value="ONLINE">Online / Easypaisa / JazzCash</option>
          </Select>
        </div>
      </div>

      <div>
        <Input
          label="Receipt Note / Reference (Optional)"
          placeholder="e.g. Card approval code, cheque number, or notes"
          error={errors.referenceNote?.message}
          {...register('referenceNote')}
        />
      </div>

      <div className="pt-2 flex justify-end">
        <Button
          type="submit"
          variant="primary"
          isLoading={isSubmitting}
          leftIcon={<Receipt className="w-4 h-4" />}
        >
          Collect & Record Payment
        </Button>
      </div>
    </form>
  );
}
