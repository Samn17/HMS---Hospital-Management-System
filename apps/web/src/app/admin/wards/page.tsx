'use client';

import React, { useState } from 'react';
import { useWards, createWard, updateWard, deleteWard } from '@/lib/hooks/useWards';
import { Ward, WardType } from '@/types';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { TableSkeleton } from '@/components/ui/Skeleton';
import {
  Building2,
  PlusCircle,
  Search,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  Bed,
  Layers,
  DoorClosed,
} from 'lucide-react';

const WARD_TYPES: { value: string; label: string }[] = [
  { value: 'GENERAL_MALE', label: 'General Male' },
  { value: 'GENERAL_FEMALE', label: 'General Female' },
  { value: 'SEMI_PRIVATE', label: 'Semi-Private' },
  { value: 'PRIVATE', label: 'Private Suite' },
  { value: 'ICU', label: 'ICU (Intensive Care)' },
  { value: 'EMERGENCY', label: 'Emergency Observation' },
  { value: 'PEDIATRIC', label: 'Pediatric' },
  { value: 'MATERNITY', label: 'Maternity' },
  { value: 'GENERAL', label: 'General' },
];

export default function AdminWardsPage() {
  const { wards, isLoading, mutate } = useWards();

  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingWard, setEditingWard] = useState<Ward | null>(null);
  const [deletingWard, setDeletingWard] = useState<Ward | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    type: 'GENERAL_MALE',
    description: '',
    isActive: true,
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const resetForm = () => {
    setFormData({
      name: '',
      code: '',
      type: 'GENERAL_MALE',
      description: '',
      isActive: true,
    });
    setEditingWard(null);
    setActionError(null);
  };

  const openAddModal = () => {
    resetForm();
    setIsAddModalOpen(true);
  };

  const openEditModal = (ward: Ward) => {
    setEditingWard(ward);
    setFormData({
      name: ward.name,
      code: ward.code,
      type: ward.type,
      description: ward.description || '',
      isActive: ward.isActive,
    });
    setActionError(null);
  };

  const handleCreateOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.code.trim()) {
      setActionError('Ward Name and Ward Code are required.');
      return;
    }

    setIsSubmitting(true);
    setActionError(null);

    try {
      if (editingWard) {
        await updateWard(editingWard.id, formData);
        setActionSuccess(`Ward "${formData.name}" updated successfully.`);
        setEditingWard(null);
      } else {
        await createWard(formData);
        setActionSuccess(`Ward "${formData.name}" created successfully.`);
        setIsAddModalOpen(false);
      }
      resetForm();
      await mutate();
    } catch (err: any) {
      setActionError(err.response?.data?.message || err.message || 'Operation failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (ward: Ward) => {
    try {
      await updateWard(ward.id, { isActive: !ward.isActive });
      setActionSuccess(`Ward "${ward.name}" ${!ward.isActive ? 'activated' : 'deactivated'}.`);
      await mutate();
    } catch (err: any) {
      setActionError(err.response?.data?.message || err.message || 'Failed to update status.');
    }
  };

  const handleDelete = async () => {
    if (!deletingWard) return;
    setIsSubmitting(true);
    setActionError(null);

    try {
      await deleteWard(deletingWard.id);
      setActionSuccess(`Ward "${deletingWard.name}" deleted successfully.`);
      setDeletingWard(null);
      await mutate();
    } catch (err: any) {
      setActionError(err.response?.data?.message || err.message || 'Failed to delete ward.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Stats calculation
  const totalWards = wards.length;
  const activeWards = wards.filter((w) => w.isActive).length;
  const totalRooms = wards.reduce((sum, w) => sum + (w.totalRooms || 0), 0);
  const totalBeds = wards.reduce((sum, w) => sum + (w.totalBeds || 0), 0);
  const availableBeds = wards.reduce((sum, w) => sum + (w.availableBeds || 0), 0);
  const occupiedBeds = wards.reduce((sum, w) => sum + (w.occupiedBeds || 0), 0);

  // Filtering
  const filteredWards = wards.filter((w) => {
    const matchesSearch =
      w.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      w.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (w.description && w.description.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesType = typeFilter === 'ALL' || w.type === typeFilter;
    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-teal-50 border border-teal-100 rounded-xl text-teal-800">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900 tracking-tight">Ward Management</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Configure hospital wards, monitor bed capacities, and organize clinical inpatient departments.
            </p>
          </div>
        </div>
        <Button
          variant="primary"
          size="sm"
          leftIcon={<PlusCircle className="w-4 h-4" />}
          onClick={openAddModal}
        >
          Add New Ward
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

      {/* Summary Statistics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <Card className="border-gray-200">
          <CardContent className="p-4">
            <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider block">
              Total Wards
            </span>
            <div className="text-2xl font-bold text-gray-900 mt-1 font-mono">{totalWards}</div>
            <span className="text-[10px] text-teal-700 font-medium mt-0.5 block">
              {activeWards} Active
            </span>
          </CardContent>
        </Card>

        <Card className="border-gray-200">
          <CardContent className="p-4">
            <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider block">
              Total Rooms
            </span>
            <div className="text-2xl font-bold text-gray-900 mt-1 font-mono">{totalRooms}</div>
            <span className="text-[10px] text-gray-500 font-medium mt-0.5 block">Across all wards</span>
          </CardContent>
        </Card>

        <Card className="border-gray-200">
          <CardContent className="p-4">
            <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider block">
              Total Beds
            </span>
            <div className="text-2xl font-bold text-gray-900 mt-1 font-mono">{totalBeds}</div>
            <span className="text-[10px] text-gray-500 font-medium mt-0.5 block">Capacity</span>
          </CardContent>
        </Card>

        <Card className="border-emerald-200 bg-emerald-50/20">
          <CardContent className="p-4">
            <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block">
              Available Beds
            </span>
            <div className="text-2xl font-black text-emerald-700 mt-1 font-mono">{availableBeds}</div>
            <span className="text-[10px] text-emerald-600 font-medium mt-0.5 block">Ready for Intake</span>
          </CardContent>
        </Card>

        <Card className="border-blue-200 bg-blue-50/20">
          <CardContent className="p-4">
            <span className="text-[11px] font-bold text-blue-800 uppercase tracking-wider block">
              Occupied Beds
            </span>
            <div className="text-2xl font-black text-blue-700 mt-1 font-mono">{occupiedBeds}</div>
            <span className="text-[10px] text-blue-600 font-medium mt-0.5 block">Active Inpatients</span>
          </CardContent>
        </Card>

        <Card className="border-amber-200 bg-amber-50/20">
          <CardContent className="p-4">
            <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider block">
              Cleaning Beds
            </span>
            <div className="text-2xl font-black text-amber-700 mt-1 font-mono">
              {wards.reduce((sum, w) => sum + (w.cleaningBeds || 0), 0)}
            </div>
            <span className="text-[10px] text-amber-600 font-medium mt-0.5 block">Sanitizing</span>
          </CardContent>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white p-4 rounded-xl border border-gray-100 shadow-xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Search wards by name, code, or description..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs border border-gray-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-700"
          />
        </div>
        <div className="w-full sm:w-48">
          <Select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="text-xs"
          >
            <option value="ALL">All Ward Types</option>
            {WARD_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Wards Table */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Hospital Wards Directory</CardTitle>
            <CardDescription>
              All configured clinical wards with live room allocations and bed occupancy statistics
            </CardDescription>
          </div>
          <Badge variant="neutral">{filteredWards.length} Wards</Badge>
        </CardHeader>
        {isLoading ? (
          <TableSkeleton rows={5} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ward Code & Name</TableHead>
                <TableHead>Ward Type</TableHead>
                <TableHead align="center">Rooms</TableHead>
                <TableHead align="center">Total Beds</TableHead>
                <TableHead align="center">Available</TableHead>
                <TableHead align="center">Occupied</TableHead>
                <TableHead align="center">Status</TableHead>
                <TableHead align="right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredWards.length > 0 ? (
                filteredWards.map((w) => (
                  <TableRow key={w.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold bg-teal-100 text-teal-800 px-2 py-0.5 rounded border border-teal-200">
                          {w.code}
                        </span>
                        <div>
                          <div className="font-bold text-gray-900">{w.name}</div>
                          {w.description && (
                            <div className="text-[11px] text-gray-400 truncate max-w-xs">
                              {w.description}
                            </div>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs font-medium text-gray-700 bg-gray-100 px-2 py-0.5 rounded">
                        {w.type.replace(/_/g, ' ')}
                      </span>
                    </TableCell>
                    <TableCell align="center">
                      <span className="font-mono text-xs font-semibold text-gray-800">
                        {w.totalRooms || 0}
                      </span>
                    </TableCell>
                    <TableCell align="center">
                      <span className="font-mono text-xs font-semibold text-gray-800">
                        {w.totalBeds || 0}
                      </span>
                    </TableCell>
                    <TableCell align="center">
                      <span className="font-mono text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                        {w.availableBeds || 0}
                      </span>
                    </TableCell>
                    <TableCell align="center">
                      <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                        {w.occupiedBeds || 0}
                      </span>
                    </TableCell>
                    <TableCell align="center">
                      <button
                        onClick={() => handleToggleStatus(w)}
                        className="cursor-pointer"
                        title="Click to toggle status"
                      >
                        <Badge variant={w.isActive ? 'paid' : 'neutral'}>
                          {w.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </button>
                    </TableCell>
                    <TableCell align="right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditModal(w)}
                          title="Edit Ward"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-gray-600 hover:text-teal-700" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setDeletingWard(w)}
                          title="Delete Ward"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-500 hover:text-red-700" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-xs text-gray-500">
                    No wards match your search criteria. Click &quot;Add New Ward&quot; to create one.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* CREATE / EDIT WARD MODAL */}
      <Modal
        isOpen={isAddModalOpen || Boolean(editingWard)}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditingWard(null);
        }}
        title={editingWard ? `Edit Ward: ${editingWard.name}` : 'Create New Inpatient Ward'}
        description="Configure ward details, code, and clinical classification."
      >
        <form onSubmit={handleCreateOrUpdate} className="space-y-4">
          {actionError && <Alert type="error" message={actionError} />}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Ward Name"
              placeholder="e.g. Intensive Care Unit"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />

            <Input
              label="Ward Code (Unique)"
              placeholder="e.g. ICU-01, GMW-01"
              required
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Ward Type"
              required
              value={formData.type}
              onChange={(e) => setFormData({ ...formData, type: e.target.value })}
            >
              {WARD_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>

            <Select
              label="Status"
              value={formData.isActive ? 'true' : 'false'}
              onChange={(e) => setFormData({ ...formData, isActive: e.target.value === 'true' })}
            >
              <option value="true">Active (Accepting Admissions)</option>
              <option value="false">Inactive (Suspended)</option>
            </Select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
              Description (Optional)
            </label>
            <textarea
              className="w-full text-xs p-2.5 border border-gray-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-700"
              rows={3}
              placeholder="e.g. Dedicated adult male inpatient unit located on the 1st Floor East Wing."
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
                setEditingWard(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {editingWard ? 'Save Changes' : 'Create Ward'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* DELETE CONFIRMATION MODAL */}
      <Modal
        isOpen={Boolean(deletingWard)}
        onClose={() => setDeletingWard(null)}
        title={`Delete Ward: ${deletingWard?.name}`}
        description="Verify dependencies before permanently deleting this ward."
      >
        <div className="space-y-4">
          {actionError && <Alert type="error" message={actionError} />}

          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
            <strong>Warning:</strong> A ward can only be deleted if it has no assigned rooms and no active patient admissions.
          </div>

          <p className="text-xs text-gray-600">
            Are you sure you want to delete ward <strong>{deletingWard?.name}</strong> (Code: <code>{deletingWard?.code}</code>)? This action cannot be undone.
          </p>

          <div className="pt-4 flex justify-end gap-2 border-t border-gray-100">
            <Button type="button" variant="outline" onClick={() => setDeletingWard(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              isLoading={isSubmitting}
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
