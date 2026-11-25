import React from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';

export default function ReceptionLayout({ children }: { children: React.ReactNode }) {
  return <DashboardLayout requiredRole="RECEPTION">{children}</DashboardLayout>;
}
