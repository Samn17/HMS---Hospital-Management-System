import React from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';

export default function PharmacyLayout({ children }: { children: React.ReactNode }) {
  return <DashboardLayout requiredRole="PHARMACY">{children}</DashboardLayout>;
}
