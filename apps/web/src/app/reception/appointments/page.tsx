'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AppointmentBookingForm } from '@/components/forms/AppointmentBookingForm';
import { Button } from '@/components/ui/Button';
import { ListOrdered, ArrowLeft } from 'lucide-react';

function AppointmentBookingContent() {
  const searchParams = useSearchParams();
  const patientId = searchParams.get('patientId') || undefined;

  return <AppointmentBookingForm initialPatientId={patientId} />;
}

export default function AppointmentBookingPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/reception"
            className="p-2 rounded-lg bg-white border border-gray-200 text-gray-600 hover:text-gray-900 hover:bg-gray-50 transition-colors shadow-xs"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h2 className="text-xl font-bold text-gray-900 tracking-tight">Appointment Booking Desk</h2>
            <p className="text-xs text-gray-500">
              Select physician, date, and issue daily patient token. Consultation fee automatically posts to account.
            </p>
          </div>
        </div>

        <Link href="/reception/appointments/queue">
          <Button variant="outline" size="sm" leftIcon={<ListOrdered className="w-4 h-4" />}>
            View Today&apos;s Queue Board
          </Button>
        </Link>
      </div>

      <Suspense fallback={<div className="animate-pulse h-96 bg-gray-100 rounded-xl" />}>
        <AppointmentBookingContent />
      </Suspense>
    </div>
  );
}
