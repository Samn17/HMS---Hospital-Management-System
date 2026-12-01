import { supabaseService } from './supabaseService';
import Cookies from 'js-cookie';

export interface ApiResponse<T = any> {
  data: T;
  status: number;
  statusText: string;
}

function parseUrl(url: string) {
  const [path, queryString] = url.split('?');
  const queryParams = new URLSearchParams(queryString || '');
  return { path, queryParams };
}

// Client-side API Adapter for Supabase
class SupabaseApiAdapter {
  async get<T = any>(url: string): Promise<ApiResponse<T>> {
    const { path, queryParams } = parseUrl(url);

    try {
      // 1. Patients
      if (path === '/patients/search') {
        const q = queryParams.get('q') || '';
        const data = await supabaseService.searchPatients(q);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path === '/patients') {
        const page = Number(queryParams.get('page') || 1);
        const limit = Number(queryParams.get('limit') || 50);
        const data = await supabaseService.getPatients(page, limit);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/patients/') && path.endsWith('/timeline')) {
        const id = path.split('/')[2];
        const data = await supabaseService.getPatientTimeline(id);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/patients/')) {
        const id = path.split('/')[2];
        const data = await supabaseService.getPatient(id);
        return { data: data as T, status: 200, statusText: 'OK' };
      }

      // 2. Doctors
      if (path === '/doctors') {
        const includeInactive = queryParams.get('includeInactive') === 'true';
        const data = await supabaseService.getDoctors(includeInactive);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/doctors/')) {
        const id = path.split('/')[2];
        const data = await supabaseService.getDoctor(id);
        return { data: data as T, status: 200, statusText: 'OK' };
      }

      // 3. Appointments
      if (path === '/appointments/today/queue' || path === '/appointments/today') {
        const data = await supabaseService.getTodayAppointments();
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/appointments/')) {
        const id = path.split('/')[2];
        const data = await supabaseService.getAppointment(id);
        return { data: data as T, status: 200, statusText: 'OK' };
      }

      // 4. Visits
      if (path.startsWith('/visits/')) {
        const id = path.split('/')[2];
        const data = await supabaseService.getVisit(id);
        return { data: data as T, status: 200, statusText: 'OK' };
      }

      // 5. Billing & Accounts
      if (path.startsWith('/accounts/by-patient/')) {
        const patientId = path.split('/')[3];
        const data = await supabaseService.getPatientAccount(patientId);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/accounts/patient/')) {
        const patientId = path.split('/')[3];
        const data = await supabaseService.getPatientAccount(patientId);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/accounts/')) {
        const id = path.split('/')[2];
        const data = await supabaseService.getPatientAccount(id);
        return { data: data as T, status: 200, statusText: 'OK' };
      }

      // 6. Admissions, Wards, Rooms & Beds
      if (path === '/admin/stats') {
        const data = await supabaseService.getAdminDashboardStats();
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path === '/wards') {
        const data = await supabaseService.getWards();
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/wards/')) {
        const id = path.split('/')[2];
        const data = await supabaseService.getWard(id);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path === '/rooms') {
        const wardId = queryParams.get('wardId') || undefined;
        const data = await supabaseService.getRooms(wardId);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/rooms/')) {
        const id = path.split('/')[2];
        const data = await supabaseService.getRoom(id);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path === '/admissions/beds' || path === '/beds') {
        const wardId = queryParams.get('wardId') || undefined;
        const roomId = queryParams.get('roomId') || undefined;
        const status = queryParams.get('status') || undefined;
        const data = await supabaseService.getBeds({ wardId, roomId, status });
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/beds/')) {
        const id = path.split('/')[2];
        const all = await supabaseService.getBeds();
        const found = all.find((b: any) => b.id === id);
        return { data: (found || null) as T, status: 200, statusText: 'OK' };
      }
      if (path === '/admissions/active') {
        const data = await supabaseService.getActiveAdmissions();
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/admissions/patient/')) {
        const patientId = path.split('/')[3];
        const data = await supabaseService.getPatientActiveAdmission(patientId);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/admissions/') && path.endsWith('/charges')) {
        const parts = path.split('/');
        const admissionId = parts[2];
        const data = await supabaseService.getAdmissionCharges(admissionId);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/admissions/') && !path.includes('/active') && !path.includes('/beds')) {
        const parts = path.split('/');
        const admissionId = parts[2];
        const data = await supabaseService.getAdmissionCharges(admissionId);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path === '/admissions') {
        const data = await supabaseService.getActiveAdmissions();
        return { data: data as T, status: 200, statusText: 'OK' };
      }

      // 7. Pharmacy
      if (path === '/pharmacy/dashboard') {
        const data = await supabaseService.getPharmacyDashboardStats();
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path === '/pharmacy/inventory') {
        const data = await supabaseService.getPharmacyInventory();
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path === '/pharmacy/stock') {
        const data = await supabaseService.getPharmacyStockFlat();
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path === '/pharmacy/medicines') {
        const q = queryParams.get('q') || undefined;
        const includeInactive = queryParams.get('includeInactive') === 'true';
        const data = await supabaseService.getMedicines(q, includeInactive);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path === '/pharmacy/alerts') {
        const data = await supabaseService.getPharmacyAlerts();
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path === '/pharmacy/batches') {
        const medicineId = queryParams.get('medicineId') || undefined;
        const includeZero = queryParams.get('includeZero') === 'true';
        const data = await supabaseService.getStockBatches(medicineId, includeZero);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path === '/pharmacy/movements') {
        const limit = Number(queryParams.get('limit') || 100);
        const data = await supabaseService.getStockMovements(limit);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path === '/pharmacy/sales') {
        const page = Number(queryParams.get('page') || 1);
        const limit = Number(queryParams.get('limit') || 50);
        const data = await supabaseService.getPharmacySales(page, limit);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path === '/pharmacy/prescriptions/pending') {
        const data = await supabaseService.getPendingPrescriptions();
        return { data: data as T, status: 200, statusText: 'OK' };
      }

      // 8. Laboratory
      if (path === '/lab/catalog' || path === '/lab/tests') {
        const includeInactive = queryParams.get('includeInactive') === 'true';
        const data = await supabaseService.getLabCatalog(includeInactive);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path === '/lab/orders' || path === '/lab-orders') {
        const data = await supabaseService.getLabOrders();
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/lab/orders/') && path.endsWith('/report')) {
        const id = path.split('/')[3];
        const data = await supabaseService.getLabOrder(id);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/lab/orders/') || path.startsWith('/lab-orders/')) {
        const parts = path.split('/');
        const id = parts[parts.length - 1];
        const data = await supabaseService.getLabOrder(id);
        return { data: data as T, status: 200, statusText: 'OK' };
      }

      // Receipts
      if (path.startsWith('/receipts/') && path.endsWith('/thermal')) {
        const paymentId = path.split('/')[2];
        const data = await supabaseService.getThermalReceipt(paymentId);
        return { data: data as T, status: 200, statusText: 'OK' };
      }

      // 9. Admin & Reports
      if (path === '/users' || path === '/admin/users') {
        const data = await supabaseService.getUsers();
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path === '/audit' || path === '/admin/audit') {
        const data = await supabaseService.getAuditLogs();
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.includes('cashier-collection') || path.includes('/reports')) {
        const date = queryParams.get('date') || undefined;
        const data = await supabaseService.getCashierCollectionReport(date);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path === '/settings' || path === '/admin/settings') {
        const data = await supabaseService.getSettings();
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path === '/auth/me') {
        const cookieUser = Cookies.get('hms_user');
        let user = null;
        if (cookieUser) {
          try {
            user = JSON.parse(cookieUser);
          } catch {}
        }
        return { data: user as T, status: 200, statusText: 'OK' };
      }

      return { data: [] as unknown as T, status: 200, statusText: 'OK' };
    } catch (err: any) {
      return Promise.reject({
        response: {
          data: { message: err?.message || 'Operation failed' },
          status: 400,
        },
      });
    }
  }

