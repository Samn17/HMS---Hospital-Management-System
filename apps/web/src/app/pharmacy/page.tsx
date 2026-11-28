'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import { api } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { Modal } from '@/components/ui/Modal';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { formatMoney, formatDate } from '@/lib/utils';
import {
  Pill,
  ShoppingCart,
  AlertTriangle,
  Printer,
  Plus,
  Trash2,
  DollarSign,
  Search,
  CheckCircle2,
} from 'lucide-react';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

interface CartItem {
  medicineId: string;
  name: string;
  batchNumber: string;
  unitPrice: number;
  quantity: number;
  maxStock: number;
}

export default function PharmacyDashboardPage() {
  const { data: stockItems, isLoading: loadingStock, mutate: mutateStock } = useSWR('/pharmacy/stock', fetcher, {
    fallbackData: [
      { id: 'm1', name: 'Augmentin 625mg Tab', batch: 'AUG-2026A', stock: 120, unitPrice: 38.5, expiry: '2026-12-31' },
      { id: 'm2', name: 'Panadol Extra 500mg', batch: 'PAN-994B', stock: 8, unitPrice: 4.0, expiry: '2026-08-15' },
      { id: 'm3', name: 'Loprin 75mg Tab', batch: 'LOP-8812', stock: 45, unitPrice: 3.5, expiry: '2026-05-10' },
      { id: 'm4', name: 'Brufen 400mg Tab', batch: 'BRU-102C', stock: 11, unitPrice: 8.0, expiry: '2026-04-20' },
      { id: 'm5', name: 'Cravit 500mg Tab', batch: 'CRV-771', stock: 65, unitPrice: 92.0, expiry: '2027-01-30' },
    ],
  });

  const { data: medicinesData } = useSWR('/pharmacy/medicines?limit=100', fetcher);
  const catalogMedicines = medicinesData?.data || [];

  const [cart, setCart] = useState<CartItem[]>([]);
  const [dispenseMode, setDispenseMode] = useState<'CASH_POS' | 'PATIENT_ACCOUNT'>('CASH_POS');
  const [patientMR, setPatientMR] = useState('');
  const [isDispensing, setIsDispensing] = useState(false);
  const [dispenseSuccess, setDispenseSuccess] = useState<string | null>(null);
  const [dispenseError, setDispenseError] = useState<string | null>(null);

  // Batch intake modal state
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchMedId, setBatchMedId] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [batchExpiry, setBatchExpiry] = useState('');
  const [batchQty, setBatchQty] = useState('');
  const [batchSellPrice, setBatchSellPrice] = useState('');
  const [batchCostPrice, setBatchCostPrice] = useState('');
  const [isReceivingBatch, setIsReceivingBatch] = useState(false);

  const handleReceiveBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchMedId || !batchNumber || !batchExpiry || !batchQty || !batchSellPrice) {
      alert('Please fill all required fields');
      return;
    }

    setIsReceivingBatch(true);
    try {
      await api.post('/pharmacy/batches', {
        medicineId: batchMedId,
        batchNumber,
        expiryDate: new Date(batchExpiry).toISOString(),
        quantity: parseInt(batchQty, 10),
        sellPrice: parseFloat(batchSellPrice),
        costPrice: batchCostPrice ? parseFloat(batchCostPrice) : undefined,
      });

      setDispenseSuccess(`Stock batch "${batchNumber}" received successfully!`);
      setBatchModalOpen(false);
      setBatchMedId('');
      setBatchNumber('');
      setBatchExpiry('');
      setBatchQty('');
      setBatchSellPrice('');
      setBatchCostPrice('');
      await mutateStock();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to receive batch');
    } finally {
      setIsReceivingBatch(false);
    }
  };

  // Near-expiry items (within 90 days) & Low-stock (< 15 units)
  const lowStockItems = stockItems?.filter((s: any) => s.stock < 15) || [];

  const handleAddToCart = (item: any) => {
    const existingIndex = cart.findIndex((c) => c.medicineId === item.id);
    if (existingIndex > -1) {
      const updated = [...cart];
      if (updated[existingIndex].quantity < item.stock) {
        updated[existingIndex].quantity += 1;
        setCart(updated);
      }
    } else {
      setCart([
        ...cart,
        {
          medicineId: item.id,
          name: item.name,
          batchNumber: item.batch,
          unitPrice: item.unitPrice,
          quantity: 1,
          maxStock: item.stock,
        },
      ]);
    }
  };

  const handleUpdateCartQty = (index: number, qty: number) => {
    const updated = [...cart];
    const target = updated[index];
    if (qty <= 0) {
      setCart(cart.filter((_, i) => i !== index));
    } else if (qty <= target.maxStock) {
      target.quantity = qty;
      setCart(updated);
    }
  };

  const cartTotal = cart.reduce((acc, item) => acc + item.quantity * item.unitPrice, 0);

  const handleCheckoutSale = async () => {
    if (cart.length === 0) return;
    if (dispenseMode === 'PATIENT_ACCOUNT' && !patientMR.trim()) {
      setDispenseError('Please provide patient MR Number to charge this sale to patient account.');
      return;
    }

    setIsDispensing(true);
    setDispenseError(null);

    try {
      await api.post('/pharmacy/dispense', {
        mode: dispenseMode,
        patientMR: patientMR.trim() || undefined,
        items: cart,
        totalAmount: cartTotal,
      });

      setDispenseSuccess(
        `Dispensed successfully! Total: ${formatMoney(cartTotal)} (${dispenseMode === 'CASH_POS' ? 'Cash Settled' : `Charged to MR ${patientMR}`})`
      );
      setCart([]);
      setPatientMR('');
      await mutateStock();
    } catch (err: any) {
      setDispenseError(err.response?.data?.message || 'Failed to process pharmacy sale.');
    } finally {
      setIsDispensing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-gray-900 tracking-tight">Pharmacy Point of Sale & Dispensary</h2>
            <span className="bg-teal-100 text-teal-800 text-xs px-2.5 py-0.5 rounded-full font-bold">
              Active Shift
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Dispense medications for outpatient prescriptions or over-the-counter walk-in retail sales.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => setBatchModalOpen(true)}
          >
            Receive Stock Batch
          </Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Printer className="w-4 h-4" />}
            onClick={() => window.print()}
          >
            Print Daily Sale Register
          </Button>
        </div>
      </div>

      {/* Near Expiry / Low Stock Alert Banner */}
      {lowStockItems.length > 0 && (
        <div className="bg-amber-50 border-l-4 border-amber-500 p-4 rounded-r-xl flex items-center justify-between text-xs text-amber-900">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <strong>INVENTORY ALERTS:</strong> {lowStockItems.length} medicine items below critical threshold (15
              units):{' '}
              <span className="font-semibold">{lowStockItems.map((s: any) => s.name).join(', ')}</span>
            </div>
          </div>
          <Badge variant="pending">Re-order Required</Badge>
        </div>
      )}

      {dispenseSuccess && (
        <Alert
          type="success"
          message={dispenseSuccess}
          dismissible
          onDismiss={() => setDispenseSuccess(null)}
        />
      )}

      {dispenseError && (
        <Alert
          type="error"
          message={dispenseError}
          dismissible
          onDismiss={() => setDispenseError(null)}
        />
      )}

      {/* Layout Grid: Stock Catalog & POS Cart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Stock Catalog */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Pharmaceutical Inventory Catalog</CardTitle>
                <CardDescription>Click Add to Cart or scan medicine barcode</CardDescription>
              </div>
            </CardHeader>

            {loadingStock ? (
              <TableSkeleton rows={5} cols={5} />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Medicine & Strength</TableHead>
                    <TableHead>Batch No</TableHead>
                    <TableHead align="center">Stock Available</TableHead>
                    <TableHead align="right">Unit Price</TableHead>
                    <TableHead align="right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stockItems?.map((item: any) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="font-bold text-gray-900">{item.name}</div>
                        <span className="text-[10px] text-gray-400">Exp: {formatDate(item.expiry)}</span>
                      </TableCell>
                      <TableCell>
                        <span className="font-mono text-xs bg-gray-100 text-gray-700 px-1.5 py-0.5 rounded">
                          {item.batch}
                        </span>
                      </TableCell>
                      <TableCell align="center">
                        <span
                          className={`font-bold font-mono text-xs ${
                            item.stock < 15 ? 'text-amber-700 bg-amber-50 px-2 py-0.5 rounded' : 'text-gray-900'
                          }`}
                        >
                          {item.stock} units
                        </span>
                      </TableCell>
                      <TableCell isMoney>{formatMoney(item.unitPrice)}</TableCell>
                      <TableCell align="right">
                        <Button
                          size="sm"
                          variant="outline"
                          leftIcon={<Plus className="w-3.5 h-3.5" />}
                          disabled={item.stock === 0}
                          onClick={() => handleAddToCart(item)}
                        >
                          Add to POS
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </div>

        {/* Right 1 Col: POS Cart & Checkout */}
        <div>
          <Card className="border-teal-200">
            <CardHeader className="bg-teal-50/50">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-teal-700" />
                <CardTitle>Point of Sale Cart</CardTitle>
              </div>
              <Badge variant="teal">{cart.length} Lines</Badge>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              {/* Dispense Mode Selection */}
              <div>
                <Select
                  label="Sale Destination"
                  value={dispenseMode}
                  onChange={(e) => setDispenseMode(e.target.value as any)}
                >
                  <option value="CASH_POS">Walk-in Cash POS (Direct Settlement)</option>
                  <option value="PATIENT_ACCOUNT">Charge to Patient Hospital Account</option>
                </Select>
              </div>

              {dispenseMode === 'PATIENT_ACCOUNT' && (
                <Input
                  label="Patient MR Number"
                  placeholder="e.g. MR-000184"
                  required
                  value={patientMR}
                  onChange={(e) => setPatientMR(e.target.value)}
                />
              )}

              {/* Cart List */}
              <div className="divide-y divide-gray-100 max-h-60 overflow-y-auto">
                {cart.length > 0 ? (
                  cart.map((item, idx) => (
                    <div key={item.medicineId} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-semibold text-gray-900">{item.name}</div>
                        <div className="text-[11px] text-gray-500 font-mono">
                          {formatMoney(item.unitPrice)} × {item.quantity}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center border border-gray-200 rounded-md">
                          <button
                            type="button"
                            onClick={() => handleUpdateCartQty(idx, item.quantity - 1)}
                            className="px-2 py-0.5 text-gray-500 hover:bg-gray-100"
                          >
                            -
                          </button>
                          <span className="px-2 text-xs font-mono font-bold">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => handleUpdateCartQty(idx, item.quantity + 1)}
                            className="px-2 py-0.5 text-gray-500 hover:bg-gray-100"
                          >
                            +
                          </button>
                        </div>
                        <span className="font-bold text-gray-900 font-mono w-16 text-right">
                          {formatMoney(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-6 text-center text-xs text-gray-400">
                    Cart is empty. Select medicines from inventory catalog to build sale.
                  </div>
                )}
              </div>

              {/* Total Calculation */}
              <div className="pt-3 border-t border-gray-200 space-y-1 text-xs">
                <div className="flex justify-between text-gray-500">
                  <span>Subtotal</span>
                  <span className="font-mono">{formatMoney(cartTotal)}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-teal-900 pt-1 border-t border-gray-100">
                  <span>Payable Total:</span>
                  <span className="font-mono">{formatMoney(cartTotal)}</span>
                </div>
              </div>

              <Button
                variant="primary"
                size="md"
                className="w-full"
                disabled={cart.length === 0}
                isLoading={isDispensing}
                leftIcon={<DollarSign className="w-4 h-4" />}
                onClick={handleCheckoutSale}
              >
                Complete Sale & Dispense
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* RECEIVE STOCK BATCH MODAL */}
      <Modal
        isOpen={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        title="Receive New Medicine Batch"
        description="Record incoming pharmaceutical stock with batch tracking, expiry date, and sell price"
      >
        <form onSubmit={handleReceiveBatch} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
              Select Medicine
            </label>
            <select
              required
              value={batchMedId}
              onChange={(e) => setBatchMedId(e.target.value)}
              className="w-full rounded-lg border border-gray-300 p-2.5 text-xs focus:ring-2 focus:ring-teal-700 focus:outline-none"
            >
              <option value="">-- Choose Medicine from Catalog --</option>
              {catalogMedicines.map((m: any) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.unit}) {m.genericName ? `• ${m.genericName}` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Batch Number"
              placeholder="e.g. AUG-2026-X"
              required
              value={batchNumber}
              onChange={(e) => setBatchNumber(e.target.value)}
            />

            <Input
              label="Expiry Date"
              type="date"
              required
              value={batchExpiry}
              onChange={(e) => setBatchExpiry(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Quantity (Units)"
              type="number"
              min="1"
              required
              placeholder="e.g. 100"
              value={batchQty}
              onChange={(e) => setBatchQty(e.target.value)}
            />

            <Input
              label="Retail Price (Rs.)"
              type="number"
              min="0"
              step="0.01"
              required
              placeholder="e.g. 45.00"
              value={batchSellPrice}
              onChange={(e) => setBatchSellPrice(e.target.value)}
            />

            <Input
              label="Cost Price (Optional)"
              type="number"
              min="0"
              step="0.01"
              placeholder="e.g. 35.00"
              value={batchCostPrice}
              onChange={(e) => setBatchCostPrice(e.target.value)}
            />
          </div>

          <div className="pt-3 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setBatchModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isReceivingBatch}>
              Receive into Inventory
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
