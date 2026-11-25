'use client';

import React from 'react';
import Link from 'next/link';
import { PatientRegistrationForm } from '@/components/forms/PatientRegistrationForm';
import { ArrowLeft } from 'lucide-react';

export default function NewPatientPage() {
  return (
    <div className="space-y-6">
      {/* Back button & title */}
      <div className="flex items-center gap-3">
        <Link
          href="/reception/patients"
          className="p-2 rounded-lg bg-white border border-gray-200 text-gray-600 hover:text-gray-900 hover:bg-gray-50 transition-colors shadow-xs"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight">New Patient Registration</h2>
          <p className="text-xs text-gray-500">
            Assign unique MR number and create unified medical record profile.
          </p>
        </div>
      </div>

      <PatientRegistrationForm />
    </div>
  );
}
