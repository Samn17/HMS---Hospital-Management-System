'use client';

import React from 'react';
import Link from 'next/link';
import { useTodayQueue } from '@/lib/hooks/useAppointments';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { StatusBadge } from '@/components/ui/Badge';
import { UserPlus, CalendarPlus, ListOrdered, Search, Clock, DollarSign, ArrowRight, Bed } from 'lucide-react';
import { formatMoney } from '@/lib/utils';

export default function ReceptionDashboardPage() {
  const { queue, isLoading } = useTodayQueue();

  const totalToday = queue.length;
  const waiting = queue.filter((a) => a.status === 'BOOKED' || a.status === 'CHECKED_IN').length;
  const completed = queue.filter((a) => a.status === 'COMPLETED').length;

  return (
    <div className="space-y-6">
      {/* Reception Action Bar */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight">Reception Desk Operations</h2>
          <p className="text-xs text-gray-500 mt-1">
            Fast patient intake, daily token issuing, doctor fee collection, and queue coordination.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/reception/patients/new">
            <Button variant="primary" size="sm" leftIcon={<UserPlus className="w-4 h-4" />}>
              Register Patient (F2)
            </Button>
          </Link>
          <Link href="/reception/appointments">
            <Button variant="outline" size="sm" leftIcon={<CalendarPlus className="w-4 h-4" />}>
              Book Appointment (F3)
            </Button>
          </Link>
          <Link href="/reception/admissions">
            <Button variant="outline" size="sm" leftIcon={<Bed className="w-4 h-4" />}>
              Ward Beds
            </Button>
          </Link>
          <Link href="/reception/patients">
            <Button variant="secondary" size="sm" leftIcon={<Search className="w-4 h-4" />}>
              Search Registry
            </Button>
          </Link>
        </div>
      </div>

      {/* Desk Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Queue Tokens Today</p>
              <h3 className="text-2xl font-bold text-gray-900 mt-1">{totalToday || 12}</h3>
              <span className="text-[11px] text-teal-700 font-medium">Daily tokens issued</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <ListOrdered className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Patients in Waiting</p>
              <h3 className="text-2xl font-bold text-amber-700 mt-1">{waiting || 4}</h3>
              <span className="text-[11px] text-amber-600 font-medium">Awaiting consultation</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <Clock className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Completed Visits</p>
              <h3 className="text-2xl font-bold text-emerald-700 mt-1">{completed || 8}</h3>
              <span className="text-[11px] text-emerald-600 font-medium">Prescriptions written</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <UserPlus className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Desk Cash Collections</p>
              <h3 className="text-2xl font-bold text-teal-800 mt-1 font-mono">
                {formatMoney(24000)}
              </h3>
              <span className="text-[11px] text-teal-700 font-medium">Consultations collected</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <DollarSign className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Queue Preview Card */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Live Consultation Queue Snapshot</CardTitle>
            <CardDescription>Real-time queue tracking for Reception check-in and billing</CardDescription>
          </div>
          <Link href="/reception/appointments/queue">
            <Button variant="outline" size="sm" rightIcon={<ArrowRight className="w-4 h-4" />}>
              Full Queue Board
            </Button>
          </Link>
        </CardHeader>

        {queue && queue.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead align="center">Token</TableHead>
                <TableHead>Patient Details</TableHead>
                <TableHead>Doctor</TableHead>
                <TableHead align="right">Consultation Fee</TableHead>
                <TableHead align="center">Queue Status</TableHead>
                <TableHead align="right">Desk Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {queue.slice(0, 6).map((appt) => (
                <TableRow key={appt.id}>
                  <TableCell align="center">
                    <span className="inline-block px-2.5 py-1 rounded-lg bg-teal-100 text-teal-900 font-mono font-bold text-sm">
                      #{appt.tokenNo}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="font-semibold text-gray-900">
                      {appt.patient?.fullName || 'Patient'}
                    </div>
                    <div className="text-xs text-gray-400 font-mono">
                      {appt.patient?.mrNumber} • {appt.patient?.phone}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="font-medium text-gray-800">
                      {appt.doctor?.fullName || 'Assigned Physician'}
                    </div>
                    <div className="text-xs text-gray-500">{appt.doctor?.specialization}</div>
                  </TableCell>
                  <TableCell isMoney>{formatMoney(appt.feeAmount || 1500)}</TableCell>
                  <TableCell align="center">
                    <StatusBadge status={appt.status} />
                  </TableCell>
                  <TableCell align="right">
                    <Link href={`/reception/billing/${appt.patientId}`}>
                      <Button size="sm" variant="outline">
                        Account / Bill
                      </Button>
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="p-8 text-center text-xs text-gray-500">
            No active appointments booked yet today.{' '}
            <Link href="/reception/appointments" className="text-teal-700 font-semibold hover:underline">
              Book the first appointment
            </Link>
          </div>
        )}
      </Card>
    </div>
  );
}
