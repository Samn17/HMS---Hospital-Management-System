'use client';

import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import { api } from '@/lib/api';
import { useWards, useRooms, createBed, updateBed, deleteBed } from '@/lib/hooks/useWards';
import { Bed, Room, BedStatus } from '@/types';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { formatMoney } from '@/lib/utils';
import {
  Bed as BedIcon,
  PlusCircle,
  Search,
  Edit2,
  Trash2,
  Building2,
  DoorClosed,
  CheckCircle2,
  Sparkles,
  AlertCircle,
} from 'lucide-react';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

export default function AdminBedsPage() {
  const { wards } = useWards();

  // Filters
  const [selectedWardFilter, setSelectedWardFilter] = useState('ALL');
  const [selectedRoomFilter, setSelectedRoomFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Fetch rooms for filters and form
  const { rooms } = useRooms(selectedWardFilter !== 'ALL' ? selectedWardFilter : undefined);

  // Fetch beds with SWR
  const bedsQueryUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (selectedWardFilter !== 'ALL') params.append('wardId', selectedWardFilter);
    if (selectedRoomFilter !== 'ALL') params.append('roomId', selectedRoomFilter);
    if (statusFilter !== 'ALL') params.append('status', statusFilter);
    const qs = params.toString();
    return qs ? `/beds?${qs}` : '/beds';
  }, [selectedWardFilter, selectedRoomFilter, statusFilter]);

  const { data: beds, error, isLoading, mutate: mutateBeds } = useSWR<Bed[]>(bedsQueryUrl, fetcher);

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingBed, setEditingBed] = useState<Bed | null>(null);
  const [deletingBed, setDeletingBed] = useState<Bed | null>(null);

  // Form State
  const [formWardId, setFormWardId] = useState('');
  const [formData, setFormData] = useState({
    bedNumber: '',
    roomId: '',
    dailyRate: 1200,
    status: 'AVAILABLE' as BedStatus,
    description: '',
    isActive: true,
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Filtered rooms inside form modal based on selected ward in form
  const formRooms = useMemo(() => {
    if (!formWardId) return rooms;
    return rooms.filter((r) => r.wardId === formWardId || (!r.wardId && formWardId === wards[0]?.id));
  }, [rooms, formWardId, wards]);

  const resetForm = () => {
    const defaultWard = wards[0]?.id || '';
    setFormWardId(defaultWard);
    setFormData({
      bedNumber: '',
      roomId: rooms[0]?.id || '',
      dailyRate: 1200,
      status: 'AVAILABLE',
      description: '',
      isActive: true,
    });
    setEditingBed(null);
    setActionError(null);
  };

  const openAddModal = () => {
    resetForm();
    if (selectedWardFilter !== 'ALL') {
      setFormWardId(selectedWardFilter);
    }
    if (selectedRoomFilter !== 'ALL') {
      setFormData((prev) => ({ ...prev, roomId: selectedRoomFilter }));
    }
    setIsAddModalOpen(true);
  };

  const openEditModal = (bed: Bed) => {
    setEditingBed(bed);
    const wardId = bed.wardId || (bed.room as any)?.wardId || (wards[0]?.id || '');
    setFormWardId(wardId);
    setFormData({
      bedNumber: bed.bedNumber,
      roomId: bed.roomId,
      dailyRate: bed.dailyRate || 1000,
      status: bed.status === 'OCCUPIED' ? 'AVAILABLE' : bed.status, // Prevent OCCUPIED in dropdown
      description: bed.description || '',
      isActive: bed.isActive !== false,
    });
    setActionError(null);
  };

  const handleCreateOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.bedNumber.trim() || !formData.roomId) {
      setActionError('Bed Number and Room are required.');
      return;
    }

    setIsSubmitting(true);
    setActionError(null);

    try {
      if (editingBed) {
        // Prevent setting OCCUPIED manually
        const payloadToUpdate = { ...formData };
        if (editingBed.status === 'OCCUPIED') {
          // Keep current status if it was occupied
          delete (payloadToUpdate as any).status;
        }
        await updateBed(editingBed.id, payloadToUpdate);
        setActionSuccess(`Bed "${formData.bedNumber}" updated successfully.`);
        setEditingBed(null);
      } else {
        await createBed(formData);
        setActionSuccess(`Bed "${formData.bedNumber}" registered successfully.`);
        setIsAddModalOpen(false);
      }
      resetForm();
      await mutateBeds();
    } catch (err: any) {
      setActionError(err.response?.data?.message || err.message || 'Operation failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (bed: Bed) => {
    try {
      await updateBed(bed.id, { isActive: !bed.isActive });
      setActionSuccess(`Bed "${bed.bedNumber}" ${!bed.isActive ? 'activated' : 'deactivated'}.`);
      await mutateBeds();
    } catch (err: any) {
      setActionError(err.response?.data?.message || err.message || 'Failed to update bed status.');
    }
  };

  const handleDelete = async () => {
    if (!deletingBed) return;
    setIsSubmitting(true);
    setActionError(null);

    try {
      await deleteBed(deletingBed.id);
      setActionSuccess(`Bed "${deletingBed.bedNumber}" deleted successfully.`);
      setDeletingBed(null);
      await mutateBeds();
    } catch (err: any) {
      setActionError(err.response?.data?.message || err.message || 'Failed to delete bed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const bedList = beds || [];

  // Client-side text search
  const filteredBeds = bedList.filter((b) => {
    const matchesSearch =
      b.bedNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (b.roomName && b.roomName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (b.wardName && b.wardName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (b.currentPatient?.fullName && b.currentPatient.fullName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (b.currentPatient?.mrNumber && b.currentPatient.mrNumber.toLowerCase().includes(searchTerm.toLowerCase()));
    return matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-teal-50 border border-teal-100 rounded-xl text-teal-800">
            <BedIcon className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900 tracking-tight">Bed Management</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Register patient beds, set daily rates, monitor live occupancy, and track sanitization status.
            </p>
          </div>
        </div>
        <Button
          variant="primary"
          size="sm"
          leftIcon={<PlusCircle className="w-4 h-4" />}
          onClick={openAddModal}
        >
          Add New Bed
        </Button>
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

      {/* Filter and Search Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-white p-4 rounded-xl border border-gray-100 shadow-xs">
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Search bed #, patient name, MR#..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-700"
          />
        </div>

        <div>
          <Select
            value={selectedWardFilter}
            onChange={(e) => {
              setSelectedWardFilter(e.target.value);
              setSelectedRoomFilter('ALL'); // reset room filter when ward changes
            }}
            className="text-xs"
          >
            <option value="ALL">All Wards</option>
            {wards.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.code})
              </option>
            ))}
          </Select>
        </div>

        <div>
          <Select
            value={selectedRoomFilter}
            onChange={(e) => setSelectedRoomFilter(e.target.value)}
            className="text-xs"
          >
            <option value="ALL">All Rooms</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} {r.floor ? `(${r.floor})` : ''}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs"
          >
            <option value="ALL">All Bed Statuses</option>
            <option value="AVAILABLE">Available</option>
            <option value="OCCUPIED">Occupied</option>
            <option value="CLEANING">Cleaning / Sanitizing</option>
            <option value="INACTIVE">Inactive</option>
          </Select>
        </div>
      </div>

      {/* Beds Table */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Hospital Bed Inventory</CardTitle>
            <CardDescription>
              Comprehensive bed directory with daily tariff rates and live inpatient occupancy status
            </CardDescription>
          </div>
          <Badge variant="neutral">{filteredBeds.length} Beds</Badge>
        </CardHeader>
        {isLoading ? (
          <TableSkeleton rows={6} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Bed Number</TableHead>
                <TableHead>Ward & Room</TableHead>
                <TableHead align="right">Daily Rate (PKR)</TableHead>
                <TableHead align="center">Bed Status</TableHead>
                <TableHead>Current Inpatient</TableHead>
                <TableHead align="center">Active</TableHead>
                <TableHead align="right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredBeds.length > 0 ? (
                filteredBeds.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold bg-teal-100 text-teal-800 px-2.5 py-1 rounded border border-teal-200">
                          {b.bedNumber}
                        </span>
                      </div>
                      {b.description && (
                        <p className="text-[11px] text-gray-400 mt-0.5 truncate max-w-xs">
                          {b.description}
                        </p>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="text-xs">
                        <strong className="text-gray-900 block font-semibold">
                          {b.roomName || 'General Room'}
                        </strong>
                        <span className="text-gray-500 text-[11px]">
                          {b.wardName || 'General Ward'} {b.floor ? `• ${b.floor}` : ''}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell align="right">
                      <span className="font-mono text-xs font-bold text-teal-800">
                        {formatMoney(b.dailyRate)}/day
                      </span>
                    </TableCell>
                    <TableCell align="center">
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${
                          b.status === 'AVAILABLE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : b.status === 'OCCUPIED'
                            ? 'bg-blue-100 text-blue-800'
                            : b.status === 'CLEANING'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {b.status}
                      </span>
                    </TableCell>
                    <TableCell>
                      {b.status === 'OCCUPIED' && b.currentPatient ? (
                        <div className="text-xs">
                          <p className="font-bold text-gray-900 truncate">
                            {b.currentPatient.fullName}
                          </p>
                          <span className="font-mono text-[10px] text-teal-700 bg-teal-50 px-1.5 py-0.2 rounded">
                            {b.currentPatient.mrNumber}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400 italic">None</span>
                      )}
                    </TableCell>
                    <TableCell align="center">
                      <button
                        onClick={() => handleToggleActive(b)}
                        className="cursor-pointer"
                        title="Click to toggle bed active state"
                      >
                        <Badge variant={b.isActive !== false ? 'paid' : 'neutral'}>
                          {b.isActive !== false ? 'Active' : 'Inactive'}
                        </Badge>
                      </button>
                    </TableCell>
                    <TableCell align="right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditModal(b)}
                          title="Edit Bed"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-gray-600 hover:text-teal-700" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setDeletingBed(b)}
                          title="Delete Bed"
                          disabled={b.status === 'OCCUPIED'}
                        >
                          <Trash2
                            className={`w-3.5 h-3.5 ${
                              b.status === 'OCCUPIED'
                                ? 'text-gray-300 cursor-not-allowed'
                                : 'text-red-500 hover:text-red-700'
                            }`}
                          />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-xs text-gray-500">
                    No beds found matching your current filters. Click &quot;Add New Bed&quot; to register a bed.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* CREATE / EDIT BED MODAL */}
      <Modal
        isOpen={isAddModalOpen || Boolean(editingBed)}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditingBed(null);
        }}
        title={editingBed ? `Edit Bed: ${editingBed.bedNumber}` : 'Register New Inpatient Bed'}
        description="Assign bed to a room, set tariff rates, and set operational readiness."
      >
        <form onSubmit={handleCreateOrUpdate} className="space-y-4">
          {actionError && <Alert type="error" message={actionError} />}

          {editingBed && editingBed.status === 'OCCUPIED' && (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-800">
              <strong>Notice:</strong> This bed is currently OCCUPIED by patient{' '}
              <strong>{editingBed.currentPatient?.fullName || 'Inpatient'}</strong>. Occupancy is managed strictly through the reception admission and discharge workflows.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Select
                label="Filter Rooms by Ward"
                value={formWardId}
                onChange={(e) => setFormWardId(e.target.value)}
              >
                <option value="">-- All Wards --</option>
                {wards.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.code})
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <Select
                label="Select Room *"
                required
                value={formData.roomId}
                onChange={(e) => setFormData({ ...formData, roomId: e.target.value })}
              >
                <option value="">-- Choose Room --</option>
                {formRooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} {r.floor ? `(${r.floor})` : ''}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Bed Number / Identifier *"
              placeholder="e.g. Bed-01, ICU-B1"
              required
              value={formData.bedNumber}
              onChange={(e) => setFormData({ ...formData, bedNumber: e.target.value.toUpperCase() })}
            />

            <Input
              label="Daily Tariff Rent (PKR) *"
              type="number"
              step="50"
              min="0"
              required
              value={formData.dailyRate}
              onChange={(e) => setFormData({ ...formData, dailyRate: Number(e.target.value) })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Bed Status"
              required
              value={formData.status}
              disabled={editingBed?.status === 'OCCUPIED'}
              onChange={(e) => setFormData({ ...formData, status: e.target.value as BedStatus })}
            >
              <option value="AVAILABLE">AVAILABLE (Ready for Admission)</option>
              <option value="CLEANING">CLEANING (Under Sanitization)</option>
              <option value="INACTIVE">INACTIVE (Out of Service)</option>
            </Select>

            <Select
              label="Active Status"
              value={formData.isActive ? 'true' : 'false'}
              onChange={(e) => setFormData({ ...formData, isActive: e.target.value === 'true' })}
            >
              <option value="true">Active (Visible on Bed Board)</option>
              <option value="false">Inactive (Hidden from Reception)</option>
            </Select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
              Description / Notes (Optional)
            </label>
            <textarea
              className="w-full text-xs p-2.5 border border-gray-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-700"
              rows={2}
              placeholder="e.g. Electric fowler bed with central oxygen port and cardiac monitor hookup."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </div>

          <div className="pt-4 flex justify-end gap-2 border-t border-gray-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsAddModalOpen(false);
                setEditingBed(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {editingBed ? 'Save Changes' : 'Register Bed'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* DELETE CONFIRMATION MODAL */}
      <Modal
        isOpen={Boolean(deletingBed)}
        onClose={() => setDeletingBed(null)}
        title={`Delete Bed: ${deletingBed?.bedNumber}`}
        description="Verify bed occupancy status before deleting."
      >
        <div className="space-y-4">
          {actionError && <Alert type="error" message={actionError} />}

          {deletingBed?.status === 'OCCUPIED' ? (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
              <strong>Action Blocked:</strong> Bed <strong>{deletingBed.bedNumber}</strong> is currently occupied by patient <strong>{deletingBed.currentPatient?.fullName || 'Active Inpatient'}</strong>. You cannot delete an occupied bed. Discharge or transfer the patient first.
            </div>
          ) : (
            <p className="text-xs text-gray-600">
              Are you sure you want to permanently delete bed <strong>{deletingBed?.bedNumber}</strong> from room <strong>{deletingBed?.roomName}</strong>? This action cannot be undone.
            </p>
          )}

          <div className="pt-4 flex justify-end gap-2 border-t border-gray-100">
            <Button type="button" variant="outline" onClick={() => setDeletingBed(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              isLoading={isSubmitting}
              disabled={deletingBed?.status === 'OCCUPIED'}
              onClick={handleDelete}
            >
              Confirm Delete
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
