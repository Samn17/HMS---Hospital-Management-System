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
  BedDouble,
} from 'lucide-react';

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

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-slate-50">
      {/* Left Brand & Clinical Overview Panel */}
      <div className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-teal-900 via-teal-800 to-slate-900 text-white p-12 relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-teal-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-emerald-400/10 blur-3xl pointer-events-none" />

        {/* Top Brand */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center">
            <Building2 className="w-6 h-6 text-teal-200" />
          </div>
          <div>
            <div className="text-lg font-black tracking-tight flex items-center gap-2">
              HMS <span className="text-[10px] bg-teal-500/30 text-teal-100 px-2 py-0.5 rounded-full font-semibold border border-teal-400/30">PRO</span>
            </div>
            <p className="text-xs text-teal-200/80">Hospital Management System</p>
          </div>
        </div>

        {/* Middle Hero & Features */}
        <div className="relative z-10 space-y-8 max-w-lg">
          <div className="space-y-3">
            <h1 className="text-3xl font-black tracking-tight leading-tight">
              Unified Clinical &amp; Hospital Operations Portal
            </h1>
            <p className="text-sm text-teal-100/80 leading-relaxed">
              Streamlined workflows connecting Reception, Physicians, Diagnostic Laboratory, Pharmacy Dispensary, and Inpatient Wards in real time.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-white/10 border border-white/10 backdrop-blur-xs space-y-1.5">
              <Stethoscope className="w-5 h-5 text-teal-300" />
              <div className="text-xs font-bold">OPD &amp; Consultations</div>
              <p className="text-[11px] text-teal-100/75">Vitals, clinical notes, e-prescriptions &amp; queues</p>
            </div>
            <div className="p-4 rounded-xl bg-white/10 border border-white/10 backdrop-blur-xs space-y-1.5">
              <FlaskConical className="w-5 h-5 text-teal-300" />
              <div className="text-xs font-bold">Diagnostic Lab</div>
              <p className="text-[11px] text-teal-100/75">Sample tracking, auto-flagging &amp; A4 reports</p>
            </div>
            <div className="p-4 rounded-xl bg-white/10 border border-white/10 backdrop-blur-xs space-y-1.5">
              <Pill className="w-5 h-5 text-teal-300" />
              <div className="text-xs font-bold">FEFO Pharmacy</div>
              <p className="text-[11px] text-teal-100/75">Batch expiry control, POS &amp; Rx fulfillment</p>
            </div>
            <div className="p-4 rounded-xl bg-white/10 border border-white/10 backdrop-blur-xs space-y-1.5">
              <BedDouble className="w-5 h-5 text-teal-300" />
              <div className="text-xs font-bold">Wards &amp; Billing</div>
              <p className="text-[11px] text-teal-100/75">Bed occupancy, accrued rent &amp; thermal receipts</p>
            </div>
          </div>
        </div>

        {/* Bottom Footer */}
        <div className="relative z-10 flex items-center gap-2 text-xs text-teal-200/75">
          <ShieldCheck className="w-4 h-4 text-teal-300" />
          <span>Role-Based Access Control • Audit-Logged Clinical Operations</span>
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="flex flex-col justify-center items-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          {/* Mobile Brand Header */}
          <div className="text-center lg:hidden">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-teal-700 text-white shadow-md mb-2">
              <Building2 className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-black text-gray-900 tracking-tight">Hospital Management System</h1>
            <p className="text-xs text-gray-500 mt-0.5">Authorized Personnel Access</p>
          </div>

          <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8 space-y-6">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-teal-700 bg-teal-50 px-2.5 py-1 rounded-full border border-teal-100">
                <ShieldCheck className="w-3.5 h-3.5" /> Staff Portal
              </span>
              <h2 className="text-xl font-bold text-gray-900 mt-3">Welcome back</h2>
              <p className="text-xs text-gray-500 mt-1">Sign in with your assigned staff username and password</p>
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

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  className="w-full"
                  isLoading={isLoading}
                >
                  Sign In to Portal
                </Button>
              </div>
            </form>
          </div>

          <p className="text-center text-[11px] text-gray-400">
            Authorized Medical &amp; Administrative Personnel Only
          </p>
        </div>
      </div>
    </div>
  );
}
