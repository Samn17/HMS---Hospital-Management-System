'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useTodayQueue, updateAppointmentStatus, cancelAppointment } from '@/lib/hooks/useAppointments';
import { useDoctors } from '@/lib/hooks/useDoctors';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { StatusBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatMoney } from '@/lib/utils';
import { Appointment } from '@/types';
import {
  ListOrdered,
  CalendarPlus,
  CheckCircle,
  XCircle,
  FileText,
  Clock,
  Filter,
} from 'lucide-react';

export default function ReceptionQueuePage() {
  const todayStr = new Date().toISOString().split('T')[0];
  const { queue, isLoading, mutate } = useTodayQueue(todayStr);
  const { doctors } = useDoctors();

  const [doctorFilter, setDoctorFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Cancel appointment modal
  const [cancellingAppt, setCancellingAppt] = useState<Appointment | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [isSubmittingCancel, setIsSubmittingCancel] = useState(false);

  const filteredQueue = queue.filter((item) => {
    if (doctorFilter && item.doctorId !== doctorFilter) return false;
    if (statusFilter && item.status !== statusFilter) return false;
    return true;
  });

  const handleStatusChange = async (id: string, status: any) => {
    try {
      await updateAppointmentStatus(id, status);
      mutate();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update appointment status.');
    }
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancellingAppt || !cancelReason.trim()) return;

    setIsSubmittingCancel(true);
    try {
      await cancelAppointment(cancellingAppt.id, cancelReason.trim());
      await mutate();
      setCancellingAppt(null);
      setCancelReason('');
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to cancel appointment.');
    } finally {
      setIsSubmittingCancel(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-gray-900 tracking-tight">Today&apos;s Consultation Queue</h2>
            <span className="bg-teal-100 text-teal-800 text-xs px-2.5 py-0.5 rounded-full font-bold">
              {todayStr}
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Live token coordination board for Reception desk. Auto-refreshes every 15 seconds.
          </p>
        </div>

        <Link href="/reception/appointments">
          <Button variant="primary" size="sm" leftIcon={<CalendarPlus className="w-4 h-4" />}>
            Issue New Token
          </Button>
        </Link>
      </div>

      {/* Filters Bar */}
      <Card>
        <CardContent className="p-4 flex flex-col sm:flex-row items-center gap-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 shrink-0">
            <Filter className="w-4 h-4" /> Filter Queue:
          </div>
          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
            <Select
              placeholder="All Doctors / Clinics"
              value={doctorFilter}
              onChange={(e) => setDoctorFilter(e.target.value)}
            >
              <option value="">All Doctors</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.fullName} ({d.specialization})
                </option>
              ))}
            </Select>

            <Select
              placeholder="All Queue Statuses"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="BOOKED">Booked (Waiting for Check-in)</option>
              <option value="CHECKED_IN">Checked In (Ready for Doctor)</option>
              <option value="IN_CONSULTATION">In Consultation</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Queue Table */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Queue Lineup</CardTitle>
            <CardDescription>
              Sorted by daily token sequence number reset every morning per doctor
            </CardDescription>
          </div>
          <span className="text-xs font-semibold text-gray-500">
            {filteredQueue.length} Patients in Queue
          </span>
        </CardHeader>

        {isLoading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : filteredQueue.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead align="center">Token</TableHead>
                <TableHead>Patient Details</TableHead>
                <TableHead>Doctor & Clinic</TableHead>
                <TableHead align="right">Consultation Fee</TableHead>
                <TableHead align="center">Queue Status</TableHead>
                <TableHead align="right">Desk Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredQueue.map((appt) => (
                <TableRow key={appt.id}>
                  <TableCell align="center">
                    <span className="inline-flex items-center justify-center w-11 h-9 rounded-xl bg-teal-700 text-white font-mono font-extrabold text-base shadow-sm">
                      #{appt.tokenNo}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="font-bold text-gray-900">{appt.patient?.fullName || 'Patient'}</div>
                    <div className="text-xs text-gray-400 font-mono">
                      {appt.patient?.mrNumber} • {appt.patient?.phone}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="font-semibold text-gray-800">
                      {appt.doctor?.fullName || 'Doctor'}
                    </div>
                    <div className="text-xs text-gray-500">{appt.doctor?.specialization}</div>
                  </TableCell>
                  <TableCell isMoney className="font-bold">
                    {formatMoney(appt.feeAmount || appt.doctor?.consultationFee || 1500)}
                  </TableCell>
                  <TableCell align="center">
                    <StatusBadge status={appt.status} />
                  </TableCell>
                  <TableCell align="right">
                    <div className="flex items-center justify-end gap-1.5">
                      {appt.status === 'BOOKED' && (
                        <Button
                          size="sm"
                          variant="outline"
                          leftIcon={<CheckCircle className="w-3.5 h-3.5 text-teal-700" />}
                          onClick={() => handleStatusChange(appt.id, 'CHECKED_IN')}
                        >
                          Check In
                        </Button>
                      )}

                      <Link href={`/reception/billing/${appt.patientId}`}>
                        <Button size="sm" variant="secondary" title="Patient Account / Billing">
                          <FileText className="w-3.5 h-3.5 text-gray-700" />
                        </Button>
                      </Link>

                      {appt.status !== 'CANCELLED' && appt.status !== 'COMPLETED' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Cancel Appointment"
                          onClick={() => setCancellingAppt(appt)}
                        >
                          <XCircle className="w-3.5 h-3.5 text-red-500" />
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
            title="No Appointments in Queue"
            description="There are currently no matching appointments found for the selected filter."
            actionLabel="Issue New Daily Token"
            onAction={() => (window.location.href = `${process.env.NEXT_PUBLIC_BASE_PATH || ''}/reception/appointments`)}
          />
        )}
      </Card>

      {/* Cancellation Reason Modal */}
      <Modal
        isOpen={Boolean(cancellingAppt)}
        onClose={() => setCancellingAppt(null)}
        title="Cancel Appointment"
        description="A cancellation reason is strictly required by hospital audit protocol (PRD APT-07)."
      >
        <form onSubmit={handleConfirmCancel} className="space-y-4">
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
            Cancelling Token #{cancellingAppt?.tokenNo} for{' '}
            <strong>{cancellingAppt?.patient?.fullName}</strong>.
          </div>

          <Input
            label="Cancellation Reason"
            placeholder="e.g. Patient requested reschedule, doctor unavailable, emergency"
            required
            autoFocus
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
          />

          <div className="pt-4 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCancellingAppt(null)}
            >
              Keep Appointment
            </Button>
            <Button
              type="submit"
              variant="danger"
              isLoading={isSubmittingCancel}
            >
              Confirm Cancellation
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
