'use client';

import React, { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import useSWR from 'swr';
import { api } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { CardSkeleton } from '@/components/ui/Skeleton';
import { formatPhone, formatCNIC, formatDate } from '@/lib/utils';
import {
  ArrowLeft,
  Printer,
  Save,
  Plus,
  Trash2,
  Stethoscope,
  HeartPulse,
  FlaskConical,
  Bed,
  CheckCircle2,
  AlertCircle,
  FileCheck,
} from 'lucide-react';
import { PrescriptionItem } from '@/types';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

export default function DoctorConsultationPage() {
  const params = useParams();
  const router = useRouter();
  const appointmentId = params.id as string;

  const { data: appointment, isLoading, mutate } = useSWR(`/appointments/${appointmentId}`, fetcher, {
    fallbackData: {
      id: appointmentId,
      tokenNo: 12,
      date: new Date().toISOString().split('T')[0],
      status: 'IN_CONSULTATION',
      patientId: 'pat-1',
      patient: {
        id: 'pat-1',
        mrNumber: 'MR-000184',
        fullName: 'Muhammad Usman',
        phone: '0300-1234567',
        cnic: '42101-1234567-1',
        gender: 'MALE',
        bloodGroup: 'B+',
        allergies: 'Penicillin, Sulfa drugs',
      },
      doctor: {
        id: 'doc-1',
        fullName: 'Dr. Sarah Khan',
        specialization: 'Cardiologist & Consultant Physician',
        phone: '0300-9876543',
      },
    },
  });

  // Vitals State
  const [vitals, setVitals] = useState({
    bloodPressure: '120/80',
    heartRate: '72',
    temperature: '98.6',
    weight: '74',
    spO2: '99',
  });

  // Clinical Notes
  const [symptoms, setSymptoms] = useState('Chest tightness, shortness of breath on exertion for 3 days.');
  const [diagnosis, setDiagnosis] = useState('Mild Exertional Angina, Essential Hypertension');
  const [notes, setNotes] = useState('Patient advised low sodium diet, avoid strenuous activity. Review in 2 weeks.');

  // Prescription Items
  const [prescriptionItems, setPrescriptionItems] = useState<PrescriptionItem[]>([
    {
      medicineName: 'Tab. Loprin (Aspirin)',
      dosage: '75mg',
      frequency: 'Once Daily (0-1-0)',
      durationDays: 30,
      instructions: 'After lunch with water',
    },
    {
      medicineName: 'Tab. Concor (Bisoprolol)',
      dosage: '2.5mg',
      frequency: 'Once Daily (1-0-0)',
      durationDays: 30,
      instructions: 'Morning before breakfast',
    },
  ]);

  // Lab Orders
  const [selectedTests, setSelectedTests] = useState<string[]>(['ECG 12-Lead', 'Lipid Profile']);
  const [admissionRequested, setAdmissionRequested] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleAddMedicine = () => {
    setPrescriptionItems([
      ...prescriptionItems,
      {
        medicineName: '',
        dosage: '',
        frequency: '1-0-1',
        durationDays: 5,
        instructions: 'After meals',
      },
    ]);
  };

  const handleRemoveMedicine = (index: number) => {
    setPrescriptionItems(prescriptionItems.filter((_, i) => i !== index));
  };

  const handleMedicineChange = (index: number, field: keyof PrescriptionItem, value: any) => {
    const updated = [...prescriptionItems];
    updated[index] = { ...updated[index], [field]: value };
    setPrescriptionItems(updated);
  };

  const handleSaveConsultation = async () => {
    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(false);

    try {
      // 1. Post visit details
      const visitPayload = {
        appointmentId,
        patientId: appointment.patientId,
        doctorId: appointment.doctorId,
        symptoms,
        diagnosis,
        vitals,
        notes,
      };

      const { data: visit } = await api.post('/visits', visitPayload);

      // 2. Post prescription if medicines entered
      if (prescriptionItems.length > 0 && prescriptionItems[0].medicineName) {
        await api.post(`/visits/${visit?.id || 'visit-1'}/prescription`, {
          items: prescriptionItems,
        });
      }

      // 3. Post lab orders if selected
      if (selectedTests.length > 0) {
        await api.post(`/visits/${visit?.id || 'visit-1'}/lab-orders`, {
          testNames: selectedTests,
        });
      }

      // 4. Post admission recommendation if requested
      if (admissionRequested && visit?.id) {
        await api.post(`/visits/${visit.id}/admission-request`, {
          reason: `Doctor Inpatient Recommendation: ${diagnosis || symptoms || 'Clinical monitoring indicated'}`,
        });
      }

      // 5. Update appointment status to COMPLETED
      await api.patch(`/appointments/${appointmentId}/status`, {
        status: 'COMPLETED',
      });

      setSaveSuccess(true);
      await mutate();
    } catch (err: any) {
      setSaveError(err.response?.data?.message || 'Failed to save consultation records.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <CardSkeleton />;
  }

  const patient = appointment?.patient;
  const doctor = appointment?.doctor;

  return (
    <div className="space-y-6">
      {/* Patient Header Card */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/doctor"
            className="p-2 rounded-lg bg-gray-50 border border-gray-200 text-gray-600 hover:text-gray-900 transition-colors shadow-xs"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-gray-900 tracking-tight">
                {patient?.fullName || 'Patient Consultation'}
              </h2>
              <span className="font-mono text-xs font-bold bg-teal-100 text-teal-800 px-2 py-0.5 rounded border border-teal-200">
                {patient?.mrNumber}
              </span>
              <span className="font-mono text-xs font-bold bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
                Token #{appointment?.tokenNo}
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              {patient?.gender} • Phone: {formatPhone(patient?.phone)} • CNIC: {formatCNIC(patient?.cnic) || 'N/A'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Printer className="w-4 h-4" />}
            onClick={() => window.print()}
          >
            Print Prescription (A4)
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Save className="w-4 h-4" />}
            isLoading={isSaving}
            onClick={handleSaveConsultation}
          >
            Complete & Save Visit
          </Button>
        </div>
      </div>

      {/* Prominent Allergy Alert Banner */}
      {patient?.allergies && (
        <div className="bg-rose-50 border-l-4 border-rose-500 p-4 rounded-r-xl flex items-center gap-3 text-rose-900 text-xs">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          <div>
            <strong className="font-bold">CRITICAL CLINICAL ALLERGIES:</strong> {patient.allergies} — Avoid
            contraindicated medication classes.
          </div>
        </div>
      )}

      {saveSuccess && (
        <Alert
          type="success"
          message="Consultation saved successfully! Prescription and lab test orders have been submitted."
          dismissible
          onDismiss={() => setSaveSuccess(false)}
        />
      )}

      {saveError && (
        <Alert
          type="error"
          message={saveError}
          dismissible
          onDismiss={() => setSaveError(null)}
        />
      )}

      {/* Grid: Vitals & Clinical Assessment */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Vitals Sidebar */}
        <div>
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <HeartPulse className="w-4 h-4 text-rose-500" />
                <CardTitle>Patient Vitals</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input
                label="Blood Pressure (mmHg)"
                placeholder="120/80"
                value={vitals.bloodPressure}
                onChange={(e) => setVitals({ ...vitals, bloodPressure: e.target.value })}
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Pulse (bpm)"
                  placeholder="72"
                  value={vitals.heartRate}
                  onChange={(e) => setVitals({ ...vitals, heartRate: e.target.value })}
                />
                <Input
                  label="Temperature (°F)"
                  placeholder="98.6"
                  value={vitals.temperature}
                  onChange={(e) => setVitals({ ...vitals, temperature: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Weight (kg)"
                  placeholder="70"
                  value={vitals.weight}
                  onChange={(e) => setVitals({ ...vitals, weight: e.target.value })}
                />
                <Input
                  label="SpO2 (%)"
                  placeholder="98"
                  value={vitals.spO2}
                  onChange={(e) => setVitals({ ...vitals, spO2: e.target.value })}
                />
              </div>
            </CardContent>
          </Card>

          {/* Admission Recommendation Box */}
          <Card className="mt-4">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Bed className="w-4 h-4 text-teal-700" />
                <CardTitle>Inpatient Admission</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <label className="flex items-center gap-2.5 cursor-pointer text-xs font-semibold text-gray-800">
                <input
                  type="checkbox"
                  checked={admissionRequested}
                  onChange={(e) => setAdmissionRequested(e.target.checked)}
                  className="w-4 h-4 rounded text-teal-700 focus:ring-teal-700 border-gray-300"
                />
                Recommend Inpatient Hospitalization
              </label>
              {admissionRequested && (
                <p className="text-[11px] text-gray-500 mt-2 bg-teal-50/70 p-2.5 rounded-lg border border-teal-200">
                  Admission request will be queued for Reception bed allocation and stay opening.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Clinical Assessment Form */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-teal-700" />
                <CardTitle>Clinical Evaluation & Diagnosis</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                label="Symptoms & Chief Complaints"
                placeholder="e.g. Headache, fever, fatigue"
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
              />

              <Input
                label="Provisional / Final Diagnosis"
                placeholder="e.g. Acute Viral Bronchitis"
                required
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
              />

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1.5">
                  Physician Clinical Notes
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Dietary precautions, follow-up instructions, or observations..."
                  className="w-full rounded-lg border border-gray-300 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700 focus:border-teal-700"
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Prescription Builder */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2 font-mono text-teal-900">
              <span className="font-serif text-lg font-black text-teal-700">℞</span> Medication Prescription Builder
            </CardTitle>
            <CardDescription>
              Prescribe medicines with standard dosage, frequency, and instructions. Directly loaded at Pharmacy POS.
            </CardDescription>
          </div>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={handleAddMedicine}
          >
            Add Drug
          </Button>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {prescriptionItems.map((item, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-3 bg-gray-50/70 border border-gray-200/80 rounded-xl items-center"
              >
                <div className="sm:col-span-4">
                  <Input
                    placeholder="Medicine Name (e.g. Panadol 500mg)"
                    value={item.medicineName}
                    onChange={(e) => handleMedicineChange(idx, 'medicineName', e.target.value)}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Input
                    placeholder="Dosage (e.g. 1 tab)"
                    value={item.dosage}
                    onChange={(e) => handleMedicineChange(idx, 'dosage', e.target.value)}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Input
                    placeholder="Frequency (1-0-1)"
                    value={item.frequency}
                    onChange={(e) => handleMedicineChange(idx, 'frequency', e.target.value)}
                  />
                </div>
                <div className="sm:col-span-1">
                  <Input
                    type="number"
                    placeholder="Days"
                    value={item.durationDays}
                    onChange={(e) =>
                      handleMedicineChange(idx, 'durationDays', Number(e.target.value))
                    }
                  />
                </div>
                <div className="sm:col-span-2">
                  <Input
                    placeholder="Instructions"
                    value={item.instructions}
                    onChange={(e) => handleMedicineChange(idx, 'instructions', e.target.value)}
                  />
                </div>
                <div className="sm:col-span-1 flex justify-center">
                  <button
                    type="button"
                    onClick={() => handleRemoveMedicine(idx)}
                    className="p-2 text-gray-400 hover:text-red-500 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Laboratory Orders Builder */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-teal-700" />
            <div>
              <CardTitle>Order Diagnostic Laboratory Tests</CardTitle>
              <CardDescription>Orders automatically populate on the Laboratory dashboard queue</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              'Complete Blood Count (CBC)',
              'Blood Glucose Fasting / RBS',
              'Lipid Profile',
              'Liver Function Tests (LFT)',
              'Renal Function Tests (RFT)',
              'Serum Electrolytes',
              'Urine Routine Examination',
              'Chest X-Ray PA View',
            ].map((test) => {
              const isChecked = selectedTests.includes(test);
              return (
                <label
                  key={test}
                  className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                    isChecked
                      ? 'bg-teal-50 border-teal-300 text-teal-900'
                      : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedTests([...selectedTests, test]);
                      } else {
                        setSelectedTests(selectedTests.filter((t) => t !== test));
                      }
                    }}
                    className="w-4 h-4 rounded text-teal-700 focus:ring-teal-700 border-gray-300"
                  />
                  <span>{test}</span>
                </label>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* PRINT-ONLY A4 PRESCRIPTION SECTION */}
      <div className="hidden print:block p-8 bg-white max-w-4xl mx-auto space-y-6 text-black">
        <div className="flex items-center justify-between border-b-2 border-teal-800 pb-4">
          <div>
            <h1 className="text-2xl font-black text-teal-800">AL-SHIFA MEDICAL CENTER</h1>
            <p className="text-xs text-gray-600">Healthcare Boulevard, Medical District, Karachi • +92 (021) 111-222-333</p>
          </div>
          <div className="text-right">
            <h2 className="text-base font-bold text-gray-900">{doctor?.fullName}</h2>
            <p className="text-xs text-gray-600">{doctor?.specialization}</p>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 text-xs border-b border-gray-200 pb-3">
          <div>
            <strong>Patient:</strong> {patient?.fullName}
          </div>
          <div>
            <strong>MR No:</strong> {patient?.mrNumber}
          </div>
          <div>
            <strong>Gender:</strong> {patient?.gender}
          </div>
          <div className="text-right">
            <strong>Date:</strong> {formatDate(appointment?.date)}
          </div>
        </div>

        {patient?.allergies && (
          <div className="text-xs font-bold text-red-600">
            ALLERGIES: {patient.allergies}
          </div>
        )}

        <div className="space-y-4">
          <div className="text-xs">
            <strong>Diagnosis:</strong> {diagnosis}
          </div>

          <div className="text-2xl font-serif font-bold text-teal-900">℞</div>

          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-300">
                <th className="py-2">Medicine</th>
                <th className="py-2">Dosage</th>
                <th className="py-2">Frequency</th>
                <th className="py-2">Duration</th>
                <th className="py-2">Instructions</th>
              </tr>
            </thead>
            <tbody>
              {prescriptionItems.map((item, idx) => (
                <tr key={idx} className="border-b border-gray-100">
                  <td className="py-2 font-bold">{item.medicineName}</td>
                  <td className="py-2">{item.dosage}</td>
                  <td className="py-2">{item.frequency}</td>
                  <td className="py-2">{item.durationDays} Days</td>
                  <td className="py-2">{item.instructions}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {selectedTests.length > 0 && (
            <div className="mt-4 pt-3 border-t border-gray-200 text-xs">
              <strong>Investigations Ordered:</strong>
              <ul className="list-disc pl-5 mt-1">
                {selectedTests.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </div>
          )}

          {notes && (
            <div className="mt-4 text-xs">
              <strong>Doctor Advice:</strong> {notes}
            </div>
          )}
        </div>

        <div className="pt-16 flex justify-between items-end text-xs">
          <div>Next Review: In 2 weeks</div>
          <div className="text-center border-t border-black pt-2 w-48">
            Physician Signature & Stamp
          </div>
        </div>
      </div>
    </div>
  );
}
