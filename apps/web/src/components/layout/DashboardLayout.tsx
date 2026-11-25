'use client';

import React, { useState, useEffect } from 'react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { Role, User } from '@/types';
import { getStoredRole, getStoredUser, getCurrentUser } from '@/lib/auth';

interface DashboardLayoutProps {
  children: React.ReactNode;
  requiredRole?: Role;
}

export function DashboardLayout({ children, requiredRole }: DashboardLayoutProps) {
  const [role, setRole] = useState<Role>(requiredRole || 'RECEPTION');
  const [user, setUser] = useState<User | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  useEffect(() => {
    const currentRole = getStoredRole();
    if (currentRole) {
      setRole(currentRole);
    }
    const storedUser = getStoredUser();
    if (storedUser) {
      setUser(storedUser);
    } else {
      getCurrentUser().then((u) => {
        if (u) {
          setUser(u);
          if (u.role) setRole(u.role);
        }
      });
    }
  }, []);

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans">
      {/* Mobile Sidebar Overlay */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-gray-900/60 z-30 md:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Sidebar for Desktop & Mobile Drawer */}
      <div
        className={`fixed md:static inset-y-0 left-0 z-40 transform transition-transform duration-200 ease-in-out md:translate-x-0 ${
          mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <Sidebar
          role={role}
          userFullName={user?.fullName || user?.username}
        />
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <TopBar
          role={role}
          userFullName={user?.fullName || user?.username}
          onToggleSidebar={() => setMobileSidebarOpen((prev) => !prev)}
        />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
