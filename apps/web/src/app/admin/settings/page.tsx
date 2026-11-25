'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import { api } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { Save, Building2, Clock, AlertTriangle, CheckCircle2 } from 'lucide-react';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

export default function SystemSettingsPage() {
  const { data: remoteSettings, mutate } = useSWR('/settings', fetcher, {
    fallbackData: {
      hospitalName: 'Al-Shifa Community Hospital & Medical Center',
      hospitalPhone: '+92 (021) 111-222-333',
      hospitalAddress: 'Plot 45-B, Healthcare Boulevard, Medical District, Karachi',
      rentMode: '24H',
      nearExpiryDays: 90,
      lowStockThreshold: 15,
      timezone: 'Asia/Karachi',
    },
  });

  const [settings, setSettings] = useState(
    remoteSettings || {
      hospitalName: 'Al-Shifa Community Hospital & Medical Center',
      hospitalPhone: '+92 (021) 111-222-333',
      hospitalAddress: 'Plot 45-B, Healthcare Boulevard, Medical District, Karachi',
      rentMode: '24H',
      nearExpiryDays: 90,
      lowStockThreshold: 15,
      timezone: 'Asia/Karachi',
    }
  );

  const [isSaving, setIsSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSuccessMessage(null);
    setErrorMessage(null);

    try {
      await api.post('/settings', settings);
      await mutate();
      setSuccessMessage('System configuration saved successfully.');
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || 'Failed to update settings.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs">
        <h2 className="text-xl font-bold text-gray-900 tracking-tight">Hospital System Settings</h2>
        <p className="text-xs text-gray-500 mt-1">
          Configure admission billing calculations, inventory thresholds, and facility details.
        </p>
      </div>

      {successMessage && (
        <Alert
          type="success"
          message={successMessage}
          dismissible
          onDismiss={() => setSuccessMessage(null)}
        />
      )}

      {errorMessage && (
        <Alert
          type="error"
          message={errorMessage}
          dismissible
          onDismiss={() => setErrorMessage(null)}
        />
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Hospital Identity */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-teal-700" />
              <div>
                <CardTitle>Hospital Branding & Receipts</CardTitle>
                <CardDescription>Printed on receipts, final bills, and prescription headers</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              label="Hospital Name"
              required
              value={settings.hospitalName}
              onChange={(e) => setSettings({ ...settings, hospitalName: e.target.value })}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Help Desk / Reception Contact"
                required
                value={settings.hospitalPhone}
                onChange={(e) => setSettings({ ...settings, hospitalPhone: e.target.value })}
              />

              <Input
                label="Default Timezone"
                disabled
                value={settings.timezone}
                hint="PRD standard: Asia/Karachi (UTC+5)"
              />
            </div>

            <Input
              label="Hospital Facility Address"
              required
              value={settings.hospitalAddress}
              onChange={(e) => setSettings({ ...settings, hospitalAddress: e.target.value })}
            />
          </CardContent>
        </Card>

        {/* Clinical & Billing Rules */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-teal-700" />
              <div>
                <CardTitle>Inpatient Room Rent Calculation Mode</CardTitle>
                <CardDescription>Controls nightly room rent accrual across bed stays</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <Select
              label="Room Rent Accrual Mode"
              required
              value={settings.rentMode}
              onChange={(e) => setSettings({ ...settings, rentMode: e.target.value })}
            >
              <option value="24H">24H Mode: Count each started 24-hour block (PRD Default)</option>
              <option value="CALENDAR">CALENDAR Mode: Count each calendar day touched</option>
            </Select>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-800 space-y-1">
              <p className="font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" /> Business Rule Note (PRD Section 11.3)
              </p>
              <p>
                In <strong>24H mode</strong>, stay duration is calculated as ceiling of hours divided by 24. A nightly
                background job recalculates room rent on open stays without modifying historical snapshots.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Pharmacy & Stock Alerts */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-600" />
              <div>
                <CardTitle>Pharmacy Inventory Alert Thresholds</CardTitle>
                <CardDescription>Automated flags on Pharmacy POS and stock register</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Near-Expiry Alert (Days)"
                type="number"
                required
                value={settings.nearExpiryDays}
                onChange={(e) => setSettings({ ...settings, nearExpiryDays: Number(e.target.value) })}
                hint="Highlight batches expiring within N days (Default: 90)"
              />

              <Input
                label="Low-Stock Threshold (Units)"
                type="number"
                required
                value={settings.lowStockThreshold}
                onChange={(e) => setSettings({ ...settings, lowStockThreshold: Number(e.target.value) })}
                hint="Flag items with total units below this quantity"
              />
            </div>
          </CardContent>
          <CardFooter>
            <Button
              type="submit"
              variant="primary"
              isLoading={isSaving}
              leftIcon={<Save className="w-4 h-4" />}
            >
              Save System Configuration
            </Button>
          </CardFooter>
        </Card>
      </form>
    </div>
  );
}
