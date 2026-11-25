'use client';

import React, { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useLabOrder, updateLabOrderItem, updateLabOrderStatus, billLabOrder } from '@/lib/hooks/useLab';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { CardSkeleton } from '@/components/ui/Skeleton';
import { formatMoney, formatDateTime } from '@/lib/utils';
import {
  ArrowLeft,
  CheckCircle2,
  Printer,
  FlaskConical,
  DollarSign,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Minus,
} from 'lucide-react';

const FLAG_OPTIONS = [
  { value: '', label: 'Normal' },
  { value: 'NORMAL', label: 'Normal' },
  { value: 'LOW', label: 'Low ↓' },
  { value: 'HIGH', label: 'High ↑' },
  { value: 'CRITICAL', label: 'Critical !' },
];

function FlagIcon({ flag }: { flag?: string }) {
  if (flag === 'HIGH') return <TrendingUp className="w-3.5 h-3.5 text-rose-600" />;
  if (flag === 'LOW') return <TrendingDown className="w-3.5 h-3.5 text-blue-600" />;
  if (flag === 'CRITICAL') return <AlertTriangle className="w-3.5 h-3.5 text-orange-600" />;
  return <Minus className="w-3.5 h-3.5 text-green-600" />;
}

export default function LabOrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const orderId = params.id as string;

  const { order, isLoading, mutate } = useLabOrder(orderId);

  const [itemResults, setItemResults] = useState<Record<string, { result: string; resultFlag: string; notes: string }>>({});
  const [billingMode, setBillingMode] = useState<'DIRECT' | 'ACCOUNT'>('DIRECT');
  const [isSavingItem, setIsSavingItem] = useState<string | null>(null);
  const [isBilling, setIsBilling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const getItemForm = (itemId: string, item: any) => {
    if (itemResults[itemId]) return itemResults[itemId];
    return {
      result: item.result || '',
      resultFlag: item.resultFlag || '',
      notes: item.notes || '',
    };
  };

  const handleItemSave = async (itemId: string) => {
    setIsSavingItem(itemId);
    setError(null);
    try {
      const form = itemResults[itemId] || {};
      await updateLabOrderItem(orderId, itemId, {
        result: form.result || undefined,
        resultFlag: form.resultFlag || undefined,
        notes: form.notes || undefined,
      });
      setSuccess('Result saved successfully.');
      await mutate();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save result.');
    } finally {
      setIsSavingItem(null);
    }
  };

  const handleBill = async () => {
    if (order?.billing) {
      setError('This order has already been billed.');
      return;
    }
    if (order?.status !== 'COMPLETED') {
      setError('Enter all results and complete the order before billing.');
      return;
    }
    setIsBilling(true);
    setError(null);
    try {
      await billLabOrder(orderId, billingMode);
      setSuccess(
        billingMode === 'DIRECT'
          ? 'Lab bill processed as direct payment. Receipt generated.'
          : 'Lab charges added to patient account.'
      );
      await mutate();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Billing failed.');
    } finally {
      setIsBilling(false);
    }
  };

  if (isLoading) return <CardSkeleton />;
  if (!order) return <div className="p-8 text-center text-gray-500">Order not found.</div>;

  const patient = order.patient;
  const totalFee = order.items?.reduce(
    (sum: number, item: any) => sum + parseFloat(item.labTest?.price || 0),
    0
  ) || 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/lab"
            className="p-2 rounded-lg bg-gray-50 border border-gray-200 text-gray-600 hover:text-gray-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-bold text-gray-900 tracking-tight">Lab Order Detail</h2>
              <span className="font-mono text-xs font-bold bg-teal-100 text-teal-800 px-2 py-0.5 rounded border border-teal-200">
                {patient?.mrNumber}
              </span>
              <StatusBadge status={order.status} />
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              {patient?.fullName} • {order.items?.length || 0} test(s) • Ordered {formatDateTime(order.createdAt)}
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          {order.status === 'COMPLETED' && (
            <Link href={`/lab/orders/${orderId}/report`}>
              <Button variant="outline" size="sm" leftIcon={<Printer className="w-4 h-4" />}>
                Print A4 Report
              </Button>
            </Link>
          )}
        </div>
      </div>

      {error && (
        <Alert type="error" message={error} dismissible onDismiss={() => setError(null)} />
      )}
      {success && (
        <Alert type="success" message={success} dismissible onDismiss={() => setSuccess(null)} />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Result Entry Panel */}
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-teal-700" />
                <div>
                  <CardTitle>Diagnostic Test Results</CardTitle>
                  <CardDescription>Enter quantitative results and flag abnormal values</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {order.items?.map((item: any) => {
                const form = getItemForm(item.id, item);
                return (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl border border-gray-200 bg-gray-50/50 space-y-3"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-semibold text-gray-900 text-sm">{item.labTest?.name}</div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          {item.labTest?.code && (
                            <span className="font-mono bg-gray-100 px-1.5 py-0.5 rounded mr-2">
                              {item.labTest.code}
                            </span>
                          )}
                          Normal Range: {item.labTest?.normalRange || 'N/A'}
                          {item.labTest?.unit && ` (${item.labTest.unit})`}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {item.result && <FlagIcon flag={item.resultFlag} />}
                        <span className="text-xs font-mono font-bold text-teal-800">
                          {formatMoney(item.labTest?.price || 0)}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <Input
                          label="Result Value"
                          placeholder="e.g. 7,800 /uL  or  14.2 g/dL"
                          value={form.result}
                          onChange={(e) =>
                            setItemResults((prev) => ({
                              ...prev,
                              [item.id]: { ...form, result: e.target.value },
                            }))
                          }
                        />
                      </div>
                      <div>
                        <Select
                          label="Flag"
                          value={form.resultFlag}
                          onChange={(e) =>
                            setItemResults((prev) => ({
                              ...prev,
                              [item.id]: { ...form, resultFlag: e.target.value },
                            }))
                          }
                        >
                          {FLAG_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">
                        Notes / Interpretation
                      </label>
                      <textarea
                        rows={2}
                        value={form.notes}
                        onChange={(e) =>
                          setItemResults((prev) => ({
                            ...prev,
                            [item.id]: { ...form, notes: e.target.value },
                          }))
                        }
                        placeholder="Clinical interpretation or additional observations..."
                        className="w-full rounded-lg border border-gray-300 p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-teal-700 focus:border-teal-700"
                      />
                    </div>

                    <div className="flex justify-end">
                      <Button
                        size="sm"
                        variant={item.result ? 'outline' : 'primary'}
                        isLoading={isSavingItem === item.id}
                        leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                        onClick={() => handleItemSave(item.id)}
                      >
                        {item.result ? 'Update Result' : 'Save Result'}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>

        {/* Billing Sidebar */}
        <div className="space-y-4">
          {/* Patient Info */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Patient Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-500">Name</span>
                <span className="font-semibold text-gray-900">{patient?.fullName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">MR Number</span>
                <span className="font-mono font-bold text-teal-800">{patient?.mrNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Phone</span>
                <span className="text-gray-700">{patient?.phone}</span>
              </div>
              {order.visit && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Visit Ref</span>
                  <span className="text-gray-700 font-mono text-[11px]">{order.visit?.id?.slice(-8)}</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Bill / Payment */}
          <Card className={order.billing ? 'border-emerald-200' : 'border-teal-200'}>
            <CardHeader className={order.billing ? 'bg-emerald-50/50' : 'bg-teal-50/50'}>
              <div className="flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-teal-700" />
                <CardTitle className="text-sm">Lab Billing</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              {/* Total */}
              <div className="bg-gray-50 rounded-xl p-3 space-y-1.5 text-xs">
                {order.items?.map((item: any) => (
                  <div key={item.id} className="flex justify-between text-gray-700">
                    <span>{item.labTest?.name}</span>
                    <span className="font-mono">{formatMoney(item.labTest?.price || 0)}</span>
                  </div>
                ))}
                <div className="border-t border-gray-200 pt-1.5 flex justify-between font-bold text-teal-900 text-sm">
                  <span>Total</span>
                  <span className="font-mono">{formatMoney(totalFee)}</span>
                </div>
              </div>

              {order.billing ? (
                <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-900">
                  <div className="font-bold mb-1">✓ Billing Complete</div>
                  <div>
                    Mode:{' '}
                    <span className="font-semibold">
                      {order.billing.billingMode === 'DIRECT' ? 'Direct Payment' : 'Patient Account'}
                    </span>
                  </div>
                  <div>Amount: <span className="font-mono font-bold">{formatMoney(order.billing.amount)}</span></div>
                </div>
              ) : (
                <>
                  <Select
                    label="Billing Mode"
                    value={billingMode}
                    onChange={(e) => setBillingMode(e.target.value as 'DIRECT' | 'ACCOUNT')}
                  >
                    <option value="DIRECT">Direct Cash Payment (POS)</option>
                    <option value="ACCOUNT">Charge to Patient Account</option>
                  </Select>

                  {billingMode === 'ACCOUNT' && !patient?.id && (
                    <Alert
                      type="error"
                      message="Patient account billing requires a patient-linked order. Walk-in orders can only use direct billing."
                    />
                  )}

                  <Button
                    variant="primary"
                    className="w-full"
                    isLoading={isBilling}
                    disabled={order.status !== 'COMPLETED'}
                    leftIcon={<DollarSign className="w-4 h-4" />}
                    onClick={handleBill}
                  >
                    {order.status === 'COMPLETED' ? 'Process Lab Bill' : 'Complete All Results First'}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
