'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import { api } from '@/lib/api';
import { User, Role } from '@/types';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { UserPlus, Shield, CheckCircle, XCircle } from 'lucide-react';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

export default function UsersManagementPage() {
  const { data: users, error, isLoading, mutate } = useSWR<User[]>('/users', fetcher, {
    fallbackData: [
      { id: '1', username: 'admin', fullName: 'Dr. Tariq Mahmood (Admin)', email: 'admin@hms.local', role: 'ADMIN', isActive: true },
      { id: '2', username: 'reception', fullName: 'Fatima Noor (Reception Desk)', email: 'reception@hms.local', role: 'RECEPTION', isActive: true },
      { id: '3', username: 'doctor', fullName: 'Dr. Sarah Khan (Cardiologist)', email: 'sarah.khan@hms.local', role: 'DOCTOR', isActive: true },
      { id: '4', username: 'lab', fullName: 'Kamran Ali (Pathologist)', email: 'lab@hms.local', role: 'LAB', isActive: true },
      { id: '5', username: 'pharmacy', fullName: 'Zainab Bibi (Pharmacist)', email: 'pharmacy@hms.local', role: 'PHARMACY', isActive: true },
    ],
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // New user form state
  const [formData, setFormData] = useState({
    username: '',
    fullName: '',
    email: '',
    role: 'RECEPTION' as Role,
    password: '',
  });

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);

    try {
      await api.post('/users', formData);
      await mutate();
      setIsModalOpen(false);
      setFormData({ username: '', fullName: '', email: '', role: 'RECEPTION', password: '' });
    } catch (err: any) {
      setFormError(err.response?.data?.message || 'Failed to create user. Ensure username is unique.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (user: User) => {
    try {
      await api.patch(`/users/${user.id}`, { isActive: !user.isActive });
      mutate();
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
            Provision staff accounts, enforce role-based access control, and manage active directory status.
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          leftIcon={<UserPlus className="w-4 h-4" />}
          onClick={() => setIsModalOpen(true)}
        >
          Add Staff Member
        </Button>
      </div>

      {/* Users Table */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>System Accounts</CardTitle>
            <CardDescription>All registered staff across 5 portals</CardDescription>
          </div>
          <span className="text-xs font-semibold text-gray-500">
            {users?.length || 0} Registered Users
          </span>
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
                    <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded text-gray-700">
                      {u.username}
                    </span>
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
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleToggleStatus(u)}
                    >
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Modal: Create Staff User */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Add New Staff Member"
        description="Create credentials and assign one of the 5 hospital role portals."
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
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

          <Input
            label="Email Address (Optional)"
            type="email"
            placeholder="staff@hms.local"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
          />

          <Input
            label="Initial Password"
            type="password"
            placeholder="••••••••••••"
            required
            value={formData.password}
            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            hint="Minimum 8 characters with at least one letter and number"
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
              Save Staff User
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
