'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { api } from '@/lib/api';
import {
  useLabOrders,
  useLabTests,
  createWalkInOrder,
  createLabTest,
  updateLabTest,
  updateLabOrderSample,
} from '@/lib/hooks/useLab';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { Modal } from '@/components/ui/Modal';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatMoney, formatDateTime } from '@/lib/utils';
import {
  FlaskConical,
  CheckCircle2,
  Clock,
  Printer,
  Edit3,
  Plus,
  Search,
  AlertTriangle,
  TestTube,
  BarChart3,
  ListChecks,
  ShieldCheck,
} from 'lucide-react';

const fetcher = (url: string) => api.get(url).then((res) => res.data);

type LabTab = 'ORDERS' | 'CATALOG' | 'REPORTS';

const SAMPLE_STATUS_OPTIONS = [
  { value: 'PENDING_COLLECTION', label: 'Pending Collection' },
  { value: 'COLLECTED', label: 'Sample Collected' },
  { value: 'RECEIVED', label: 'Received in Lab' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'RECOLLECTION_REQUIRED', label: 'Recollection Required' },
];

export default function LabDashboardPage() {
  const [activeTab, setActiveTab] = useState<LabTab>('ORDERS');

  const { orders, isLoading, mutate } = useLabOrders();
  const { tests, isLoading: loadingTests, mutate: mutateTests } = useLabTests(undefined, true);
  const { data: patientsData } = useSWR('/patients?limit=100', fetcher);
  const patientsList = patientsData?.data || patientsData || [];

  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  // Order Filters
  const [orderSearch, setOrderSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');

  // Sample Modal
  const [sampleOrder, setSampleOrder] = useState<any | null>(null);
  const [sampleForm, setSampleForm] = useState({
    sampleStatus: 'COLLECTED',
    specimenType: 'Blood / Serum',
    priority: 'ROUTINE',
    rejectionReason: '',
  });
  const [isSavingSample, setIsSavingSample] = useState(false);

  // Walk-in Order Modal
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkInPatientId, setWalkInPatientId] = useState('');
  const [walkInTestIds, setWalkInTestIds] = useState<string[]>([]);
  const [walkInNotes, setWalkInNotes] = useState('');
  const [isCreatingOrder, setIsCreatingOrder] = useState(false);

  // Test Catalog State
  const [testSearch, setTestSearch] = useState('');
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [editingTest, setEditingTest] = useState<any | null>(null);
  const [isSavingTest, setIsSavingTest] = useState(false);
  const [testForm, setTestForm] = useState({
    testName: '',
    code: '',
    category: 'Hematology',
    price: '',
    unit: '',
    normalRange: '',
    specimenType: 'Blood / Serum',
    isActive: true,
  });

  // Report History Search
  const [historySearch, setHistorySearch] = useState('');

  // Dashboard Stats
  const todayPrefix = new Date().toISOString().split('T')[0];
  const todayOrders = orders.filter((o: any) => String(o.createdAt || '').startsWith(todayPrefix));
  const pendingCount = orders.filter((o: any) => o.status === 'PENDING').length;
  const inProgressCount = orders.filter((o: any) => o.status === 'IN_PROGRESS').length;
  const completedCount = orders.filter((o: any) => o.status === 'COMPLETED').length;
  const abnormalCount = orders.filter((o: any) => o.hasAbnormal).length;

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o: any) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (priorityFilter !== 'ALL' && o.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        o.patientName?.toLowerCase().includes(q) ||
        o.mrNumber?.toLowerCase().includes(q) ||
        o.orderNumber?.toLowerCase().includes(q) ||
        o.testName?.toLowerCase().includes(q)
      );
    });
  }, [orders, orderSearch, statusFilter, priorityFilter]);

  const filteredTests = useMemo(() => {
    const q = testSearch.trim().toLowerCase();
    return tests.filter((t: any) => {
      if (!q) return true;
      return (
        t.testName?.toLowerCase().includes(q) ||
        t.code?.toLowerCase().includes(q) ||
        t.category?.toLowerCase().includes(q)
      );
    });
  }, [tests, testSearch]);

  const abnormalItems = useMemo(() => {
    const rows: any[] = [];
    orders.forEach((o: any) => {
      (o.items || []).forEach((item: any) => {
        if (item.flag === 'HIGH' || item.flag === 'LOW' || item.flag === 'CRITICAL') {
          rows.push({
            orderId: o.id,
            orderNumber: o.orderNumber,
            patientName: o.patientName,
            mrNumber: o.mrNumber,
            testName: item.testName,
            resultValue: item.resultValue,
            unit: item.unit,
            normalRange: item.normalRange,
            flag: item.flag,
            createdAt: o.createdAt,
          });
        }
      });
    });
    return rows;
  }, [orders]);

  const patientHistoryOrders = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o: any) => o.patientName?.toLowerCase().includes(q) || o.mrNumber?.toLowerCase().includes(q)
    );
  }, [orders, historySearch]);

  // Handlers
  const openSampleModal = (order: any) => {
    setSampleOrder(order);
    setSampleForm({
      sampleStatus: order.sampleStatus || 'COLLECTED',
      specimenType: order.specimenType || 'Blood / Serum',
      priority: order.priority || 'ROUTINE',
      rejectionReason: order.rejectionReason || '',
    });
  };

  const handleSaveSample = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sampleOrder) return;
    setIsSavingSample(true);
    setBannerError(null);
    try {
      await updateLabOrderSample(sampleOrder.id, sampleForm);
      setBannerSuccess(`Sample & priority updated for Order #${sampleOrder.orderNumber || sampleOrder.id.slice(-6)}.`);
      setSampleOrder(null);
      await mutate();
    } catch (err: any) {
      setBannerError(err.response?.data?.message || err.message || 'Failed to update sample status.');
    } finally {
      setIsSavingSample(false);
    }
  };

  const handleCreateWalkInOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walkInPatientId || walkInTestIds.length === 0) {
      setBannerError('Please select a patient and at least one diagnostic test.');
      return;
    }
    setIsCreatingOrder(true);
    setBannerError(null);
    try {
      await createWalkInOrder({
        patientId: walkInPatientId,
        items: walkInTestIds.map((labTestId) => ({ labTestId })),
        notes: walkInNotes || undefined,
      });
      setBannerSuccess('New diagnostic lab order created.');
      setWalkInOpen(false);
      setWalkInPatientId('');
      setWalkInTestIds([]);
      setWalkInNotes('');
      await mutate();
    } catch (err: any) {
      setBannerError(err.response?.data?.message || err.message || 'Failed to create lab order.');
    } finally {
      setIsCreatingOrder(false);
    }
  };

  const openCreateTestModal = () => {
    setEditingTest(null);
    setTestForm({
      testName: '',
      code: '',
      category: 'Hematology',
      price: '',
      unit: '',
      normalRange: '',
      specimenType: 'Blood / Serum',
      isActive: true,
    });
    setTestModalOpen(true);
  };

  const openEditTestModal = (t: any) => {
    setEditingTest(t);
    setTestForm({
      testName: t.testName || '',
      code: t.code || '',
      category: t.category || 'Pathology',
      price: String(t.price ?? ''),
      unit: t.unit || '',
      normalRange: t.normalRange || '',
      specimenType: t.specimenType || 'Blood / Serum',
      isActive: t.isActive ?? true,
    });
    setTestModalOpen(true);
  };

  const handleSaveTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingTest(true);
    setBannerError(null);
    try {
      const payload = {
        ...testForm,
        price: parseFloat(testForm.price || '0'),
      };
      if (editingTest) {
        await updateLabTest(editingTest.id, payload);
        setBannerSuccess(`Lab test "${testForm.testName}" updated.`);
      } else {
        await createLabTest(payload);
        setBannerSuccess(`Lab test "${testForm.testName}" added to catalog.`);
      }
      setTestModalOpen(false);
      await mutateTests();
    } catch (err: any) {
      setBannerError(err.response?.data?.message || err.message || 'Failed to save lab test.');
    } finally {
      setIsSavingTest(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-gray-900 tracking-tight">Diagnostic Pathology & Laboratory</h2>
            <span className="bg-teal-100 text-teal-800 text-xs px-2.5 py-0.5 rounded-full font-bold">
              Lab Station
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Manage doctor requisitions, specimen tracking, result entry & verification, test catalog, and A4 reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={openCreateTestModal}
          >
            Add Lab Test
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<FlaskConical className="w-4 h-4" />}
            onClick={() => setWalkInOpen(true)}
          >
            New Lab Order
          </Button>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Today&apos;s Orders</p>
            <h3 className="text-2xl font-bold text-gray-900 mt-1">{todayOrders.length}</h3>
            <span className="text-[11px] text-gray-500">{orders.length} total orders</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Pending</p>
            <h3 className="text-2xl font-bold text-amber-700 mt-1">{pendingCount}</h3>
            <span className="text-[11px] text-amber-600">Awaiting collection / entry</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">In Progress</p>
            <h3 className="text-2xl font-bold text-teal-700 mt-1">{inProgressCount}</h3>
            <span className="text-[11px] text-teal-700">Sample received / testing</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Completed</p>
            <h3 className="text-2xl font-bold text-emerald-700 mt-1">{completedCount}</h3>
            <span className="text-[11px] text-emerald-600">Reports ready</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Abnormal Results</p>
            <h3 className="text-2xl font-bold text-rose-700 mt-1">{abnormalCount}</h3>
            <span className="text-[11px] text-rose-600">Orders with flagged values</span>
          </CardContent>
        </Card>
      </div>

      {bannerSuccess && (
        <Alert type="success" message={bannerSuccess} dismissible onDismiss={() => setBannerSuccess(null)} />
      )}
      {bannerError && (
        <Alert type="error" message={bannerError} dismissible onDismiss={() => setBannerError(null)} />
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-xl border border-gray-200 w-fit">
        {(
          [
            { id: 'ORDERS', label: 'Lab Orders & Samples', icon: <ListChecks className="w-4 h-4" /> },
            { id: 'CATALOG', label: 'Test Catalog', icon: <TestTube className="w-4 h-4" /> },
            { id: 'REPORTS', label: 'Lab Reports', icon: <BarChart3 className="w-4 h-4" /> },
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

      {/* TAB 1: LAB ORDERS */}
      {activeTab === 'ORDERS' && (
        <Card>
          <CardHeader className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <CardTitle>Laboratory Diagnostic Orders</CardTitle>
              <CardDescription>Doctor-requested and walk-in investigations with sample tracking & verification</CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search patient, MR#, order#..."
                  className="pl-8 pr-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
              >
                <option value="ALL">All Priorities</option>
                <option value="ROUTINE">Routine</option>
                <option value="URGENT">Urgent</option>
                <option value="STAT">STAT</option>
              </select>
            </div>
          </CardHeader>

          {isLoading ? (
            <TableSkeleton rows={5} cols={7} />
          ) : filteredOrders.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order & Tests</TableHead>
                  <TableHead>Patient & MR#</TableHead>
                  <TableHead>Referring Doctor</TableHead>
                  <TableHead>Sample & Priority</TableHead>
                  <TableHead align="right">Fee</TableHead>
                  <TableHead align="center">Status</TableHead>
                  <TableHead align="right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOrders.map((order: any) => (
                  <TableRow key={order.id}>
                    <TableCell>
                      <div className="font-mono text-xs font-bold text-teal-800">{order.orderNumber || order.id.slice(-8)}</div>
                      <div className="font-semibold text-gray-900 text-xs mt-0.5">{order.testName}</div>
                      <div className="text-[10px] text-gray-400">{formatDateTime(order.createdAt)}</div>
                    </TableCell>
                    <TableCell>
                      <div className="font-semibold text-gray-900">{order.patientName}</div>
                      <span className="font-mono text-xs text-teal-800 bg-teal-50 px-1.5 py-0.5 rounded">
                        {order.mrNumber}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs text-gray-700">{order.doctorName || 'Walk-in / Self'}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1">
                        <Badge variant={order.priority === 'STAT' ? 'cancelled' : order.priority === 'URGENT' ? 'pending' : 'neutral'}>
                          {order.priority || 'ROUTINE'}
                        </Badge>
                        <Badge
                          variant={
                            order.sampleStatus === 'REJECTED' || order.sampleStatus === 'RECOLLECTION_REQUIRED'
                              ? 'cancelled'
                              : order.sampleStatus === 'RECEIVED'
                              ? 'paid'
                              : 'pending'
                          }
                        >
                          {String(order.sampleStatus || 'PENDING_COLLECTION').replace(/_/g, ' ')}
                        </Badge>
                      </div>
                      <div className="text-[10px] text-gray-400 mt-0.5">{order.specimenType || 'Blood / Serum'}</div>
                    </TableCell>
                    <TableCell isMoney>{formatMoney(order.fee)}</TableCell>
                    <TableCell align="center">
                      <div className="flex flex-col items-center gap-1">
                        <StatusBadge status={order.status} />
                        {order.isVerified && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                            <ShieldCheck className="w-3 h-3" /> Verified
                          </span>
                        )}
                        {order.hasAbnormal && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-600">
                            <AlertTriangle className="w-3 h-3" /> Abnormal
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell align="right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => openSampleModal(order)}>
                          Sample
                        </Button>
                        <Link href={`/lab/orders/${order.id}`}>
                          <Button
                            size="sm"
                            variant={order.status === 'COMPLETED' ? 'outline' : 'primary'}
                            leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                          >
                            {order.status === 'COMPLETED' ? 'Review' : 'Enter Results'}
                          </Button>
                        </Link>
                        {order.status === 'COMPLETED' && (
                          <Link href={`/lab/orders/${order.id}/report`}>
                            <Button size="sm" variant="ghost" leftIcon={<Printer className="w-3.5 h-3.5" />}>
                              A4
                            </Button>
                          </Link>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState title="No Lab Orders Found" description="Doctor lab requisitions or walk-in orders will appear here." />
          )}
        </Card>
      )}

      {/* TAB 2: TEST CATALOG */}
      {activeTab === 'CATALOG' && (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle>Laboratory Test Catalog</CardTitle>
              <CardDescription>Configure diagnostic tests, codes, units, reference ranges, and specimen types</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={testSearch}
                  onChange={(e) => setTestSearch(e.target.value)}
                  placeholder="Search tests..."
                  className="pl-8 pr-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
              <Button size="sm" variant="primary" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={openCreateTestModal}>
                Add Test
              </Button>
            </div>
          </CardHeader>
          {loadingTests ? (
            <TableSkeleton rows={5} cols={7} />
          ) : filteredTests.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code & Test Name</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Specimen</TableHead>
                  <TableHead>Normal Range & Unit</TableHead>
                  <TableHead align="right">Price</TableHead>
                  <TableHead align="center">Status</TableHead>
                  <TableHead align="right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTests.map((t: any) => (
                  <TableRow key={t.id}>
                    <TableCell>
                      <div className="font-bold text-gray-900">{t.testName}</div>
                      <span className="font-mono text-[11px] bg-gray-100 px-1.5 py-0.5 rounded text-gray-600">{t.code}</span>
                    </TableCell>
                    <TableCell className="text-xs text-gray-700">{t.category}</TableCell>
                    <TableCell className="text-xs text-gray-600">{t.specimenType || 'Blood / Serum'}</TableCell>
                    <TableCell className="text-xs font-mono text-gray-700">
                      {t.normalRange || '—'} {t.unit ? `(${t.unit})` : ''}
                    </TableCell>
                    <TableCell isMoney>{formatMoney(t.price)}</TableCell>
                    <TableCell align="center">
                      <Badge variant={t.isActive ? 'paid' : 'neutral'}>{t.isActive ? 'Active' : 'Inactive'}</Badge>
                    </TableCell>
                    <TableCell align="right">
                      <Button size="sm" variant="outline" leftIcon={<Edit3 className="w-3.5 h-3.5" />} onClick={() => openEditTestModal(t)}>
                        Edit
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState title="No Lab Tests Found" description="Add diagnostic tests to the catalog." />
          )}
        </Card>
      )}

      {/* TAB 3: LAB REPORTS */}
      {activeTab === 'REPORTS' && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Abnormal & Critical Results Register</CardTitle>
                <CardDescription>All test items flagged LOW, HIGH, or CRITICAL for immediate clinical attention</CardDescription>
              </div>
            </CardHeader>
            {abnormalItems.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order #</TableHead>
                    <TableHead>Patient & MR#</TableHead>
                    <TableHead>Investigation</TableHead>
                    <TableHead>Result / Normal Range</TableHead>
                    <TableHead align="center">Flag</TableHead>
                    <TableHead align="right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {abnormalItems.map((row, idx) => (
                    <TableRow key={`${row.orderId}-${idx}`}>
                      <TableCell className="font-mono text-xs font-bold text-teal-800">{row.orderNumber}</TableCell>
                      <TableCell className="text-xs">
                        <div className="font-semibold text-gray-900">{row.patientName}</div>
                        <span className="font-mono text-gray-500">{row.mrNumber}</span>
                      </TableCell>
                      <TableCell className="font-semibold text-xs text-gray-900">{row.testName}</TableCell>
                      <TableCell className="text-xs font-mono">
                        <strong>{row.resultValue}</strong> {row.unit} (Ref: {row.normalRange || 'N/A'})
                      </TableCell>
                      <TableCell align="center">
                        <Badge variant="cancelled">{row.flag}</Badge>
                      </TableCell>
                      <TableCell align="right">
                        <Link href={`/lab/orders/${row.orderId}`}>
                          <Button size="sm" variant="outline">
                            Inspect
                          </Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <EmptyState title="No Abnormal Results" description="No LOW, HIGH, or CRITICAL values recorded yet." />
            )}
          </Card>

          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle>Patient Test History</CardTitle>
                <CardDescription>Search historical lab orders and printable reports by patient name or MR number</CardDescription>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Filter by patient or MR#..."
                  className="pl-8 pr-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
            </CardHeader>
            {patientHistoryOrders.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Order #</TableHead>
                    <TableHead>Patient & MR#</TableHead>
                    <TableHead>Tests</TableHead>
                    <TableHead align="center">Status</TableHead>
                    <TableHead align="right">Report</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {patientHistoryOrders.map((o: any) => (
                    <TableRow key={o.id}>
                      <TableCell className="text-xs text-gray-500">{formatDateTime(o.createdAt)}</TableCell>
                      <TableCell className="font-mono text-xs font-bold">{o.orderNumber}</TableCell>
                      <TableCell className="text-xs">
                        <span className="font-semibold">{o.patientName}</span> ({o.mrNumber})
                      </TableCell>
                      <TableCell className="text-xs text-gray-700">{o.testName}</TableCell>
                      <TableCell align="center">
                        <StatusBadge status={o.status} />
                      </TableCell>
                      <TableCell align="right">
                        <Link href={`/lab/orders/${o.id}/report`}>
                          <Button size="sm" variant="outline" leftIcon={<Printer className="w-3.5 h-3.5" />}>
                            Print Report
                          </Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <EmptyState title="No Matching Patient History" description="No lab orders matched your search." />
            )}
          </Card>
        </div>
      )}

      {/* SAMPLE STATUS MODAL */}
      <Modal
        isOpen={Boolean(sampleOrder)}
        onClose={() => setSampleOrder(null)}
        title={`Sample Management: ${sampleOrder?.orderNumber || ''}`}
        description={`Update specimen tracking and order priority for ${sampleOrder?.patientName || ''}`}
      >
        <form onSubmit={handleSaveSample} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Sample Status"
              value={sampleForm.sampleStatus}
              onChange={(e) => setSampleForm({ ...sampleForm, sampleStatus: e.target.value })}
            >
              {SAMPLE_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
            <Select
              label="Order Priority"
              value={sampleForm.priority}
              onChange={(e) => setSampleForm({ ...sampleForm, priority: e.target.value })}
            >
              <option value="ROUTINE">Routine</option>
              <option value="URGENT">Urgent</option>
              <option value="STAT">STAT (Immediate)</option>
            </Select>
          </div>
          <Input
            label="Specimen Type"
            value={sampleForm.specimenType}
            onChange={(e) => setSampleForm({ ...sampleForm, specimenType: e.target.value })}
            placeholder="e.g. Blood / Serum, Urine, Swab"
          />
          {sampleForm.sampleStatus === 'REJECTED' && (
            <Input
              label="Rejection Reason"
              required
              value={sampleForm.rejectionReason}
              onChange={(e) => setSampleForm({ ...sampleForm, rejectionReason: e.target.value })}
              placeholder="e.g. Hemolyzed sample / Insufficient volume"
            />
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setSampleOrder(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSavingSample}>
              Save Sample Status
            </Button>
          </div>
        </form>
      </Modal>

      {/* NEW WALK-IN LAB ORDER MODAL */}
      <Modal
        isOpen={walkInOpen}
        onClose={() => setWalkInOpen(false)}
        title="New Diagnostic Lab Order"
        description="Create a walk-in or direct laboratory requisition for a registered patient"
      >
        <form onSubmit={handleCreateWalkInOrder} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
              Select Patient
            </label>
            <select
              required
              value={walkInPatientId}
              onChange={(e) => setWalkInPatientId(e.target.value)}
              className="w-full rounded-lg border border-gray-300 p-2.5 text-xs focus:ring-2 focus:ring-teal-700 focus:outline-none"
            >
              <option value="">-- Choose Patient --</option>
              {patientsList.map((p: any) => (
                <option key={p.id} value={p.id}>
                  {p.fullName} ({p.mrNumber})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1.5">
              Select Tests
            </label>
            <div className="max-h-48 overflow-y-auto border border-gray-200 rounded-lg p-2 space-y-1.5">
              {tests
                .filter((t: any) => t.isActive)
                .map((t: any) => (
                  <label key={t.id} className="flex items-center justify-between text-xs p-1.5 hover:bg-gray-50 rounded cursor-pointer">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={walkInTestIds.includes(t.id)}
                        onChange={(e) => {
                          if (e.target.checked) setWalkInTestIds([...walkInTestIds, t.id]);
                          else setWalkInTestIds(walkInTestIds.filter((id) => id !== t.id));
                        }}
                      />
                      <span className="font-medium text-gray-900">{t.testName}</span>
                    </div>
                    <span className="font-mono text-teal-800">{formatMoney(t.price)}</span>
                  </label>
                ))}
            </div>
          </div>
          <Input
            label="Order Notes (Optional)"
            value={walkInNotes}
            onChange={(e) => setWalkInNotes(e.target.value)}
            placeholder="Clinical notes or collection instructions"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setWalkInOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isCreatingOrder}>
              Create Lab Order
            </Button>
          </div>
        </form>
      </Modal>

      {/* ADD / EDIT LAB TEST MODAL */}
      <Modal
        isOpen={testModalOpen}
        onClose={() => setTestModalOpen(false)}
        title={editingTest ? `Edit Lab Test: ${editingTest.testName}` : 'Add New Lab Test'}
        description="Configure test parameters, specimen type, reference range, and tariff"
      >
        <form onSubmit={handleSaveTest} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Test Name"
              required
              placeholder="e.g. Complete Blood Count (CBC)"
              value={testForm.testName}
              onChange={(e) => setTestForm({ ...testForm, testName: e.target.value })}
            />
            <Input
              label="Test Code"
              required
              placeholder="e.g. CBC-01"
              value={testForm.code}
              onChange={(e) => setTestForm({ ...testForm, code: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Category"
              required
              value={testForm.category}
              onChange={(e) => setTestForm({ ...testForm, category: e.target.value })}
            />
            <Input
              label="Specimen Type"
              value={testForm.specimenType}
              onChange={(e) => setTestForm({ ...testForm, specimenType: e.target.value })}
            />
            <Input
              label="Price (PKR)"
              type="number"
              min="0"
              step="1"
              required
              value={testForm.price}
              onChange={(e) => setTestForm({ ...testForm, price: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Unit"
              placeholder="e.g. mg/dL, g/dL"
              value={testForm.unit}
              onChange={(e) => setTestForm({ ...testForm, unit: e.target.value })}
            />
            <Input
              label="Reference Range"
              placeholder="e.g. 70 - 100"
              value={testForm.normalRange}
              onChange={(e) => setTestForm({ ...testForm, normalRange: e.target.value })}
            />
            <Select
              label="Status"
              value={testForm.isActive ? 'ACTIVE' : 'INACTIVE'}
              onChange={(e) => setTestForm({ ...testForm, isActive: e.target.value === 'ACTIVE' })}
            >
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </Select>
          </div>
          <div className="pt-3 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setTestModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSavingTest}>
              {editingTest ? 'Save Changes' : 'Add Test'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
