'use client';

import React from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { usePatient, usePatientTimeline } from '@/lib/hooks/usePatients';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Skeleton, CardSkeleton } from '@/components/ui/Skeleton';
import { formatCNIC, formatPhone, formatDate, formatMoney } from '@/lib/utils';
import {
  User,
  Phone,
  CreditCard,
  Calendar,
  HeartPulse,
  MapPin,
  CalendarPlus,
  FileText,
  Clock,
  ArrowLeft,
  Stethoscope,
  FlaskConical,
  Bed,
} from 'lucide-react';

export default function PatientProfilePage() {
  const params = useParams();
  const router = useRouter();
  const patientId = params.id as string;

  const { patient, isLoading: loadingPatient } = usePatient(patientId);
  const { timeline, isLoading: loadingTimeline } = usePatientTimeline(patientId);

  if (loadingPatient) {
    return <CardSkeleton />;
  }

  if (!patient) {
    return (
      <Card className="text-center p-12">
        <h3 className="text-lg font-bold text-gray-900">Patient Not Found</h3>
        <p className="text-xs text-gray-500 mt-1">The requested patient record could not be loaded.</p>
        <div className="mt-4">
          <Link href="/reception/patients">
            <Button variant="outline" size="sm">
              Return to Patient Search
            </Button>
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back and Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/reception/patients"
            className="p-2 rounded-lg bg-white border border-gray-200 text-gray-600 hover:text-gray-900 hover:bg-gray-50 transition-colors shadow-xs"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-gray-900 tracking-tight">{patient.fullName}</h2>
              <span className="font-mono text-xs font-bold bg-teal-100 text-teal-800 px-2 py-0.5 rounded border border-teal-200">
                {patient.mrNumber}
              </span>
            </div>
            <p className="text-xs text-gray-500">
              Registered on {formatDate(patient.createdAt)} • Unified Medical Profile
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Link href={`/reception/appointments?patientId=${patient.id}`}>
            <Button variant="primary" size="sm" leftIcon={<CalendarPlus className="w-4 h-4" />}>
              Book Appointment
            </Button>
          </Link>
          <Link href="/reception/admissions">
            <Button variant="outline" size="sm" leftIcon={<Bed className="w-4 h-4" />}>
              Wards & Beds
            </Button>
          </Link>
          <Link href={`/reception/billing/${patient.id}`}>
            <Button variant="outline" size="sm" leftIcon={<FileText className="w-4 h-4" />}>
              Patient Account & Billing
            </Button>
          </Link>
        </div>
      </div>

      {/* Demographics Overview Card */}
      <Card>
        <CardHeader>
          <CardTitle>Demographic & Clinical Overview</CardTitle>
          <Badge variant="teal">Verified Identity</Badge>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="flex items-start gap-3">
              <Phone className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <div>
                <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
                  Contact Phone
                </span>
                <span className="text-sm font-semibold text-gray-900">{formatPhone(patient.phone)}</span>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <CreditCard className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <div>
                <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
                  National CNIC
                </span>
                <span className="text-sm font-semibold font-mono text-gray-900">
                  {formatCNIC(patient.cnic) || 'Not Provided'}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Calendar className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <div>
                <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
                  Gender & Blood Group
                </span>
                <span className="text-sm font-semibold text-gray-900">
                  {patient.gender || 'Not specified'} • {patient.bloodGroup || 'Blood: Unknown'}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <HeartPulse className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <div>
                <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
                  Known Allergies
                </span>
                <span className="text-sm font-semibold text-rose-700">
                  {patient.allergies || 'No documented allergies'}
                </span>
              </div>
            </div>
          </div>

          {patient.address && (
            <div className="mt-6 pt-4 border-t border-gray-100 flex items-start gap-2.5 text-xs text-gray-600">
              <MapPin className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />
              <span>
                <strong>Address:</strong> {patient.address}
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Patient Timeline / History */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Medical & Account Timeline</CardTitle>
            <CardDescription>Chronological sequence of consultations, diagnostic orders, and admissions</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {loadingTimeline ? (
            <div className="space-y-4">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : timeline && timeline.length > 0 ? (
            <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-gray-200">
              {timeline.map((event: any, idx: number) => (
                <div key={idx} className="relative group">
                  <div className="absolute -left-[27px] top-1.5 w-4 h-4 rounded-full bg-teal-700 border-2 border-white shadow-xs" />
                  <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-gray-900">{event.title || 'Event Record'}</span>
                      <span className="text-[11px] text-gray-400 font-mono">
                        {formatDate(event.date || event.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 mt-1">{event.description || event.notes}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-gray-500">
              No historical visits recorded for this patient yet.{' '}
              <Link
                href={`/reception/appointments?patientId=${patient.id}`}
                className="text-teal-700 font-semibold hover:underline"
              >
                Schedule First Appointment
              </Link>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
