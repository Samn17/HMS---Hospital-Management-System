'use client';

import React, { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import useSWR from 'swr';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { formatMoney, formatDateTime } from '@/lib/utils';
import { Printer, ArrowLeft } from 'lucide-react';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

export default function ThermalReceiptPage() {
  const params = useParams();
  const router = useRouter();
  const paymentId = params.paymentId as string;

  const { data: receipt, isLoading } = useSWR(
    paymentId ? `/receipts/${paymentId}/thermal` : null,
    fetcher
  );

  return (
    <div className="min-h-screen bg-gray-100 p-4 sm:p-8 flex flex-col items-center">
      {/* Screen Controls */}
      <div className="w-full max-w-[80mm] mb-4 flex items-center justify-between print:hidden">
        <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-3.5 h-3.5" />} onClick={() => router.back()}>
          Back
        </Button>
        <Button variant="primary" size="sm" leftIcon={<Printer className="w-3.5 h-3.5" />} onClick={() => window.print()}>
          Print 80mm
        </Button>
      </div>

      {/* 80mm Thermal Receipt Layout */}
      <div className="w-full max-w-[80mm] bg-white p-5 rounded-xl shadow-lg border border-gray-200 text-black font-mono text-xs leading-tight print:shadow-none print:border-none print:p-0 print:m-0">
        {/* Header */}
        <div className="text-center space-y-1 pb-3 border-b-2 border-dashed border-gray-300">
          <h1 className="text-sm font-black tracking-tight">AL-SHIFA MEDICAL CENTER</h1>
          <p className="text-[10px] text-gray-600">Main Healthcare Boulevard, Karachi</p>
          <p className="text-[10px] text-gray-600">Tel: +92 (021) 111-222-333</p>
          <div className="mt-1 pt-1 font-bold text-[11px] uppercase tracking-wider bg-gray-100 py-0.5 rounded">
            Official Cash Receipt
          </div>
        </div>

        {/* Receipt Details */}
        <div className="py-3 border-b border-dashed border-gray-300 space-y-1 text-[11px]">
          <div className="flex justify-between">
            <span className="text-gray-500">Receipt Ref:</span>
            <span className="font-bold">{receipt?.receiptNumber || `RCP-${paymentId?.slice(-8)}`}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Date/Time:</span>
            <span>{formatDateTime(receipt?.paymentDate || new Date().toISOString())}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">MR Number:</span>
            <span className="font-bold">{receipt?.patientMrNumber || 'MR-XXXXXX'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Patient:</span>
            <span className="font-bold truncate max-w-[140px]">{receipt?.patientName || 'Hospital Patient'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Payment Mode:</span>
            <span className="font-semibold">{receipt?.paymentMethod || 'CASH'}</span>
          </div>
          {receipt?.cashierName && (
            <div className="flex justify-between">
              <span className="text-gray-500">Cashier:</span>
              <span>{receipt.cashierName}</span>
            </div>
          )}
        </div>

        {/* Amount Collected */}
        <div className="py-3 border-b-2 border-dashed border-gray-400 space-y-1.5">
          <div className="flex justify-between items-center text-sm font-black">
            <span>PAID AMOUNT:</span>
            <span>{formatMoney(receipt?.amount || 0)}</span>
          </div>
        </div>

        {/* Account Balance Snapshot */}
        {receipt?.accountBalance !== undefined && (
          <div className="py-2 border-b border-dashed border-gray-300 text-[10px] flex justify-between text-gray-600">
            <span>Remaining Account Due:</span>
            <span className="font-bold font-mono">{formatMoney(receipt.accountBalance)}</span>
          </div>
        )}

        {/* Footer */}
        <div className="pt-4 text-center space-y-1.5 text-[10px] text-gray-600">
          <p className="font-bold">Thank you for choosing Al-Shifa</p>
          <p className="text-[9px] text-gray-400">Keep this slip for audit & refund claims</p>
          <div className="mt-2 text-center text-xs tracking-widest text-gray-400 font-mono">
            * * * * * * * * * *
          </div>
        </div>
      </div>
    </div>
  );
}
