'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useRouter } from 'next/navigation';
import { createPatient } from '@/lib/hooks/usePatients';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/Card';
import { CheckCircle2, CalendarPlus, UserCheck, Phone, CreditCard, HeartPulse, User } from 'lucide-react';

const patientSchema = z.object({
  fullName: z.string().min(2, 'Full name is required (minimum 2 characters)'),
  phone: z.string().min(10, 'Valid phone number required (e.g. 03001234567)'),
  cnic: z
    .string()
    .optional()
    .refine((val) => {
      if (!val || val.trim() === '') return true;
      const digits = val.replace(/\D/g, '');
      return digits.length === 13;
    }, 'CNIC must be exactly 13 digits when provided'),
  dob: z.string().optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
  bloodGroup: z.string().optional(),
  address: z.string().optional(),
  allergies: z.string().optional(),
});

type PatientFormData = z.infer<typeof patientSchema>;

interface PatientRegistrationFormProps {
  onSuccess?: (patient: { id: string; mrNumber: string; fullName: string }) => void;
}

export function PatientRegistrationForm({ onSuccess }: PatientRegistrationFormProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isDuplicateWarning, setIsDuplicateWarning] = useState(false);
  const [createdPatient, setCreatedPatient] = useState<{ id: string; mrNumber: string; fullName: string } | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PatientFormData>({
    resolver: zodResolver(patientSchema),
    defaultValues: {
      fullName: '',
      phone: '',
      cnic: '',
      dob: '',
      gender: undefined,
      bloodGroup: '',
      address: '',
      allergies: '',
    },
  });

  const onSubmit = async (data: PatientFormData) => {
    setIsSubmitting(true);
    setApiError(null);
    setIsDuplicateWarning(false);

    try {
      // Clean CNIC digits
      const cleanedCnic = data.cnic ? data.cnic.replace(/\D/g, '') : undefined;
      const newPatient = await createPatient({
        fullName: data.fullName.trim(),
        phone: data.phone.trim(),
        cnic: cleanedCnic || undefined,
        dob: data.dob || undefined,
        gender: data.gender || undefined,
        bloodGroup: data.bloodGroup || undefined,
        address: data.address?.trim() || undefined,
        allergies: data.allergies?.trim() || undefined,
      });

      setCreatedPatient({
        id: newPatient.id,
        mrNumber: newPatient.mrNumber,
        fullName: newPatient.fullName,
      });
      onSuccess?.(newPatient);
      reset();
    } catch (err: any) {
      if (err.response?.status === 409) {
        setIsDuplicateWarning(true);
        setApiError(
          err.response?.data?.message ||
            'Duplicate Patient Detected: A patient record with this CNIC or Phone already exists in the registry.'
        );
      } else {
        setApiError(
          err.response?.data?.message || 'Failed to register patient. Please check all fields and try again.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Prominent success state with MR number and appointment booking action
  if (createdPatient) {
    return (
      <Card className="max-w-2xl mx-auto border-teal-200 shadow-md">
        <CardContent className="pt-8 pb-8 text-center space-y-6">
          <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto border border-emerald-200 shadow-xs">
            <CheckCircle2 className="w-9 h-9" />
          </div>

          <div className="space-y-2">
            <h3 className="text-xl font-bold text-gray-900">Patient Registered Successfully!</h3>
            <p className="text-sm text-gray-600">
              Medical Record has been assigned for <strong className="text-gray-900">{createdPatient.fullName}</strong>
            </p>
          </div>

          <div className="bg-teal-50/70 border border-teal-200 rounded-xl p-5 max-w-sm mx-auto">
            <span className="text-xs uppercase font-bold tracking-wider text-teal-800">Unique MR Number</span>
            <div className="text-3xl font-extrabold font-mono text-teal-900 mt-1">
              {createdPatient.mrNumber}
            </div>
            <p className="text-[11px] text-teal-700 mt-1">Provide this number to the patient for future visits.</p>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button
              variant="primary"
              size="md"
              leftIcon={<CalendarPlus className="w-4 h-4" />}
              onClick={() => router.push(`/reception/appointments?patientId=${createdPatient.id}`)}
            >
              Book Appointment Now
            </Button>
            <Button
              variant="outline"
              size="md"
              leftIcon={<UserCheck className="w-4 h-4" />}
              onClick={() => router.push(`/reception/patients/${createdPatient.id}`)}
            >
              View Patient Profile
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={() => setCreatedPatient(null)}
            >
              Register Another
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-3xl mx-auto">
      <CardHeader>
        <div>
          <CardTitle>Register New Patient</CardTitle>
          <CardDescription>
            Enter patient demographic details. Fast keyboard navigation enabled (Tab to jump, Enter to save).
          </CardDescription>
        </div>
      </CardHeader>

      <form onSubmit={handleSubmit(onSubmit)}>
        <CardContent className="space-y-6">
          {apiError && (
            <Alert
              type={isDuplicateWarning ? 'warning' : 'error'}
              title={isDuplicateWarning ? 'Duplicate Record Warning (HTTP 409)' : 'Registration Error'}
              message={apiError}
              dismissible
              onDismiss={() => setApiError(null)}
            />
          )}

          {/* Section: Primary Required Details */}
          <div>
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
              Essential Information
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Full Name"
                placeholder="e.g. Muhammad Usman"
                leftIcon={<User className="w-4 h-4" />}
                required
                autoFocus
                error={errors.fullName?.message}
                {...register('fullName')}
              />
              <Input
                label="Phone Number"
                placeholder="03001234567"
                leftIcon={<Phone className="w-4 h-4" />}
                required
                error={errors.phone?.message}
                {...register('phone')}
              />
            </div>
          </div>

          {/* Section: Identification & Demographics */}
          <div>
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
              Identification & Demographics (Optional)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label="CNIC (13 digits)"
                placeholder="42101-1234567-1"
                leftIcon={<CreditCard className="w-4 h-4" />}
                error={errors.cnic?.message}
                hint="Numbers only or with dashes"
                {...register('cnic')}
              />

              <Input
                label="Date of Birth"
                type="date"
                error={errors.dob?.message}
                {...register('dob')}
              />

              <Select
                label="Gender"
                placeholder="Select Gender"
                error={errors.gender?.message}
                {...register('gender')}
              >
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </Select>
            </div>
          </div>

          {/* Section: Medical & Address */}
          <div>
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
              Medical & Contact Profile
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Select
                label="Blood Group"
                placeholder="Select Blood Group"
                error={errors.bloodGroup?.message}
                {...register('bloodGroup')}
              >
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
              </Select>

              <div className="sm:col-span-2">
                <Input
                  label="Known Allergies / Alerts"
                  placeholder="e.g. Penicillin, Sulfa drugs, Peanuts"
                  leftIcon={<HeartPulse className="w-4 h-4 text-rose-500" />}
                  error={errors.allergies?.message}
                  {...register('allergies')}
                />
              </div>
            </div>

            <div className="mt-4">
              <Input
                label="Residential Address"
                placeholder="House / Street, Area, City"
                error={errors.address?.message}
                {...register('address')}
              />
            </div>
          </div>
        </CardContent>

        <CardFooter className="justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={() => reset()}
            disabled={isSubmitting}
          >
            Clear Form
          </Button>

          <Button
            type="submit"
            variant="primary"
            isLoading={isSubmitting}
          >
            Save & Generate MR Number
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
