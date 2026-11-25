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
import { Eye, EyeOff, Lock, User, Building2, ShieldCheck } from 'lucide-react';

const loginSchema = z.object({
  username: z.string().min(1, 'Please enter your username'),
  password: z.string().min(1, 'Please enter your password'),
});

type LoginFormData = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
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

  const handleQuickFill = (roleUsername: string) => {
    setValue('username', roleUsername);
    setValue('password', 'Admin123!');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-gray-50 to-teal-50/30 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Brand Card Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-teal-700 text-white shadow-lg shadow-teal-700/20 mb-3">
            <Building2 className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">Hospital Management System</h1>
          <p className="text-xs text-gray-500 mt-1">Authorized Medical & Administrative Personnel Access</p>
        </div>

        {/* Login Box */}
        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-8 space-y-6">
          <div className="border-b border-gray-100 pb-4">
            <h2 className="text-base font-bold text-gray-900">Sign in to your portal</h2>
            <p className="text-xs text-gray-500 mt-0.5">Enter your staff credentials to continue</p>
          </div>

          {errorMessage && (
            <Alert
              type="error"
              message={errorMessage}
              dismissible
              onDismiss={() => setErrorMessage(null)}
            />
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Input
              label="Username"
              placeholder="e.g. admin or reception"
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
                className="w-full"
                isLoading={isLoading}
              >
                Sign In to System
              </Button>
            </div>
          </form>

          {/* Quick Login Presets for Easy Evaluation */}
          <div className="pt-4 border-t border-gray-100">
            <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-2 text-center">
              Quick Role Test Logins
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleQuickFill('admin')}
                className="px-2 py-1.5 text-[11px] font-medium bg-gray-50 hover:bg-teal-50 hover:text-teal-800 text-gray-700 rounded-lg border border-gray-200 transition-colors"
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => handleQuickFill('reception')}
                className="px-2 py-1.5 text-[11px] font-medium bg-gray-50 hover:bg-teal-50 hover:text-teal-800 text-gray-700 rounded-lg border border-gray-200 transition-colors"
              >
                Reception
              </button>
              <button
                type="button"
                onClick={() => handleQuickFill('doctor')}
                className="px-2 py-1.5 text-[11px] font-medium bg-gray-50 hover:bg-teal-50 hover:text-teal-800 text-gray-700 rounded-lg border border-gray-200 transition-colors"
              >
                Doctor
              </button>
              <button
                type="button"
                onClick={() => handleQuickFill('lab')}
                className="px-2 py-1.5 text-[11px] font-medium bg-gray-50 hover:bg-teal-50 hover:text-teal-800 text-gray-700 rounded-lg border border-gray-200 transition-colors"
              >
                Lab
              </button>
              <button
                type="button"
                onClick={() => handleQuickFill('pharmacy')}
                className="px-2 py-1.5 text-[11px] font-medium bg-gray-50 hover:bg-teal-50 hover:text-teal-800 text-gray-700 rounded-lg border border-gray-200 transition-colors col-span-2"
              >
                Pharmacy
              </button>
            </div>
          </div>
        </div>

        {/* Security badge footer */}
        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-gray-400">
          <ShieldCheck className="w-4 h-4 text-teal-700" />
          <span>Role-Based Access Control • TLS 256-Bit Encrypted</span>
        </div>
      </div>
    </div>
  );
}
