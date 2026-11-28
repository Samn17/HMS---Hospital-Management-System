'use client';

import React, { useState } from 'react';
import { useWards, useRooms, createRoom, updateRoom, deleteRoom } from '@/lib/hooks/useWards';
import { Room, Ward } from '@/types';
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
  DoorClosed,
  PlusCircle,
  Search,
  Edit2,
  Trash2,
  Building2,
  Layers,
  Bed,
} from 'lucide-react';

const ROOM_TYPES = [
  { value: 'GENERAL', label: 'General Ward Room' },
  { value: 'SEMI_PRIVATE', label: 'Semi-Private Room' },
  { value: 'PRIVATE', label: 'Private Room' },
  { value: 'ICU', label: 'Intensive Care Unit' },
  { value: 'EMERGENCY', label: 'Emergency Bay' },
  { value: 'ISOLATION', label: 'Isolation Room' },
  { value: 'DELUXE', label: 'Deluxe Suite' },
];

export default function AdminRoomsPage() {
  const { wards } = useWards();

  const [selectedWardFilter, setSelectedWardFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const { rooms, isLoading, mutate } = useRooms(selectedWardFilter);

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [deletingRoom, setDeletingRoom] = useState<Room | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    wardId: '',
    type: 'GENERAL',
    floor: 'Ground Floor',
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
      wardId: wards.length > 0 ? wards[0].id : '',
      type: 'GENERAL',
      floor: 'Ground Floor',
      description: '',
      isActive: true,
    });
    setEditingRoom(null);
    setActionError(null);
  };

  const openAddModal = () => {
    resetForm();
    if (selectedWardFilter !== 'ALL') {
      setFormData((prev) => ({ ...prev, wardId: selectedWardFilter }));
    } else if (wards.length > 0) {
      setFormData((prev) => ({ ...prev, wardId: wards[0].id }));
    }
    setIsAddModalOpen(true);
  };

  const openEditModal = (room: Room) => {
    setEditingRoom(room);
    setFormData({
      name: room.name,
      code: room.code || '',
      wardId: room.wardId || (room.ward?.id || ''),
      type: room.type || 'GENERAL',
      floor: room.floor || 'Ground Floor',
      description: room.description || '',
      isActive: room.isActive,
    });
    setActionError(null);
  };

  const handleCreateOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setActionError('Room Name / Number is required.');
      return;
    }

    setIsSubmitting(true);
    setActionError(null);

    try {
      if (editingRoom) {
        await updateRoom(editingRoom.id, formData);
        setActionSuccess(`Room "${formData.name}" updated successfully.`);
        setEditingRoom(null);
      } else {
        await createRoom(formData);
        setActionSuccess(`Room "${formData.name}" created successfully.`);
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

  const handleToggleStatus = async (room: Room) => {
    try {
      await updateRoom(room.id, { isActive: !room.isActive });
      setActionSuccess(`Room "${room.name}" ${!room.isActive ? 'activated' : 'deactivated'}.`);
      await mutate();
    } catch (err: any) {
      setActionError(err.response?.data?.message || err.message || 'Failed to update status.');
    }
  };

  const handleDelete = async () => {
    if (!deletingRoom) return;
    setIsSubmitting(true);
    setActionError(null);

    try {
      await deleteRoom(deletingRoom.id);
      setActionSuccess(`Room "${deletingRoom.name}" deleted successfully.`);
      setDeletingRoom(null);
      await mutate();
    } catch (err: any) {
      setActionError(err.response?.data?.message || err.message || 'Failed to delete room.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Helper to find ward name
  const getWardName = (room: Room) => {
    if (room.ward?.name) return room.ward.name;
    const found = wards.find((w) => w.id === room.wardId);
    return found?.name || 'General Ward';
  };

  // Filtering
  const filteredRooms = rooms.filter((r) => {
    const matchesSearch =
      r.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.code && r.code.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (r.floor && r.floor.toLowerCase().includes(searchTerm.toLowerCase())) ||
      getWardName(r).toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-teal-50 border border-teal-100 rounded-xl text-teal-800">
            <DoorClosed className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900 tracking-tight">Room Management</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Organize rooms under wards, assign floor levels, and oversee bed allocations.
            </p>
          </div>
        </div>
        <Button
          variant="primary"
          size="sm"
          leftIcon={<PlusCircle className="w-4 h-4" />}
          onClick={openAddModal}
        >
          Add New Room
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
      <div className="flex flex-col sm:flex-row gap-3 bg-white p-4 rounded-xl border border-gray-100 shadow-xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Search rooms by name, code, floor, or ward..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs border border-gray-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-700"
          />
        </div>
        <div className="w-full sm:w-64">
          <Select
            value={selectedWardFilter}
            onChange={(e) => setSelectedWardFilter(e.target.value)}
            className="text-xs"
          >
            <option value="ALL">All Hospital Wards</option>
            {wards.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.code})
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Rooms Table */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Configured Hospital Rooms</CardTitle>
            <CardDescription>
              Inpatient rooms classified by assigned ward, floor number, and bed capacity
            </CardDescription>
          </div>
          <Badge variant="neutral">{filteredRooms.length} Rooms</Badge>
        </CardHeader>
        {isLoading ? (
          <TableSkeleton rows={5} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Room Name / #</TableHead>
                <TableHead>Assigned Ward</TableHead>
                <TableHead>Room Type</TableHead>
                <TableHead>Floor</TableHead>
                <TableHead align="center">Total Beds</TableHead>
                <TableHead align="center">Available</TableHead>
                <TableHead align="center">Occupied</TableHead>
                <TableHead align="center">Status</TableHead>
                <TableHead align="right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredRooms.length > 0 ? (
                filteredRooms.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <div>
                        <div className="font-bold text-gray-900 flex items-center gap-2">
                          {r.name}
                          {r.code && (
                            <span className="font-mono text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.2 rounded">
                              {r.code}
                            </span>
                          )}
                        </div>
                        {r.description && (
                          <div className="text-[11px] text-gray-400 truncate max-w-xs">
                            {r.description}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="font-medium text-xs text-teal-900 bg-teal-50 px-2.5 py-1 rounded-full border border-teal-100">
                        {getWardName(r)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs text-gray-700 bg-gray-100 px-2 py-0.5 rounded">
                        {r.type.replace(/_/g, ' ')}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs text-gray-600">{r.floor || 'Ground Floor'}</span>
                    </TableCell>
                    <TableCell align="center">
                      <span className="font-mono text-xs font-semibold text-gray-900">
                        {r.totalBeds || 0}
                      </span>
                    </TableCell>
                    <TableCell align="center">
                      <span className="font-mono text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                        {r.availableBeds || 0}
                      </span>
                    </TableCell>
                    <TableCell align="center">
                      <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                        {r.occupiedBeds || 0}
                      </span>
                    </TableCell>
                    <TableCell align="center">
                      <button
                        onClick={() => handleToggleStatus(r)}
                        className="cursor-pointer"
                        title="Click to toggle status"
                      >
                        <Badge variant={r.isActive ? 'paid' : 'neutral'}>
                          {r.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </button>
                    </TableCell>
                    <TableCell align="right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditModal(r)}
                          title="Edit Room"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-gray-600 hover:text-teal-700" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setDeletingRoom(r)}
                          title="Delete Room"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-500 hover:text-red-700" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-xs text-gray-500">
                    No rooms found. Select a different ward filter or click &quot;Add New Room&quot;.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* CREATE / EDIT ROOM MODAL */}
      <Modal
        isOpen={isAddModalOpen || Boolean(editingRoom)}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditingRoom(null);
        }}
        title={editingRoom ? `Edit Room: ${editingRoom.name}` : 'Add Inpatient Room'}
        description="Assign room to an existing ward and configure room classification."
      >
        <form onSubmit={handleCreateOrUpdate} className="space-y-4">
          {actionError && <Alert type="error" message={actionError} />}

          <div>
            <Select
              label="Select Ward *"
              required
              value={formData.wardId}
              onChange={(e) => setFormData({ ...formData, wardId: e.target.value })}
            >
              <option value="">-- Choose Ward --</option>
              {wards.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.code})
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Room Number / Name *"
              placeholder="e.g. Room 101, Bay A"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />

            <Input
              label="Room Code (Optional)"
              placeholder="e.g. RM-101"
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Room Type"
              required
              value={formData.type}
              onChange={(e) => setFormData({ ...formData, type: e.target.value })}
            >
              {ROOM_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>

            <Input
              label="Floor Number / Wing"
              placeholder="e.g. 1st Floor, Ground Floor"
              value={formData.floor}
              onChange={(e) => setFormData({ ...formData, floor: e.target.value })}
            />
          </div>

          <Select
            label="Room Status"
            value={formData.isActive ? 'true' : 'false'}
            onChange={(e) => setFormData({ ...formData, isActive: e.target.value === 'true' })}
          >
            <option value="true">Active (Open for Admissions)</option>
            <option value="false">Inactive (Maintenance / Closed)</option>
          </Select>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
              Description (Optional)
            </label>
            <textarea
              className="w-full text-xs p-2.5 border border-gray-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-700"
              rows={2}
              placeholder="e.g. 4-bed shared male recovery room with attached washroom."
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
                setEditingRoom(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {editingRoom ? 'Save Changes' : 'Create Room'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* DELETE CONFIRMATION MODAL */}
      <Modal
        isOpen={Boolean(deletingRoom)}
        onClose={() => setDeletingRoom(null)}
        title={`Delete Room: ${deletingRoom?.name}`}
        description="Verify room contents before permanent removal."
      >
        <div className="space-y-4">
          {actionError && <Alert type="error" message={actionError} />}

          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
            <strong>Safety Check:</strong> A room can only be deleted if it contains no registered beds.
          </div>

          <p className="text-xs text-gray-600">
            Are you sure you want to permanently delete room <strong>{deletingRoom?.name}</strong>?
          </p>

          <div className="pt-4 flex justify-end gap-2 border-t border-gray-100">
            <Button type="button" variant="outline" onClick={() => setDeletingRoom(null)}>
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
