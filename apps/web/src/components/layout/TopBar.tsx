'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { usePatientSearch } from '@/lib/hooks/usePatients';
import { Search, User, Menu, X, ArrowRight, ShieldCheck, Stethoscope, KeyRound, CheckCircle2 } from 'lucide-react';
import { Role } from '@/types';
import { getStoredUser } from '@/lib/auth';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { api } from '@/lib/api';

interface TopBarProps {
  role: Role;
  userFullName?: string;
  onToggleSidebar?: () => void;
}

export function TopBar({ role, userFullName, onToggleSidebar }: TopBarProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Change Password Modal
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const { patients, isLoading } = usePatientSearch(searchQuery);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirm password do not match.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters long.');
      return;
    }

    setPasswordLoading(true);
    setPasswordError(null);
    setPasswordSuccess(null);

    try {
      const storedUser = getStoredUser();
      await api.post('/auth/change-password', {
        userId: storedUser?.id,
        currentPassword,
        newPassword,
      });
      setPasswordSuccess('Password changed successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => {
        setPasswordModalOpen(false);
        setPasswordSuccess(null);
      }, 1500);
    } catch (err: any) {
      setPasswordError(err.response?.data?.message || 'Failed to update password.');
    } finally {
      setPasswordLoading(false);
    }
  };

  // Close search dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectPatient = (patientId: string) => {
    setIsOpen(false);
    setSearchQuery('');
    if (role === 'RECEPTION') {
      router.push(`/reception/patients/${patientId}`);
    } else {
      router.push(`/reception/patients/${patientId}`);
    }
  };

  return (
    <header className="h-16 bg-white border-b border-gray-100 flex items-center justify-between px-6 sticky top-0 z-20 shadow-xs">
      {/* Mobile/Tablet Menu Button */}
      <div className="flex items-center gap-3">
        {onToggleSidebar && (
          <button
            onClick={onToggleSidebar}
            className="md:hidden p-2 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors"
            aria-label="Toggle navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}

        {/* Global Patient Search for Reception, Admin, Doctor */}
        <div ref={containerRef} className="relative w-72 sm:w-96">
          <div className="relative">
            <input
              type="text"
              placeholder="Search MR#, CNIC, Phone, Name... (Ctrl+/)"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setIsOpen(true);
              }}
              onFocus={() => {
                if (searchQuery.trim().length >= 2) setIsOpen(true);
              }}
              className="w-full bg-gray-50 border border-gray-200 rounded-lg pl-9 pr-8 py-2 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700 focus:border-teal-700 transition-all text-gray-800 placeholder-gray-400"
            />
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5 pointer-events-none" />
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setIsOpen(false);
                }}
                className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Search Dropdown Results */}
          {isOpen && searchQuery.trim().length >= 2 && (
            <div className="absolute left-0 mt-1 w-full bg-white rounded-xl shadow-xl border border-gray-100 overflow-hidden z-50">
              <div className="px-3 py-2 bg-gray-50 border-b border-gray-100 text-[11px] font-semibold text-gray-500 uppercase tracking-wider flex justify-between">
                <span>Matching Patients</span>
                {isLoading && <span className="text-teal-700 animate-pulse">Searching...</span>}
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-gray-50">
                {patients && patients.length > 0 ? (
                  patients.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => handleSelectPatient(p.id)}
                      className="w-full text-left px-4 py-3 hover:bg-teal-50/50 flex items-center justify-between group transition-colors"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-xs text-gray-900 group-hover:text-teal-700 transition-colors">
                            {p.fullName}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 text-[10px] font-mono font-bold">
                            {p.mrNumber}
                          </span>
                        </div>
                        <div className="text-[11px] text-gray-500 flex items-center gap-3 mt-0.5">
                          <span>{p.phone}</span>
                          {p.cnic && <span>CNIC: {p.cnic}</span>}
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-gray-300 group-hover:text-teal-700 transition-transform group-hover:translate-x-0.5" />
                    </button>
                  ))
                ) : (
                  <div className="p-4 text-center text-xs text-gray-500">
                    {isLoading ? 'Searching database...' : 'No patients found matching query.'}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Header Status / User Info */}
      <div className="flex items-center gap-4">
        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-gray-50 rounded-lg border border-gray-200/60 text-xs text-gray-600">
          <ShieldCheck className="w-3.5 h-3.5 text-teal-700" />
          <span className="font-medium text-gray-900">HMS Production</span>
          <span className="text-gray-300">|</span>
          <span className="font-mono text-gray-500">v1.0</span>
        </div>

        <div className="flex items-center gap-2.5 pl-2 border-l border-gray-200">
          <button
            type="button"
            onClick={() => setPasswordModalOpen(true)}
            title="Change Password"
            className="p-1.5 text-gray-400 hover:text-teal-700 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <KeyRound className="w-4 h-4" />
          </button>
          <div className="w-8 h-8 rounded-full bg-teal-700/10 text-teal-700 flex items-center justify-center font-bold text-xs border border-teal-700/20">
            {role === 'DOCTOR' ? <Stethoscope className="w-4 h-4" /> : <User className="w-4 h-4" />}
          </div>
          <div className="hidden sm:block text-left">
            <p className="text-xs font-semibold text-gray-800 leading-tight">
              {userFullName || 'Hospital Staff'}
            </p>
            <p className="text-[10px] text-gray-500 capitalize">{role.toLowerCase()}</p>
          </div>
        </div>
      </div>

      {/* CHANGE PASSWORD MODAL */}
      <Modal
        isOpen={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        title="Change Security Password"
        description="Update your credentials for authentication and audit accountability"
      >
        <form onSubmit={handleChangePassword} className="space-y-4">
          {passwordSuccess && (
            <Alert type="success" message={passwordSuccess} />
          )}
          {passwordError && (
            <Alert type="error" message={passwordError} dismissible onDismiss={() => setPasswordError(null)} />
          )}

          <Input
            label="Current Password"
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />

          <Input
            label="New Password (min 8 characters)"
            type="password"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />

          <Input
            label="Confirm New Password"
            type="password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />

          <div className="pt-3 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPasswordModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={passwordLoading}
              leftIcon={<CheckCircle2 className="w-4 h-4" />}
            >
              Update Password
            </Button>
          </div>
        </form>
      </Modal>
    </header>
  );
}
