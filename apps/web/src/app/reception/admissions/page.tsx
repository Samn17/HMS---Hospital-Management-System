'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import { api } from '@/lib/api';
import {
  useBeds,
  createAdmission,
  transferBed,
  addAdmissionService,
  dischargePatient,
  updateBedStatus,
} from '@/lib/hooks/useAdmissions';
import { usePatients } from '@/lib/hooks/usePatients';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { formatMoney, formatDateTime } from '@/lib/utils';
import {
  Bed as BedIcon,
  UserCheck,
  Sparkles,
  ArrowRightLeft,
  Plus,
  DoorOpen,
  DollarSign,
  AlertCircle,
  Clock,
  UserPlus,
} from 'lucide-react';
import { Bed } from '@/types';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

export default function ReceptionAdmissionsPage() {
  const { beds, isLoading: loadingBeds, mutate: mutateBeds } = useBeds();
  const { patients } = usePatients();

  // Modals state
  const [admitModalOpen, setAdmitModalOpen] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [selectedBedId, setSelectedBedId] = useState('');
  const [admitNotes, setAdmitNotes] = useState('');

  // Active Bed Stay Management
  const [selectedBedForStay, setSelectedBedForStay] = useState<Bed | null>(null);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [newBedId, setNewBedId] = useState('');
  const [transferReason, setTransferReason] = useState('');

  // Add Service Modal
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [serviceDesc, setServiceDesc] = useState('');
  const [serviceCategory, setServiceCategory] = useState('NURSING');
  const [servicePrice, setServicePrice] = useState('');
  const [serviceQty, setServiceQty] = useState('1');

  // Status message
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Filter
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'AVAILABLE' | 'OCCUPIED' | 'CLEANING'>('ALL');

  // Fetch admission live charges when managing a stay
  const selectedPatientForStay = selectedBedForStay?.currentPatient?.id || null;
  const { data: activeAdmissionData, error: admissionError, mutate: mutateAdmission } = useSWR(
    selectedPatientForStay
      ? `/admissions/patient/${selectedPatientForStay}`
      : null,
    fetcher,
  );

  const resolvedAdmissionId = activeAdmissionData?.id || null;
  const { data: liveCharges, mutate: mutateCharges } = useSWR(
    resolvedAdmissionId ? `/admissions/${resolvedAdmissionId}/charges` : null,
    fetcher,
  );

  // Counts
  const totalBeds = beds?.length || 0;
  const availableBeds = beds?.filter((b: Bed) => b.status === 'AVAILABLE') || [];
  const occupiedBeds = beds?.filter((b: Bed) => b.status === 'OCCUPIED') || [];
  const cleaningBeds = beds?.filter((b: Bed) => b.status === 'CLEANING') || [];

  const filteredBeds = beds?.filter((b: Bed) => {
    if (statusFilter === 'ALL') return true;
    return b.status === statusFilter;
  }) || [];

  const handleOpenAdmitModal = (preselectedBedId?: string) => {
    if (preselectedBedId) {
      setSelectedBedId(preselectedBedId);
    } else if (availableBeds.length > 0) {
      setSelectedBedId(availableBeds[0].id);
    }
    setAdmitModalOpen(true);
  };

  const handleAdmitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId || !selectedBedId) {
      setActionError('Please select both a patient and an available bed.');
      return;
    }

    setIsSubmitting(true);
    setActionError(null);
    try {
      await createAdmission({
        patientId: selectedPatientId,
        bedId: selectedBedId,
        notes: admitNotes,
      });
      setActionSuccess('Patient admitted successfully! Bed stay opened.');
      setAdmitModalOpen(false);
      setSelectedPatientId('');
      setSelectedBedId('');
      setAdmitNotes('');
      await mutateBeds();
    } catch (err: any) {
      setActionError(err.response?.data?.message || 'Failed to admit patient.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMarkCleaned = async (bedId: string) => {
    try {
      await updateBedStatus(bedId, 'AVAILABLE');
      setActionSuccess('Bed marked as sanitized and AVAILABLE.');
      await mutateBeds();
    } catch (err: any) {
      setActionError(err.response?.data?.message || 'Failed to update bed status.');
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const admissionId = resolvedAdmissionId || (selectedBedForStay as any)?.currentStay?.admissionId;
    if (!admissionId || !newBedId) {
      setActionError('Please select a destination bed for the transfer.');
      return;
    }

    setIsSubmitting(true);
    setActionError(null);
    try {
      await transferBed(admissionId, {
        newBedId,
        reason: transferReason,
      });
      setActionSuccess('Patient transferred to new bed successfully.');
      setTransferModalOpen(false);
      setSelectedBedForStay(null);
      await mutateBeds();
    } catch (err: any) {
      setActionError(err.response?.data?.message || err.message || 'Bed transfer failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddServiceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const admissionId = resolvedAdmissionId || (selectedBedForStay as any)?.currentStay?.admissionId;
    if (!admissionId) {
      setActionError('Active admission record could not be found.');
      return;
    }

    setIsSubmitting(true);
    setActionError(null);
    try {
      await addAdmissionService(admissionId, {
        description: serviceDesc,
        category: serviceCategory,
        unitPrice: parseFloat(servicePrice),
        quantity: parseInt(serviceQty, 10) || 1,
      });
      setActionSuccess('Service/Procedure charge posted to patient account.');
      setServiceModalOpen(false);
      setServiceDesc('');
      setServicePrice('');
      await mutateCharges();
      await mutateAdmission();
    } catch (err: any) {
      setActionError(err.response?.data?.message || err.message || 'Failed to post service charge.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDischarge = async () => {
    const admissionId = resolvedAdmissionId || (selectedBedForStay as any)?.currentStay?.admissionId;
    if (!admissionId) {
      setActionError('Active admission record not found. Unable to discharge.');
      return;
    }
    if (!confirm('Are you sure you want to discharge this patient? Room rent will be finalized and added to the account.')) {
      return;
    }

    setIsSubmitting(true);
    setActionError(null);
    try {
      await dischargePatient(admissionId);
      setActionSuccess('Patient discharged successfully! Bed moved to CLEANING status.');
      setSelectedBedForStay(null);
      await mutateBeds();
    } catch (err: any) {
      setActionError(err.response?.data?.message || err.message || 'Discharge failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-gray-900 tracking-tight">Inpatient Wards & Bed Board</h2>
            <span className="bg-teal-100 text-teal-800 text-xs px-2.5 py-0.5 rounded-full font-bold">
              Ward Operations
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Real-time occupancy management, patient admission, inter-bed transfers, and discharge checkout.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="primary"
            size="sm"
            leftIcon={<UserPlus className="w-4 h-4" />}
            onClick={() => handleOpenAdmitModal()}
            disabled={availableBeds.length === 0}
          >
            Admit Patient
          </Button>
        </div>
      </div>

      {actionSuccess && (
        <Alert
          type="success"
          message={actionSuccess}
          dismissible
          onDismiss={() => setActionSuccess(null)}
        />
      )}

      {actionError && (
        <Alert
          type="error"
          message={actionError}
          dismissible
          onDismiss={() => setActionError(null)}
        />
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Bed Capacity</p>
              <h3 className="text-2xl font-bold text-gray-900 mt-1">{totalBeds}</h3>
              <span className="text-[11px] text-gray-500 font-medium">All wards & ICU</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-gray-50 text-gray-700 flex items-center justify-center">
              <BedIcon className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Available Beds</p>
              <h3 className="text-2xl font-bold text-emerald-700 mt-1">{availableBeds.length}</h3>
              <span className="text-[11px] text-emerald-600 font-medium">Ready for admission</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <UserCheck className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Currently Occupied</p>
              <h3 className="text-2xl font-bold text-blue-700 mt-1">{occupiedBeds.length}</h3>
              <span className="text-[11px] text-blue-600 font-medium">Inpatient admissions</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <Clock className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Under Cleaning</p>
              <h3 className="text-2xl font-bold text-amber-700 mt-1">{cleaningBeds.length}</h3>
              <span className="text-[11px] text-amber-600 font-medium">Sanitization required</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <Sparkles className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bed Board Grid & Filter */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full">
            <div>
              <CardTitle>Ward Bed Board</CardTitle>
              <CardDescription>Click any occupied bed to view live stay charges, transfer, or discharge</CardDescription>
            </div>
            <div className="flex items-center gap-1.5 bg-gray-100 p-1 rounded-xl">
              {(['ALL', 'AVAILABLE', 'OCCUPIED', 'CLEANING'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setStatusFilter(mode)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    statusFilter === mode
                      ? 'bg-white text-gray-900 shadow-xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {mode.charAt(0) + mode.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loadingBeds ? (
            <TableSkeleton rows={4} cols={4} />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredBeds.map((bed: Bed) => {
                const isOccupied = bed.status === 'OCCUPIED';
                const isAvailable = bed.status === 'AVAILABLE';
                const isCleaning = bed.status === 'CLEANING';

                return (
                  <div
                    key={bed.id}
                    className={`rounded-2xl border p-4.5 transition-all flex flex-col justify-between ${
                      isOccupied
                        ? 'border-blue-200 bg-blue-50/30 hover:border-blue-300'
                        : isAvailable
                        ? 'border-emerald-200 bg-emerald-50/20 hover:border-emerald-300'
                        : 'border-amber-200 bg-amber-50/30'
                    }`}
                  >
                    <div>
                      {/* Card Top: Bed Number and Badge */}
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-bold text-gray-900 text-base">{bed.bedNumber}</h4>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                isOccupied
                                  ? 'bg-blue-100 text-blue-800'
                                  : isAvailable
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {bed.status}
                            </span>
                          </div>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {bed.roomName || 'General Ward'} {bed.floor ? `• ${bed.floor}` : ''}
                          </p>
                        </div>
                        <span className="font-mono text-xs font-bold text-teal-800">
                          {formatMoney(bed.dailyRate)}/day
                        </span>
                      </div>

                      {/* Card Middle: Current Patient or Status info */}
                      <div className="mt-4 pt-3 border-t border-gray-100">
                        {isOccupied && bed.currentPatient ? (
                          <div className="space-y-1">
                            <p className="text-xs font-bold text-gray-900 truncate">
                              {bed.currentPatient.fullName}
                            </p>
                            <p className="text-[11px] text-gray-500 font-mono">
                              MR: {bed.currentPatient.mrNumber}
                            </p>
                          </div>
                        ) : isAvailable ? (
                          <p className="text-xs text-emerald-700 font-medium">Ready for new patient intake</p>
                        ) : (
                          <p className="text-xs text-amber-700 font-medium">Cleaning & sanitization in progress</p>
                        )}
                      </div>
                    </div>

                    {/* Card Bottom: Action Button */}
                    <div className="mt-4 pt-3 border-t border-gray-100">
                      {isOccupied ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full"
                          onClick={() => setSelectedBedForStay(bed)}
                        >
                          Manage Inpatient Stay
                        </Button>
                      ) : isAvailable ? (
                        <Button
                          size="sm"
                          variant="primary"
                          className="w-full"
                          onClick={() => handleOpenAdmitModal(bed.id)}
                        >
                          Admit Patient
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          className="w-full"
                          leftIcon={<Sparkles className="w-3.5 h-3.5" />}
                          onClick={() => handleMarkCleaned(bed.id)}
                        >
                          Mark as Ready
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ADMIT PATIENT MODAL */}
      <Modal
        isOpen={admitModalOpen}
        onClose={() => setAdmitModalOpen(false)}
        title="Admit Patient to Inpatient Ward"
        description="Assign patient to an available bed and open a daily rent tracking stay"
      >
        <form onSubmit={handleAdmitSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
              Select Patient
            </label>
            <select
              required
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              className="w-full rounded-lg border border-gray-300 p-2.5 text-xs focus:ring-2 focus:ring-teal-700 focus:outline-none"
            >
              <option value="">-- Choose Registered Patient --</option>
              {patients?.map((p: any) => (
                <option key={p.id} value={p.id}>
                  {p.fullName} ({p.mrNumber}) - Phone: {p.phone}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
              Select Available Bed
            </label>
            <select
              required
              value={selectedBedId}
              onChange={(e) => setSelectedBedId(e.target.value)}
              className="w-full rounded-lg border border-gray-300 p-2.5 text-xs focus:ring-2 focus:ring-teal-700 focus:outline-none"
            >
              <option value="">-- Choose Available Bed --</option>
              {availableBeds.map((b: Bed) => (
                <option key={b.id} value={b.id}>
                  {b.bedNumber} • {b.wardName ? `${b.wardName} - ` : ''}{b.roomName || 'Ward'} • {formatMoney(b.dailyRate)}/day
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
              Admission Notes / Admitting Diagnosis
            </label>
            <textarea
              rows={3}
              value={admitNotes}
              onChange={(e) => setAdmitNotes(e.target.value)}
              placeholder="e.g. Admitted under Dr. Tariq for post-op monitoring..."
              className="w-full rounded-lg border border-gray-300 p-2.5 text-xs focus:ring-2 focus:ring-teal-700 focus:outline-none"
            />
          </div>

          <div className="pt-3 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAdmitModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              Confirm Admission
            </Button>
          </div>
        </form>
      </Modal>

      {/* MANAGE STAY / LIVE CHARGES MODAL */}
      <Modal
        isOpen={Boolean(selectedBedForStay)}
        onClose={() => setSelectedBedForStay(null)}
        title={`Inpatient Stay: ${selectedBedForStay?.currentPatient?.fullName || 'Patient'}`}
        description={`Bed ${selectedBedForStay?.bedNumber} • ${selectedBedForStay?.roomName && selectedBedForStay.roomName !== 'undefined' ? selectedBedForStay.roomName : (selectedBedForStay as any)?.room?.name || 'General Ward'} • MR: ${selectedBedForStay?.currentPatient?.mrNumber || 'N/A'}`}
      >
        <div className="space-y-5">
          {/* Live Charges Breakdown */}
          <div className="bg-gray-50 rounded-xl p-4 border border-gray-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                Accrued Stay Charges
              </span>
              <span className="text-xs font-mono font-bold bg-teal-100 text-teal-800 px-2 py-0.5 rounded">
                Mode: 24-Hour Cycle
              </span>
            </div>

            {liveCharges ? (
              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-gray-600">
                  <span>Room Rent ({liveCharges.stays?.reduce((sum: number, s: any) => sum + s.daysCounted, 0)} days total)</span>
                  <span className="font-mono font-semibold">{formatMoney(liveCharges.totalRent)}</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>Services & Medication Added</span>
                  <span className="font-mono font-semibold">{formatMoney(liveCharges.totalServices)}</span>
                </div>
                <div className="pt-2 border-t border-gray-200 flex justify-between font-bold text-gray-900 text-sm">
                  <span>Live Grand Total:</span>
                  <span className="font-mono text-teal-800">{formatMoney(liveCharges.grandTotal)}</span>
                </div>
              </div>
            ) : admissionError || activeAdmissionData === null ? (
              <p className="text-xs text-amber-700">No active admission record found for this patient.</p>
            ) : (
              <p className="text-xs text-gray-400">Loading accrued rent...</p>
            )}
          </div>

          {/* Action Row */}
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<ArrowRightLeft className="w-4 h-4" />}
              onClick={() => setTransferModalOpen(true)}
            >
              Transfer Bed
            </Button>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => setServiceModalOpen(true)}
            >
              Add Service Charge
            </Button>
          </div>

          {/* Discharge Action */}
          <div className="pt-3 border-t border-gray-100 flex justify-between items-center">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedBedForStay(null)}
            >
              Close
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<DoorOpen className="w-4 h-4" />}
              isLoading={isSubmitting}
              onClick={handleDischarge}
            >
              Discharge Patient
            </Button>
          </div>
        </div>
      </Modal>

      {/* TRANSFER BED MODAL */}
      <Modal
        isOpen={transferModalOpen}
        onClose={() => setTransferModalOpen(false)}
        title="Transfer Patient Bed"
        description="Closes the current stay segment and opens a new segment with the new bed tariff"
      >
        <form onSubmit={handleTransferSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
              Select New Bed
            </label>
            <select
              required
              value={newBedId}
              onChange={(e) => setNewBedId(e.target.value)}
              className="w-full rounded-lg border border-gray-300 p-2.5 text-xs focus:ring-2 focus:ring-teal-700 focus:outline-none"
            >
              <option value="">-- Choose Target Available Bed --</option>
              {availableBeds
                .filter((b: Bed) => b.id !== selectedBedForStay?.id)
                .map((b: Bed) => (
                  <option key={b.id} value={b.id}>
                    {b.bedNumber} • {b.wardName ? `${b.wardName} - ` : ''}{b.roomName || 'Ward'} • {formatMoney(b.dailyRate)}/day
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
              Transfer Reason
            </label>
            <Input
              placeholder="e.g. Shifted from General Ward to Private Deluxe"
              value={transferReason}
              onChange={(e) => setTransferReason(e.target.value)}
            />
          </div>

          <div className="pt-3 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setTransferModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              Complete Transfer
            </Button>
          </div>
        </form>
      </Modal>

      {/* ADD SERVICE MODAL */}
      <Modal
        isOpen={serviceModalOpen}
        onClose={() => setServiceModalOpen(false)}
        title="Add Inpatient Service / Procedure"
        description="Posts an authorized service charge to this inpatient stay and patient account"
      >
        <form onSubmit={handleAddServiceSubmit} className="space-y-4">
          <Input
            label="Service / Procedure Description"
            placeholder="e.g. Oxygen Therapy 12 hrs, Dressing, Injection administration"
            required
            value={serviceDesc}
            onChange={(e) => setServiceDesc(e.target.value)}
          />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
                Category
              </label>
              <select
                value={serviceCategory}
                onChange={(e) => setServiceCategory(e.target.value)}
                className="w-full rounded-lg border border-gray-300 p-2.5 text-xs focus:ring-2 focus:ring-teal-700 focus:outline-none"
              >
                <option value="NURSING">Nursing Care</option>
                <option value="PROCEDURE">Clinical Procedure</option>
                <option value="MEDICATION">IV / Ward Medicine</option>
                <option value="EQUIPMENT">Equipment / Monitor</option>
                <option value="CONSULTATION">Specialist Visit</option>
              </select>
            </div>

            <Input
              label="Quantity"
              type="number"
              min="1"
              required
              value={serviceQty}
              onChange={(e) => setServiceQty(e.target.value)}
            />
          </div>

          <Input
            label="Unit Price (Rs.)"
            type="number"
            min="0"
            required
            placeholder="e.g. 1500"
            value={servicePrice}
            onChange={(e) => setServicePrice(e.target.value)}
          />

          <div className="pt-3 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setServiceModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              Add Service Charge
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
