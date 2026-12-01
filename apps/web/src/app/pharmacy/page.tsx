'use client';

import React, { useMemo, useState } from 'react';
import useSWR from 'swr';
import { api } from '@/lib/api';
import {
  usePharmacyDashboard,
  useMedicines,
  usePharmacyAlerts,
  useStockBatches,
  useStockMovements,
  usePharmacySales,
  usePendingPrescriptions,
  createMedicine,
  updateMedicine,
  receiveBatch,
  adjustStockBatch,
  createSale,
  returnPharmacySale,
} from '@/lib/hooks/usePharmacy';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { Modal } from '@/components/ui/Modal';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatMoney, formatDate, formatDateTime } from '@/lib/utils';
import {
  Pill,
  ShoppingCart,
  AlertTriangle,
  Printer,
  Plus,
  DollarSign,
  Search,
  Package,
  FileText,
  ClipboardList,
  BarChart3,
  Edit2,
  RotateCcw,
  ArrowDownUp,
  CheckCircle2,
} from 'lucide-react';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

type PharmacyTab = 'POS' | 'PRESCRIPTIONS' | 'CATALOG' | 'STOCK' | 'REPORTS';

interface CartItem {
  medicineId: string;
  name: string;
  batchNumber: string;
  unitPrice: number;
  quantity: number;
  maxStock: number;
}