  async post<T = any>(url: string, payload?: any): Promise<ApiResponse<T>> {
    const { path } = parseUrl(url);

    try {
      // Auth
      if (path === '/auth/login') {
        const data = await supabaseService.login(payload);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path === '/auth/logout') {
        return { data: { success: true } as T, status: 200, statusText: 'OK' };
      }
      if (path === '/auth/change-password') {
        let userId = payload?.userId;
        if (!userId) {
          const cookieUser = Cookies.get('hms_user');
          if (cookieUser) {
            try {
              userId = JSON.parse(cookieUser)?.id;
            } catch {}
          }
        }
        const data = await supabaseService.changePassword(userId, payload.newPassword, payload.currentPassword);
        return { data: data as T, status: 200, statusText: 'OK' };
      }

      // Patients
      if (path === '/patients') {
        const data = await supabaseService.createPatient(payload);
        return { data: data as T, status: 201, statusText: 'Created' };
      }

      // Doctors
      if (path === '/doctors') {
        const data = await supabaseService.createDoctor(payload);
        return { data: data as T, status: 201, statusText: 'Created' };
      }

      // Appointments
      if (path === '/appointments') {
        const data = await supabaseService.createAppointment(payload);
        return { data: data as T, status: 201, statusText: 'Created' };
      }

      // Visits
      if (path === '/visits') {
        const data = await supabaseService.createVisit(payload);
        return { data: data as T, status: 201, statusText: 'Created' };
      }
      if (path.startsWith('/visits/') && path.includes('/prescription')) {
        const visitId = path.split('/')[2];
        const data = await supabaseService.createPrescription(visitId, payload);
        return { data: data as T, status: 201, statusText: 'Created' };
      }
      if (path.startsWith('/visits/') && path.includes('/lab-orders')) {
        const visitId = path.split('/')[2];
        const data = await supabaseService.createLabOrdersForVisit(visitId, payload);
        return { data: data as T, status: 201, statusText: 'Created' };
      }
      if (path.startsWith('/visits/') && path.includes('/admission-request')) {
        const visitId = path.split('/')[2];
        const data = await supabaseService.createAdmissionRequest(visitId, payload?.reason || '');
        return { data: data as T, status: 201, statusText: 'Created' };
      }

      // Billing
      if (path.includes('/payments') && !path.includes('/refund')) {
        const parts = path.split('/');
        const accountId = parts[2];
        const data = await supabaseService.recordPayment(accountId, payload);
        return { data: data as T, status: 201, statusText: 'Created' };
      }
      if (path.includes('/refund')) {
        return { data: { success: true } as T, status: 200, statusText: 'OK' };
      }
      if (path.includes('/items')) {
        const parts = path.split('/');
        const accountId = parts[2];
        const data = await supabaseService.addAccountItem(accountId, payload);
        return { data: data as T, status: 201, statusText: 'Created' };
      }
      if (path.includes('/discount')) {
        const parts = path.split('/');
        const accountId = parts[2];
        const data = await supabaseService.applyDiscount(accountId, payload);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.includes('/checkout')) {
        const parts = path.split('/');
        const accountId = parts[2];
        const data = await supabaseService.checkoutAccount(accountId, payload);
        return { data: data as T, status: 200, statusText: 'OK' };
      }

      // Wards, Rooms & Beds Management
      if (path === '/wards') {
        const data = await supabaseService.createWard(payload);
        return { data: data as T, status: 201, statusText: 'Created' };
      }
      if (path === '/rooms') {
        const data = await supabaseService.createRoom(payload);
        return { data: data as T, status: 201, statusText: 'Created' };
      }
      if (path === '/beds') {
        const data = await supabaseService.createBed(payload);
        return { data: data as T, status: 201, statusText: 'Created' };
      }

      // Admissions
      if (path === '/admissions') {
        const data = await supabaseService.admitPatient(payload);
        return { data: data as T, status: 201, statusText: 'Created' };
      }
      if (path.includes('/transfer')) {
        const admissionId = path.split('/')[2];
        const data = await supabaseService.transferBed(admissionId, payload);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.includes('/services')) {
        const admissionId = path.split('/')[2];
        const data = await supabaseService.addAdmissionService(admissionId, payload);
        return { data: data as T, status: 201, statusText: 'Created' };
      }
      if (path.includes('/discharge')) {
        const admissionId = path.split('/')[2];
        const data = await supabaseService.dischargePatient(admissionId, payload);
        return { data: data as T, status: 200, statusText: 'OK' };
      }

      // Pharmacy
      if (path === '/pharmacy/medicines') {
        const data = await supabaseService.createMedicine(payload);
        return { data: data as T, status: 201, statusText: 'Created' };
      }
      if (path === '/pharmacy/batches') {
        const data = await supabaseService.receiveStockBatch(payload);
        return { data: data as T, status: 201, statusText: 'Created' };
      }
      if (path === '/pharmacy/batches/adjust') {
        const data = await supabaseService.adjustStockBatch(payload);
        return { data: data as T, status: 201, statusText: 'Created' };
      }
      if (path === '/pharmacy/sales' || path === '/pharmacy/dispense') {
        const data = await supabaseService.processPharmacySale(payload);
        return { data: data as T, status: 201, statusText: 'Created' };
      }
      if (path.startsWith('/pharmacy/sales/') && path.endsWith('/return')) {
        const saleId = path.split('/')[3];
        const data = await supabaseService.returnPharmacySale(saleId, payload?.reason || '');
        return { data: data as T, status: 200, statusText: 'OK' };
      }

      // Lab
      if (path === '/lab/tests') {
        const data = await supabaseService.createLabTest(payload);
        return { data: data as T, status: 201, statusText: 'Created' };
      }
      if (path === '/lab/orders' || path === '/lab-orders') {
        const data = await supabaseService.createWalkInLabOrder(payload);
        return { data: data as T, status: 201, statusText: 'Created' };
      }
      if (path.startsWith('/lab/orders/') && path.endsWith('/verify')) {
        const orderId = path.split('/')[3];
        const data = await supabaseService.verifyLabOrder(orderId, payload?.verifiedBy || 'Lab Technologist');
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/lab/orders/') && path.endsWith('/unlock')) {
        const orderId = path.split('/')[3];
        const data = await supabaseService.unlockLabOrderForCorrection(
          orderId,
          payload?.reason || '',
          payload?.actorName || 'Lab Technologist'
        );
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.includes('/results')) {
        const orderId = path.split('/')[3];
        const data = await supabaseService.saveLabResults(orderId, payload.results || [payload]);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.includes('/attachments')) {
        const orderId = path.split('/')[3];
        const data = await supabaseService.addLabAttachment(orderId, payload);
        return { data: data as T, status: 201, statusText: 'Created' };
      }
      if (path.includes('/bill')) {
        const orderId = path.split('/')[3];
        const data = await supabaseService.billLabOrder(orderId, payload?.billingMode || 'DIRECT');
        return { data: data as T, status: 200, statusText: 'OK' };
      }

      // Users & Settings
      if (path === '/users') {
        const data = await supabaseService.createUser(payload);
        return { data: data as T, status: 201, statusText: 'Created' };
      }
      if (path === '/settings') {
        const data = await supabaseService.saveSettings(payload);
        return { data: data as T, status: 200, statusText: 'OK' };
      }

      return { data: {} as T, status: 200, statusText: 'OK' };
    } catch (err: any) {
      return Promise.reject({
        response: {
          data: { message: err?.message || 'Operation failed' },
          status: 400,
        },
      });
    }
  }

