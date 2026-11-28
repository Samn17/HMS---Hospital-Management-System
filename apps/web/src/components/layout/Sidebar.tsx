'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Role } from '@/types';
import {
  LayoutDashboard,
  Users,
  Stethoscope,
  Settings,
  UserPlus,
  Search,
  Calendar,
  ListOrdered,
  FlaskConical,
  Pill,
  LogOut,
  Building2,
  Bed,
  DoorClosed,
  FileText,
  BarChart3,
} from 'lucide-react';
import { logout } from '@/lib/auth';

interface SidebarProps {
  role: Role;
  userFullName?: string;
  className?: string;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

export function Sidebar({ role, userFullName, className }: SidebarProps) {
  const pathname = usePathname();

  const roleNavItems: Record<Role, NavItem[]> = {
    ADMIN: [
      { label: 'Overview', href: '/admin', icon: <LayoutDashboard className="w-5 h-5" /> },
      { label: 'Wards', href: '/admin/wards', icon: <Building2 className="w-5 h-5" /> },
      { label: 'Rooms', href: '/admin/rooms', icon: <DoorClosed className="w-5 h-5" /> },
      { label: 'Beds', href: '/admin/beds', icon: <Bed className="w-5 h-5" /> },
      { label: 'Staff & Users', href: '/admin/users', icon: <Users className="w-5 h-5" /> },
      { label: 'Doctors & Fees', href: '/admin/doctors', icon: <Stethoscope className="w-5 h-5" /> },
      { label: 'Audit Logs', href: '/admin/audit', icon: <FileText className="w-5 h-5" /> },
      { label: 'Collections Report', href: '/admin/reports', icon: <BarChart3 className="w-5 h-5" /> },
      { label: 'System Settings', href: '/admin/settings', icon: <Settings className="w-5 h-5" /> },
    ],
    RECEPTION: [
      { label: 'Dashboard', href: '/reception', icon: <LayoutDashboard className="w-5 h-5" /> },
      { label: 'Search Patients', href: '/reception/patients', icon: <Search className="w-5 h-5" /> },
      { label: 'Register Patient', href: '/reception/patients/new', icon: <UserPlus className="w-5 h-5" /> },
      { label: 'Book Appointment', href: '/reception/appointments', icon: <Calendar className="w-5 h-5" /> },
      { label: "Today's Queue", href: '/reception/appointments/queue', icon: <ListOrdered className="w-5 h-5" /> },
      { label: 'Wards & Beds', href: '/reception/admissions', icon: <Bed className="w-5 h-5" /> },
    ],
    DOCTOR: [
      { label: "Today's Patients", href: '/doctor', icon: <LayoutDashboard className="w-5 h-5" /> },
    ],
    LAB: [
      { label: 'Lab Orders', href: '/lab', icon: <FlaskConical className="w-5 h-5" /> },
    ],
    PHARMACY: [
      { label: 'Point of Sale', href: '/pharmacy', icon: <Pill className="w-5 h-5" /> },
    ],
  };

  const navItems = roleNavItems[role] || [];

  return (
    <aside
      className={cn(
        'w-64 bg-gray-900 text-gray-100 flex flex-col h-screen shrink-0 border-r border-gray-800 select-none z-30',
        className
      )}
    >
      {/* Brand Header */}
      <div className="h-16 px-6 flex items-center gap-3 border-b border-gray-800">
        <div className="w-9 h-9 rounded-lg bg-teal-700 flex items-center justify-center text-white font-bold shadow-md">
          <Building2 className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-sm font-bold tracking-tight text-white flex items-center gap-1.5">
            HMS <span className="text-[10px] bg-teal-900/80 text-teal-300 font-mono px-1.5 py-0.5 rounded border border-teal-700/50">PRO</span>
          </h1>
          <p className="text-[11px] text-gray-400 capitalize">{role.toLowerCase()} Portal</p>
        </div>
      </div>

      {/* Nav List */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
          Main Menu
        </div>
        {navItems.map((item) => {
          const isActive = pathname === item.href || (item.href !== `/${role.toLowerCase()}` && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all group',
                isActive
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'text-gray-300 hover:bg-gray-800 hover:text-white'
              )}
            >
              <span className={cn('shrink-0 transition-transform group-hover:scale-105', isActive ? 'text-white' : 'text-gray-400 group-hover:text-gray-200')}>
                {item.icon}
              </span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* User Session Footer */}
      <div className="p-3 border-t border-gray-800 bg-gray-950/40">
        <div className="flex items-center justify-between px-2 py-2 rounded-lg">
          <div className="truncate pr-2">
            <p className="text-xs font-semibold text-white truncate">{userFullName || 'Staff Member'}</p>
            <p className="text-[11px] text-teal-400 font-medium uppercase tracking-wider">{role}</p>
          </div>
          <button
            onClick={() => logout()}
            title="Sign out"
            className="p-2 text-gray-400 hover:text-red-400 hover:bg-gray-800 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
