'use client';

import React, { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  useLabOrder,
  updateLabOrderItem,
  updateLabOrderSample,
  verifyLabOrder,
  unlockLabOrder,
  billLabOrder,
} from '@/lib/hooks/useLab';
import { getStoredUser } from '@/lib/auth';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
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
  ShieldCheck,
  Lock,
  Unlock,
} from 'lucide-react';

const FLAG_OPTIONS = [
  { value: '', label: 'Auto / Normal' },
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

function suggestFlagFromRange(value: string, normalRange?: string): string {
  const num = parseFloat(String(value).replace(/,/g, '').trim());
  if (Number.isNaN(num) || !normalRange) return '';
  const match = String(normalRange).replace(/,/g, '').match(/(-?\d+(?:\.\d+)?)\s*[-–to]+\s*(-?\d+(?:\.\d+)?)/i);
  if (!match) return '';
  const min = parseFloat(match[1]);
  const max = parseFloat(match[2]);
  if (Number.isNaN(min) || Number.isNaN(max)) return '';
  if (num < min) return 'LOW';
  if (num > max) return 'HIGH';
  return 'NORMAL';
}

export default function LabOrderDetailPage() {
  const params = useParams();
  const orderId = params.id as string;
  const currentUser = getStoredUser();

  const { order, isLoading, mutate } = useLabOrder(orderId);

  const [itemResults, setItemResults] = useState<Record<string, { result: string; resultFlag: string; notes: string }>>({});
  const [billingMode, setBillingMode] = useState<'DIRECT' | 'ACCOUNT'>('DIRECT');
  const [isSavingItem, setIsSavingItem] = useState<string | null>(null);
  const [isBilling, setIsBilling] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isSavingSample, setIsSavingSample] = useState(false);
  const [sampleStatusOverride, setSampleStatusOverride] = useState<string>('');
  const [specimenTypeOverride, setSpecimenTypeOverride] = useState<string>('');
  const [rejectionReason, setRejectionReason] = useState<string>('');

  // Correction Unlock Modal
  const [unlockModalOpen, setUnlockModalOpen] = useState(false);
  const [correctionReason, setCorrectionReason] = useState('');
  const [isUnlocking, setIsUnlocking] = useState(false);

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
      setError(err.response?.data?.message || err.message || 'Failed to save result.');
    } finally {
      setIsSavingItem(null);
    }
  };

  const handleSaveSampleStatus = async () => {
    setIsSavingSample(true);
    setError(null);
    try {
      await updateLabOrderSample(orderId, {
        sampleStatus: sampleStatusOverride || order.sampleStatus || 'COLLECTED',
        specimenType: specimenTypeOverride || order.specimenType || 'Blood / Serum',
        rejectionReason: rejectionReason || undefined,
      });
      setSuccess('Sample tracking updated.');
      await mutate();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to update sample status.');
    } finally {
      setIsSavingSample(false);
    }
  };

  const handleVerifyOrder = async () => {
    const allHaveResults = (order?.items || []).every((i: any) => Boolean(i.result || i.resultValue));
    if (!allHaveResults) {
      setError('Please enter and save results for all ordered tests before verifying.');
      return;
    }
    setIsVerifying(true);
    setError(null);
    try {
      const verifier = currentUser?.fullName || currentUser?.username || 'Lab Technologist';
      await verifyLabOrder(orderId, verifier);
      setSuccess(`Order verified and locked by ${verifier}.`);
      await mutate();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Verification failed.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleUnlockCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUnlocking(true);
    setError(null);
    try {
      const actor = currentUser?.fullName || currentUser?.username || 'Lab Technologist';
      await unlockLabOrder(orderId, correctionReason, actor);
      setSuccess('Order unlocked for controlled correction. Audit log recorded.');
      setUnlockModalOpen(false);
      setCorrectionReason('');
      await mutate();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Unlock failed.');
    } finally {
      setIsUnlocking(false);
    }
  };

  const handleBill = async () => {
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
          ? 'Lab bill processed as direct payment.'
          : 'Lab charges added to patient account.'
      );
      await mutate();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Billing failed.');
    } finally {
      setIsBilling(false);
    }
  };

  if (isLoading) return <CardSkeleton />;
  if (!order) return <div className="p-8 text-center text-gray-500">Order not found.</div>;

  const patient = order.patient;
  const isVerified = Boolean(order.isVerified);
  const totalFee =
    order.items?.reduce((sum: number, item: any) => sum + parseFloat(item.labTest?.price || 0), 0) || 0;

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
              <h2 className="text-xl font-bold text-gray-900 tracking-tight">
                Lab Order {order.orderNumber || orderId.slice(-8)}
              </h2>
              <span className="font-mono text-xs font-bold bg-teal-100 text-teal-800 px-2 py-0.5 rounded border border-teal-200">
                {patient?.mrNumber}
              </span>
              <StatusBadge status={order.status} />
              {isVerified && (
                <Badge variant="paid">
                  <ShieldCheck className="w-3 h-3 mr-1 inline" /> Verified & Locked
                </Badge>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              {patient?.fullName} • {order.items?.length || 0} test(s) • Ordered {formatDateTime(order.createdAt)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {!isVerified ? (
            <Button
              variant="primary"
              size="sm"
              isLoading={isVerifying}
              leftIcon={<ShieldCheck className="w-4 h-4" />}
              onClick={handleVerifyOrder}
            >
              Verify & Complete Order
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Unlock className="w-4 h-4" />}
              onClick={() => setUnlockModalOpen(true)}
            >
              Unlock for Correction
            </Button>
          )}
          <Link href={`/lab/orders/${orderId}/report`}>
            <Button variant="outline" size="sm" leftIcon={<Printer className="w-4 h-4" />}>
              Print A4 Report
            </Button>
          </Link>
        </div>
      </div>

      {isVerified && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center justify-between text-xs text-emerald-900">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-emerald-700" />
            <span>
              <strong>Verified Report:</strong> Verified by <strong>{order.verifiedBy}</strong> on{' '}
              {order.verifiedAt ? formatDateTime(order.verifiedAt) : 'N/A'}. Editing is locked to preserve integrity.
            </span>
          </div>
        </div>
      )}

      {error && <Alert type="error" message={error} dismissible onDismiss={() => setError(null)} />}
      {success && <Alert type="success" message={success} dismissible onDismiss={() => setSuccess(null)} />}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Result Entry Panel */}
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-teal-700" />
                <div>
                  <CardTitle>Diagnostic Test Results</CardTitle>
                  <CardDescription>
                    Numeric values are auto-flagged against reference ranges; edit anytime before verification
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {order.items?.map((item: any) => {
                const form = getItemForm(item.id, item);
                return (
                  <div key={item.id} className="p-4 rounded-xl border border-gray-200 bg-gray-50/50 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-semibold text-gray-900 text-sm">{item.labTest?.name}</div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          Normal Range: {item.labTest?.normalRange || 'N/A'}
                          {item.labTest?.unit && ` (${item.labTest.unit})`} • Specimen:{' '}
                          {item.labTest?.specimenType || order.specimenType || 'Blood'}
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
                          disabled={isVerified}
                          placeholder="e.g. 7800 or 14.2"
                          value={form.result}
                          onChange={(e) => {
                            const val = e.target.value;
                            const autoFlag = suggestFlagFromRange(val, item.labTest?.normalRange);
                            setItemResults((prev) => ({
                              ...prev,
                              [item.id]: {
                                ...form,
                                result: val,
                                resultFlag: autoFlag || form.resultFlag,
                              },
                            }));
                          }}
                        />
                      </div>
                      <div>
                        <Select
                          label="Flag"
                          disabled={isVerified}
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
                        Technologist Notes / Interpretation
                      </label>
                      <textarea
                        rows={2}
                        disabled={isVerified}
                        value={form.notes}
                        onChange={(e) =>
                          setItemResults((prev) => ({
                            ...prev,
                            [item.id]: { ...form, notes: e.target.value },
                          }))
                        }
                        placeholder="Clinical interpretation or additional observations..."
                        className="w-full rounded-lg border border-gray-300 p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-teal-700 disabled:bg-gray-100"
                      />
                    </div>

                    <div className="flex justify-end">
                      <Button
                        size="sm"
                        disabled={isVerified}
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

        {/* Right Sidebar: Sample, Patient & Billing */}
        <div className="space-y-4">
          {/* Sample Management */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Sample Management</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <Select
                label="Sample Status"
                value={sampleStatusOverride || order.sampleStatus || 'PENDING_COLLECTION'}
                onChange={(e) => setSampleStatusOverride(e.target.value)}
              >
                <option value="PENDING_COLLECTION">Pending Collection</option>
                <option value="COLLECTED">Collected</option>
                <option value="RECEIVED">Received in Lab</option>
                <option value="REJECTED">Rejected</option>
                <option value="RECOLLECTION_REQUIRED">Recollection Required</option>
              </Select>
              <Input
                label="Specimen Type"
                value={specimenTypeOverride || order.specimenType || 'Blood / Serum'}
                onChange={(e) => setSpecimenTypeOverride(e.target.value)}
              />
              {(sampleStatusOverride || order.sampleStatus) === 'REJECTED' && (
                <Input
                  label="Rejection Reason"
                  value={rejectionReason || order.rejectionReason || ''}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="e.g. Hemolyzed specimen"
                />
              )}
              {order.sampleCollectedAt && (
                <div className="text-[11px] text-gray-500">Collected: {formatDateTime(order.sampleCollectedAt)}</div>
              )}
              <Button size="sm" variant="outline" className="w-full" isLoading={isSavingSample} onClick={handleSaveSampleStatus}>
                Update Sample Tracking
              </Button>
            </CardContent>
          </Card>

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
              <div className="flex justify-between">
                <span className="text-gray-500">Referring Doctor</span>
                <span className="text-gray-700">{order.doctor?.fullName || 'Walk-in / Self'}</span>
              </div>
            </CardContent>
          </Card>

          {/* Lab Billing */}
          <Card className="border-teal-200">
            <CardHeader className="bg-teal-50/50">
              <div className="flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-teal-700" />
                <CardTitle className="text-sm">Lab Billing</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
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

              <Select
                label="Billing Mode"
                value={billingMode}
                onChange={(e) => setBillingMode(e.target.value as 'DIRECT' | 'ACCOUNT')}
              >
                <option value="DIRECT">Direct Cash Payment (POS)</option>
                <option value="ACCOUNT">Charge to Patient Account</option>
              </Select>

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
            </CardContent>
          </Card>
        </div>
      </div>

      {/* UNLOCK FOR CORRECTION MODAL */}
      <Modal
        isOpen={unlockModalOpen}
        onClose={() => setUnlockModalOpen(false)}
        title="Unlock Verified Results for Correction"
        description="Controlled correction workflow: reason is permanently recorded in system audit logs"
      >
        <form onSubmit={handleUnlockCorrection} className="space-y-4">
          <Input
            label="Correction Reason"
            required
            placeholder="e.g. Repeat assay confirmed updated hemoglobin value"
            value={correctionReason}
            onChange={(e) => setCorrectionReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setUnlockModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isUnlocking}>
              Unlock Report
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
