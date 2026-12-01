'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { login } from '@/lib/auth';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import {
  Eye,
  EyeOff,
  Lock,
  User,
  Building2,
  ShieldCheck,
  Stethoscope,
  FlaskConical,
  Pill,
  ClipboardList,
} from 'lucide-react';

const loginSchema = z.object({
  username: z.string().min(1, 'Please enter your username'),
  password: z.string().min(1, 'Please enter your password'),
});

type LoginFormData = z.infer<typeof loginSchema>;

const PORTAL_ROLES = [
  { id: 'ADMIN', label: 'Admin', icon: ShieldCheck },
  { id: 'RECEPTION', label: 'Reception', icon: ClipboardList },
  { id: 'DOCTOR', label: 'Doctor', icon: Stethoscope },
  { id: 'LAB', label: 'Lab', icon: FlaskConical },
  { id: 'PHARMACY', label: 'Pharmacy', icon: Pill },
] as const;

export default function LoginPage() {
  const router = useRouter();
  const [selectedPortal, setSelectedPortal] = useState<string>('ADMIN');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: '',
      password: '',
    },
  });

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const res = await login({
        username: data.username.trim(),
        password: data.password,
      });
      router.push(res.redirectUrl);
    } catch (err: any) {
      if (err.response?.status === 401) {
        setErrorMessage('Invalid username or password. Please try again.');
      } else if (err.response?.status === 403) {
        setErrorMessage('This account is currently inactive. Please contact the Hospital Administrator.');
      } else {
        setErrorMessage(
          err.response?.data?.message || 'Unable to connect to the authentication service. Please ensure the backend is running.'
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  const activePortalLabel = PORTAL_ROLES.find((r) => r.id === selectedPortal)?.label || 'Staff';

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-gray-200 border-t-4 border-t-teal-700 p-7 sm:p-8 space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3.5 pb-4 border-b border-gray-100">
          <div className="w-11 h-11 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-gray-900 tracking-tight">Hospital Management System</h1>
            <p className="text-xs text-gray-500">Sign in to {activePortalLabel} Portal</p>
          </div>
        </div>

        {/* Department / Portal Selector */}
        <div>
          <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-2">
            Hospital Portals
          </p>
          <div className="grid grid-cols-5 gap-1.5">
            {PORTAL_ROLES.map((portal) => {
              const Icon = portal.icon;
              const isSelected = selectedPortal === portal.id;
              return (
                <button
                  key={portal.id}
                  type="button"
                  onClick={() => setSelectedPortal(portal.id)}
                  className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl border text-[11px] font-semibold transition-all ${
                    isSelected
                      ? 'bg-teal-50 border-teal-600 text-teal-800 shadow-xs'
                      : 'bg-gray-50/70 border-gray-200 text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isSelected ? 'text-teal-700' : 'text-gray-400'}`} />
                  <span>{portal.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {errorMessage && (
          <Alert
            type="error"
            message={errorMessage}
            dismissible
            onDismiss={() => setErrorMessage(null)}
          />
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Username"
            placeholder="Enter your username"
            leftIcon={<User className="w-4 h-4" />}
            autoComplete="username"
            required
            autoFocus
            error={errors.username?.message}
            {...register('username')}
          />

          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            placeholder="••••••••••••"
            leftIcon={<Lock className="w-4 h-4" />}
            autoComplete="current-password"
            required
            error={errors.password?.message}
            rightIcon={
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="text-gray-400 hover:text-gray-600 focus:outline-none"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            }
            {...register('password')}
          />

          <div className="pt-1">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full"
              isLoading={isLoading}
            >
              Sign In
            </Button>
          </div>
        </form>

        {/* Footer */}
        <div className="pt-3 border-t border-gray-100 flex items-center justify-center gap-2 text-[11px] text-gray-400">
          <ShieldCheck className="w-3.5 h-3.5 text-teal-700" />
          <span>Role-Based Access Control • Authorized Staff Only</span>
        </div>
      </div>
    </div>
  );
}
