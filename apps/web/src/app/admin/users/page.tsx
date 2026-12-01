'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import { api } from '@/lib/api';
import { User, Role } from '@/types';
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { UserPlus, CheckCircle, XCircle, Edit2 } from 'lucide-react';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

export default function UsersManagementPage() {
  const { data: users, isLoading, mutate } = useSWR<User[]>('/users', fetcher);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Create / Edit user form state
  const [formData, setFormData] = useState({
    username: '',
    fullName: '',
    email: '',
    role: 'RECEPTION' as Role,
    password: '',
  });

  const openCreateModal = () => {
    setEditingUser(null);
    setFormError(null);
    setFormData({ username: '', fullName: '', email: '', role: 'RECEPTION', password: '' });
    setIsModalOpen(true);
  };

  const openEditModal = (u: User) => {
    setEditingUser(u);
    setFormError(null);
    setFormData({
      username: u.username,
      fullName: u.fullName,
      email: u.email || '',
      role: u.role,
      password: '',
    });
    setIsModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);
    setSuccessMsg(null);

    try {
      if (editingUser) {
        await api.patch(`/users/${editingUser.id}`, {
          fullName: formData.fullName.trim(),
          email: formData.email.trim() || undefined,
          role: formData.role,
        });
        setSuccessMsg(
          formData.role === 'DOCTOR'
            ? `Updated "${formData.fullName}" and synchronized with Doctors & Consultation Fees.`
            : `Updated staff account "${formData.fullName}".`
        );
      } else {
        await api.post('/users', formData);
        setSuccessMsg(
          formData.role === 'DOCTOR'
            ? `Created "${formData.fullName}" and automatically added them to Doctors & Consultation Fees.`
            : `Created staff account "${formData.fullName}".`
        );
      }
      await mutate();
      setIsModalOpen(false);
    } catch (err: any) {
      setFormError(err.response?.data?.message || 'Failed to save user. Ensure username is unique.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (user: User) => {
    try {
      await api.patch(`/users/${user.id}`, { isActive: !user.isActive });
      await mutate();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Unable to update user status.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight">Staff & User Management</h2>
          <p className="text-xs text-gray-500 mt-1">
            Primary directory for all staff and doctor accounts. Users assigned the DOCTOR role automatically sync to Doctors & Consultation Fees.
          </p>
        </div>
        <Button variant="primary" size="sm" leftIcon={<UserPlus className="w-4 h-4" />} onClick={openCreateModal}>
          Add Staff Member
        </Button>
      </div>

      {successMsg && (
        <Alert type="success" message={successMsg} dismissible onDismiss={() => setSuccessMsg(null)} />
      )}

      {/* Users Table */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>System Accounts</CardTitle>
            <CardDescription>All registered staff across 5 portals</CardDescription>
          </div>
          <span className="text-xs font-semibold text-gray-500">{users?.length || 0} Registered Users</span>
        </CardHeader>

        {isLoading ? (
          <TableSkeleton rows={5} cols={5} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Staff Member</TableHead>
                <TableHead>Username</TableHead>
                <TableHead>Role</TableHead>
                <TableHead align="center">Account Status</TableHead>
                <TableHead align="right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users?.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <div className="font-semibold text-gray-900">{u.fullName}</div>
                    <div className="text-xs text-gray-400">{u.email || 'No email configured'}</div>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded text-gray-700">{u.username}</span>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        u.role === 'ADMIN'
                          ? 'purple'
                          : u.role === 'DOCTOR'
                          ? 'teal'
                          : u.role === 'RECEPTION'
                          ? 'info'
                          : 'neutral'
                      }
                    >
                      {u.role}
                    </Badge>
                  </TableCell>
                  <TableCell align="center">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded-full ${
                        u.isActive
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-red-50 text-red-700 border border-red-200'
                      }`}
                    >
                      {u.isActive ? (
                        <>
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-600" /> Active
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5 text-red-600" /> Inactive
                        </>
                      )}
                    </span>
                  </TableCell>
                  <TableCell align="right">
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100 hover:text-teal-800"
                        leftIcon={<Edit2 className="w-3.5 h-3.5" />}
                        onClick={() => openEditModal(u)}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className={
                          u.isActive
                            ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 hover:text-rose-800'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800'
                        }
                        onClick={() => handleToggleStatus(u)}
                      >
                        {u.isActive ? 'Deactivate' : 'Activate'}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Modal: Create / Edit Staff User */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingUser ? `Edit Staff Member: ${editingUser.fullName}` : 'Add New Staff Member'}
        description={
          editingUser
            ? 'Update name, email, or assigned role. Changes to DOCTOR accounts sync automatically.'
            : 'Create credentials and assign one of the 5 hospital role portals.'
        }
      >
        <form onSubmit={handleSaveUser} className="space-y-4">
          {formError && <Alert type="error" message={formError} />}

          <Input
            label="Full Name"
            placeholder="e.g. Dr. Ayesha Ahmed"
            required
            value={formData.fullName}
            onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Username"
              placeholder="e.g. ayesha.ahmed"
              required
              disabled={Boolean(editingUser)}
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
            />

            <Select
              label="Assigned Role"
              required
              value={formData.role}
              onChange={(e) => setFormData({ ...formData, role: e.target.value as Role })}
            >
              <option value="RECEPTION">RECEPTION</option>
              <option value="DOCTOR">DOCTOR</option>
              <option value="LAB">LAB</option>
              <option value="PHARMACY">PHARMACY</option>
              <option value="ADMIN">ADMIN</option>
            </Select>
          </div>

          {formData.role === 'DOCTOR' && (
            <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-900">
              A linked doctor profile will automatically appear in <strong>Doctors & Consultation Fees</strong> where you can configure specialty, schedule, and fee.
            </div>
          )}

          <Input
            label="Email Address (Optional)"
            type="email"
            placeholder="staff@hms.local"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
          />

          {!editingUser && (
            <Input
              label="Initial Password"
              type="password"
              placeholder="••••••••••••"
              required
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              hint="Minimum 8 characters with at least one letter and number"
            />
          )}

          <div className="pt-4 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {editingUser ? 'Save Changes' : 'Save Staff User'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
