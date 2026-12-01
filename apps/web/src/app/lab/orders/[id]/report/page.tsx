'use client';

import React, { useEffect } from 'react';
import { useParams } from 'next/navigation';
import { useLabOrder } from '@/lib/hooks/useLab';
import { formatDate, formatDateTime } from '@/lib/utils';

function calculateAge(dob?: string): string {
  if (!dob) return 'N/A';
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return 'N/A';
  const diff = Date.now() - birth.getTime();
  const age = Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
  return `${age} yrs`;
}

export default function LabReportPrintPage() {
  const params = useParams();
  const orderId = params.id as string;
  const { order, isLoading } = useLabOrder(orderId);

  useEffect(() => {
    if (!isLoading && order) {
      setTimeout(() => window.print(), 500);
    }
  }, [isLoading, order]);

  if (isLoading) return <div className="p-8 text-center">Loading report...</div>;
  if (!order) return <div className="p-8 text-center">Order not found.</div>;

  const patient = order.patient;
  const settings = order.hospitalProfile || {
    hospitalName: 'City Hospital Management System',
    phone: '042-111-222-333',
    address: 'Main Healthcare Boulevard',
  };

  return (
    <div className="bg-white min-h-screen p-10 max-w-4xl mx-auto text-black print:p-6">
      <style>{`@media print { body > *:not(.print-root) { display: none; } }`}</style>

      {/* Header */}
      <div className="flex items-start justify-between border-b-2 border-teal-800 pb-5 mb-5">
        <div>
          <h1 className="text-2xl font-black text-teal-900 tracking-tight">{settings.hospitalName}</h1>
          {settings.address && <p className="text-xs text-gray-600 mt-0.5">{settings.address}</p>}
          {settings.phone && <p className="text-xs text-gray-600">Tel: {settings.phone}</p>}
        </div>
        <div className="text-right">
          <div className="text-sm font-bold text-gray-900 uppercase tracking-wider">Diagnostic Laboratory Report</div>
          <div className="text-xs text-gray-600 mt-0.5">
            Order No: <span className="font-mono font-bold">{order.orderNumber || orderId.slice(-8).toUpperCase()}</span>
          </div>
          <div className="text-xs text-gray-600">Order Date: {formatDateTime(order.createdAt)}</div>
        </div>
      </div>

      {/* Patient Info */}
      <div className="grid grid-cols-3 gap-4 text-xs border border-gray-200 rounded-lg p-4 mb-6 bg-gray-50">
        <div>
          <div className="text-gray-500 font-medium mb-0.5">Patient Name</div>
          <div className="font-bold text-gray-900">{patient?.fullName}</div>
        </div>
        <div>
          <div className="text-gray-500 font-medium mb-0.5">MR Number</div>
          <div className="font-mono font-bold text-teal-800">{patient?.mrNumber}</div>
        </div>
        <div>
          <div className="text-gray-500 font-medium mb-0.5">Age / Gender</div>
          <div className="text-gray-800 font-semibold">
            {calculateAge(patient?.dob)} / {patient?.gender || 'N/A'}
          </div>
        </div>
        <div>
          <div className="text-gray-500 font-medium mb-0.5">Referring Physician</div>
          <div className="font-semibold text-gray-800">{order.doctor?.fullName || 'Walk-in / Self'}</div>
        </div>
        <div>
          <div className="text-gray-500 font-medium mb-0.5">Specimen Type</div>
          <div className="text-gray-700">{order.specimenType || 'Blood / Serum'}</div>
        </div>
        <div>
          <div className="text-gray-500 font-medium mb-0.5">Sample Collected</div>
          <div className="text-gray-700">{formatDate(order.sampleCollectedAt || order.createdAt)}</div>
        </div>
      </div>

      {/* Results Table */}
      <table className="w-full text-xs border-collapse mb-6">
        <thead>
          <tr className="bg-teal-800 text-white">
            <th className="text-left py-2 px-3 font-semibold rounded-tl-lg">Investigation</th>
            <th className="text-left py-2 px-3 font-semibold">Result</th>
            <th className="text-left py-2 px-3 font-semibold">Normal Range</th>
            <th className="text-left py-2 px-3 font-semibold">Unit</th>
            <th className="text-center py-2 px-3 font-semibold rounded-tr-lg">Flag</th>
          </tr>
        </thead>
        <tbody>
          {order.items?.map((item: any, idx: number) => (
            <tr
              key={item.id}
              className={`border-b border-gray-200 ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'} ${
                item.resultFlag === 'CRITICAL'
                  ? 'bg-orange-50'
                  : item.resultFlag === 'HIGH' || item.resultFlag === 'LOW'
                  ? 'bg-yellow-50'
                  : ''
              }`}
            >
              <td className="py-2.5 px-3 font-semibold text-gray-900">
                {item.labTest?.name}
                {item.notes && <div className="text-[11px] font-normal text-gray-500 mt-0.5">{item.notes}</div>}
              </td>
              <td className="py-2.5 px-3 font-mono font-bold text-gray-900">{item.result || 'Pending'}</td>
              <td className="py-2.5 px-3 font-mono text-gray-600">{item.labTest?.normalRange || '—'}</td>
              <td className="py-2.5 px-3 text-gray-600">{item.labTest?.unit || '—'}</td>
              <td className="py-2.5 px-3 text-center font-bold">
                <span
                  className={
                    item.resultFlag === 'CRITICAL' || item.resultFlag === 'HIGH'
                      ? 'text-rose-700'
                      : item.resultFlag === 'LOW'
                      ? 'text-blue-700'
                      : 'text-emerald-700'
                  }
                >
                  {item.resultFlag || 'NORMAL'}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Verification & Footer */}
      <div className="mt-10 pt-4 border-t border-gray-300 flex items-end justify-between text-xs">
        <div>
          <div className="text-gray-500">Verification Status</div>
          <div className="font-bold text-gray-900 mt-0.5">
            {order.isVerified
              ? `Verified by ${order.verifiedBy} on ${formatDateTime(order.verifiedAt)}`
              : 'Preliminary Report (Pending Technologist Verification)'}
          </div>
        </div>
        <div className="text-right">
          <div className="border-t border-gray-400 w-48 pt-1 font-semibold text-gray-800">
            Authorized Lab Technologist
          </div>
        </div>
      </div>

      <div className="mt-6 print:hidden flex justify-end">
        <button
          onClick={() => window.print()}
          className="px-4 py-2 bg-teal-700 text-white rounded-lg text-xs font-semibold hover:bg-teal-800"
        >
          Print A4 Report
        </button>
      </div>
    </div>
  );
}
