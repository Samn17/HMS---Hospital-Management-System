'use client';

import React, { useState } from 'react';
import { useDoctors, createDoctor, updateDoctor } from '@/lib/hooks/useDoctors';
import { Doctor } from '@/types';
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatMoney } from '@/lib/utils';
import { Stethoscope, Edit2, Calendar, CheckCircle2, AlertTriangle } from 'lucide-react';

export default function DoctorsManagementPage() {
  const { doctors, isLoading, mutate } = useDoctors(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<any | null>(null);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    fullName: '',
    specialization: '',
    consultationFee: 1500,
    phone: '',
    email: '',
    availableDays: 'Monday, Tuesday, Wednesday, Thursday, Friday, Saturday',
  });

  const incompleteDoctors = doctors.filter((d: any) => !d.isProfileComplete && d.userId);

  const openCompleteProfileModal = () => {
    const firstIncomplete: any = incompleteDoctors[0] || doctors.find((d: any) => d.userId) || null;
    setEditingDoctor(null);
    setFormError(null);
    if (firstIncomplete) {
      setSelectedUserId(firstIncomplete.userId || '');
      setFormData({
        fullName: firstIncomplete.fullName || '',
        specialization: firstIncomplete.specialization || '',
        consultationFee: Number(firstIncomplete.consultationFee || 1500),
        phone: firstIncomplete.phone || '',
        email: firstIncomplete.email || '',
        availableDays:
          Array.isArray(firstIncomplete.availableDays) && firstIncomplete.availableDays.length > 0
            ? firstIncomplete.availableDays.join(', ')
            : 'Monday, Tuesday, Wednesday, Thursday, Friday, Saturday',
      });
    } else {
      setSelectedUserId('');
    }
    setIsModalOpen(true);
  };

  const openEditModal = (doc: any) => {
    setEditingDoctor(doc);
    setSelectedUserId(doc.userId || '');
    setFormError(null);
    setFormData({
      fullName: doc.fullName || '',
      specialization: doc.specialization || '',
      consultationFee: Number(doc.consultationFee ?? 0),
      phone: doc.phone || '',
      email: doc.email || '',
      availableDays:
        Array.isArray(doc.availableDays) && doc.availableDays.length > 0
          ? doc.availableDays.join(', ')
          : 'Monday, Tuesday, Wednesday, Thursday, Friday, Saturday',
    });
    setIsModalOpen(true);
  };

  const handleSaveDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);
    setSuccessMsg(null);

    const parsedDays = formData.availableDays
      .split(',')
      .map((d) => d.trim())
      .filter(Boolean);

    const payload: any = {
      fullName: formData.fullName.trim(),
      specialization: formData.specialization.trim(),
      consultationFee: Number(formData.consultationFee),
      phone: formData.phone.trim() || undefined,
      email: formData.email.trim() || undefined,
      availableDays: parsedDays,
    };

    try {
      if (editingDoctor) {
        await updateDoctor(editingDoctor.id, payload);
        setSuccessMsg(`Updated profile and tariff for ${formData.fullName}.`);
      } else {
        if (!selectedUserId) {
          setFormError('Please select a DOCTOR staff user.');
          setIsSubmitting(false);
          return;
        }
        await createDoctor({ ...payload, userId: selectedUserId });
        setSuccessMsg(`Completed clinical profile for ${formData.fullName}.`);
      }
      await mutate();
      setIsModalOpen(false);
    } catch (err: any) {
      setFormError(err.response?.data?.message || err.message || 'Failed to save doctor profile.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (doc: any) => {
    try {
      await updateDoctor(doc.id, { isActive: !doc.isActive });
      setSuccessMsg(
        `${doc.fullName} ${!doc.isActive ? 'activated and available for appointments' : 'deactivated from appointment booking'}.`
      );
      await mutate();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update doctor status.');
    }
  };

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
        <div className="flex flex-wrap items-center gap-2">
          {doctors.some((d: any) => d.userId) && (
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Stethoscope className="w-4 h-4" />}
              onClick={openCompleteProfileModal}
            >
              Complete Doctor Profile
            </Button>
          )}
        </div>
      </div>

      {successMsg && (
        <Alert type="success" message={successMsg} dismissible onDismiss={() => setSuccessMsg(null)} />
      )}

      {incompleteDoctors.length > 0 && (
        <div className="bg-amber-50 border-l-4 border-amber-500 p-4 rounded-r-xl flex items-center justify-between text-xs text-amber-900">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>{incompleteDoctors.length} doctor(s)</strong> have incomplete clinical profiles (missing specialty, fee, or schedule).
            </span>
          </div>
          <Button size="sm" variant="outline" onClick={openCompleteProfileModal}>
            Complete Now
          </Button>
        </div>
      )}

      {/* Table Card */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Medical Specialist Roster</CardTitle>
            <CardDescription>Physician fee schedules applied during reception appointment booking</CardDescription>
          </div>
          <span className="text-xs font-semibold text-gray-500">{doctors.length} Doctors in Roster</span>
        </CardHeader>

        {isLoading ? (
          <TableSkeleton rows={4} cols={6} />
        ) : doctors.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Physician</TableHead>
                <TableHead>Specialty</TableHead>
                <TableHead>Available Days</TableHead>
                <TableHead align="right">Consultation Fee</TableHead>
                <TableHead align="center">Profile & Status</TableHead>
                <TableHead align="right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {doctors.map((doc: any) => (
                <TableRow key={doc.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                        <Stethoscope className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-gray-900">{doc.fullName}</div>
                        <div className="text-xs text-gray-400">
                          {doc.phone || doc.email || 'No contact'}
                          {doc.username ? ` • @${doc.username}` : ''}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    {doc.specialization ? (
                      <span className="bg-teal-50 text-teal-800 text-xs font-semibold px-2.5 py-1 rounded-md border border-teal-100">
                        {doc.specialization}
                      </span>
                    ) : (
                      <span className="text-xs text-amber-700 font-medium">Not configured</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5 text-xs text-gray-600">
                      <Calendar className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span>
                        {Array.isArray(doc.availableDays) && doc.availableDays.length > 0
                          ? doc.availableDays.join(', ')
                          : 'Schedule not set'}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell isMoney>
                    <span className="font-bold text-teal-800">{formatMoney(doc.consultationFee || 0)}</span>
                  </TableCell>
                  <TableCell align="center">
                    <div className="flex flex-col items-center gap-1">
                      <Badge variant={doc.isActive ? 'paid' : 'cancelled'}>
                        {doc.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                      {!doc.isProfileComplete ? (
                        <Badge variant="pending">Profile Incomplete</Badge>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 font-semibold">
                          <CheckCircle2 className="w-3 h-3" /> Complete
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell align="right">
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100 hover:text-teal-800 whitespace-nowrap"
                        leftIcon={<Edit2 className="w-3.5 h-3.5" />}
                        onClick={() => openEditModal(doc)}
                      >
                        Edit / Tariff
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className={
                          doc.isActive
                            ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 hover:text-rose-800'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800'
                        }
                        onClick={() => handleToggleActive(doc)}
                      >
                        {doc.isActive ? 'Deactivate' : 'Activate'}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <EmptyState
            title="No Doctors Registered"
            description="Create a staff member with the DOCTOR role in Staff & Users to add a doctor."
          />
        )}
      </Card>

      {/* Modal: Complete / Edit Doctor Profile */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingDoctor ? `Edit Doctor: ${editingDoctor.fullName}` : 'Complete Doctor Profile'}
        description="Configure clinical specialty, consultation tariff, and available days for an existing DOCTOR staff account"
      >
        <form onSubmit={handleSaveDoctor} className="space-y-4">
          {formError && <Alert type="error" message={formError} />}

          {!editingDoctor && (
            <Select
              label="Select Staff Doctor Account"
              required
              value={selectedUserId}
              onChange={(e) => {
                const uid = e.target.value;
                setSelectedUserId(uid);
                const matched: any = doctors.find((d: any) => d.userId === uid);
                if (matched) {
                  setFormData({
                    fullName: matched.fullName || '',
                    specialization: matched.specialization || '',
                    consultationFee: Number(matched.consultationFee || 1500),
                    phone: matched.phone || '',
                    email: matched.email || '',
                    availableDays:
                      Array.isArray(matched.availableDays) && matched.availableDays.length > 0
                        ? matched.availableDays.join(', ')
                        : 'Monday, Tuesday, Wednesday, Thursday, Friday, Saturday',
                  });
                }
              }}
            >
              <option value="">-- Choose DOCTOR Staff Account --</option>
              {doctors
                .filter((d: any) => d.userId)
                .map((d: any) => (
                  <option key={d.userId} value={d.userId}>
                    {d.fullName} (@{d.username}){!d.isProfileComplete ? ' — Incomplete' : ''}
                  </option>
                ))}
            </Select>
          )}

          <Input
            label="Full Name (With Title)"
            placeholder="e.g. Dr. Sarah Khan"
            required
            value={formData.fullName}
            onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Specialty / Department"
              placeholder="e.g. Cardiology"
              required
              value={formData.specialization}
              onChange={(e) => setFormData({ ...formData, specialization: e.target.value })}
            />
            <Input
              label="OPD Consultation Fee (Rs.)"
              type="number"
              required
              min={0}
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
              label="Email Address"
              type="email"
              placeholder="doctor@hms.local"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            />
          </div>

          <Input
            label="Available Duty Days (comma-separated)"
            placeholder="Monday, Tuesday, Wednesday, Thursday, Friday"
            required
            value={formData.availableDays}
            onChange={(e) => setFormData({ ...formData, availableDays: e.target.value })}
          />

          <div className="pt-4 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              Save Profile & Tariff
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
