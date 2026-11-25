'use client';

import React, { useState } from 'react';
import { useDoctors, createDoctor, updateDoctor } from '@/lib/hooks/useDoctors';
import { Doctor } from '@/types';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { formatMoney } from '@/lib/utils';
import { Stethoscope, Plus, Edit2, Calendar } from 'lucide-react';

export default function DoctorsManagementPage() {
  const { doctors, isLoading, mutate } = useDoctors();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    fullName: '',
    specialization: '',
    consultationFee: 1500,
    phone: '',
    email: '',
    availableDays: 'Monday, Tuesday, Wednesday, Thursday, Friday, Saturday',
  });

  const openCreateModal = () => {
    setEditingDoctor(null);
    setFormData({
      fullName: '',
      specialization: 'General Physician',
      consultationFee: 1500,
      phone: '',
      email: '',
      availableDays: 'Monday, Tuesday, Wednesday, Thursday, Friday, Saturday',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (doc: Doctor) => {
    setEditingDoctor(doc);
    setFormData({
      fullName: doc.fullName,
      specialization: doc.specialization,
      consultationFee: doc.consultationFee,
      phone: doc.phone || '',
      email: doc.email || '',
      availableDays: doc.availableDays?.join(', ') || 'Monday - Saturday',
    });
    setIsModalOpen(true);
  };

  const handleSaveDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);

    const payload = {
      fullName: formData.fullName.trim(),
      specialization: formData.specialization.trim(),
      consultationFee: Number(formData.consultationFee),
      phone: formData.phone.trim() || undefined,
      email: formData.email.trim() || undefined,
      availableDays: formData.availableDays.split(',').map((d) => d.trim()),
    };

    try {
      if (editingDoctor) {
        await updateDoctor(editingDoctor.id, payload);
      } else {
        await createDoctor(payload);
      }
      await mutate();
      setIsModalOpen(false);
    } catch (err: any) {
      setFormError(err.response?.data?.message || 'Failed to save doctor profile.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Demo fallback doctor list if API is empty
  const displayDoctors =
    doctors && doctors.length > 0
      ? doctors
      : [
          {
            id: '1',
            fullName: 'Dr. Sarah Khan',
            specialization: 'Cardiologist',
            consultationFee: 2000.0,
            phone: '0300-1122334',
            email: 'sarah.khan@hms.local',
            availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
          },
          {
            id: '2',
            fullName: 'Dr. Tariq Mahmood',
            specialization: 'General Physician',
            consultationFee: 1200.0,
            phone: '0321-9988776',
            email: 'tariq.m@hms.local',
            availableDays: ['Mon', 'Wed', 'Fri', 'Sat'],
          },
          {
            id: '3',
            fullName: 'Dr. Bilal Qureshi',
            specialization: 'Orthopedic Surgeon',
            consultationFee: 2500.0,
            phone: '0333-5566778',
            email: 'bilal.q@hms.local',
            availableDays: ['Tue', 'Thu', 'Sat'],
          },
        ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight">Doctors & Consultation Fees</h2>
          <p className="text-xs text-gray-500 mt-1">
            Configure physician roster, clinical specialties, consultation tariffs, and duty schedules.
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          leftIcon={<Plus className="w-4 h-4" />}
          onClick={openCreateModal}
        >
          Add Doctor Profile
        </Button>
      </div>

      {/* Table Card */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Medical Specialist Roster</CardTitle>
            <CardDescription>Physician fee schedules applied during reception appointment booking</CardDescription>
          </div>
          <span className="text-xs font-semibold text-gray-500">
            {displayDoctors.length} Doctors Registered
          </span>
        </CardHeader>

        {isLoading ? (
          <TableSkeleton rows={4} cols={5} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Physician</TableHead>
                <TableHead>Specialty</TableHead>
                <TableHead>Available Days</TableHead>
                <TableHead align="right">Consultation Fee</TableHead>
                <TableHead align="right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {displayDoctors.map((doc) => (
                <TableRow key={doc.id}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center font-bold text-xs border border-teal-200">
                        <Stethoscope className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-semibold text-gray-900">{doc.fullName}</div>
                        <div className="text-xs text-gray-400">{doc.phone || doc.email || 'HMS Staff'}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="inline-block px-2.5 py-1 rounded-md text-xs font-semibold bg-gray-100 text-gray-800">
                      {doc.specialization}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5 text-xs text-gray-600">
                      <Calendar className="w-3.5 h-3.5 text-gray-400" />
                      <span>{doc.availableDays?.join(', ') || 'Mon - Sat'}</span>
                    </div>
                  </TableCell>
                  <TableCell isMoney className="font-bold text-teal-800">
                    {formatMoney(doc.consultationFee)}
                  </TableCell>
                  <TableCell align="right">
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<Edit2 className="w-3.5 h-3.5" />}
                      onClick={() => openEditModal(doc)}
                    >
                      Edit Tariff
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Modal: Create/Edit Doctor */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingDoctor ? `Edit Tariff: ${editingDoctor.fullName}` : 'Add New Doctor'}
        description="Set physician clinical details and standard consultation fee."
      >
        <form onSubmit={handleSaveDoctor} className="space-y-4">
          {formError && <Alert type="error" message={formError} />}

          <Input
            label="Doctor Full Name"
            placeholder="Dr. Muhammad Ali"
            required
            value={formData.fullName}
            onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Specialization"
              placeholder="e.g. Cardiologist, Pediatrician"
              required
              value={formData.specialization}
              onChange={(e) => setFormData({ ...formData, specialization: e.target.value })}
            />

            <Input
              label="Consultation Fee (PKR)"
              type="number"
              step="50"
              required
              value={formData.consultationFee}
              onChange={(e) => setFormData({ ...formData, consultationFee: Number(e.target.value) })}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Contact Phone"
              placeholder="0300-1234567"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            />

            <Input
              label="Email (Optional)"
              type="email"
              placeholder="doctor@hms.local"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            />
          </div>

          <Input
            label="Available Schedule (Comma separated)"
            placeholder="Mon, Tue, Wed, Thu, Fri, Sat"
            value={formData.availableDays}
            onChange={(e) => setFormData({ ...formData, availableDays: e.target.value })}
            hint="Controls date slot availability at Reception booking desk"
          />

          <div className="pt-4 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
            >
              {editingDoctor ? 'Update Doctor Profile' : 'Save Doctor'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
