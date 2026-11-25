'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import { api } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatMoney, formatDateTime, formatDate } from '@/lib/utils';
import { Printer, Calendar, DollarSign, ArrowDownRight, TrendingUp, RefreshCw } from 'lucide-react';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

export default function AdminReportsPage() {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  const { data: report, isLoading, mutate } = useSWR(
    `/reports/daily-collection?date=${selectedDate}`,
    fetcher
  );

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-gray-900 tracking-tight">Financial & Revenue Analytics</h2>
            <span className="bg-teal-100 text-teal-800 text-xs px-2.5 py-0.5 rounded-full font-bold">
              Shift Register
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Real-time cashier daily collections, refunds audit, and payment transaction logs.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="rounded-xl border border-gray-300 p-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-700 bg-white"
          />
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Printer className="w-4 h-4" />}
            onClick={() => window.print()}
          >
            Print Register (A4)
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Gross Collections</p>
              <h3 className="text-2xl font-bold text-teal-800 mt-1 font-mono">
                {formatMoney(report?.totalCollected || 0)}
              </h3>
              <span className="text-[11px] text-teal-700 font-medium">All payment methods</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <DollarSign className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Refunded</p>
              <h3 className="text-2xl font-bold text-rose-700 mt-1 font-mono">
                {formatMoney(report?.totalRefunded || 0)}
              </h3>
              <span className="text-[11px] text-rose-600 font-medium">Reversals & chargebacks</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center">
              <ArrowDownRight className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Net Cash Handover</p>
              <h3 className="text-2xl font-bold text-emerald-800 mt-1 font-mono">
                {formatMoney(report?.netCollection || 0)}
              </h3>
              <span className="text-[11px] text-emerald-600 font-medium">Net drawer settlement</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <TrendingUp className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Transactions</p>
              <h3 className="text-2xl font-bold text-gray-900 mt-1">
                {report?.paymentsCount || 0}
              </h3>
              <span className="text-[11px] text-gray-500 font-medium">Receipts issued</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-gray-50 text-gray-700 flex items-center justify-center">
              <Calendar className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Transactions Table */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Daily Payment Receipts Log — {formatDate(selectedDate)}</CardTitle>
            <CardDescription>Individual transactions recorded for outpatient, inpatient, lab, and pharmacy settlements</CardDescription>
          </div>
        </CardHeader>

        {isLoading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : report?.payments && report.payments.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Receipt Ref</TableHead>
                <TableHead>Patient Details</TableHead>
                <TableHead>Payment Method</TableHead>
                <TableHead align="right">Amount Paid</TableHead>
                <TableHead align="right">Refunded</TableHead>
                <TableHead>Logged Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.payments.map((p: any) => {
                const totalRefund = p.refunds?.reduce(
                  (sum: number, r: any) => sum + parseFloat(r.amount || 0),
                  0
                ) || 0;

                return (
                  <TableRow key={p.id}>
                    <TableCell>
                      <span className="font-mono text-xs font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                        {p.receiptRef || `RCP-${p.id.slice(-6)}`}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="font-semibold text-gray-900 text-xs">
                        {p.account?.patient?.fullName || 'Walk-in Patient'}
                      </div>
                      {p.account?.patient?.mrNumber && (
                        <div className="text-[10px] text-gray-400 font-mono">
                          {p.account?.patient?.mrNumber}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                        {p.method}
                      </span>
                    </TableCell>
                    <TableCell isMoney>{formatMoney(p.amount)}</TableCell>
                    <TableCell align="right">
                      {totalRefund > 0 ? (
                        <span className="text-xs font-mono font-bold text-rose-600">
                          -{formatMoney(totalRefund)}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="text-xs text-gray-500 font-mono">
                        {formatDateTime(p.collectedAt)}
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : (
          <EmptyState
            title="No Collections Recorded"
            description={`No payments were recorded on ${formatDate(selectedDate)}.`}
          />
        )}
      </Card>
    </div>
  );
}
