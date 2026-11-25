'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getStoredToken, getStoredRole, getRoleDashboard } from '@/lib/auth';
import { Spinner } from '@/components/ui/Spinner';

export default function RootPage() {
  const router = useRouter();

  useEffect(() => {
    const token = getStoredToken();
    const role = getStoredRole();

    if (token && role) {
      router.replace(getRoleDashboard(role));
    } else {
      router.replace('/login');
    }
  }, [router]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-4">
      <Spinner size="lg" color="teal" />
      <p className="text-sm font-medium text-gray-500 animate-pulse">
        Initializing Hospital Management System...
      </p>
    </div>
  );
}
