'use client';

import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useRouter } from 'next/navigation';
import { useDoctors } from '@/lib/hooks/useDoctors';
import { usePatientSearch, usePatient } from '@/lib/hooks/usePatients';
import { bookAppointment } from '@/lib/hooks/useAppointments';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/Card';
import { formatMoney } from '@/lib/utils';
import { Search, Calendar, User, Ticket, CheckCircle2, DollarSign, ListOrdered, Check } from 'lucide-react';
import { Patient, Appointment } from '@/types';

const bookingSchema = z.object({
  patientId: z.string().min(1, 'Please select a patient'),
  doctorId: z.string().min(1, 'Please select a doctor'),
  date: z.string().min(1, 'Please select an appointment date'),
  notes: z.string().optional(),
});

type BookingFormData = z.infer<typeof bookingSchema>;

interface AppointmentBookingFormProps {
  initialPatientId?: string;
  onSuccess?: (appointment: Appointment) => void;
}

export function AppointmentBookingForm({
  initialPatientId,
  onSuccess,
}: AppointmentBookingFormProps) {
  const router = useRouter();
  const [patientSearchTerm, setPatientSearchTerm] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [bookedAppointment, setBookedAppointment] = useState<Appointment | null>(null);

  const { doctors, isLoading: loadingDoctors } = useDoctors();
  const { patients: searchResults, isLoading: searchingPatients } = usePatientSearch(patientSearchTerm);
  const { patient: preloadedPatient } = usePatient(initialPatientId);

  const todayStr = new Date().toISOString().split('T')[0];

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<BookingFormData>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      patientId: initialPatientId || '',
      doctorId: '',
      date: todayStr,
      notes: '',
    },
  });

  const selectedDoctorId = watch('doctorId');
  const selectedDoctor = doctors.find((d) => d.id === selectedDoctorId);

  // Set preloaded patient if provided
  useEffect(() => {
    if (preloadedPatient) {
      setSelectedPatient(preloadedPatient);
      setValue('patientId', preloadedPatient.id);
    }
  }, [preloadedPatient, setValue]);

  const handleSelectPatient = (patient: Patient) => {
    setSelectedPatient(patient);
    setValue('patientId', patient.id);
    setSearchDropdownOpen(false);
    setPatientSearchTerm('');
  };

  const onSubmit = async (data: BookingFormData) => {
    setIsSubmitting(true);
    setApiError(null);

    try {
      const appt = await bookAppointment({
        patientId: data.patientId,
        doctorId: data.doctorId,
        date: data.date,
        notes: data.notes?.trim() || undefined,
      });

      // Enrich with current objects for display
      const enriched: Appointment = {
        ...appt,
        patient: selectedPatient || appt.patient,
        doctor: selectedDoctor || appt.doctor,
        feeAmount: appt.feeAmount || selectedDoctor?.consultationFee || 0,
      };

      setBookedAppointment(enriched);
      onSuccess?.(enriched);
    } catch (err: any) {
      setApiError(
        err.response?.data?.message ||
          'Failed to book appointment. Please verify the doctor availability and try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Prominent token state after booking
  if (bookedAppointment) {
    const fee = bookedAppointment.feeAmount || bookedAppointment.doctor?.consultationFee || 0;
    return (
      <Card className="max-w-2xl mx-auto border-teal-200 shadow-md">
        <CardContent className="pt-8 pb-8 text-center space-y-6">
          <div className="w-16 h-16 bg-teal-50 text-teal-700 rounded-full flex items-center justify-center mx-auto border border-teal-200 shadow-xs">
            <CheckCircle2 className="w-9 h-9" />
          </div>

          <div className="space-y-1">
            <h3 className="text-xl font-bold text-gray-900">Appointment Booked Successfully!</h3>
            <p className="text-sm text-gray-600">
              Assigned to{' '}
              <strong className="text-gray-900">
                {bookedAppointment.doctor?.fullName || 'Doctor'}
              </strong>{' '}
              on {bookedAppointment.date}
            </p>
          </div>

          {/* Prominent Token Display */}
          <div className="bg-teal-50/80 border-2 border-teal-700/30 rounded-2xl p-6 max-w-sm mx-auto shadow-inner text-center">
            <span className="text-xs uppercase font-extrabold tracking-wider text-teal-800 flex items-center justify-center gap-1.5">
              <Ticket className="w-4 h-4" /> Assigned Daily Token
            </span>
            <div className="text-5xl font-black font-mono text-teal-900 mt-2">
              #{bookedAppointment.tokenNo}
            </div>
            <p className="text-xs text-teal-700 mt-2 font-medium">
              Consultation Fee: <span className="font-bold">{formatMoney(fee)}</span>
            </p>
          </div>

          <div className="bg-gray-50 rounded-xl p-4 max-w-md mx-auto text-left text-xs space-y-1.5 border border-gray-100">
            <div className="flex justify-between">
              <span className="text-gray-500">Patient:</span>
              <span className="font-semibold text-gray-900">
                {bookedAppointment.patient?.fullName} ({bookedAppointment.patient?.mrNumber})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Doctor:</span>
              <span className="font-semibold text-gray-900">
                {bookedAppointment.doctor?.fullName} ({bookedAppointment.doctor?.specialization})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Status:</span>
              <span className="font-semibold text-amber-700">Fee Pending at Reception</span>
            </div>
          </div>

          {/* Actions */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button
              variant="primary"
              size="md"
              leftIcon={<DollarSign className="w-4 h-4" />}
              onClick={() =>
                router.push(`/reception/billing/${bookedAppointment.patientId}`)
              }
            >
              Collect Doctor Fee ({formatMoney(fee)})
            </Button>
            <Button
              variant="outline"
              size="md"
              leftIcon={<ListOrdered className="w-4 h-4" />}
              onClick={() => router.push('/reception/appointments/queue')}
            >
              View Today&apos;s Queue
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                setBookedAppointment(null);
                setSelectedPatient(null);
                reset({
                  patientId: '',
                  doctorId: '',
                  date: todayStr,
                  notes: '',
                });
              }}
            >
              Book Another
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-2xl mx-auto">
      <CardHeader>
        <div>
          <CardTitle>Book Doctor Appointment</CardTitle>
          <CardDescription>
            Search patient, select doctor, and issue daily queue token. Fee is automatically added to patient account.
          </CardDescription>
        </div>
      </CardHeader>

      <form onSubmit={handleSubmit(onSubmit)}>
        <CardContent className="space-y-6">
          {apiError && (
            <Alert
              type="error"
              title="Booking Error"
              message={apiError}
              dismissible
              onDismiss={() => setApiError(null)}
            />
          )}

          {/* Patient Selection Search */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1.5">
              Select Patient <span className="text-red-500">*</span>
            </label>

            {selectedPatient ? (
              <div className="flex items-center justify-between p-3.5 bg-teal-50/60 border border-teal-200 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-teal-700 text-white flex items-center justify-center font-bold text-xs">
                    <User className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-gray-900">
                        {selectedPatient.fullName}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 text-[10px] font-mono font-bold">
                        {selectedPatient.mrNumber}
                      </span>
                    </div>
                    <span className="text-xs text-gray-500">{selectedPatient.phone}</span>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSelectedPatient(null);
                    setValue('patientId', '');
                  }}
                >
                  Change
                </Button>
              </div>
            ) : (
              <div className="relative">
                <Input
                  placeholder="Type MR number, CNIC, Phone, or Name to find patient..."
                  value={patientSearchTerm}
                  onChange={(e) => {
                    setPatientSearchTerm(e.target.value);
                    setSearchDropdownOpen(true);
                  }}
                  leftIcon={<Search className="w-4 h-4" />}
                  error={errors.patientId?.message}
                />

                {searchDropdownOpen && patientSearchTerm.trim().length >= 2 && (
                  <div className="absolute left-0 mt-1 w-full bg-white rounded-xl shadow-xl border border-gray-200 overflow-hidden z-30 max-h-56 overflow-y-auto">
                    {searchingPatients ? (
                      <div className="p-3 text-center text-xs text-teal-700">Searching patients...</div>
                    ) : searchResults && searchResults.length > 0 ? (
                      searchResults.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleSelectPatient(p)}
                          className="w-full text-left px-4 py-2.5 hover:bg-teal-50 flex items-center justify-between border-b last:border-b-0 border-gray-100 transition-colors"
                        >
                          <div>
                            <span className="text-xs font-bold text-gray-900 mr-2">{p.fullName}</span>
                            <span className="text-[10px] font-mono bg-teal-100 text-teal-800 px-1 py-0.5 rounded">
                              {p.mrNumber}
                            </span>
                            <div className="text-[11px] text-gray-500 mt-0.5">{p.phone}</div>
                          </div>
                          <Check className="w-4 h-4 text-teal-700 opacity-0 hover:opacity-100" />
                        </button>
                      ))
                    ) : (
                      <div className="p-4 text-center text-xs text-gray-500">
                        No patient found.{' '}
                        <button
                          type="button"
                          onClick={() => router.push('/reception/patients/new')}
                          className="text-teal-700 font-semibold underline ml-1"
                        >
                          Register new patient
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Doctor Selection */}
          <div>
            <Select
              label="Select Doctor"
              required
              placeholder={loadingDoctors ? 'Loading doctors...' : 'Select Doctor from list'}
              error={errors.doctorId?.message}
              {...register('doctorId')}
            >
              {doctors.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.fullName} ({doc.specialization}) — Fee: {formatMoney(doc.consultationFee)}
                </option>
              ))}
            </Select>

            {selectedDoctor && (
              <div className="mt-2 p-3 bg-gray-50 rounded-lg border border-gray-200/80 flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold text-gray-800">{selectedDoctor.specialization}</span>
                  <div className="text-gray-500 text-[11px] mt-0.5">
                    Available: {selectedDoctor.availableDays?.join(', ') || 'Monday - Saturday'}
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-gray-500 text-[10px] block">Consultation Fee</span>
                  <span className="font-bold text-teal-800 text-sm">
                    {formatMoney(selectedDoctor.consultationFee)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Date Picker */}
          <div>
            <Input
              label="Appointment Date"
              type="date"
              required
              min={todayStr}
              leftIcon={<Calendar className="w-4 h-4" />}
              error={errors.date?.message}
              {...register('date')}
            />
          </div>

          {/* Notes */}
          <div>
            <Input
              label="Reason for Visit / Reception Notes (Optional)"
              placeholder="e.g. Follow-up consultation, fever, routine checkup"
              error={errors.notes?.message}
              {...register('notes')}
            />
          </div>
        </CardContent>

        <CardFooter className="justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setSelectedPatient(null);
              reset();
            }}
          >
            Reset
          </Button>

          <Button
            type="submit"
            variant="primary"
            isLoading={isSubmitting}
            leftIcon={<Ticket className="w-4 h-4" />}
          >
            Confirm & Issue Token
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
