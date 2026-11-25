'use client';

import React, { useEffect } from 'react';
import { useParams } from 'next/navigation';
import { useLabOrder } from '@/lib/hooks/useLab';
import { formatDate, formatDateTime } from '@/lib/utils';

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
  const settings = { hospitalName: 'HMS Hospital', hospitalPhone: '', hospitalAddress: '' };

  return (
    <div className="bg-white min-h-screen p-10 max-w-4xl mx-auto text-black print:p-6">
      {/* Print Hide nav */}
      <style>{`@media print { body > *:not(.print-root) { display: none; } }`}</style>

      {/* Header */}
      <div className="flex items-start justify-between border-b-2 border-teal-800 pb-5 mb-5">
        <div>
          <h1 className="text-2xl font-black text-teal-900 tracking-tight">{settings.hospitalName}</h1>
          {settings.hospitalAddress && (
            <p className="text-xs text-gray-600 mt-0.5">{settings.hospitalAddress}</p>
          )}
          {settings.hospitalPhone && (
            <p className="text-xs text-gray-600">Tel: {settings.hospitalPhone}</p>
          )}
        </div>
        <div className="text-right">
          <div className="text-sm font-bold text-gray-900">Laboratory Report</div>
          <div className="text-xs text-gray-600 mt-0.5">Report No: {orderId.slice(-8).toUpperCase()}</div>
          <div className="text-xs text-gray-600">Date: {formatDateTime(order.createdAt)}</div>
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
          <div className="text-gray-500 font-medium mb-0.5">Contact</div>
          <div className="text-gray-700">{patient?.phone}</div>
        </div>
        {order.visit && (
          <>
            <div>
              <div className="text-gray-500 font-medium mb-0.5">Referring Physician</div>
              <div className="font-semibold text-gray-800">{order.visit?.appointment?.doctor?.fullName || 'N/A'}</div>
            </div>
            <div>
              <div className="text-gray-500 font-medium mb-0.5">Specimen Date</div>
              <div className="text-gray-700">{formatDate(order.createdAt)}</div>
            </div>
          </>
        )}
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
              <td className="py-2.5 px-3 font-semibold text-gray-900">{item.labTest?.name}</td>
              <td className="py-2.5 px-3 font-mono font-bold">
                {item.result || (
                  <span className="text-gray-400 italic font-normal">Pending</span>
                )}
              </td>
              <td className="py-2.5 px-3 text-gray-600">{item.labTest?.normalRange || '—'}</td>
              <td className="py-2.5 px-3 text-gray-600">{item.labTest?.unit || '—'}</td>
              <td className="py-2.5 px-3 text-center">
                {item.resultFlag && item.resultFlag !== 'NORMAL' ? (
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                      item.resultFlag === 'CRITICAL'
                        ? 'bg-orange-200 text-orange-900'
                        : item.resultFlag === 'HIGH'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    {item.resultFlag}
                  </span>
                ) : (
                  <span className="text-green-700 font-bold text-[10px]">NORMAL</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Notes Section */}
      {order.items?.some((i: any) => i.notes) && (
        <div className="mb-6 p-4 bg-gray-50 border border-gray-200 rounded-lg text-xs">
          <div className="font-bold text-gray-700 mb-2">Clinical Notes / Interpretations:</div>
          {order.items
            .filter((i: any) => i.notes)
            .map((item: any) => (
              <div key={item.id} className="mb-1">
                <strong>{item.labTest?.name}:</strong> {item.notes}
              </div>
            ))}
        </div>
      )}

      {/* Footer / Signatures */}
      <div className="mt-12 pt-6 border-t border-gray-300 flex justify-between items-end text-xs text-gray-600">
        <div>
          <div className="text-gray-400 mb-1">Report generated on</div>
          <div className="font-semibold">{formatDateTime(new Date().toISOString())}</div>
        </div>
        <div className="text-center">
          <div className="border-t border-black pt-2 w-48">Lab Technologist Signature</div>
        </div>
        <div className="text-center">
          <div className="border-t border-black pt-2 w-48">Lab Director / Pathologist</div>
        </div>
      </div>

      <div className="mt-6 text-center text-[10px] text-gray-400 border-t border-gray-200 pt-3">
        This report is computer-generated and is valid without signature when issued through the HMS system.
        Results should be interpreted in clinical context. Contact the lab for queries.
      </div>

      {/* Print Button (hidden in print) */}
      <div className="mt-6 flex justify-center print:hidden">
        <button
          onClick={() => window.print()}
          className="px-6 py-2.5 bg-teal-700 text-white rounded-lg text-sm font-semibold hover:bg-teal-800 transition-colors"
        >
          Print This Report
        </button>
      </div>
    </div>
  );
}