  async patch<T = any>(url: string, payload?: any): Promise<ApiResponse<T>> {
    const { path } = parseUrl(url);

    try {
      // Patients
      if (path.startsWith('/patients/')) {
        const id = path.split('/')[2];
        const data = await supabaseService.updatePatient(id, payload);
        return { data: data as T, status: 200, statusText: 'OK' };
      }

      // Doctors
      if (path.startsWith('/doctors/')) {
        const id = path.split('/')[2];
        const data = await supabaseService.updateDoctor(id, payload);
        return { data: data as T, status: 200, statusText: 'OK' };
      }

      // Appointments
      if (path.startsWith('/appointments/')) {
        const parts = path.split('/');
        const id = parts[2];
        const status = payload.status || 'COMPLETED';
        const reason = payload.reason || payload.cancellationReason;
        const data = await supabaseService.updateAppointmentStatus(id, status, reason);
        return { data: data as T, status: 200, statusText: 'OK' };
      }

      // Wards, Rooms & Beds
      if (path.startsWith('/wards/')) {
        const id = path.split('/')[2];
        const data = await supabaseService.updateWard(id, payload);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/rooms/')) {
        const id = path.split('/')[2];
        const data = await supabaseService.updateRoom(id, payload);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/beds/') && !path.endsWith('/status')) {
        const id = path.split('/')[2];
        const data = await supabaseService.updateBed(id, payload);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/beds/') || path.startsWith('/admissions/beds/')) {
        const parts = path.split('/');
        const id = parts[parts.length - 2];
        const data = await supabaseService.updateBedStatus(id, payload.status);
        return { data: data as T, status: 200, statusText: 'OK' };
      }

      // Pharmacy
      if (path.startsWith('/pharmacy/medicines/')) {
        const id = path.split('/')[3];
        const data = await supabaseService.updateMedicine(id, payload);
        return { data: data as T, status: 200, statusText: 'OK' };
      }

      // Lab
      if (path.startsWith('/lab/tests/')) {
        const id = path.split('/')[3];
        const data = await supabaseService.updateLabTest(id, payload);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/lab/orders/') && path.endsWith('/sample')) {
        const orderId = path.split('/')[3];
        const data = await supabaseService.updateLabOrderSample(orderId, payload);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/lab/orders/') && path.includes('/items/')) {
        const parts = path.split('/');
        const orderId = parts[3];
        const itemId = parts[5];
        const data = await supabaseService.updateLabOrderItem(orderId, itemId, payload);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.includes('/status') && (path.includes('/lab/') || path.includes('/lab-orders/'))) {
        const parts = path.split('/');
        const id = parts[parts.length - 2];
        const data = await supabaseService.updateLabOrderStatus(id, payload.status);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/lab-orders/') || path.startsWith('/lab/orders/')) {
        const parts = path.split('/');
        const id = parts[parts.length - 1];
        const data = await supabaseService.completeLabOrderWithNotes(id, payload);
        return { data: data as T, status: 200, statusText: 'OK' };
      }

      // Users
      if (path.startsWith('/users/')) {
        const id = path.split('/')[2];
        const data = await supabaseService.updateUser(id, payload);
        return { data: data as T, status: 200, statusText: 'OK' };
      }

      return { data: {} as T, status: 200, statusText: 'OK' };
    } catch (err: any) {
      return Promise.reject({
        response: {
          data: { message: err?.message || 'Operation failed' },
          status: 400,
        },
      });
    }
  }

