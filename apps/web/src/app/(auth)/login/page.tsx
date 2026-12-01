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
  ArrowRight,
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
    <div
      className="min-h-screen relative overflow-hidden bg-gradient-to-br from-slate-900 via-teal-950 to-emerald-950 flex flex-col items-center justify-center p-4"
      style={{
        backgroundImage:
          'radial-gradient(rgba(45, 212, 191, 0.14) 1px, transparent 1px), linear-gradient(to bottom right, #0f172a, #042f2e, #022c22)',
        backgroundSize: '24px 24px, 100% 100%',
      }}
    >
      <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-teal-500/20 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-emerald-500/20 blur-3xl pointer-events-none" />

      <div className="relative z-10 w-full max-w-[460px] space-y-4">
        {/* Main Elevated Card */}
        <div className="bg-white rounded-3xl shadow-2xl shadow-black/40 border border-white/20 overflow-hidden">
          {/* Gradient Brand Banner */}
          <div className="bg-gradient-to-r from-teal-800 via-teal-700 to-emerald-700 px-7 py-6 text-white">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center shadow-inner shrink-0">
                <Building2 className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight leading-tight">
                  Hospital Management System
                </h1>
                <p className="text-xs text-teal-100/90 mt-0.5">
                  Clinical &amp; Administrative Operations
                </p>
              </div>
            </div>
          </div>

          {/* Card Body */}
          <div className="p-7 space-y-6">
            {/* Department / Portal Selector */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                  Select Portal
                </span>
                <span className="text-[11px] font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full border border-teal-100">
                  {activePortalLabel} Access
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {PORTAL_ROLES.map((portal) => {
                  const Icon = portal.icon;
                  const isSelected = selectedPortal === portal.id;
                  return (
                    <button
                      key={portal.id}
                      type="button"
                      onClick={() => setSelectedPortal(portal.id)}
                      className={`group flex flex-col items-center justify-center gap-1.5 py-2.5 px-1 rounded-2xl border text-[11px] font-semibold transition-all duration-150 ${
                        isSelected
                          ? 'bg-teal-50 border-teal-600 text-teal-900 ring-2 ring-teal-600/15 shadow-xs -translate-y-0.5'
                          : 'bg-slate-50/70 border-gray-200 text-gray-600 hover:bg-white hover:border-teal-300 hover:text-teal-800'
                      }`}
                    >
                      <div
                        className={`w-7 h-7 rounded-xl flex items-center justify-center transition-colors ${
                          isSelected
                            ? 'bg-teal-700 text-white shadow-xs'
                            : 'bg-white text-gray-500 border border-gray-200 group-hover:text-teal-700'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </div>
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
                placeholder="Enter your staff username"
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

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  className="w-full shadow-md shadow-teal-700/20"
                  isLoading={isLoading}
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                >
                  Sign In to {activePortalLabel}
                </Button>
              </div>
            </form>
          </div>
        </div>

        {/* Security Footer */}
        <div className="flex items-center justify-center gap-2 text-xs text-teal-200/80">
          <ShieldCheck className="w-4 h-4 text-teal-400" />
          <span>Role-Based Access Control • Authorized Medical Staff Only</span>
        </div>
      </div>
    </div>
  );
}
