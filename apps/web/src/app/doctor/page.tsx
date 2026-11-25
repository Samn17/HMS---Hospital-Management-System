'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useDoctorTodayAppointments } from '@/lib/hooks/useAppointments';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { StatusBadge } from '@/components/ui/Badge';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { Stethoscope, Clock, CheckCircle2, AlertCircle, ArrowRight, UserCheck } from 'lucide-react';
import { formatTime, formatPhone } from '@/lib/utils';

export default function DoctorTodayAppointmentsPage() {
  const { appointments, isLoading } = useDoctorTodayAppointments();
  const [filter, setFilter] = useState<'ALL' | 'WAITING' | 'COMPLETED'>('ALL');

  const waitingCount = appointments.filter(
    (a) => a.status === 'CHECKED_IN' || a.status === 'BOOKED' || a.status === 'IN_CONSULTATION'
  ).length;

  const completedCount = appointments.filter((a) => a.status === 'COMPLETED').length;

  const filtered = appointments.filter((a) => {
    if (filter === 'WAITING') {
      return a.status === 'CHECKED_IN' || a.status === 'BOOKED' || a.status === 'IN_CONSULTATION';
    }
    if (filter === 'COMPLETED') {
      return a.status === 'COMPLETED';
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-gray-900 tracking-tight">Doctor Clinical Station</h2>
            <span className="bg-teal-100 text-teal-800 text-xs px-2.5 py-0.5 rounded-full font-bold">
              Today&apos;s Appointments
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Access consultations, record patient vitals, prescribe medications, and order laboratory diagnostics.
          </p>
        </div>

        {/* Quick Filter Buttons */}
        <div className="flex items-center gap-2 bg-gray-100 p-1 rounded-xl">
          <button
            onClick={() => setFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              filter === 'ALL' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            All ({appointments.length})
          </button>
          <button
            onClick={() => setFilter('WAITING')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              filter === 'WAITING' ? 'bg-white text-teal-700 shadow-xs' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Waiting ({waitingCount})
          </button>
          <button
            onClick={() => setFilter('COMPLETED')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              filter === 'COMPLETED' ? 'bg-white text-emerald-700 shadow-xs' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Completed ({completedCount})
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Patients in Queue</p>
              <h3 className="text-2xl font-bold text-gray-900 mt-1">{appointments.length}</h3>
              <span className="text-[11px] text-teal-700 font-medium">Assigned to your clinic</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <Stethoscope className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Ready / Waiting</p>
              <h3 className="text-2xl font-bold text-amber-700 mt-1">{waitingCount}</h3>
              <span className="text-[11px] text-amber-600 font-medium">Checked in at reception</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <Clock className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Completed Consultations</p>
              <h3 className="text-2xl font-bold text-emerald-700 mt-1">{completedCount}</h3>
              <span className="text-[11px] text-emerald-600 font-medium">Prescriptions written</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Appointment Queue Table */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Daily Patient Queue</CardTitle>
            <CardDescription>Click Start Consultation to open the patient&apos;s medical chart and prescription editor</CardDescription>
          </div>
        </CardHeader>

        {isLoading ? (
          <TableSkeleton rows={4} cols={5} />
        ) : filtered.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead align="center">Token</TableHead>
                <TableHead>Patient Details</TableHead>
                <TableHead>Reason / Symptoms</TableHead>
                <TableHead>Allergies / Alerts</TableHead>
                <TableHead align="center">Status</TableHead>
                <TableHead align="right">Consultation Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((appt) => (
                <TableRow key={appt.id}>
                  <TableCell align="center">
                    <span className="inline-flex items-center justify-center w-10 h-9 rounded-xl bg-teal-700 text-white font-mono font-bold text-sm shadow-xs">
                      #{appt.tokenNo}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="font-bold text-gray-900">{appt.patient?.fullName || 'Patient'}</div>
                    <div className="text-xs text-gray-400 font-mono">
                      {appt.patient?.mrNumber} • {formatPhone(appt.patient?.phone)}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-gray-700">
                      {appt.notes || 'Routine follow-up consultation'}
                    </span>
                  </TableCell>
                  <TableCell>
                    {appt.patient?.allergies ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                        <AlertCircle className="w-3 h-3" /> {appt.patient.allergies}
                      </span>
                    ) : (
                      <span className="text-xs text-gray-400">None documented</span>
                    )}
                  </TableCell>
                  <TableCell align="center">
                    <StatusBadge status={appt.status} />
                  </TableCell>
                  <TableCell align="right">
                    <Link href={`/doctor/appointments/${appt.id}`}>
                      <Button
                        size="sm"
                        variant={appt.status === 'COMPLETED' ? 'outline' : 'primary'}
                        rightIcon={<ArrowRight className="w-4 h-4" />}
                      >
                        {appt.status === 'COMPLETED' ? 'Review Consultation' : 'Start Consultation'}
                      </Button>
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <EmptyState
            title="Queue is Clear"
            description="No patients are currently queued for your clinic under the selected filter."
          />
        )}
      </Card>
    </div>
  );
}