  async put<T = any>(url: string, payload?: any): Promise<ApiResponse<T>> {
    const { path } = parseUrl(url);

    try {
      if (path.startsWith('/wards/')) {
        const id = path.split('/')[2];
        const data = await supabaseService.updateWard(id, payload);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/rooms/')) {
        const id = path.split('/')[2];
        const data = await supabaseService.updateRoom(id, payload);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/beds/')) {
        const id = path.split('/')[2];
        const data = await supabaseService.updateBed(id, payload);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      return this.patch<T>(url, payload);
    } catch (err: any) {
      return Promise.reject({
        response: {
          data: { message: err?.message || 'Update failed' },
          status: 400,
        },
      });
    }
  }

  async delete<T = any>(url: string): Promise<ApiResponse<T>> {
    const { path } = parseUrl(url);

    try {
      if (path.startsWith('/wards/')) {
        const id = path.split('/')[2];
        const data = await supabaseService.deleteWard(id);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/rooms/')) {
        const id = path.split('/')[2];
        const data = await supabaseService.deleteRoom(id);
        return { data: data as T, status: 200, statusText: 'OK' };
      }
      if (path.startsWith('/beds/')) {
        const id = path.split('/')[2];
        const data = await supabaseService.deleteBed(id);
        return { data: data as T, status: 200, statusText: 'OK' };
      }

      return { data: {} as T, status: 200, statusText: 'OK' };
    } catch (err: any) {
      return Promise.reject({
        response: {
          data: { message: err?.message || 'Delete operation failed' },
          status: 400,
        },
      });
    }
  }
}

export const api = new SupabaseApiAdapter();
export default api;
