'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePatientSearch } from '@/lib/hooks/usePatients';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { EmptyState } from '@/components/ui/EmptyState';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { Search, UserPlus, CalendarPlus, FileText, UserCheck } from 'lucide-react';
import { formatCNIC, formatPhone } from '@/lib/utils';

export default function PatientsSearchPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const { patients, isLoading } = usePatientSearch(searchTerm);

  return (
    <div className="space-y-6">
      {/* Search Header */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight">Patient Directory & Registry</h2>
          <p className="text-xs text-gray-500 mt-1">
            Search existing records across MR number, CNIC, contact phone, or patient name.
          </p>
        </div>
        <Link href="/reception/patients/new">
          <Button variant="primary" size="sm" leftIcon={<UserPlus className="w-4 h-4" />}>
            Register New Patient
          </Button>
        </Link>
      </div>

      {/* Search Input Bar */}
      <Card>
        <CardContent className="p-4">
          <div className="relative">
            <Input
              placeholder="Search by MR Number (e.g. MR-000184), 13-digit CNIC, Phone, or Name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
              autoFocus
            />
          </div>
          <div className="flex items-center justify-between mt-2 px-1 text-[11px] text-gray-400">
            <span>Type at least 2 characters to trigger live database lookup</span>
            {searchTerm.length >= 2 && (
              <span className="font-semibold text-teal-700">
                Found {patients.length} matching patients
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Results Table */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Matching Records</CardTitle>
            <CardDescription>Click patient profile or perform instant reception desk actions</CardDescription>
          </div>
        </CardHeader>

        {isLoading ? (
          <TableSkeleton rows={4} cols={5} />
        ) : patients.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>MR Number</TableHead>
                <TableHead>Patient Name</TableHead>
                <TableHead>Contact Phone</TableHead>
                <TableHead>CNIC Number</TableHead>
                <TableHead>Gender / Blood</TableHead>
                <TableHead align="right">Desk Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {patients.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <span className="font-mono text-xs font-bold bg-teal-100 text-teal-800 px-2 py-0.5 rounded border border-teal-200">
                      {p.mrNumber}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="font-semibold text-gray-900">{p.fullName}</div>
                    {p.allergies && (
                      <span className="text-[10px] text-rose-600 bg-rose-50 px-1 rounded">
                        Allergy: {p.allergies}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>{formatPhone(p.phone)}</TableCell>
                  <TableCell className="font-mono text-xs">{formatCNIC(p.cnic) || '—'}</TableCell>
                  <TableCell>
                    <span className="text-xs text-gray-600">
                      {p.gender || '—'} {p.bloodGroup ? `• ${p.bloodGroup}` : ''}
                    </span>
                  </TableCell>
                  <TableCell align="right">
                    <div className="flex items-center justify-end gap-1.5">
                      <Link href={`/reception/patients/${p.id}`}>
                        <Button size="sm" variant="ghost" title="View Profile">
                          <UserCheck className="w-3.5 h-3.5" />
                        </Button>
                      </Link>
                      <Link href={`/reception/appointments?patientId=${p.id}`}>
                        <Button size="sm" variant="outline" title="Book Appointment">
                          <CalendarPlus className="w-3.5 h-3.5 text-teal-700" />
                        </Button>
                      </Link>
                      <Link href={`/reception/billing/${p.id}`}>
                        <Button size="sm" variant="secondary" title="Patient Account & Billing">
                          <FileText className="w-3.5 h-3.5 text-gray-700" />
                        </Button>
                      </Link>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <EmptyState
            title={searchTerm ? 'No Patients Found' : 'Search Patient Registry'}
            description={
              searchTerm
                ? `No patient records matched "${searchTerm}". You can register a new patient now.`
                : 'Enter a patient MR number, national identity (CNIC), or phone number above to pull up records.'
            }
            actionLabel="Register New Patient"
            onAction={() => (window.location.href = `${process.env.NEXT_PUBLIC_BASE_PATH || ''}/reception/patients/new`)}
          />
        )}
      </Card>
    </div>
  );
}
