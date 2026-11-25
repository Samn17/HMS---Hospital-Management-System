'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import { api } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatMoney, formatDateTime } from '@/lib/utils';
import { FlaskConical, CheckCircle2, Clock, Printer, Edit3, ArrowRight } from 'lucide-react';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

export default function LabDashboardPage() {
  const { data: labOrders, isLoading, mutate } = useSWR('/lab-orders', fetcher, {
    fallbackData: [
      {
        id: 'lab-1',
        testName: 'Complete Blood Count (CBC)',
        patientName: 'Muhammad Usman',
        mrNumber: 'MR-000184',
        doctorName: 'Dr. Sarah Khan',
        status: 'PENDING',
        fee: 1200,
        paidDirectly: false,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'lab-2',
        testName: 'Lipid Profile Panel',
        patientName: 'Muhammad Usman',
        mrNumber: 'MR-000184',
        doctorName: 'Dr. Sarah Khan',
        status: 'IN_PROGRESS',
        fee: 2500,
        paidDirectly: true,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'lab-3',
        testName: 'Blood Glucose (Fasting)',
        patientName: 'Amina Bibi',
        mrNumber: 'MR-000122',
        doctorName: 'Dr. Tariq Mahmood',
        status: 'COMPLETED',
        fee: 500,
        paidDirectly: true,
        resultNotes: 'Fasting Blood Glucose: 92 mg/dL (Normal Range: 70 - 100 mg/dL)',
        createdAt: new Date().toISOString(),
      },
    ],
  });

  const [activeModalOrder, setActiveModalOrder] = useState<any | null>(null);
  const [resultValues, setResultValues] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleOpenResultModal = (order: any) => {
    setActiveModalOrder(order);
    setResultValues(order.resultNotes || '');
  };

  const handleSaveResult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeModalOrder) return;
    setIsSaving(true);

    try {
      await api.patch(`/lab-orders/${activeModalOrder.id}`, {
        status: 'COMPLETED',
        resultNotes: resultValues,
      });
      await mutate();
      setActiveModalOrder(null);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to save diagnostic report.');
    } finally {
      setIsSaving(false);
    }
  };

  const pendingCount = labOrders?.filter((o: any) => o.status === 'PENDING').length || 0;
  const inProgressCount = labOrders?.filter((o: any) => o.status === 'IN_PROGRESS').length || 0;
  const completedCount = labOrders?.filter((o: any) => o.status === 'COMPLETED').length || 0;

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-gray-900 tracking-tight">Diagnostic Pathology & Laboratory</h2>
            <span className="bg-teal-100 text-teal-800 text-xs px-2.5 py-0.5 rounded-full font-bold">
              Lab Station
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Manage physician diagnostic requisitions, enter test parameters, and print verified medical reports.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Printer className="w-4 h-4" />}
            onClick={() => window.print()}
          >
            Print Queue Summary
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Pending Orders</p>
              <h3 className="text-2xl font-bold text-amber-700 mt-1">{pendingCount}</h3>
              <span className="text-[11px] text-amber-600 font-medium">Specimen awaiting collection</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <Clock className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">In Progress</p>
              <h3 className="text-2xl font-bold text-teal-700 mt-1">{inProgressCount}</h3>
              <span className="text-[11px] text-teal-700 font-medium">Under analysis / analyzer</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <FlaskConical className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Verified Reports</p>
              <h3 className="text-2xl font-bold text-emerald-700 mt-1">{completedCount}</h3>
              <span className="text-[11px] text-emerald-600 font-medium">Ready for physician review</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Orders Table */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Laboratory Diagnostic Orders</CardTitle>
            <CardDescription>Real-time queue synchronized with outpatient clinics and inpatient wards</CardDescription>
          </div>
        </CardHeader>

        {isLoading ? (
          <TableSkeleton rows={4} cols={6} />
        ) : labOrders && labOrders.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Test Investigation</TableHead>
                <TableHead>Patient & MR#</TableHead>
                <TableHead>Ordering Physician</TableHead>
                <TableHead align="right">Tariff Fee</TableHead>
                <TableHead align="center">Payment Type</TableHead>
                <TableHead align="center">Status</TableHead>
                <TableHead align="right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {labOrders.map((order: any) => (
                <TableRow key={order.id}>
                  <TableCell>
                    <div className="font-bold text-gray-900">{order.testName}</div>
                    <div className="text-[11px] text-gray-400 font-mono">
                      {formatDateTime(order.createdAt)}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="font-semibold text-gray-900">{order.patientName}</div>
                    <span className="font-mono text-xs text-teal-800 bg-teal-50 px-1.5 py-0.5 rounded">
                      {order.mrNumber}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs text-gray-700 font-medium">
                    {order.doctorName || 'Attending Physician'}
                  </TableCell>
                  <TableCell isMoney>{formatMoney(order.fee)}</TableCell>
                  <TableCell align="center">
                    <Badge variant={order.paidDirectly ? 'paid' : 'pending'}>
                      {order.paidDirectly ? 'POS Direct' : 'Patient Account'}
                    </Badge>
                  </TableCell>
                  <TableCell align="center">
                    <StatusBadge status={order.status} />
                  </TableCell>
                  <TableCell align="right">
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        size="sm"
                        variant={order.status === 'COMPLETED' ? 'outline' : 'primary'}
                        leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                        onClick={() => handleOpenResultModal(order)}
                      >
                        {order.status === 'COMPLETED' ? 'View / Edit Result' : 'Enter Results'}
                      </Button>
                      {order.status === 'COMPLETED' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          leftIcon={<Printer className="w-3.5 h-3.5" />}
                          onClick={() => window.print()}
                        >
                          Print Report
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <EmptyState
            title="No Lab Orders Pending"
            description="All diagnostic requisitions have been completed and verified."
          />
        )}
      </Card>

      {/* Result Entry Modal */}
      <Modal
        isOpen={Boolean(activeModalOrder)}
        onClose={() => setActiveModalOrder(null)}
        title={`Diagnostic Result Entry: ${activeModalOrder?.testName}`}
        description={`Record qualitative observations and quantitative values for ${activeModalOrder?.patientName} (${activeModalOrder?.mrNumber})`}
      >
        <form onSubmit={handleSaveResult} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1.5">
              Pathology Report Findings & Reference Ranges
            </label>
            <textarea
              rows={5}
              required
              value={resultValues}
              onChange={(e) => setResultValues(e.target.value)}
              placeholder="e.g. Total Leukocyte Count (TLC): 7,800 /uL (Normal: 4,000 - 11,000)&#10;Hemoglobin: 14.2 g/dL (Normal: 13.0 - 17.0)&#10;Platelets: 240,000 /uL (Normal: 150,000 - 450,000)"
              className="w-full rounded-lg border border-gray-300 p-3 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-teal-700 focus:border-teal-700 leading-relaxed"
            />
          </div>

          <div className="pt-4 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setActiveModalOrder(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isSaving}
              leftIcon={<CheckCircle2 className="w-4 h-4" />}
            >
              Verify & Complete Report
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
