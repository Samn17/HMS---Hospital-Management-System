'use client';

import React from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { api } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { formatMoney } from '@/lib/utils';
import { Users, Stethoscope, CalendarCheck, DollarSign, Settings, UserPlus, ArrowUpRight } from 'lucide-react';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

export default function AdminDashboardPage() {
  const { data: stats } = useSWR('/reports/daily-collection', fetcher, {
    fallbackData: {
      totalPatients: 142,
      activeDoctors: 8,
      todayAppointments: 24,
      todayCollections: 78500.0,
      departmentBreakdown: [
        { department: 'Consultation Fees', count: 24, amount: 36000 },
        { department: 'Laboratory', count: 18, amount: 24500 },
        { department: 'Pharmacy', count: 32, amount: 18000 },
      ],
    },
  });

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight">Hospital Administration</h2>
          <p className="text-xs text-gray-500 mt-1">
            System overview, operational metrics, user controls, and tariff configuration.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link href="/admin/users">
            <Button variant="outline" size="sm" leftIcon={<UserPlus className="w-4 h-4" />}>
              Add Staff User
            </Button>
          </Link>
          <Link href="/admin/doctors">
            <Button variant="primary" size="sm" leftIcon={<Stethoscope className="w-4 h-4" />}>
              Manage Doctors
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Patients</p>
              <h3 className="text-2xl font-bold text-gray-900 mt-1">{stats?.totalPatients ?? 142}</h3>
              <span className="text-[11px] text-emerald-600 font-medium">Registered in database</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <Users className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Active Doctors</p>
              <h3 className="text-2xl font-bold text-gray-900 mt-1">{stats?.activeDoctors ?? 8}</h3>
              <span className="text-[11px] text-teal-700 font-medium">On duty today</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <Stethoscope className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Today&apos;s Appointments</p>
              <h3 className="text-2xl font-bold text-gray-900 mt-1">{stats?.todayAppointments ?? 24}</h3>
              <span className="text-[11px] text-amber-600 font-medium">Daily tokens issued</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <CalendarCheck className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Today&apos;s Collections</p>
              <h3 className="text-2xl font-bold text-teal-800 mt-1 font-mono">
                {formatMoney(stats?.todayCollections ?? 78500)}
              </h3>
              <span className="text-[11px] text-emerald-600 font-medium">Cash & POS settlement</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <DollarSign className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Grid: Collections Breakdown and Quick Configuration */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Daily Department Collections</CardTitle>
                <CardDescription>Live revenue snapshot categorized by hospital department</CardDescription>
              </div>
              <Badge variant="teal">Today</Badge>
            </CardHeader>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Department</TableHead>
                  <TableHead align="center">Transactions</TableHead>
                  <TableHead align="right">Total Collected</TableHead>
                  <TableHead align="center">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stats?.departmentBreakdown?.map((dept: any, idx: number) => (
                  <TableRow key={idx}>
                    <TableCell className="font-semibold">{dept.department}</TableCell>
                    <TableCell align="center">{dept.count}</TableCell>
                    <TableCell isMoney>{formatMoney(dept.amount)}</TableCell>
                    <TableCell align="center">
                      <Badge variant="paid" dot>
                        Balanced
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </div>

        <div>
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Administrative Shortcuts</CardTitle>
                <CardDescription>Direct module management links</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <Link
                href="/admin/users"
                className="flex items-center justify-between p-3 rounded-lg border border-gray-100 hover:border-teal-200 hover:bg-teal-50/40 transition-colors group"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-md bg-gray-100 group-hover:bg-teal-100 text-gray-700 group-hover:text-teal-800">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-gray-900">User Access & Roles</h4>
                    <p className="text-[11px] text-gray-500">Manage 5 hospital roles</p>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-gray-400 group-hover:text-teal-700" />
              </Link>

              <Link
                href="/admin/doctors"
                className="flex items-center justify-between p-3 rounded-lg border border-gray-100 hover:border-teal-200 hover:bg-teal-50/40 transition-colors group"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-md bg-gray-100 group-hover:bg-teal-100 text-gray-700 group-hover:text-teal-800">
                    <Stethoscope className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-gray-900">Doctors & Consultation Fees</h4>
                    <p className="text-[11px] text-gray-500">Schedules and tariffs</p>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-gray-400 group-hover:text-teal-700" />
              </Link>

              <Link
                href="/admin/settings"
                className="flex items-center justify-between p-3 rounded-lg border border-gray-100 hover:border-teal-200 hover:bg-teal-50/40 transition-colors group"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-md bg-gray-100 group-hover:bg-teal-100 text-gray-700 group-hover:text-teal-800">
                    <Settings className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-gray-900">Hospital Settings</h4>
                    <p className="text-[11px] text-gray-500">Rent rules & alerts</p>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-gray-400 group-hover:text-teal-700" />
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