export default function PharmacyDashboardPage() {
  const [activeTab, setActiveTab] = useState<PharmacyTab>('POS');

  // Core live data
  const { stats, mutate: mutateStats } = usePharmacyDashboard();
  const { data: stockItems, isLoading: loadingStock, mutate: mutateStock } = useSWR('/pharmacy/stock', fetcher);
  const { medicines, isLoading: loadingMeds, mutate: mutateMeds } = useMedicines(undefined, true);
  const { alerts, mutate: mutateAlerts } = usePharmacyAlerts();
  const { batches, isLoading: loadingBatches, mutate: mutateBatches } = useStockBatches(undefined, true);
  const { movements, isLoading: loadingMovements, mutate: mutateMovements } = useStockMovements(100);
  const { sales, isLoading: loadingSales, mutate: mutateSales } = usePharmacySales(1, 50);
  const { prescriptions, isLoading: loadingRx, mutate: mutateRx } = usePendingPrescriptions();

  const refreshAll = async () => {
    await Promise.all([
      mutateStats(),
      mutateStock(),
      mutateMeds(),
      mutateAlerts(),
      mutateBatches(),
      mutateMovements(),
      mutateSales(),
      mutateRx(),
    ]);
  };

  // Global feedback
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  // POS State
  const [posSearch, setPosSearch] = useState('');
  const [posCategory, setPosCategory] = useState('ALL');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [dispenseMode, setDispenseMode] = useState<'DIRECT' | 'ACCOUNT'>('DIRECT');
  const [patientMR, setPatientMR] = useState('');
  const [linkedPrescriptionId, setLinkedPrescriptionId] = useState<string | null>(null);
  const [discountInput, setDiscountInput] = useState('0');
  const [isDispensing, setIsDispensing] = useState(false);
  const [receiptSale, setReceiptSale] = useState<any | null>(null);

  // Prescription Filter
  const [rxSearch, setRxSearch] = useState('');

  // Catalog State
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogStatusFilter, setCatalogStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [medModalOpen, setMedModalOpen] = useState(false);
  const [editingMed, setEditingMed] = useState<any | null>(null);
  const [isSavingMed, setIsSavingMed] = useState(false);
  const [medForm, setMedForm] = useState({
    name: '',
    genericName: '',
    brand: '',
    category: 'Antibiotic',
    strength: '',
    dosageForm: 'Tablet',
    unit: 'Tablet',
    barcode: '',
    unitPrice: '',
    lowStockThreshold: '15',
    manufacturer: '',
    isActive: true,
  });

  // Receive Batch Modal State
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [isReceivingBatch, setIsReceivingBatch] = useState(false);
  const [batchForm, setBatchForm] = useState({
    medicineId: '',
    supplier: '',
    batchNumber: '',
    manufacturingDate: '',
    expiryDate: '',
    quantity: '',
    costPrice: '',
    sellPrice: '',
  });

  // Adjust / Damaged Stock Modal State
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [adjustForm, setAdjustForm] = useState({
    batchId: '',
    medicineId: '',
    movementType: 'DAMAGED' as 'ADJUSTMENT' | 'DAMAGED',
    quantity: '',
    reason: '',
  });

  // Sale Return Modal State
  const [returnTargetSale, setReturnTargetSale] = useState<any | null>(null);
  const [returnReason, setReturnReason] = useState('');
  const [isReturning, setIsReturning] = useState(false);

  // Derived lists
  const categories = useMemo(() => {
    const set = new Set<string>();
    (stockItems || []).forEach((s: any) => {
      if (s.category) set.add(s.category);
    });
    return Array.from(set).sort();
  }, [stockItems]);

  const filteredPosStock = useMemo(() => {
    const q = posSearch.trim().toLowerCase();
    return (stockItems || []).filter((item: any) => {
      if (posCategory !== 'ALL' && item.category !== posCategory) return false;
      if (!q) return true;
      return (
        item.name?.toLowerCase().includes(q) ||
        item.genericName?.toLowerCase().includes(q) ||
        item.barcode?.toLowerCase().includes(q) ||
        item.brand?.toLowerCase().includes(q)
      );
    });
  }, [stockItems, posSearch, posCategory]);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return (medicines || []).filter((m: any) => {
      if (catalogStatusFilter === 'ACTIVE' && !m.isActive) return false;
      if (catalogStatusFilter === 'INACTIVE' && m.isActive) return false;
      if (!q) return true;
      return (
        m.name?.toLowerCase().includes(q) ||
        m.genericName?.toLowerCase().includes(q) ||
        m.brand?.toLowerCase().includes(q) ||
        m.barcode?.toLowerCase().includes(q) ||
        m.category?.toLowerCase().includes(q)
      );
    });
  }, [medicines, catalogSearch, catalogStatusFilter]);

  const filteredPrescriptions = useMemo(() => {
    const q = rxSearch.trim().toLowerCase();
    return (prescriptions || []).filter((p: any) => {
      if (!q) return true;
      return (
        p.patient?.fullName?.toLowerCase().includes(q) ||
        p.patient?.mrNumber?.toLowerCase().includes(q) ||
        p.doctor?.fullName?.toLowerCase().includes(q)
      );
    });
  }, [prescriptions, rxSearch]);

  const medicineSalesSummary = useMemo(() => {
    const map: Record<string, { name: string; qty: number; revenue: number }> = {};
    (sales || []).forEach((sale: any) => {
      if (sale.returnedAt) return;
      (sale.items || []).forEach((item: any) => {
        const medName = item.medicine?.name || 'Unknown Medicine';
        if (!map[medName]) map[medName] = { name: medName, qty: 0, revenue: 0 };
        map[medName].qty += Number(item.quantity || 0);
        map[medName].revenue += Number(item.totalPrice || 0);
      });
    });
    return Object.values(map).sort((a, b) => b.revenue - a.revenue);
  }, [sales]);

  // POS Handlers
  const handleAddToCart = (item: any) => {
    if (item.hasExpiredOnly || Number(item.stock) <= 0) {
      setBannerError(`"${item.name}" has no non-expired stock available.`);
      return;
    }
    const existingIndex = cart.findIndex((c) => c.medicineId === item.id);
    if (existingIndex > -1) {
      const updated = [...cart];
      if (updated[existingIndex].quantity < item.stock) {
        updated[existingIndex].quantity += 1;
        setCart(updated);
      } else {
        setBannerError(`Maximum available non-expired stock (${item.stock}) reached for "${item.name}".`);
      }
    } else {
      setCart([
        ...cart,
        {
          medicineId: item.id,
          name: item.name,
          batchNumber: item.batch,
          unitPrice: Number(item.unitPrice || 0),
          quantity: 1,
          maxStock: Number(item.stock || 0),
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

  const cartSubtotal = cart.reduce((acc, item) => acc + item.quantity * item.unitPrice, 0);
  const discountAmount = Math.max(0, Math.min(cartSubtotal, parseFloat(discountInput || '0') || 0));
  const cartTotal = Math.max(0, cartSubtotal - discountAmount);

  const handleCheckoutSale = async () => {
    if (cart.length === 0) return;
    if (dispenseMode === 'ACCOUNT' && !patientMR.trim()) {
      setBannerError('Please enter Patient MR Number to charge this sale to a patient account.');
      return;
    }

    setIsDispensing(true);
    setBannerError(null);
    setBannerSuccess(null);

    try {
      const completedItems = [...cart];
      const sale = await createSale({
        billingMode: dispenseMode,
        patientMR: patientMR.trim() || undefined,
        prescriptionId: linkedPrescriptionId || undefined,
        discount: discountAmount,
        items: cart.map((c) => ({
          medicineId: c.medicineId,
          quantity: c.quantity,
          unitPrice: c.unitPrice,
        })),
      });

      setReceiptSale({
        ...sale,
        patientMrNumber: patientMR.trim() || 'Walk-In',
        subtotal: cartSubtotal,
        discount: discountAmount,
        lineItems: completedItems,
      });

      setBannerSuccess(
        `Sale #${sale.saleNumber} completed! Total: ${formatMoney(cartTotal)} (${
          dispenseMode === 'DIRECT' ? 'Direct POS' : `Charged to ${patientMR}`
        })`
      );
      setCart([]);
      setPatientMR('');
      setLinkedPrescriptionId(null);
      setDiscountInput('0');
      await refreshAll();
    } catch (err: any) {
      setBannerError(err.response?.data?.message || err.message || 'Failed to process pharmacy sale.');
    } finally {
      setIsDispensing(false);
    }
  };

  const handleLoadPrescriptionIntoCart = (rx: any) => {
    if (rx.isDispensed) {
      setBannerError(`Prescription was already dispensed under Sale #${rx.dispensedSaleNumber}.`);
      return;
    }
    const itemsToLoad: CartItem[] = [];
    const unmatched: string[] = [];

    (rx.items || []).forEach((rxItem: any) => {
      const targetName = String(rxItem.medicineName || '').trim().toLowerCase();
      const matched = (stockItems || []).find(
        (s: any) =>
          s.name?.toLowerCase() === targetName ||
          s.name?.toLowerCase().includes(targetName) ||
          targetName.includes(s.name?.toLowerCase() || '')
      );
      if (matched && Number(matched.stock) > 0) {
        const qty = Math.min(Number(matched.stock), Math.max(1, Number(rxItem.durationDays || 1)));
        itemsToLoad.push({
          medicineId: matched.id,
          name: matched.name,
          batchNumber: matched.batch,
          unitPrice: Number(matched.unitPrice || 0),
          quantity: qty,
          maxStock: Number(matched.stock),
        });
      } else {
        unmatched.push(rxItem.medicineName);
      }
    });

    if (itemsToLoad.length === 0) {
      setBannerError(
        `No in-stock catalog matches found for prescribed items (${unmatched.join(', ')}). Add stock or select manually.`
      );
      return;
    }

    setCart(itemsToLoad);
    setLinkedPrescriptionId(rx.id);
    if (rx.patient?.mrNumber) {
      setPatientMR(rx.patient.mrNumber);
      setDispenseMode('ACCOUNT');
    }
    setActiveTab('POS');
    if (unmatched.length > 0) {
      setBannerSuccess(
        `Loaded ${itemsToLoad.length} prescribed item(s) into POS. Unavailable/unmatched: ${unmatched.join(', ')}.`
      );
    } else {
      setBannerSuccess(`Loaded prescription for ${rx.patient?.fullName} into POS Cart.`);
    }
  };

  // Catalog Modal Handlers
  const openCreateMedModal = () => {
    setEditingMed(null);
    setMedForm({
      name: '',
      genericName: '',
      brand: '',
      category: 'Antibiotic',
      strength: '',
      dosageForm: 'Tablet',
      unit: 'Tablet',
      barcode: '',
      unitPrice: '',
      lowStockThreshold: '15',
      manufacturer: '',
      isActive: true,
    });
    setMedModalOpen(true);
  };

  const openEditMedModal = (med: any) => {
    setEditingMed(med);
    setMedForm({
      name: med.name || '',
      genericName: med.genericName || '',
      brand: med.brand || '',
      category: med.category || 'General',
      strength: med.strength || '',
      dosageForm: med.dosageForm || med.unit || 'Tablet',
      unit: med.unit || 'Tablet',
      barcode: med.barcode || '',
      unitPrice: String(med.unitPrice ?? ''),
      lowStockThreshold: String(med.lowStockThreshold ?? 15),
      manufacturer: med.manufacturer || '',
      isActive: med.isActive ?? true,
    });
    setMedModalOpen(true);
  };

  const handleSaveMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingMed(true);
    setBannerError(null);
    try {
      const payload = {
        ...medForm,
        unitPrice: parseFloat(medForm.unitPrice || '0'),
        lowStockThreshold: parseInt(medForm.lowStockThreshold || '15', 10),
      };
      if (editingMed) {
        await updateMedicine(editingMed.id, payload);
        setBannerSuccess(`Medicine "${medForm.name}" updated.`);
      } else {
        await createMedicine(payload);
        setBannerSuccess(`Medicine "${medForm.name}" added to catalog.`);
      }
      setMedModalOpen(false);
      await refreshAll();
    } catch (err: any) {
      setBannerError(err.response?.data?.message || err.message || 'Failed to save medicine.');
    } finally {
      setIsSavingMed(false);
    }
  };

  // Batch Intake Handler
  const handleReceiveBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsReceivingBatch(true);
    setBannerError(null);
    try {
      await receiveBatch({
        medicineId: batchForm.medicineId,
        supplier: batchForm.supplier || undefined,
        batchNumber: batchForm.batchNumber,
        manufacturingDate: batchForm.manufacturingDate || undefined,
        expiryDate: new Date(batchForm.expiryDate).toISOString(),
        quantity: parseInt(batchForm.quantity, 10),
        costPrice: batchForm.costPrice ? parseFloat(batchForm.costPrice) : undefined,
        sellPrice: parseFloat(batchForm.sellPrice),
      });
      setBannerSuccess(`Stock batch "${batchForm.batchNumber}" received into inventory.`);
      setBatchModalOpen(false);
      setBatchForm({
        medicineId: '',
        supplier: '',
        batchNumber: '',
        manufacturingDate: '',
        expiryDate: '',
        quantity: '',
        costPrice: '',
        sellPrice: '',
      });
      await refreshAll();
    } catch (err: any) {
      setBannerError(err.response?.data?.message || err.message || 'Failed to receive stock batch.');
    } finally {
      setIsReceivingBatch(false);
    }
  };

  // Stock Adjustment / Damaged Handler
  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsAdjusting(true);
    setBannerError(null);
    try {
      await adjustStockBatch({
        medicineId: adjustForm.medicineId,
        batchId: adjustForm.batchId,
        movementType: adjustForm.movementType,
        quantity: parseInt(adjustForm.quantity, 10),
        reason: adjustForm.reason,
      });
      setBannerSuccess('Stock adjustment recorded and inventory updated.');
      setAdjustModalOpen(false);
      setAdjustForm({ batchId: '', medicineId: '', movementType: 'DAMAGED', quantity: '', reason: '' });
      await refreshAll();
    } catch (err: any) {
      setBannerError(err.response?.data?.message || err.message || 'Stock adjustment failed.');
    } finally {
      setIsAdjusting(false);
    }
  };

  // Sale Return Handler
  const handleConfirmReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTargetSale) return;
    setIsReturning(true);
    setBannerError(null);
    try {
      await returnPharmacySale(returnTargetSale.id, returnReason);
      setBannerSuccess(`Sale #${returnTargetSale.saleNumber} returned and stock restored.`);
      setReturnTargetSale(null);
      setReturnReason('');
      await refreshAll();
    } catch (err: any) {
      setBannerError(err.response?.data?.message || err.message || 'Return failed.');
    } finally {
      setIsReturning(false);
    }
  };

  const totalAlertCount =
    (alerts.lowStock?.length || 0) +
    (alerts.outOfStock?.length || 0) +
    (alerts.nearExpiry?.length || 0) +
    (alerts.expired?.length || 0);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-gray-900 tracking-tight">Pharmacy Dispensary & Inventory</h2>
            <span className="bg-teal-100 text-teal-800 text-xs px-2.5 py-0.5 rounded-full font-bold">
              FEFO Active
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Point-of-Sale dispensing, doctor prescription fulfillment, FEFO batch tracking, and stock reporting.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={openCreateMedModal}
          >
            Add Medicine
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Package className="w-4 h-4" />}
            onClick={() => setBatchModalOpen(true)}
          >
            Receive Stock Batch
          </Button>
        </div>
      </div>

      {/* Dashboard KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Today&apos;s Sales</p>
            <h3 className="text-xl font-bold text-teal-800 mt-1">{formatMoney(stats?.todaySalesTotal || 0)}</h3>
            <span className="text-[11px] text-gray-500">{stats?.todaySalesCount || 0} transaction(s)</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Total Medicines</p>
            <h3 className="text-xl font-bold text-gray-900 mt-1">{stats?.totalMedicines ?? medicines.length}</h3>
            <span className="text-[11px] text-gray-500">{stats?.totalStockUnits ?? 0} total units</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Low / Out of Stock</p>
            <h3 className="text-xl font-bold text-amber-700 mt-1">
              {(alerts.lowStock?.length || 0) + (alerts.outOfStock?.length || 0)}
            </h3>
            <span className="text-[11px] text-amber-600">{alerts.outOfStock?.length || 0} out of stock</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Near Expiry (90d)</p>
            <h3 className="text-xl font-bold text-orange-700 mt-1">{alerts.nearExpiry?.length || 0}</h3>
            <span className="text-[11px] text-rose-600">{alerts.expired?.length || 0} expired batch(es)</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Pending Rx</p>
            <h3 className="text-xl font-bold text-indigo-700 mt-1">
              {prescriptions.filter((p: any) => !p.isDispensed).length}
            </h3>
            <span className="text-[11px] text-gray-500">Doctor prescriptions</span>
          </CardContent>
        </Card>
      </div>

      {/* Consolidated Stock Alerts Banner */}
      {totalAlertCount > 0 && (
        <div className="bg-amber-50 border-l-4 border-amber-500 p-4 rounded-r-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900">
          <div className="flex items-start sm:items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <strong>STOCK & EXPIRY ALERTS:</strong>{' '}
              {alerts.outOfStock?.length > 0 && (
                <span className="mr-3 text-rose-700 font-semibold">
                  Out of Stock ({alerts.outOfStock.length}): {alerts.outOfStock.map((m: any) => m.name).join(', ')}
                </span>
              )}
              {alerts.lowStock?.length > 0 && (
                <span className="mr-3">
                  Low Stock ({alerts.lowStock.length}): {alerts.lowStock.map((m: any) => m.name).join(', ')}
                </span>
              )}
              {alerts.expired?.length > 0 && (
                <span className="mr-3 text-rose-700 font-semibold">
                  Expired Batches ({alerts.expired.length}) — blocked from POS!
                </span>
              )}
              {alerts.nearExpiry?.length > 0 && <span>Near Expiry ({alerts.nearExpiry.length} batch(es))</span>}
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={() => setActiveTab('STOCK')}>
            Inspect Batches
          </Button>
        </div>
      )}

      {bannerSuccess && (
        <Alert type="success" message={bannerSuccess} dismissible onDismiss={() => setBannerSuccess(null)} />
      )}
      {bannerError && (
        <Alert type="error" message={bannerError} dismissible onDismiss={() => setBannerError(null)} />
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-xl border border-gray-200 w-fit">
        {(
          [
            { id: 'POS', label: 'Point of Sale', icon: <ShoppingCart className="w-4 h-4" /> },
            { id: 'PRESCRIPTIONS', label: 'Prescriptions', icon: <ClipboardList className="w-4 h-4" /> },
            { id: 'CATALOG', label: 'Medicine Catalog', icon: <Pill className="w-4 h-4" /> },
            { id: 'STOCK', label: 'Stock & Batches', icon: <Package className="w-4 h-4" /> },
            { id: 'REPORTS', label: 'Sales & Reports', icon: <BarChart3 className="w-4 h-4" /> },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeTab === tab.id ? 'bg-teal-700 text-white shadow-xs' : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: POINT OF SALE */}
      {activeTab === 'POS' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Card>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle>Dispensary Stock Catalog</CardTitle>
                  <CardDescription>FEFO auto-selects earliest non-expired batch</CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={posSearch}
                      onChange={(e) => setPosSearch(e.target.value)}
                      placeholder="Search name or barcode..."
                      className="pl-8 pr-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
                    />
                  </div>
                  <select
                    value={posCategory}
                    onChange={(e) => setPosCategory(e.target.value)}
                    className="px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
                  >
                    <option value="ALL">All Categories</option>
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </CardHeader>

              {loadingStock ? (
                <TableSkeleton rows={5} cols={5} />
              ) : filteredPosStock.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Medicine</TableHead>
                      <TableHead>FEFO Batch & Exp</TableHead>
                      <TableHead align="center">Available</TableHead>
                      <TableHead align="right">Unit Price</TableHead>
                      <TableHead align="right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPosStock.map((item: any) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <div className="font-bold text-gray-900">
                            {item.name} {item.strength ? <span className="text-xs font-normal text-gray-500">{item.strength}</span> : null}
                          </div>
                          <div className="text-[11px] text-gray-400">
                            {item.genericName || item.category}
                            {item.barcode ? ` • Barcode: ${item.barcode}` : ''}
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="font-mono text-xs bg-gray-100 text-gray-700 px-1.5 py-0.5 rounded">
                            {item.batch}
                          </span>
                          <div className="text-[10px] text-gray-400 mt-0.5">
                            {item.expiry ? `Exp: ${formatDate(item.expiry)}` : 'No batch expiry'}
                          </div>
                        </TableCell>
                        <TableCell align="center">
                          {item.hasExpiredOnly ? (
                            <Badge variant="cancelled">Expired Only</Badge>
                          ) : (
                            <span
                              className={`font-bold font-mono text-xs px-2 py-0.5 rounded ${
                                item.stock <= 0
                                  ? 'text-rose-700 bg-rose-50'
                                  : item.stock <= item.lowStockThreshold
                                  ? 'text-amber-700 bg-amber-50'
                                  : 'text-gray-900'
                              }`}
                            >
                              {item.stock} {item.unit || 'units'}
                            </span>
                          )}
                        </TableCell>
                        <TableCell isMoney>{formatMoney(item.unitPrice)}</TableCell>
                        <TableCell align="right">
                          <Button
                            size="sm"
                            variant="outline"
                            leftIcon={<Plus className="w-3.5 h-3.5" />}
                            disabled={item.stock <= 0 || item.hasExpiredOnly}
                            onClick={() => handleAddToCart(item)}
                          >
                            Add
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <EmptyState title="No Matching Medicines" description="Try adjusting your search or add stock batches." />
              )}
            </Card>
          </div>

          {/* Right: POS Cart */}
          <div>
            <Card className="border-teal-200">
              <CardHeader className="bg-teal-50/50">
                <div className="flex items-center gap-2">
                  <ShoppingCart className="w-5 h-5 text-teal-700" />
                  <CardTitle>POS Checkout</CardTitle>
                </div>
                <Badge variant="teal">{cart.length} Lines</Badge>
              </CardHeader>
              <CardContent className="space-y-4 pt-4">
                {linkedPrescriptionId && (
                  <div className="p-2.5 rounded-lg bg-indigo-50 border border-indigo-200 text-xs text-indigo-800 flex items-center justify-between">
                    <span>Linked to Doctor Prescription</span>
                    <button
                      type="button"
                      onClick={() => setLinkedPrescriptionId(null)}
                      className="text-[11px] underline font-semibold"
                    >
                      Unlink
                    </button>
                  </div>
                )}

                <Select
                  label="Sale Destination"
                  value={dispenseMode}
                  onChange={(e) => setDispenseMode(e.target.value as 'DIRECT' | 'ACCOUNT')}
                >
                  <option value="DIRECT">Walk-in Cash POS (Direct Sale)</option>
                  <option value="ACCOUNT">Charge to Patient Hospital Account</option>
                </Select>

                {dispenseMode === 'ACCOUNT' && (
                  <Input
                    label="Patient MR Number"
                    placeholder="e.g. MR-24-0001"
                    required
                    value={patientMR}
                    onChange={(e) => setPatientMR(e.target.value)}
                  />
                )}

                <div className="divide-y divide-gray-100 max-h-60 overflow-y-auto">
                  {cart.length > 0 ? (
                    cart.map((item, idx) => (
                      <div key={item.medicineId} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <div className="font-semibold text-gray-900">{item.name}</div>
                          <div className="text-[11px] text-gray-500 font-mono">
                            {formatMoney(item.unitPrice)} × {item.quantity} (Avail: {item.maxStock})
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
                      Cart is empty. Select medicines from the stock catalog.
                    </div>
                  )}
                </div>

                <Input
                  label="Authorized Discount (PKR)"
                  type="number"
                  min="0"
                  step="1"
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                />

                <div className="pt-3 border-t border-gray-200 space-y-1 text-xs">
                  <div className="flex justify-between text-gray-500">
                    <span>Subtotal</span>
                    <span className="font-mono">{formatMoney(cartSubtotal)}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Discount</span>
                      <span className="font-mono">-{formatMoney(discountAmount)}</span>
                    </div>
                  )}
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
      )}

      {/* TAB 2: DOCTOR PRESCRIPTIONS */}
      {activeTab === 'PRESCRIPTIONS' && (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle>Doctor Prescriptions Queue</CardTitle>
              <CardDescription>Load prescribed medicines directly into POS and prevent duplicate dispensing</CardDescription>
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={rxSearch}
                onChange={(e) => setRxSearch(e.target.value)}
                placeholder="Search patient, MR#, doctor..."
                className="pl-8 pr-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
          </CardHeader>
          {loadingRx ? (
            <TableSkeleton rows={4} cols={5} />
          ) : filteredPrescriptions.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Patient & MR#</TableHead>
                  <TableHead>Prescribing Doctor</TableHead>
                  <TableHead>Prescribed Medicines</TableHead>
                  <TableHead align="center">Status</TableHead>
                  <TableHead align="right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPrescriptions.map((rx: any) => (
                  <TableRow key={rx.id}>
                    <TableCell>
                      <div className="font-semibold text-gray-900">{rx.patient?.fullName || 'Patient'}</div>
                      <span className="font-mono text-xs text-teal-800 bg-teal-50 px-1.5 py-0.5 rounded">
                        {rx.patient?.mrNumber || 'N/A'}
                      </span>
                      <div className="text-[10px] text-gray-400 mt-0.5">{formatDateTime(rx.createdAt)}</div>
                    </TableCell>
                    <TableCell className="text-xs text-gray-700">{rx.doctor?.fullName || 'Physician'}</TableCell>
                    <TableCell>
                      <div className="space-y-1 text-xs">
                        {(rx.items || []).map((item: any) => (
                          <div key={item.id} className="text-gray-800">
                            <span className="font-semibold">{item.medicineName}</span> — {item.dosage}, {item.frequency} ({item.durationDays}d)
                          </div>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell align="center">
                      {rx.isDispensed ? (
                        <Badge variant="paid">Dispensed ({rx.dispensedSaleNumber})</Badge>
                      ) : (
                        <Badge variant="pending">Pending</Badge>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      <Button
                        size="sm"
                        variant={rx.isDispensed ? 'outline' : 'primary'}
                        disabled={rx.isDispensed}
                        leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                        onClick={() => handleLoadPrescriptionIntoCart(rx)}
                      >
                        {rx.isDispensed ? 'Already Dispensed' : 'Load into POS'}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState title="No Prescriptions Found" description="Doctor prescriptions will appear here automatically after consultations." />
          )}
        </Card>
      )}

      {/* TAB 3: MEDICINE CATALOG */}
      {activeTab === 'CATALOG' && (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle>Medicine Catalog</CardTitle>
              <CardDescription>Manage formulary items, barcodes, strengths, prices, and minimum stock levels</CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Search catalog..."
                  className="pl-8 pr-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
              <select
                value={catalogStatusFilter}
                onChange={(e) => setCatalogStatusFilter(e.target.value as any)}
                className="px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
              >
                <option value="ALL">All Status</option>
                <option value="ACTIVE">Active Only</option>
                <option value="INACTIVE">Inactive Only</option>
              </select>
              <Button size="sm" variant="primary" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={openCreateMedModal}>
                Add Medicine
              </Button>
            </div>
          </CardHeader>
          {loadingMeds ? (
            <TableSkeleton rows={5} cols={6} />
          ) : filteredCatalog.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Medicine & Generic</TableHead>
                  <TableHead>Brand / Manufacturer</TableHead>
                  <TableHead>Category & Form</TableHead>
                  <TableHead>Barcode</TableHead>
                  <TableHead align="right">Price</TableHead>
                  <TableHead align="center">Stock / Min</TableHead>
                  <TableHead align="center">Status</TableHead>
                  <TableHead align="right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCatalog.map((m: any) => (
                  <TableRow key={m.id}>
                    <TableCell>
                      <div className="font-bold text-gray-900">
                        {m.name} {m.strength ? <span className="text-xs font-normal text-gray-500">{m.strength}</span> : null}
                      </div>
                      <div className="text-[11px] text-gray-500">{m.genericName || '—'}</div>
                    </TableCell>
                    <TableCell className="text-xs text-gray-700">
                      <div>{m.brand || '—'}</div>
                      <div className="text-[10px] text-gray-400">{m.manufacturer || ''}</div>
                    </TableCell>
                    <TableCell className="text-xs text-gray-700">
                      <div>{m.category}</div>
                      <div className="text-[10px] text-gray-400">{m.dosageForm || m.unit}</div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-gray-600">{m.barcode || '—'}</TableCell>
                    <TableCell isMoney>{formatMoney(m.unitPrice || 0)}</TableCell>
                    <TableCell align="center" className="font-mono text-xs">
                      <span className={m.totalStock <= m.lowStockThreshold ? 'text-amber-700 font-bold' : 'text-gray-900'}>
                        {m.totalStock}
                      </span>{' '}
                      / {m.lowStockThreshold}
                    </TableCell>
                    <TableCell align="center">
                      <Badge variant={m.isActive ? 'paid' : 'neutral'}>{m.isActive ? 'Active' : 'Inactive'}</Badge>
                    </TableCell>
                    <TableCell align="right">
                      <Button size="sm" variant="outline" leftIcon={<Edit2 className="w-3.5 h-3.5" />} onClick={() => openEditMedModal(m)}>
                        Edit
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState title="No Medicines Found" description="Add medicines to start managing your pharmacy catalog." />
          )}
        </Card>
      )}

      {/* TAB 4: STOCK, BATCHES & MOVEMENTS */}
      {activeTab === 'STOCK' && (
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle>Stock Batches (FEFO Order)</CardTitle>
                <CardDescription>Earliest-expiring batches are automatically dispensed first; expired batches are blocked</CardDescription>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<ArrowDownUp className="w-3.5 h-3.5" />}
                  onClick={() => setAdjustModalOpen(true)}
                >
                  Adjust / Damaged Stock
                </Button>
                <Button size="sm" variant="primary" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={() => setBatchModalOpen(true)}>
                  Receive Batch
                </Button>
              </div>
            </CardHeader>
            {loadingBatches ? (
              <TableSkeleton rows={4} cols={6} />
            ) : batches.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Medicine</TableHead>
                    <TableHead>Batch & Supplier</TableHead>
                    <TableHead>Expiry Date</TableHead>
                    <TableHead align="center">Qty Remaining</TableHead>
                    <TableHead align="right">Cost / Sell</TableHead>
                    <TableHead align="center">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {batches.map((b: any) => (
                    <TableRow key={b.id}>
                      <TableCell className="font-semibold text-gray-900">{b.medicine?.name || 'Medicine'}</TableCell>
                      <TableCell>
                        <span className="font-mono text-xs bg-gray-100 px-1.5 py-0.5 rounded">{b.batchNumber}</span>
                        {b.supplier && <div className="text-[10px] text-gray-400 mt-0.5">Supplier: {b.supplier}</div>}
                      </TableCell>
                      <TableCell className="text-xs text-gray-700">
                        {formatDate(b.expiryDate)}
                        {b.manufacturingDate && (
                          <div className="text-[10px] text-gray-400">Mfg: {formatDate(b.manufacturingDate)}</div>
                        )}
                      </TableCell>
                      <TableCell align="center" className="font-mono font-bold text-xs">
                        {b.quantity}
                      </TableCell>
                      <TableCell align="right" className="font-mono text-xs">
                        {formatMoney(b.costPrice || 0)} / <strong>{formatMoney(b.sellPrice || 0)}</strong>
                      </TableCell>
                      <TableCell align="center">
                        <Badge
                          variant={
                            b.expiryStatus === 'EXPIRED'
                              ? 'cancelled'
                              : b.expiryStatus === 'NEAR_EXPIRY'
                              ? 'pending'
                              : b.expiryStatus === 'DEPLETED'
                              ? 'neutral'
                              : 'paid'
                          }
                        >
                          {b.expiryStatus}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <EmptyState title="No Stock Batches" description="Receive your first stock batch to track FEFO inventory." />
            )}
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Stock Movement Ledger</CardTitle>
                <CardDescription>Complete audit trail of stock intake, FEFO sales deductions, returns, and damaged write-offs</CardDescription>
              </div>
            </CardHeader>
            {loadingMovements ? (
              <TableSkeleton rows={4} cols={5} />
            ) : movements.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date/Time</TableHead>
                    <TableHead>Medicine</TableHead>
                    <TableHead>Batch</TableHead>
                    <TableHead align="center">Type</TableHead>
                    <TableHead align="center">Qty</TableHead>
                    <TableHead>Reason / Reference</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movements.map((m: any) => (
                    <TableRow key={m.id}>
                      <TableCell className="text-xs text-gray-500">{formatDateTime(m.createdAt)}</TableCell>
                      <TableCell className="font-semibold text-gray-900">{m.medicine?.name || '—'}</TableCell>
                      <TableCell className="font-mono text-xs">{m.batch?.batchNumber || '—'}</TableCell>
                      <TableCell align="center">
                        <Badge variant={m.movementType === 'IN' ? 'paid' : m.movementType === 'OUT' ? 'pending' : 'neutral'}>
                          {m.movementType}
                        </Badge>
                      </TableCell>
                      <TableCell align="center" className="font-mono font-bold text-xs">
                        {m.quantity}
                      </TableCell>
                      <TableCell className="text-xs text-gray-600">{m.reason}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <EmptyState title="No Stock Movements Yet" description="Movements will appear automatically on batch intake and sales." />
            )}
          </Card>
        </div>
      )}

      {/* TAB 5: SALES HISTORY & REPORTS */}
      {activeTab === 'REPORTS' && (
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Sales History & Returns</CardTitle>
                <CardDescription>Print receipts or process customer medication returns</CardDescription>
              </div>
              <Button size="sm" variant="outline" leftIcon={<Printer className="w-4 h-4" />} onClick={() => window.print()}>
                Print Report
              </Button>
            </CardHeader>
            {loadingSales ? (
              <TableSkeleton rows={4} cols={6} />
            ) : sales.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Sale #</TableHead>
                    <TableHead>Date/Time</TableHead>
                    <TableHead>Patient / Mode</TableHead>
                    <TableHead>Items</TableHead>
                    <TableHead align="right">Total</TableHead>
                    <TableHead align="right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sales.map((s: any) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono font-bold text-teal-800">{s.saleNumber}</TableCell>
                      <TableCell className="text-xs text-gray-500">{formatDateTime(s.createdAt)}</TableCell>
                      <TableCell className="text-xs">
                        <div className="font-semibold text-gray-900">
                          {s.patient ? `${s.patient.fullName} (${s.patient.mrNumber})` : 'Walk-In Customer'}
                        </div>
                        <Badge variant={s.billingMode === 'DIRECT' ? 'paid' : 'pending'}>{s.billingMode}</Badge>
                      </TableCell>
                      <TableCell className="text-xs text-gray-600">
                        {(s.items || []).map((i: any) => `${i.medicine?.name || 'Med'} × ${i.quantity}`).join(', ') || '—'}
                      </TableCell>
                      <TableCell isMoney>
                        {formatMoney(s.totalAmount)}
                        {s.returnedAt && <div className="text-[10px] text-rose-600 font-semibold">RETURNED</div>}
                      </TableCell>
                      <TableCell align="right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            leftIcon={<FileText className="w-3.5 h-3.5" />}
                            onClick={() =>
                              setReceiptSale({
                                ...s,
                                patientMrNumber: s.patient?.mrNumber || 'Walk-In',
                                lineItems: (s.items || []).map((i: any) => ({
                                  name: i.medicine?.name || 'Medicine',
                                  quantity: i.quantity,
                                  unitPrice: i.unitPrice,
                                })),
                              })
                            }
                          >
                            Receipt
                          </Button>
                          {!s.returnedAt && (
                            <Button
                              size="sm"
                              variant="ghost"
                              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                              onClick={() => setReturnTargetSale(s)}
                            >
                              Return
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <EmptyState title="No Sales Recorded" description="Completed POS sales will appear here." />
            )}
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Medicine-Wise Sales Summary</CardTitle>
                <CardDescription>Units dispensed and net revenue per medicine (excluding returns)</CardDescription>
              </div>
            </CardHeader>
            {medicineSalesSummary.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Medicine Name</TableHead>
                    <TableHead align="center">Total Units Sold</TableHead>
                    <TableHead align="right">Total Revenue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {medicineSalesSummary.map((row) => (
                    <TableRow key={row.name}>
                      <TableCell className="font-semibold text-gray-900">{row.name}</TableCell>
                      <TableCell align="center" className="font-mono font-bold text-xs">
                        {row.qty}
                      </TableCell>
                      <TableCell isMoney>{formatMoney(row.revenue)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <EmptyState title="No Sales Data Yet" description="Medicine-wise summary populates after sales are completed." />
            )}
          </Card>
        </div>
      )}

      {/* ADD / EDIT MEDICINE MODAL */}
      <Modal
        isOpen={medModalOpen}
        onClose={() => setMedModalOpen(false)}
        title={editingMed ? `Edit Medicine: ${editingMed.name}` : 'Add New Medicine'}
        description="Configure medicine details, barcode, pricing, and minimum stock threshold"
      >
        <form onSubmit={handleSaveMedicine} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Medicine Name"
              required
              placeholder="e.g. Augmentin 625mg"
              value={medForm.name}
              onChange={(e) => setMedForm({ ...medForm, name: e.target.value })}
            />
            <Input
              label="Generic Name"
              placeholder="e.g. Amoxicillin + Clavulanate"
              value={medForm.genericName}
              onChange={(e) => setMedForm({ ...medForm, genericName: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Brand"
              placeholder="e.g. GSK"
              value={medForm.brand}
              onChange={(e) => setMedForm({ ...medForm, brand: e.target.value })}
            />
            <Input
              label="Strength"
              placeholder="e.g. 625mg"
              value={medForm.strength}
              onChange={(e) => setMedForm({ ...medForm, strength: e.target.value })}
            />
            <Input
              label="Dosage Form"
              placeholder="Tablet / Syrup"
              value={medForm.dosageForm}
              onChange={(e) => setMedForm({ ...medForm, dosageForm: e.target.value, unit: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Category"
              placeholder="Antibiotic"
              value={medForm.category}
              onChange={(e) => setMedForm({ ...medForm, category: e.target.value })}
            />
            <Input
              label="Barcode"
              placeholder="e.g. 89640001234"
              value={medForm.barcode}
              onChange={(e) => setMedForm({ ...medForm, barcode: e.target.value })}
            />
            <Input
              label="Manufacturer"
              placeholder="Manufacturer"
              value={medForm.manufacturer}
              onChange={(e) => setMedForm({ ...medForm, manufacturer: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Retail Price (PKR)"
              type="number"
              min="0"
              step="0.01"
              required
              value={medForm.unitPrice}
              onChange={(e) => setMedForm({ ...medForm, unitPrice: e.target.value })}
            />
            <Input
              label="Min Stock Alert"
              type="number"
              min="0"
              required
              value={medForm.lowStockThreshold}
              onChange={(e) => setMedForm({ ...medForm, lowStockThreshold: e.target.value })}
            />
            <Select
              label="Status"
              value={medForm.isActive ? 'ACTIVE' : 'INACTIVE'}
              onChange={(e) => setMedForm({ ...medForm, isActive: e.target.value === 'ACTIVE' })}
            >
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </Select>
          </div>
          <div className="pt-3 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setMedModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSavingMed}>
              {editingMed ? 'Save Changes' : 'Add Medicine'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* RECEIVE STOCK BATCH MODAL */}
      <Modal
        isOpen={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        title="Receive New Medicine Batch"
        description="Record supplier, batch number, manufacturing/expiry dates, and purchase/sale pricing"
      >
        <form onSubmit={handleReceiveBatch} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
              Select Medicine
            </label>
            <select
              required
              value={batchForm.medicineId}
              onChange={(e) => setBatchForm({ ...batchForm, medicineId: e.target.value })}
              className="w-full rounded-lg border border-gray-300 p-2.5 text-xs focus:ring-2 focus:ring-teal-700 focus:outline-none"
            >
              <option value="">-- Choose Medicine from Catalog --</option>
              {medicines.map((m: any) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.unit}) {m.genericName ? `• ${m.genericName}` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Supplier Name"
              placeholder="e.g. MedLink Distributors"
              value={batchForm.supplier}
              onChange={(e) => setBatchForm({ ...batchForm, supplier: e.target.value })}
            />
            <Input
              label="Batch Number"
              placeholder="e.g. AUG-2026-X"
              required
              value={batchForm.batchNumber}
              onChange={(e) => setBatchForm({ ...batchForm, batchNumber: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Manufacturing Date"
              type="date"
              value={batchForm.manufacturingDate}
              onChange={(e) => setBatchForm({ ...batchForm, manufacturingDate: e.target.value })}
            />
            <Input
              label="Expiry Date"
              type="date"
              required
              value={batchForm.expiryDate}
              onChange={(e) => setBatchForm({ ...batchForm, expiryDate: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Quantity Received"
              type="number"
              min="1"
              required
              value={batchForm.quantity}
              onChange={(e) => setBatchForm({ ...batchForm, quantity: e.target.value })}
            />
            <Input
              label="Purchase Price"
              type="number"
              min="0"
              step="0.01"
              value={batchForm.costPrice}
              onChange={(e) => setBatchForm({ ...batchForm, costPrice: e.target.value })}
            />
            <Input
              label="Sale Price (PKR)"
              type="number"
              min="0"
              step="0.01"
              required
              value={batchForm.sellPrice}
              onChange={(e) => setBatchForm({ ...batchForm, sellPrice: e.target.value })}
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

      {/* ADJUST / DAMAGED STOCK MODAL */}
      <Modal
        isOpen={adjustModalOpen}
        onClose={() => setAdjustModalOpen(false)}
        title="Stock Adjustment / Damaged Write-off"
        description="Deduct damaged, expired, or reconciled units from a specific batch"
      >
        <form onSubmit={handleAdjustStock} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
              Select Active Batch
            </label>
            <select
              required
              value={adjustForm.batchId}
              onChange={(e) => {
                const chosen = batches.find((b: any) => b.id === e.target.value);
                setAdjustForm({
                  ...adjustForm,
                  batchId: e.target.value,
                  medicineId: chosen?.medicineId || '',
                });
              }}
              className="w-full rounded-lg border border-gray-300 p-2.5 text-xs focus:ring-2 focus:ring-teal-700 focus:outline-none"
            >
              <option value="">-- Choose Batch --</option>
              {batches
                .filter((b: any) => Number(b.quantity) > 0)
                .map((b: any) => (
                  <option key={b.id} value={b.id}>
                    {b.medicine?.name} • Batch {b.batchNumber} (Avail: {b.quantity}, Exp: {formatDate(b.expiryDate)})
                  </option>
                ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Adjustment Type"
              value={adjustForm.movementType}
              onChange={(e) => setAdjustForm({ ...adjustForm, movementType: e.target.value as any })}
            >
              <option value="DAMAGED">Damaged / Expired Write-off</option>
              <option value="ADJUSTMENT">Manual Stock Adjustment</option>
            </Select>
            <Input
              label="Quantity to Deduct"
              type="number"
              min="1"
              required
              value={adjustForm.quantity}
              onChange={(e) => setAdjustForm({ ...adjustForm, quantity: e.target.value })}
            />
          </div>
          <Input
            label="Reason"
            required
            placeholder="e.g. Broken vials during storage / Physical count correction"
            value={adjustForm.reason}
            onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
          />
          <div className="pt-3 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAdjustModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isAdjusting}>
              Confirm Adjustment
            </Button>
          </div>
        </form>
      </Modal>

      {/* RETURN SALE MODAL */}
      <Modal
        isOpen={Boolean(returnTargetSale)}
        onClose={() => setReturnTargetSale(null)}
        title={`Return Sale #${returnTargetSale?.saleNumber}`}
        description="Restores dispensed stock back to batches and posts credit if charged to patient account"
      >
        <form onSubmit={handleConfirmReturn} className="space-y-4">
          <Input
            label="Return Reason"
            required
            placeholder="e.g. Wrong dosage / Patient returned unopened pack"
            value={returnReason}
            onChange={(e) => setReturnReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setReturnTargetSale(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isReturning}>
              Confirm Return
            </Button>
          </div>
        </form>
      </Modal>

      {/* PRINTABLE PHARMACY SALE RECEIPT MODAL */}
      <Modal
        isOpen={Boolean(receiptSale)}
        onClose={() => setReceiptSale(null)}
        title={`Pharmacy Receipt #${receiptSale?.saleNumber || ''}`}
      >
        {receiptSale && (
          <div className="space-y-4 font-mono text-xs">
            <div className="text-center border-b border-dashed border-gray-300 pb-3">
              <div className="text-sm font-black">HMS PHARMACY DISPENSARY</div>
              <div className="text-[11px] text-gray-500">Receipt #{receiptSale.saleNumber}</div>
              <div className="text-[11px] text-gray-500">{formatDateTime(receiptSale.createdAt || new Date().toISOString())}</div>
            </div>
            <div className="flex justify-between text-[11px]">
              <span className="text-gray-500">Customer / MR#:</span>
              <span className="font-bold">{receiptSale.patientMrNumber || 'Walk-In'}</span>
            </div>
            <div className="flex justify-between text-[11px]">
              <span className="text-gray-500">Billing Mode:</span>
              <span className="font-bold">{receiptSale.billingMode}</span>
            </div>
            <div className="border-t border-b border-dashed border-gray-300 py-2 space-y-1">
              {(receiptSale.lineItems || []).map((li: any, idx: number) => (
                <div key={idx} className="flex justify-between">
                  <span>
                    {li.name} × {li.quantity}
                  </span>
                  <span>{formatMoney(Number(li.unitPrice) * Number(li.quantity))}</span>
                </div>
              ))}
            </div>
            {Number(receiptSale.discount || 0) > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount:</span>
                <span>-{formatMoney(receiptSale.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-black">
              <span>TOTAL:</span>
              <span>{formatMoney(receiptSale.totalAmount || 0)}</span>
            </div>
            <div className="pt-2 flex justify-end gap-2 print:hidden">
              <Button variant="outline" onClick={() => setReceiptSale(null)}>
                Close
              </Button>
              <Button variant="primary" leftIcon={<Printer className="w-4 h-4" />} onClick={() => window.print()}>
                Print Receipt
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
