'use client';

import React, { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { usePatient } from '@/lib/hooks/usePatients';
import { usePatientAccount, addAccountItem, applyDiscount, checkoutAccount } from '@/lib/hooks/useBilling';
import { PaymentForm } from '@/components/forms/PaymentForm';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { TableSkeleton, CardSkeleton } from '@/components/ui/Skeleton';
import { formatMoney, formatDate, formatDateTime } from '@/lib/utils';
import type { Payment } from '@/types';
import {
  ArrowLeft,
  Printer,
  DollarSign,
  PlusCircle,
  Tag,
  Receipt,
  CheckCircle2,
  AlertCircle,
  FileText,
  Clock,
} from 'lucide-react';

export default function PatientBillingPage() {
  const params = useParams();
  const router = useRouter();
  const patientId = params.patientId as string;

  const { patient, isLoading: loadingPatient } = usePatient(patientId);
  const { account, isLoading: loadingAccount, mutate: mutateAccount } = usePatientAccount(patientId);

  // Modals for Extra Item and Discount
  const [addItemModalOpen, setAddItemModalOpen] = useState(false);
  const [discountModalOpen, setDiscountModalOpen] = useState(false);
  const [isSubmittingItem, setIsSubmittingItem] = useState(false);
  const [isSubmittingDiscount, setIsSubmittingDiscount] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Form states
  const [itemForm, setItemForm] = useState({
    source: 'SERVICE' as any,
    description: '',
    quantity: 1,
    unitPrice: 500,
  });

  const [discountForm, setDiscountForm] = useState({
    amount: 100,
    reason: '',
  });

  if (loadingPatient || loadingAccount) {
    return <CardSkeleton />;
  }

  const accountItems = account?.items || [];
  const payments: Payment[] = account?.payments || [];

  // Calculate live values matching PRD formula:
  // charges = sum(amount - discount) for non-cancelled
  // directPaid = sum of directly paid line items
  // accountPaid = sum of payments received
  // balance = charges - directPaid - accountPaid
  const nonCancelledItems = accountItems.filter((i) => i.status !== 'CANCELLED');
  const calculatedTotalCharges = nonCancelledItems.reduce((acc, i) => acc + (i.amount - (i.discount || 0)), 0);
  const calculatedDirectPaid = accountItems
    .filter((i) => i.status === 'DIRECTLY_PAID')
    .reduce((acc, i) => acc + (i.amount - (i.discount || 0)), 0);
  const calculatedAccountPaid = payments.reduce((acc, p) => acc + p.amount, 0);
  const outstandingBalance = Math.max(0, calculatedTotalCharges - calculatedDirectPaid - calculatedAccountPaid);

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingItem(true);
    setActionError(null);

    try {
      if (account?.id) {
        await addAccountItem(account.id, {
          source: itemForm.source,
          description: itemForm.description,
          quantity: Number(itemForm.quantity),
          unitPrice: Number(itemForm.unitPrice),
        });
        await mutateAccount();
      }
      setAddItemModalOpen(false);
      setActionSuccess('Line item added to patient account successfully.');
      setItemForm({ source: 'SERVICE', description: '', quantity: 1, unitPrice: 500 });
    } catch (err: any) {
      setActionError(err.response?.data?.message || 'Failed to add charge item.');
    } finally {
      setIsSubmittingItem(false);
    }
  };

  const handleApplyDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingDiscount(true);
    setActionError(null);

    try {
      if (account?.id) {
        await applyDiscount(account.id, {
          amount: Number(discountForm.amount),
          reason: discountForm.reason.trim(),
        });
        await mutateAccount();
      }
      setDiscountModalOpen(false);
      setActionSuccess('Discount authorized and applied to patient account.');
      setDiscountForm({ amount: 100, reason: '' });
    } catch (err: any) {
      setActionError(err.response?.data?.message || 'Failed to apply discount.');
    } finally {
      setIsSubmittingDiscount(false);
    }
  };

  const handleCheckout = async () => {
    if (outstandingBalance > 0) {
      alert('Checkout Blocked: Patient has an unpaid balance. Settle balance before checkout.');
      return;
    }
    setIsCheckingOut(true);
    try {
      if (account?.id) {
        await checkoutAccount(account.id);
        await mutateAccount();
      }
      setActionSuccess('Patient checkout finalized. Final receipt ready for printing.');
    } catch (err: any) {
      setActionError(err.response?.data?.message || 'Failed to complete checkout.');
    } finally {
      setIsCheckingOut(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Patient Context */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-xs">
        <div className="flex items-center gap-3">
          <Link
            href={`/reception/patients/${patientId}`}
            className="p-2 rounded-lg bg-gray-50 border border-gray-200 text-gray-600 hover:text-gray-900 transition-colors shadow-xs"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-gray-900 tracking-tight">Patient Account & Billing</h2>
              <span className="font-mono text-xs font-bold bg-teal-100 text-teal-800 px-2 py-0.5 rounded border border-teal-200">
                {patient?.mrNumber || 'MR-XXXXXX'}
              </span>
            </div>
            <p className="text-xs text-gray-500">
              Account Ledger for <strong>{patient?.fullName || 'Patient'}</strong> • Phone: {patient?.phone}
            </p>
          </div>
        </div>

        {/* Global Print / Action Buttons */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<PlusCircle className="w-4 h-4" />}
            onClick={() => setAddItemModalOpen(true)}
          >
            Add Item
          </Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Tag className="w-4 h-4" />}
            onClick={() => setDiscountModalOpen(true)}
          >
            Discount
          </Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Printer className="w-4 h-4" />}
            onClick={() => window.print()}
          >
            Print Final Bill (A4)
          </Button>
          <Button
            variant="primary"
            size="sm"
            isLoading={isCheckingOut}
            onClick={handleCheckout}
          >
            Checkout
          </Button>
        </div>
      </div>

      {actionSuccess && (
        <Alert
          type="success"
          message={actionSuccess}
          dismissible
          onDismiss={() => setActionSuccess(null)}
        />
      )}

      {actionError && (
        <Alert
          type="error"
          message={actionError}
          dismissible
          onDismiss={() => setActionError(null)}
        />
      )}

      {/* SECTION 3: Balance Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-gray-200">
          <CardContent className="p-5">
            <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider block">
              Total Charges
            </span>
            <div className="text-2xl font-bold text-gray-900 mt-1 font-mono">
              {formatMoney(calculatedTotalCharges)}
            </div>
            <span className="text-[11px] text-gray-400 mt-0.5 block">
              {nonCancelledItems.length} Billable Services
            </span>
          </CardContent>
        </Card>

        <Card className="border-gray-200">
          <CardContent className="p-5">
            <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider block">
              Directly Paid
            </span>
            <div className="text-2xl font-bold text-blue-800 mt-1 font-mono">
              {formatMoney(calculatedDirectPaid)}
            </div>
            <span className="text-[11px] text-blue-600 mt-0.5 block">Paid at Lab / Pharmacy POS</span>
          </CardContent>
        </Card>

        <Card className="border-gray-200">
          <CardContent className="p-5">
            <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider block">
              Account Paid
            </span>
            <div className="text-2xl font-bold text-emerald-700 mt-1 font-mono">
              {formatMoney(calculatedAccountPaid)}
            </div>
            <span className="text-[11px] text-emerald-600 mt-0.5 block">
              {payments.length} Receipts at Reception
            </span>
          </CardContent>
        </Card>

        <Card className={outstandingBalance > 0 ? 'border-amber-300 bg-amber-50/30' : 'border-emerald-200 bg-emerald-50/20'}>
          <CardContent className="p-5">
            <span className="text-[11px] font-bold uppercase tracking-wider block text-gray-700">
              Outstanding Balance
            </span>
            <div
              className={`text-2xl font-black mt-1 font-mono ${
                outstandingBalance > 0 ? 'text-amber-800' : 'text-emerald-700'
              }`}
            >
              {formatMoney(outstandingBalance)}
            </div>
            <span
              className={`text-[11px] font-semibold mt-0.5 block ${
                outstandingBalance > 0 ? 'text-amber-700' : 'text-emerald-600'
              }`}
            >
              {outstandingBalance > 0 ? 'Pending Collection' : 'Account Fully Settled'}
            </span>
          </CardContent>
        </Card>
      </div>

      {/* SECTION 1: Charge Line Items */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>1. Account Charge Line Items</CardTitle>
            <CardDescription>
              Consolidated fees from Consultation, Laboratory tests, Pharmacy medicines, and Room rent
            </CardDescription>
          </div>
          <Badge variant="neutral">{accountItems.length} Items</Badge>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Source</TableHead>
              <TableHead>Service / Item Description</TableHead>
              <TableHead align="center">Qty</TableHead>
              <TableHead align="right">Unit Price</TableHead>
              <TableHead align="right">Amount</TableHead>
              <TableHead align="center">Billing Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {accountItems.map((item) => (
              <TableRow key={item.id}>
                <TableCell>
                  <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                    {item.source}
                  </span>
                </TableCell>
                <TableCell>
                  <div className="font-semibold text-gray-900">{item.description}</div>
                  <div className="text-[11px] text-gray-400 font-mono">
                    Posted: {formatDateTime(item.createdAt)}
                  </div>
                </TableCell>
                <TableCell align="center">{item.quantity}</TableCell>
                <TableCell isMoney>{formatMoney(item.unitPrice)}</TableCell>
                <TableCell isMoney className="font-bold">
                  {formatMoney(item.amount)}
                </TableCell>
                <TableCell align="center">
                  <StatusBadge status={item.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      {/* SECTION 2: Payments Received at Reception */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>2. Payments Received at Reception</CardTitle>
            <CardDescription>Receipts collected and processed at the reception front desk</CardDescription>
          </div>
          <Badge variant="paid">{payments.length} Payments</Badge>
        </CardHeader>
        {payments.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Receipt #</TableHead>
                <TableHead>Date & Time</TableHead>
                <TableHead>Payment Method</TableHead>
                <TableHead>Reference / Notes</TableHead>
                <TableHead align="right">Amount Paid</TableHead>
                <TableHead align="right">Thermal Slip</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <span className="font-mono text-xs font-bold text-gray-900 bg-gray-100 px-2 py-0.5 rounded">
                      {p.receiptNumber || `RCP-${p.id.slice(0, 6)}`}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs text-gray-600">
                    {formatDateTime(p.createdAt)}
                  </TableCell>
                  <TableCell>
                    <Badge variant="neutral">{p.paymentMethod}</Badge>
                  </TableCell>
                  <TableCell className="text-xs text-gray-500">
                    {p.referenceNote || 'Regular Reception Settlement'}
                  </TableCell>
                  <TableCell isMoney className="font-bold text-emerald-800">
                    {formatMoney(p.amount)}
                  </TableCell>
                  <TableCell align="right">
                    <Button
                      size="sm"
                      variant="ghost"
                      leftIcon={<Printer className="w-3.5 h-3.5" />}
                      onClick={() =>
                        window.open(
                          `/api/v1/receipts/${p.id}/thermal`,
                          '_blank',
                          'width=400,height=600'
                        )
                      }
                    >
                      Print 80mm
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="p-8 text-center text-xs text-gray-500">
            No payments recorded yet for this patient account.
          </div>
        )}
      </Card>

      {/* SECTION 4: Payment Collection Form (Active when balance > 0) */}
      {outstandingBalance > 0 ? (
        <Card className="border-teal-200 shadow-md">
          <CardHeader className="bg-teal-50/50">
            <div>
              <CardTitle className="text-teal-900">4. Collect Payment at Reception Desk</CardTitle>
              <CardDescription>
                Record partial or full payment. Produces official thermal print receipt immediately.
              </CardDescription>
            </div>
            <Badge variant="pending">Balance Due: {formatMoney(outstandingBalance)}</Badge>
          </CardHeader>
          <CardContent className="pt-6">
            <PaymentForm
              accountId={account?.id || (patientId as string)}
              outstandingBalance={outstandingBalance}
              onPaymentSuccess={() => mutateAccount()}
            />
          </CardContent>
        </Card>
      ) : (
        <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600" />
            <div>
              <h4 className="text-sm font-bold text-emerald-950">Account Fully Settled</h4>
              <p className="text-xs text-emerald-800">
                Outstanding balance is 0.00 PKR. Patient is cleared for discharge or exit.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Printer className="w-3.5 h-3.5" />}
            onClick={() => window.print()}
          >
            Print Final Settled Receipt
          </Button>
        </div>
      )}

      {/* Modal: Add Manual Account Item */}
      <Modal
        isOpen={addItemModalOpen}
        onClose={() => setAddItemModalOpen(false)}
        title="Add Billable Charge Item"
        description="Post an authorized medication, service, or procedure to this patient's account."
      >
        <form onSubmit={handleAddItem} className="space-y-4">
          <Select
            label="Service Category"
            required
            value={itemForm.source}
            onChange={(e) => setItemForm({ ...itemForm, source: e.target.value as any })}
          >
            <option value="SERVICE">Hospital Service / Nursing</option>
            <option value="PROCEDURE">Minor Procedure / Dressing</option>
            <option value="ROOM_RENT">Room Rent Adjustment</option>
            <option value="PHARMACY">Emergency Pharmacy Dose</option>
            <option value="LAB">Diagnostic Test</option>
          </Select>

          <Input
            label="Description / Item Name"
            placeholder="e.g. IV Cannulation, Dressing, Nebulization"
            required
            value={itemForm.description}
            onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Quantity"
              type="number"
              min="1"
              required
              value={itemForm.quantity}
              onChange={(e) => setItemForm({ ...itemForm, quantity: Number(e.target.value) })}
            />

            <Input
              label="Unit Price (PKR)"
              type="number"
              step="10"
              required
              value={itemForm.unitPrice}
              onChange={(e) => setItemForm({ ...itemForm, unitPrice: Number(e.target.value) })}
            />
          </div>

          <div className="pt-4 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAddItemModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmittingItem}>
              Post to Account
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Apply Authorized Discount */}
      <Modal
        isOpen={discountModalOpen}
        onClose={() => setDiscountModalOpen(false)}
        title="Apply Authorized Discount"
        description="Discounts are audited and require an authorized reason (PRD BIL-06)."
      >
        <form onSubmit={handleApplyDiscount} className="space-y-4">
          <Input
            label="Discount Amount (PKR)"
            type="number"
            min="1"
            max={outstandingBalance || 10000}
            required
            value={discountForm.amount}
            onChange={(e) => setDiscountForm({ ...discountForm, amount: Number(e.target.value) })}
          />

          <Input
            label="Authorization Reason"
            placeholder="e.g. Welfare waiver, staff family concession, administrator approval"
            required
            value={discountForm.reason}
            onChange={(e) => setDiscountForm({ ...discountForm, reason: e.target.value })}
          />

          <div className="pt-4 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDiscountModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmittingDiscount}>
              Apply Discount
            </Button>
          </div>
        </form>
      </Modal>

      {/* PRINT-ONLY A4 CONSOLIDATED HOSPITAL FINAL BILL */}
      <div className="hidden print:block p-8 bg-white max-w-4xl mx-auto space-y-6 text-black font-sans">
        {/* Header Banner */}
        <div className="flex items-center justify-between border-b-2 border-teal-800 pb-4">
          <div>
            <h1 className="text-2xl font-black text-teal-800 tracking-tight">AL-SHIFA MEDICAL CENTER</h1>
            <p className="text-xs text-gray-600">Main Healthcare Boulevard, Medical District, Karachi</p>
            <p className="text-xs text-gray-600">Tel: +92 (021) 111-222-333 • NTN: 8829104-2</p>
          </div>
          <div className="text-right">
            <h2 className="text-base font-bold text-gray-900 uppercase tracking-wider">Consolidated Patient Invoice</h2>
            <p className="text-xs text-gray-600 font-mono">Invoice Date: {formatDate(new Date())}</p>
          </div>
        </div>

        {/* Patient Demographics Box */}
        <div className="grid grid-cols-4 gap-3 text-xs bg-gray-50 p-3 rounded-lg border border-gray-200">
          <div>
            <span className="text-gray-500 block">Patient Name:</span>
            <strong className="text-gray-900 font-bold">{patient?.fullName}</strong>
          </div>
          <div>
            <span className="text-gray-500 block">MR Number:</span>
            <strong className="font-mono text-teal-900">{patient?.mrNumber}</strong>
          </div>
          <div>
            <span className="text-gray-500 block">Phone / CNIC:</span>
            <span>{patient?.phone} {patient?.cnic ? `• ${patient.cnic}` : ''}</span>
          </div>
          <div className="text-right">
            <span className="text-gray-500 block">Gender / Blood:</span>
            <span>{patient?.gender || '-'} • {patient?.bloodGroup || '-'}</span>
          </div>
        </div>

        {/* Itemized Charges Table */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">Itemized Clinical & Hospital Services</h3>
          <table className="w-full text-xs text-left border-collapse border border-gray-200">
            <thead>
              <tr className="bg-gray-100 border-b border-gray-200 text-gray-700">
                <th className="p-2 w-12 text-center">#</th>
                <th className="p-2">Description / Department</th>
                <th className="p-2 w-20 text-center">Qty</th>
                <th className="p-2 w-28 text-right">Unit Price</th>
                <th className="p-2 w-28 text-right">Discount</th>
                <th className="p-2 w-28 text-right">Net Amount</th>
              </tr>
            </thead>
            <tbody>
              {accountItems.map((item, idx) => (
                <tr key={item.id} className="border-b border-gray-100">
                  <td className="p-2 text-center text-gray-400 font-mono">{idx + 1}</td>
                  <td className="p-2">
                    <span className="font-semibold text-gray-900">{item.description}</span>
                    <span className="ml-2 text-[10px] uppercase font-mono px-1 py-0.2 bg-gray-100 text-gray-600 rounded">
                      {item.source}
                    </span>
                  </td>
                  <td className="p-2 text-center font-mono">{item.quantity}</td>
                  <td className="p-2 text-right font-mono">{formatMoney(item.unitPrice)}</td>
                  <td className="p-2 text-right font-mono">{item.discount ? formatMoney(item.discount) : '-'}</td>
                  <td className="p-2 text-right font-mono font-bold">{formatMoney(item.amount - (item.discount || 0))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Summary Totals & Payments */}
        <div className="grid grid-cols-2 gap-6 pt-2">
          {/* Left: Payment Receipts Settled */}
          <div className="border border-gray-200 rounded-lg p-3 space-y-1.5 text-xs">
            <span className="font-bold text-gray-700 uppercase tracking-wider block border-b border-gray-100 pb-1">
              Payment Receipts Logged
            </span>
            {payments.length > 0 ? (
              payments.map((p) => (
                <div key={p.id} className="flex justify-between text-gray-600">
                  <span>{p.receiptNumber || 'Receipt'} ({p.paymentMethod})</span>
                  <span className="font-mono font-semibold">{formatMoney(p.amount)}</span>
                </div>
              ))
            ) : (
              <p className="text-gray-400">No account payments settled yet.</p>
            )}
          </div>

          {/* Right: Balance Calculation */}
          <div className="space-y-1.5 text-xs bg-gray-50 p-3 rounded-lg border border-gray-200">
            <div className="flex justify-between text-gray-600">
              <span>Total Charges Accrued:</span>
              <span className="font-mono">{formatMoney(calculatedTotalCharges)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Direct POS Settled:</span>
              <span className="font-mono">{formatMoney(calculatedDirectPaid)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Account Payments Settled:</span>
              <span className="font-mono">{formatMoney(calculatedAccountPaid)}</span>
            </div>
            <div className="pt-2 border-t border-gray-300 flex justify-between font-black text-sm text-teal-900">
              <span>OUTSTANDING BALANCE DUE:</span>
              <span className="font-mono">{formatMoney(outstandingBalance)}</span>
            </div>
          </div>
        </div>

        {/* Signature & Authorization Footer */}
        <div className="pt-16 flex justify-between items-end text-xs text-gray-700">
          <div className="text-center border-t border-gray-400 pt-2 w-48">
            Patient / Guardian Signature
          </div>
          <div className="text-center border-t border-gray-400 pt-2 w-48">
            Accounts Cashier Stamp
          </div>
        </div>
      </div>
    </div>
  );
}
