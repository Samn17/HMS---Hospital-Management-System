'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import { api } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatDateTime } from '@/lib/utils';
import { ShieldCheck, Eye, RefreshCw, Filter } from 'lucide-react';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

export default function AdminAuditLogsPage() {
  const [entityFilter, setEntityFilter] = useState('');
  const [selectedLog, setSelectedLog] = useState<any | null>(null);

  const queryParams = new URLSearchParams();
  if (entityFilter) queryParams.set('entity', entityFilter);
  queryParams.set('limit', '50');

  const { data: logs, isLoading, mutate } = useSWR(
    `/audit?${queryParams.toString()}`,
    fetcher,
    { refreshInterval: 20000 }
  );

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-gray-900 tracking-tight">System Security & Audit Trail</h2>
            <span className="bg-teal-100 text-teal-800 text-xs px-2.5 py-0.5 rounded-full font-bold">
              Compliance Audit
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Immutable log of clinical records modifications, financial transactions, and user access.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className="w-4 h-4" />}
            onClick={() => mutate()}
          >
            Refresh Logs
          </Button>
        </div>
      </div>

      {/* Filter Row */}
      <div className="flex items-center gap-3">
        <div className="w-64">
          <select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            className="w-full rounded-xl border border-gray-300 p-2.5 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
          >
            <option value="">All Audited Entities</option>
            <option value="USER">User Accounts</option>
            <option value="PATIENT">Patients</option>
            <option value="DOCTOR">Doctors</option>
            <option value="APPOINTMENT">Appointments</option>
            <option value="VISIT">Visits & Consultations</option>
            <option value="PRESCRIPTION">Prescriptions</option>
            <option value="LAB_ORDER">Lab Orders</option>
            <option value="PHARMACY_SALE">Pharmacy Sales</option>
            <option value="ADMISSION">Inpatient Admissions</option>
            <option value="PAYMENT">Payments & Billing</option>
          </select>
        </div>
      </div>

      {/* Audit Log Table */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Recent Activity Stream</CardTitle>
            <CardDescription>Showing latest 50 security events captured in real-time</CardDescription>
          </div>
        </CardHeader>

        {isLoading ? (
          <TableSkeleton rows={6} cols={5} />
        ) : logs && logs.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Target Entity</TableHead>
                <TableHead>Actor User</TableHead>
                <TableHead>Client IP</TableHead>
                <TableHead align="right">Payload</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((log: any) => (
                <TableRow key={log.id}>
                  <TableCell>
                    <span className="text-xs font-mono text-gray-600">
                      {formatDateTime(log.createdAt)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="inline-block px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-teal-50 text-teal-800 border border-teal-200">
                      {log.action}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="font-semibold text-gray-900 text-xs">{log.entity}</div>
                    {log.entityId && (
                      <div className="text-[10px] text-gray-400 font-mono truncate max-w-xs">
                        ID: {log.entityId}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-gray-700 font-medium">
                      {log.actor?.fullName || log.actor?.username || log.actorId || 'System'}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs font-mono text-gray-500">{log.ip || '-'}</span>
                  </TableCell>
                  <TableCell align="right">
                    <Button
                      size="sm"
                      variant="ghost"
                      leftIcon={<Eye className="w-3.5 h-3.5" />}
                      onClick={() => setSelectedLog(log)}
                    >
                      Inspect
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <EmptyState
            title="No Audit Records Found"
            description="No system security logs match your current filter criteria."
          />
        )}
      </Card>

      {/* DETAIL INSPECT MODAL */}
      <Modal
        isOpen={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title={`Audit Event: ${selectedLog?.action} on ${selectedLog?.entity}`}
        description={`Logged at ${formatDateTime(selectedLog?.createdAt)} • IP: ${selectedLog?.ip || 'N/A'}`}
      >
        <div className="space-y-4">
          {selectedLog?.newValues && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
                New / Modified Values
              </label>
              <pre className="p-3 bg-gray-900 text-emerald-400 rounded-xl text-xs font-mono overflow-x-auto max-h-60 leading-relaxed">
                {JSON.stringify(selectedLog.newValues, null, 2)}
              </pre>
            </div>
          )}

          {selectedLog?.oldValues && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
                Previous Values
              </label>
              <pre className="p-3 bg-gray-900 text-amber-300 rounded-xl text-xs font-mono overflow-x-auto max-h-60 leading-relaxed">
                {JSON.stringify(selectedLog.oldValues, null, 2)}
              </pre>
            </div>
          )}

          <div className="pt-2 flex justify-end">
            <Button variant="outline" size="sm" onClick={() => setSelectedLog(null)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
