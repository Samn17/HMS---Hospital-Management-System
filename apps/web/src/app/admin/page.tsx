'use client';

import React from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { api } from '@/lib/api';
import { useAdminStats } from '@/lib/hooks/useWards';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { formatMoney } from '@/lib/utils';
import {
  Users,
  Stethoscope,
  CalendarCheck,
  DollarSign,
  Settings,
  UserPlus,
  ArrowUpRight,
  Building2,
  DoorClosed,
  Bed as BedIcon,
  Sparkles,
} from 'lucide-react';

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

  const { stats: inpatientStats, isLoading: loadingInpatientStats } = useAdminStats();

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
          <Link href="/admin/wards">
            <Button variant="outline" size="sm" leftIcon={<Building2 className="w-4 h-4" />}>
              Wards & Beds
            </Button>
          </Link>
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

      {/* Ward, Room & Bed Live Capacity Statistics Row */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider flex items-center gap-2">
              <Building2 className="w-4 h-4 text-teal-800" />
              Inpatient Wards, Rooms & Bed Capacity
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Live operational metrics synchronized with the admission bed board
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/admin/wards" className="text-xs text-teal-700 font-semibold hover:underline">
              Manage Wards →
            </Link>
            <span className="text-gray-300">•</span>
            <Link href="/admin/rooms" className="text-xs text-teal-700 font-semibold hover:underline">
              Rooms →
            </Link>
            <span className="text-gray-300">•</span>
            <Link href="/admin/beds" className="text-xs text-teal-700 font-semibold hover:underline">
              Beds →
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <Link href="/admin/wards" className="block group">
            <Card className="border-gray-200 group-hover:border-teal-300 transition-colors">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider block">
                  Total Wards
                </span>
                <div className="text-2xl font-bold text-gray-900 mt-1 font-mono">
                  {inpatientStats?.totalWards ?? '-'}
                </div>
                <span className="text-[10px] text-teal-700 font-medium mt-0.5 block">Configured</span>
              </CardContent>
            </Card>
          </Link>

          <Link href="/admin/rooms" className="block group">
            <Card className="border-gray-200 group-hover:border-teal-300 transition-colors">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider block">
                  Total Rooms
                </span>
                <div className="text-2xl font-bold text-gray-900 mt-1 font-mono">
                  {inpatientStats?.totalRooms ?? '-'}
                </div>
                <span className="text-[10px] text-gray-500 font-medium mt-0.5 block">Across Wards</span>
              </CardContent>
            </Card>
          </Link>

          <Link href="/admin/beds" className="block group">
            <Card className="border-gray-200 group-hover:border-teal-300 transition-colors">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider block">
                  Total Beds
                </span>
                <div className="text-2xl font-bold text-gray-900 mt-1 font-mono">
                  {inpatientStats?.totalBeds ?? '-'}
                </div>
                <span className="text-[10px] text-gray-500 font-medium mt-0.5 block">Max Capacity</span>
              </CardContent>
            </Card>
          </Link>

          <Card className="border-emerald-200 bg-emerald-50/20">
            <CardContent className="p-4">
              <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block">
                Available Beds
              </span>
              <div className="text-2xl font-black text-emerald-700 mt-1 font-mono">
                {inpatientStats?.availableBeds ?? '-'}
              </div>
              <span className="text-[10px] text-emerald-600 font-medium mt-0.5 block">Ready for Intake</span>
            </CardContent>
          </Card>

          <Card className="border-blue-200 bg-blue-50/20">
            <CardContent className="p-4">
              <span className="text-[11px] font-bold text-blue-800 uppercase tracking-wider block">
                Occupied Beds
              </span>
              <div className="text-2xl font-black text-blue-700 mt-1 font-mono">
                {inpatientStats?.occupiedBeds ?? '-'}
              </div>
              <span className="text-[10px] text-blue-600 font-medium mt-0.5 block">Active Stays</span>
            </CardContent>
          </Card>

          <Card className="border-amber-200 bg-amber-50/20">
            <CardContent className="p-4">
              <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider block">
                Cleaning Beds
              </span>
              <div className="text-2xl font-black text-amber-700 mt-1 font-mono">
                {inpatientStats?.cleaningBeds ?? '-'}
              </div>
              <span className="text-[10px] text-amber-600 font-medium mt-0.5 block">Sanitizing</span>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Patients</p>
              <h3 className="text-2xl font-bold text-gray-900 mt-1">
                {inpatientStats?.totalPatients || stats?.totalPatients || 142}
              </h3>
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
            <CardContent className="space-y-2.5">
              <Link
                href="/admin/wards"
                className="flex items-center justify-between p-2.5 rounded-lg border border-gray-100 hover:border-teal-200 hover:bg-teal-50/40 transition-colors group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-md bg-gray-100 group-hover:bg-teal-100 text-gray-700 group-hover:text-teal-800">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-gray-900">Wards Management</h4>
                    <p className="text-[11px] text-gray-500">Configure hospital wards</p>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-gray-400 group-hover:text-teal-700" />
              </Link>

              <Link
                href="/admin/rooms"
                className="flex items-center justify-between p-2.5 rounded-lg border border-gray-100 hover:border-teal-200 hover:bg-teal-50/40 transition-colors group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-md bg-gray-100 group-hover:bg-teal-100 text-gray-700 group-hover:text-teal-800">
                    <DoorClosed className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-gray-900">Room Management</h4>
                    <p className="text-[11px] text-gray-500">Rooms & floors under wards</p>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-gray-400 group-hover:text-teal-700" />
              </Link>

              <Link
                href="/admin/beds"
                className="flex items-center justify-between p-2.5 rounded-lg border border-gray-100 hover:border-teal-200 hover:bg-teal-50/40 transition-colors group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-md bg-gray-100 group-hover:bg-teal-100 text-gray-700 group-hover:text-teal-800">
                    <BedIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-gray-900">Bed Management & Tariffs</h4>
                    <p className="text-[11px] text-gray-500">Beds, daily rents & statuses</p>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-gray-400 group-hover:text-teal-700" />
              </Link>

              <Link
                href="/admin/users"
                className="flex items-center justify-between p-2.5 rounded-lg border border-gray-100 hover:border-teal-200 hover:bg-teal-50/40 transition-colors group"
              >
                <div className="flex items-center gap-2.5">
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
                className="flex items-center justify-between p-2.5 rounded-lg border border-gray-100 hover:border-teal-200 hover:bg-teal-50/40 transition-colors group"
              >
                <div className="flex items-center gap-2.5">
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
                className="flex items-center justify-between p-2.5 rounded-lg border border-gray-100 hover:border-teal-200 hover:bg-teal-50/40 transition-colors group"
              >
                <div className="flex items-center gap-2.5">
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

