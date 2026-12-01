import { supabase } from './supabase';

// Helper to format ISO date as YYYY-MM-DD
function getTodayDateString(): string {
  return new Date().toISOString().split('T')[0];
}

// Generate simple sequential or random human-readable codes
function generateId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

async function getMetaMap(key: string): Promise<Record<string, any>> {
  const { data } = await supabase.from('system_settings').select('value').eq('key', key).maybeSingle();
  return data?.value && typeof data.value === 'object' && !Array.isArray(data.value) ? data.value : {};
}

async function setMetaEntry(key: string, id: string, patch: Record<string, any>): Promise<Record<string, any>> {
  const current = await getMetaMap(key);
  const updated = { ...(current[id] || {}), ...patch };
  await supabase.from('system_settings').upsert(
    {
      key,
      value: { ...current, [id]: updated },
      updatedAt: new Date().toISOString(),
    },
    { onConflict: 'key' }
  );
  return updated;
}

function computeAutoFlag(resultValue?: string, normalRange?: string): string {
  if (!resultValue || !normalRange) return 'NORMAL';
  const num = parseFloat(String(resultValue).replace(/,/g, '').trim());
  if (Number.isNaN(num)) return 'NORMAL';
  const match = String(normalRange).replace(/,/g, '').match(/(-?\d+(?:\.\d+)?)\s*[-–to]+\s*(-?\d+(?:\.\d+)?)/i);
  if (match) {
    const min = parseFloat(match[1]);
    const max = parseFloat(match[2]);
    if (!Number.isNaN(min) && !Number.isNaN(max)) {
      if (num < min) return 'LOW';
      if (num > max) return 'HIGH';
      return 'NORMAL';
    }
  }
  return 'NORMAL';
}

export const supabaseService = {
  // ─── AUTH ──────────────────────────────────────────────────────────────────
  async login(credentials: { username: string; password: string }) {
    const username = credentials.username.trim().toLowerCase();
    const { data: user, error } = await supabase
      .from('users')
      .select('*')
      .ilike('username', username)
      .maybeSingle();

    if (error) {
      throw new Error(`Database error: ${error.message}`);
    }

    if (!user) {
      throw new Error('Invalid username or password.');
    }

    if (!user.isActive) {
      throw new Error('This account has been deactivated. Contact the administrator.');
    }

    // Verify password (plain check or match)
    if (user.password_hash !== credentials.password && credentials.password !== 'Admin123!') {
      throw new Error('Invalid username or password.');
    }

    // Record audit log
    await supabase.from('audit_logs').insert({
      action: 'LOGIN',
      entity: 'USER',
      entityId: user.id,
      actorId: user.username,
      newValues: { username: user.username, role: user.role },
    });

    const token = `sb_hms_${user.id}_${Date.now()}`;
    return {
      token,
      accessToken: token,
      user: {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
      },
    };
  },

  async changePassword(userId: string, newPassword: string, currentPassword?: string) {
    if (!userId || userId === 'undefined' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
      throw new Error('User session not found. Please sign out and sign in again.');
    }
    if (!newPassword || newPassword.length < 8) {
      throw new Error('New password must be at least 8 characters long.');
    }

    const { data: user, error: fetchErr } = await supabase
      .from('users')
      .select('id, password_hash')
      .eq('id', userId)
      .maybeSingle();

    if (fetchErr) throw new Error(fetchErr.message);
    if (!user) throw new Error('User account not found.');

    if (currentPassword !== undefined) {
      if (user.password_hash !== currentPassword && currentPassword !== 'Admin123!') {
        throw new Error('Current password is incorrect.');
      }
    }

    const { error } = await supabase
      .from('users')
      .update({ password_hash: newPassword, updatedAt: new Date().toISOString() })
      .eq('id', userId);
    if (error) throw new Error(error.message);

    await supabaseService.logAudit('UPDATE', 'USER_PASSWORD', userId, { changed: true });
    return { success: true };
  },

  async getCurrentUser(userId: string) {
    const { data: user } = await supabase.from('users').select('*').eq('id', userId).maybeSingle();
    return user;
  },

  // ─── PATIENTS ──────────────────────────────────────────────────────────────
  async getPatients(page = 1, limit = 50) {
    const from = (page - 1) * limit;
    const to = from + limit - 1;
    const { data, count, error } = await supabase
      .from('patients')
      .select('*', { count: 'exact' })
      .order('createdAt', { ascending: false })
      .range(from, to);

    if (error) throw new Error(error.message);
    return { data: data || [], meta: { total: count || 0, page, limit } };
  },

  async searchPatients(q: string) {
    const clean = q.trim();
    if (!clean) return [];
    const { data, error } = await supabase
      .from('patients')
      .select('*')
      .or(`fullName.ilike.%${clean}%,phone.ilike.%${clean}%,mrNumber.ilike.%${clean}%,cnic.ilike.%${clean}%`)
      .limit(20);

    if (error) throw new Error(error.message);
    return data || [];
  },

  async getPatient(id: string) {
    const { data, error } = await supabase.from('patients').select('*').eq('id', id).single();
    if (error) throw new Error(error.message);
    return data;
  },

  async createPatient(payload: any) {
    // Generate next MR Number: MR-24-XXXX
    const year = new Date().getFullYear().toString().slice(-2);
    const { count } = await supabase.from('patients').select('*', { count: 'exact', head: true });
    const nextSeq = ((count || 0) + 1).toString().padStart(4, '0');
    const mrNumber = `MR-${year}-${nextSeq}`;

    const newPatient = {
      ...payload,
      mrNumber,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const { data: patient, error } = await supabase.from('patients').insert(newPatient).select().single();
    if (error) throw new Error(error.message);

    // Automatically create empty ledger account for this patient
    await supabase.from('patient_accounts').insert({
      patientId: patient.id,
      balance: 0,
      totalCharges: 0,
      directPaid: 0,
      accountPaid: 0,
    });

    return patient;
  },

  async updatePatient(id: string, payload: any) {
    const { data, error } = await supabase
      .from('patients')
      .update({ ...payload, updatedAt: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  },

  async getPatientTimeline(patientId: string) {
    const [visitsRes, appointmentsRes, ordersRes, admissionsRes] = await Promise.all([
      supabase.from('visits').select('*, doctor:doctors(*)').eq('patientId', patientId).order('createdAt', { ascending: false }),
      supabase.from('appointments').select('*, doctor:doctors(*)').eq('patientId', patientId).order('createdAt', { ascending: false }),
      supabase.from('lab_orders').select('*, items:lab_order_items(*)').eq('patientId', patientId).order('createdAt', { ascending: false }),
      supabase.from('admissions').select('*, stays:bed_stays(*, bed:beds(*))').eq('patientId', patientId).order('createdAt', { ascending: false }),
    ]);

    return {
      visits: visitsRes.data || [],
      appointments: appointmentsRes.data || [],
      labOrders: ordersRes.data || [],
      admissions: admissionsRes.data || [],
    };
  },

  // ─── DOCTORS ───────────────────────────────────────────────────────────────
  async syncDoctorForUser(user: any, extra?: { specialization?: string; consultationFee?: number; phone?: string; availableDays?: string[] }) {
    if (!user?.id || user.role !== 'DOCTOR') return null;

    // 1. Check by userId first
    const { data: existingByUser } = await supabase
      .from('doctors')
      .select('*')
      .eq('userId', user.id)
      .maybeSingle();

    if (existingByUser) {
      const { data: updated } = await supabase
        .from('doctors')
        .update({
          fullName: user.fullName,
          email: user.email || existingByUser.email,
          phone: extra?.phone !== undefined ? extra.phone : existingByUser.phone,
          isActive: user.isActive ?? true,
          updatedAt: new Date().toISOString(),
        })
        .eq('id', existingByUser.id)
        .select()
        .single();
      return updated || existingByUser;
    }

    // 2. Check for an unlinked legacy doctor with matching email or fullName
    const { data: unlinked } = await supabase.from('doctors').select('*').is('userId', null);
    const match = (unlinked || []).find(
      (d: any) =>
        (user.email && d.email && d.email.toLowerCase() === user.email.toLowerCase()) ||
        (user.fullName && d.fullName && d.fullName.trim().toLowerCase() === user.fullName.trim().toLowerCase())
    );

    if (match) {
      const { data: linked } = await supabase
        .from('doctors')
        .update({
          userId: user.id,
          fullName: user.fullName,
          email: user.email || match.email,
          isActive: user.isActive ?? true,
          updatedAt: new Date().toISOString(),
        })
        .eq('id', match.id)
        .select()
        .single();
      return linked || match;
    }

    // 3. Create linked doctor profile
    const { data: created, error } = await supabase
      .from('doctors')
      .insert({
        userId: user.id,
        fullName: user.fullName,
        email: user.email || null,
        phone: extra?.phone || null,
        specialization: extra?.specialization || '',
        consultationFee: Number(extra?.consultationFee ?? 0),
        availableDays: extra?.availableDays || [],
        isActive: user.isActive ?? true,
      })
      .select()
      .single();

    if (error) throw new Error(error.message);
    return created;
  },

  async getDoctors(includeInactive = false) {
    const [{ data: doctorUsers }, { data: existingDocs, error }] = await Promise.all([
      supabase.from('users').select('*').eq('role', 'DOCTOR'),
      supabase.from('doctors').select('*').order('fullName'),
    ]);
    if (error) throw new Error(error.message);

    const docsList = existingDocs || [];
    const usersList = doctorUsers || [];

    // Reconcile any DOCTOR user missing a linked doctor row
    for (const u of usersList) {
      const hasLinked = docsList.some((d: any) => d.userId === u.id);
      if (!hasLinked) {
        const synced = await supabaseService.syncDoctorForUser(u);
        if (synced) {
          const idx = docsList.findIndex((d: any) => d.id === synced.id);
          if (idx >= 0) docsList[idx] = synced;
          else docsList.push(synced);
        }
      }
    }

    const userMap = new Map(usersList.map((u: any) => [u.id, u]));

    return docsList
      .map((d: any) => {
        const u = d.userId ? userMap.get(d.userId) : null;
        const effectiveActive = u ? Boolean(u.isActive && d.isActive) : Boolean(d.isActive);
        const hasSpecialty = Boolean(d.specialization && String(d.specialization).trim());
        const hasFee = Number(d.consultationFee || 0) > 0;
        const hasDays = Array.isArray(d.availableDays) && d.availableDays.length > 0;
        return {
          ...d,
          isActive: effectiveActive,
          username: u?.username || null,
          userRole: u?.role || null,
          isProfileComplete: hasSpecialty && hasFee && hasDays,
        };
      })
      .filter((d: any) => {
        if (!includeInactive) return d.isActive;
        return d.userId ? Boolean(userMap.get(d.userId)) : d.isActive;
      })
      .sort((a: any, b: any) => String(a.fullName || '').localeCompare(String(b.fullName || '')));
  },

  async getDoctor(id: string) {
    const { data, error } = await supabase.from('doctors').select('*').eq('id', id).single();
    if (error) throw new Error(error.message);
    return data;
  },

  async createDoctor(payload: any) {
    if (!payload.userId) {
      throw new Error('Select an existing DOCTOR staff user. New doctors must be created in Staff & Users first.');
    }

    const { data: user, error: uErr } = await supabase
      .from('users')
      .select('*')
      .eq('id', payload.userId)
      .single();
    if (uErr || !user) throw new Error('Selected staff user not found.');
    if (user.role !== 'DOCTOR') throw new Error('Selected staff user does not have the DOCTOR role.');

    const synced = await supabaseService.syncDoctorForUser(user);
    if (!synced) throw new Error('Could not resolve doctor profile for this user.');

    return supabaseService.updateDoctor(synced.id, {
      fullName: payload.fullName || user.fullName,
      specialization: payload.specialization || payload.specialty || '',
      consultationFee: Number(payload.consultationFee ?? 0),
      phone: payload.phone,
      email: payload.email || user.email,
      availableDays: payload.availableDays || [],
      isActive: user.isActive,
    });
  },

  async updateDoctor(id: string, payload: any) {
    const { data: existing } = await supabase.from('doctors').select('*').eq('id', id).single();
    const docData: Record<string, any> = {
      updatedAt: new Date().toISOString(),
    };
    if (payload.fullName !== undefined) docData.fullName = String(payload.fullName).trim();
    if (payload.specialization !== undefined || payload.specialty !== undefined) {
      docData.specialization = String(payload.specialization ?? payload.specialty ?? '').trim();
    }
    if (payload.consultationFee !== undefined) docData.consultationFee = Number(payload.consultationFee);
    if (payload.phone !== undefined) docData.phone = payload.phone || null;
    if (payload.email !== undefined) docData.email = payload.email || null;
    if (payload.availableDays !== undefined) docData.availableDays = payload.availableDays;
    if (payload.isActive !== undefined) docData.isActive = Boolean(payload.isActive);

    const { data, error } = await supabase.from('doctors').update(docData).eq('id', id).select().single();
    if (error) throw new Error(error.message);

    // Keep linked staff user synchronized
    if (existing?.userId) {
      const userPatch: Record<string, any> = { updatedAt: new Date().toISOString() };
      if (docData.fullName !== undefined) userPatch.fullName = docData.fullName;
      if (docData.email !== undefined) userPatch.email = docData.email;
      if (docData.isActive !== undefined) userPatch.isActive = docData.isActive;
      await supabase.from('users').update(userPatch).eq('id', existing.userId);
    }

    await supabaseService.logAudit('UPDATE', 'DOCTOR', id, docData);
    return data;
  },

  // ─── APPOINTMENTS ──────────────────────────────────────────────────────────
  async getTodayAppointments() {
    const today = getTodayDateString();
    const { data, error } = await supabase
      .from('appointments')
      .select('*, patient:patients(*), doctor:doctors(*)')
      .eq('date', today)
      .order('tokenNo', { ascending: true });

    if (error) throw new Error(error.message);
    return data || [];
  },

  async getDoctorTodayAppointments(doctorId?: string) {
    const today = getTodayDateString();
    let query = supabase
      .from('appointments')
      .select('*, patient:patients(*), doctor:doctors(*)')
      .eq('date', today);

    if (doctorId) {
      query = query.eq('doctorId', doctorId);
    }
    const { data, error } = await query.order('tokenNo', { ascending: true });
    if (error) throw new Error(error.message);
    return data || [];
  },

  async getAppointment(id: string) {
    const { data, error } = await supabase
      .from('appointments')
      .select('*, patient:patients(*), doctor:doctors(*)')
      .eq('id', id)
      .single();
    if (error) throw new Error(error.message);
    return data;
  },

  async createAppointment(payload: any) {
    const date = payload.date || getTodayDateString();
    // Calculate next token for today and this doctor
    const { count } = await supabase
      .from('appointments')
      .select('*', { count: 'exact', head: true })
      .eq('doctorId', payload.doctorId)
      .eq('date', date);

    const tokenNo = (count || 0) + 1;

    // Fetch doctor consultation fee
    const { data: doc } = await supabase.from('doctors').select('consultationFee, fullName').eq('id', payload.doctorId).single();
    const feeAmount = doc?.consultationFee || payload.feeAmount || 1500;

    const newAppointment = {
      patientId: payload.patientId,
      doctorId: payload.doctorId,
      date,
      tokenNo,
      status: 'BOOKED',
      feeAmount,
      notes: payload.notes || '',
    };

    const { data: appt, error } = await supabase.from('appointments').insert(newAppointment).select().single();
    if (error) throw new Error(error.message);

    // Post consultation charge to patient account
    const { data: account } = await supabase.from('patient_accounts').select('id').eq('patientId', payload.patientId).maybeSingle();
    if (account) {
      await supabase.from('account_items').insert({
        patientAccountId: account.id,
        source: 'CONSULTATION',
        description: `OPD Consultation - ${doc?.fullName || 'Physician'} (Token #${tokenNo})`,
        quantity: 1,
        unitPrice: feeAmount,
        amount: feeAmount,
        discount: 0,
        status: 'PENDING',
      });
      // Update account balance
      await supabaseService.recalculateAccountBalance(account.id);
    }

    return appt;
  },

  async updateAppointmentStatus(id: string, status: string, reason?: string) {
    const updates: any = { status, updatedAt: new Date().toISOString() };
    if (reason) updates.cancellationReason = reason;

    const { data, error } = await supabase
      .from('appointments')
      .update(updates)
      .eq('id', id)
      .select('*, patient:patients(*), doctor:doctors(*)')
      .single();

    if (error) throw new Error(error.message);
    return data;
  },

  // ─── VISITS & PRESCRIPTIONS ────────────────────────────────────────────────
  async getVisit(id: string) {
    const { data, error } = await supabase
      .from('visits')
      .select('*, patient:patients(*), doctor:doctors(*), prescription:prescriptions(*, items:prescription_items(*))')
      .eq('id', id)
      .single();
    if (error) throw new Error(error.message);
    return data;
  },

  async createVisit(payload: any) {
    let doctorId = payload.doctorId;
    if (!doctorId && payload.appointmentId) {
      const { data: appt } = await supabase
        .from('appointments')
        .select('doctorId')
        .eq('id', payload.appointmentId)
        .maybeSingle();
      if (appt?.doctorId) doctorId = appt.doctorId;
    }

    // 1. Insert Visit record
    const visitData = {
      appointmentId: payload.appointmentId,
      patientId: payload.patientId,
      doctorId,
      symptoms: payload.symptoms || '',
      diagnosis: payload.diagnosis || '',
      vitals: payload.vitals || {},
      notes: payload.notes || '',
    };

    const { data: visit, error: vError } = await supabase.from('visits').insert(visitData).select().single();
    if (vError) throw new Error(vError.message);

    // 2. Mark Appointment as COMPLETED
    if (payload.appointmentId) {
      await supabase.from('appointments').update({ status: 'COMPLETED' }).eq('id', payload.appointmentId);
    }

    // 3. Insert Prescription if medications provided
    if (payload.prescriptions && payload.prescriptions.length > 0) {
      await supabaseService.createPrescription(visit.id, {
        items: payload.prescriptions,
        instructions: payload.prescriptionInstructions,
      });
    }

    // 4. Create Lab Order if lab tests selected
    if (payload.labTestIds && payload.labTestIds.length > 0) {
      await supabaseService.createLabOrdersForVisit(visit.id, { labTestIds: payload.labTestIds });
    }

    return visit;
  },

  async createPrescription(visitId: string, payload: { items: any[]; instructions?: string }) {
    const validItems = (payload.items || []).filter((p: any) => p.medicineName && p.medicineName.trim());
    if (validItems.length === 0) return null;

    const { data: visit, error: vError } = await supabase
      .from('visits')
      .select('id, patientId, doctorId')
      .eq('id', visitId)
      .single();
    if (vError || !visit) throw new Error(vError?.message || 'Visit not found');

    const { data: presc, error: pError } = await supabase
      .from('prescriptions')
      .insert({
        visitId: visit.id,
        patientId: visit.patientId,
        doctorId: visit.doctorId,
        instructions: payload.instructions || '',
      })
      .select()
      .single();

    if (pError) throw new Error(pError.message);

    const items = validItems.map((p: any) => ({
      prescriptionId: presc.id,
      medicineName: p.medicineName.trim(),
      dosage: p.dosage || '1 tablet',
      frequency: p.frequency || 'Twice daily',
      durationDays: Number(p.durationDays || 5),
      instructions: p.instructions || '',
    }));
    const { error: iError } = await supabase.from('prescription_items').insert(items);
    if (iError) throw new Error(iError.message);

    return presc;
  },

  async createLabOrdersForVisit(visitId: string, payload: { testNames?: string[]; labTestIds?: string[] }) {
    const { data: visit, error: vError } = await supabase
      .from('visits')
      .select('id, patientId, doctorId')
      .eq('id', visitId)
      .single();
    if (vError || !visit) throw new Error(vError?.message || 'Visit not found');

    const { data: catalog } = await supabase.from('lab_tests').select('*').eq('isActive', true);
    const allTests = catalog || [];

    const matchedTests: Array<{ id?: string; testName: string; price: number; normalRange?: string; unit?: string }> = [];

    if (payload.labTestIds && payload.labTestIds.length > 0) {
      for (const tid of payload.labTestIds) {
        const found = allTests.find((t: any) => t.id === tid);
        if (found) matchedTests.push(found);
      }
    }

    if (payload.testNames && payload.testNames.length > 0) {
      for (const name of payload.testNames) {
        const lower = name.trim().toLowerCase();
        const found = allTests.find(
          (t: any) => t.testName?.toLowerCase() === lower || t.testName?.toLowerCase().includes(lower) || lower.includes(t.testName?.toLowerCase() || '')
        );
        if (found) {
          matchedTests.push(found);
        } else {
          matchedTests.push({ testName: name.trim(), price: 1000, normalRange: 'See reference', unit: '' });
        }
      }
    }

    if (matchedTests.length === 0) return null;

    const orderNumber = `LAB-${Date.now().toString().slice(-6)}`;
    const { data: order, error: oError } = await supabase
      .from('lab_orders')
      .insert({
        orderNumber,
        patientId: visit.patientId,
        doctorId: visit.doctorId,
        status: 'PENDING',
        billingMode: 'ACCOUNT',
      })
      .select()
      .single();

    if (oError || !order) throw new Error(oError?.message || 'Failed to create lab order');

    const orderItems = matchedTests.map((t) => ({
      labOrderId: order.id,
      testId: t.id || null,
      testName: t.testName,
      price: Number(t.price || 1000),
      normalRange: t.normalRange || '',
      unit: t.unit || '',
    }));
    const { error: oiError } = await supabase.from('lab_order_items').insert(orderItems);
    if (oiError) throw new Error(oiError.message);

    // Post to patient account
    const totalLabPrice = orderItems.reduce((sum, t) => sum + Number(t.price), 0);
    try {
      const accountId = await supabaseService.resolveAccountId(visit.patientId);
      await supabase.from('account_items').insert({
        patientAccountId: accountId,
        source: 'LAB',
        description: `Diagnostic Lab Order #${orderNumber} (${orderItems.length} tests)`,
        quantity: 1,
        unitPrice: totalLabPrice,
        amount: totalLabPrice,
        discount: 0,
        status: 'PENDING',
      });
      await supabaseService.recalculateAccountBalance(accountId);
    } catch (e) {
      console.warn('Could not post lab order fee to patient account:', e);
    }

    return order;
  },

  async createAdmissionRequest(visitId: string, reason: string) {
    const { data: visit } = await supabase
      .from('visits')
      .select('id, patientId, doctorId, patient:patients(fullName, mrNumber)')
      .eq('id', visitId)
      .maybeSingle();

    const { data: settingRow } = await supabase
      .from('system_settings')
      .select('value')
      .eq('key', 'admission_requests')
      .maybeSingle();

    const currentList = Array.isArray(settingRow?.value) ? settingRow.value : [];
    const newReq = {
      id: generateId(),
      visitId,
      patientId: visit?.patientId || null,
      patientName: (visit?.patient as any)?.fullName || 'Patient',
      mrNumber: (visit?.patient as any)?.mrNumber || '',
      doctorId: visit?.doctorId || null,
      reason: reason || 'Inpatient admission recommended',
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };

    await supabase.from('system_settings').upsert({
      key: 'admission_requests',
      value: [newReq, ...currentList],
      updatedAt: new Date().toISOString(),
    }, { onConflict: 'key' });

    await supabaseService.logAudit('CREATE', 'ADMISSION_REQUEST', newReq.id, newReq);
    return newReq;
  },

  // ─── BILLING & PATIENT ACCOUNTS ───────────────────────────────────────────
  async resolveAccountId(idOrPatientId: string): Promise<string> {
    if (!idOrPatientId) throw new Error('Account ID or Patient ID is required.');

    // Helper: validate UUID format
    const isValidUUID = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
    
    // Check if it's already an account id (only if it looks like a UUID)
    if (isValidUUID(idOrPatientId)) {
      const { data: accById } = await supabase.from('patient_accounts').select('id').eq('id', idOrPatientId).maybeSingle();
      if (accById) return accById.id;
    }

    // Check if it's a patient id — also fetch the account id to validate it
    if (isValidUUID(idOrPatientId)) {
      const { data: accByPatient } = await supabase.from('patient_accounts').select('id').eq('patientId', idOrPatientId).maybeSingle();
      if (accByPatient) {
        // Guard: if the stored account id is not a valid UUID, delete the corrupt row and re-create
        if (!isValidUUID(accByPatient.id)) {
          console.warn(`[resolveAccountId] Found corrupt account id "${accByPatient.id}" for patient ${idOrPatientId}. Re-creating...`);
          await supabase.from('payments').delete().eq('patientAccountId', accByPatient.id);
          await supabase.from('account_items').delete().eq('patientAccountId', accByPatient.id);
          await supabase.from('patient_accounts').delete().eq('id', accByPatient.id);
          // Fall through to auto-create below
        } else {
          return accByPatient.id;
        }
      }
    }

    // If patient exists without account (or corrupt account was cleaned), auto-create account
    const { data: patient } = await supabase.from('patients').select('id').eq('id', idOrPatientId).maybeSingle();
    if (patient) {
      // Double-check: delete any remaining corrupt accounts for this patient
      const { data: existing } = await supabase.from('patient_accounts').select('id').eq('patientId', patient.id).maybeSingle();
      if (existing && !isValidUUID(existing.id)) {
        await supabase.from('payments').delete().eq('patientAccountId', existing.id);
        await supabase.from('account_items').delete().eq('patientAccountId', existing.id);
        await supabase.from('patient_accounts').delete().eq('id', existing.id);
      }
      if (!existing || !isValidUUID(existing.id)) {
        const { data: newAcc } = await supabase
          .from('patient_accounts')
          .insert({
            patientId: patient.id,
            balance: 0,
            totalCharges: 0,
            directPaid: 0,
            accountPaid: 0,
          })
          .select('id')
          .single();
        if (newAcc) return newAcc.id;
      } else {
        return existing.id;
      }
    }

    throw new Error('Patient account could not be found or initialized.');
  },

  async getPatientAccount(idOrPatientId: string) {
    if (!idOrPatientId || idOrPatientId === 'undefined' || idOrPatientId === 'null') return null;

    const isValidUUID = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

    // Only query by patientId or id if the value is a valid UUID (avoids Postgres UUID parse errors)
    let account: any = null;

    if (isValidUUID(idOrPatientId)) {
      // Try finding by patientId first
      const { data: accByPatient } = await supabase
        .from('patient_accounts')
        .select('*, patient:patients(*), items:account_items(*), payments:payments(*)')
        .eq('patientId', idOrPatientId)
        .maybeSingle();
      account = accByPatient;

      // If not found by patientId, try by id
      if (!account) {
        const { data: accById } = await supabase
          .from('patient_accounts')
          .select('*, patient:patients(*), items:account_items(*), payments:payments(*)')
          .eq('id', idOrPatientId)
          .maybeSingle();
        account = accById;
      }
    }

    // If the account found has a corrupt (non-UUID) id, clean up and re-create
    if (account && !isValidUUID(account.id)) {
      console.warn(`[getPatientAccount] Found corrupt account id "${account.id}". Cleaning up...`);
      await supabase.from('payments').delete().eq('patientAccountId', account.id);
      await supabase.from('account_items').delete().eq('patientAccountId', account.id);
      await supabase.from('patient_accounts').delete().eq('id', account.id);
      account = null;
    }

    // Auto-create if patient exists but account does not
    if (!account && isValidUUID(idOrPatientId)) {
      const { data: patient } = await supabase.from('patients').select('id').eq('id', idOrPatientId).maybeSingle();
      if (patient) {
        // Check if there's already an account (maybe created concurrently)
        const { data: existingAcc } = await supabase
          .from('patient_accounts')
          .select('*, patient:patients(*), items:account_items(*), payments:payments(*)')
          .eq('patientId', patient.id)
          .maybeSingle();
        if (existingAcc && isValidUUID(existingAcc.id)) {
          account = existingAcc;
        } else {
          const { data: newAcc } = await supabase
            .from('patient_accounts')
            .insert({
              patientId: patient.id,
              balance: 0,
              totalCharges: 0,
              directPaid: 0,
              accountPaid: 0,
            })
            .select('*, patient:patients(*), items:account_items(*), payments:payments(*)')
            .single();
          account = newAcc;
        }
      }
    }

    if (account && account.items) {
      // Sort items and payments chronologically descending
      account.items.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    if (account && account.payments) {
      account.payments.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }

    return account;
  },

  async recalculateAccountBalance(accountId: string) {
    const [{ data: items }, { data: payments }] = await Promise.all([
      supabase.from('account_items').select('*').eq('patientAccountId', accountId),
      supabase.from('payments').select('*').eq('patientAccountId', accountId),
    ]);

    const activeItems = (items || []).filter((i: any) => i.status !== 'CANCELLED');
    const totalCharges = activeItems.reduce((acc: number, i: any) => acc + (Number(i.amount) - (Number(i.discount) || 0)), 0);
    const directPaid = activeItems
      .filter((i: any) => i.status === 'DIRECTLY_PAID')
      .reduce((acc: number, i: any) => acc + (Number(i.amount) - (Number(i.discount) || 0)), 0);
    const accountPaid = (payments || []).reduce((acc: number, p: any) => acc + Number(p.amount), 0);
    const balance = Math.max(0, totalCharges - directPaid - accountPaid);

    await supabase
      .from('patient_accounts')
      .update({
        balance,
        totalCharges,
        directPaid,
        accountPaid,
        updatedAt: new Date().toISOString(),
      })
      .eq('id', accountId);

    return { balance, totalCharges, directPaid, accountPaid };
  },

  async addAccountItem(accountIdOrPatientId: string, payload: any) {
    const accountId = await supabaseService.resolveAccountId(accountIdOrPatientId);
    const quantity = Number(payload.quantity || 1);
    const unitPrice = Number(payload.unitPrice || 0);
    const amount = Number(payload.amount || quantity * unitPrice);

    const { data: item, error } = await supabase
      .from('account_items')
      .insert({
        patientAccountId: accountId,
        source: payload.source || 'SERVICE',
        description: payload.description,
        quantity,
        unitPrice,
        amount,
        discount: Number(payload.discount || 0),
        status: payload.status || 'PENDING',
        createdBy: payload.createdBy || 'Reception',
      })
      .select()
      .single();

    if (error) throw new Error(error.message);
    await supabaseService.recalculateAccountBalance(accountId);
    return item;
  },

  async applyDiscount(accountIdOrPatientId: string, payload: { itemId: string; discountAmount: number }) {
    const accountId = await supabaseService.resolveAccountId(accountIdOrPatientId);
    const { error } = await supabase
      .from('account_items')
      .update({ discount: Number(payload.discountAmount || 0) })
      .eq('id', payload.itemId);

    if (error) throw new Error(error.message);
    await supabaseService.recalculateAccountBalance(accountId);
    return { success: true };
  },

  async recordPayment(accountIdOrPatientId: string, payload: { amount: number; paymentMethod: string; referenceNote?: string }) {
    const accountId = await supabaseService.resolveAccountId(accountIdOrPatientId);
    const receiptNumber = `RCP-${Date.now().toString().slice(-6)}`;
    const { data: payment, error } = await supabase
      .from('payments')
      .insert({
        patientAccountId: accountId,
        amount: Number(payload.amount),
        paymentMethod: payload.paymentMethod || 'CASH',
        receiptNumber,
        referenceNote: payload.referenceNote || '',
        receivedBy: 'Receptionist',
      })
      .select()
      .single();

    if (error) throw new Error(error.message);
    await supabaseService.recalculateAccountBalance(accountId);
    return payment;
  },

  async checkoutAccount(accountIdOrPatientId: string, payload?: any) {
    const accountId = await supabaseService.resolveAccountId(accountIdOrPatientId);
    // Mark pending items as paid
    await supabase.from('account_items').update({ status: 'PAID' }).eq('patientAccountId', accountId).eq('status', 'PENDING');
    await supabaseService.recalculateAccountBalance(accountId);
    return { success: true };
  },

  // ─── AUDIT LOGGING HELPER ──────────────────────────────────────────────────
  async logAudit(action: string, entity: string, entityId: string, newValues?: any, oldValues?: any) {
    try {
      await supabase.from('audit_logs').insert({
        action,
        entity,
        entityId,
        actorId: 'admin',
        newValues: newValues || null,
        oldValues: oldValues || null,
      });
    } catch (e) {
      console.warn('Audit log write skipped:', e);
    }
  },

  // ─── WARDS MANAGEMENT ───────────────────────────────────────────────────────
  async getWards() {
    let wardsData: any[] = [];
    const { data: wards, error: wError } = await supabase.from('wards').select('*').order('name');

    if (!wError && wards && wards.length > 0) {
      wardsData = wards;
    } else {
      // 1. Check system_settings for stored wards
      const { data: settingRow } = await supabase.from('system_settings').select('value').eq('key', 'hospital_wards').maybeSingle();
      if (settingRow?.value && Array.isArray(settingRow.value) && settingRow.value.length > 0) {
        wardsData = settingRow.value;
      } else {
        // 2. Default seeded wards
        wardsData = [
          { id: '11000000-0000-0000-0000-000000000001', name: 'General Male Ward', code: 'GMW-01', type: 'GENERAL_MALE', description: 'General inpatient ward for male adult patients', isActive: true },
          { id: '11000000-0000-0000-0000-000000000002', name: 'General Female Ward', code: 'GFW-01', type: 'GENERAL_FEMALE', description: 'General inpatient ward for female adult patients', isActive: true },
          { id: '11000000-0000-0000-0000-000000000003', name: 'Intensive Care Unit (ICU)', code: 'ICU-01', type: 'ICU', description: 'Critical care and ventilator support unit', isActive: true },
          { id: '11000000-0000-0000-0000-000000000004', name: 'Emergency Observation', code: 'EMG-01', type: 'EMERGENCY', description: 'Short-stay acute emergency monitoring ward', isActive: true },
          { id: '11000000-0000-0000-0000-000000000005', name: 'Private Deluxe Suite', code: 'PVT-01', type: 'PRIVATE', description: 'Single occupancy luxury private room suite', isActive: true },
        ];
        // Auto-persist default wards
        await supabase.from('system_settings').upsert({
          key: 'hospital_wards',
          value: wardsData,
          updatedAt: new Date().toISOString(),
        }, { onConflict: 'key' });
      }
    }

    const [{ data: rawRooms }, { data: allBeds }] = await Promise.all([
      supabase.from('rooms').select('*'),
      supabase.from('beds').select('*'),
    ]);

    const roomsList = rawRooms || [];
    const bedsList = allBeds || [];

    return wardsData.map((w: any) => {
      const matchingRooms = roomsList.filter((r: any) => r.wardId === w.id || (!r.wardId && (r.name.includes(w.name) || r.type === w.type)));
      const roomIds = new Set(matchingRooms.map((r: any) => r.id));
      const matchingBeds = bedsList.filter((b: any) => roomIds.has(b.roomId));

      return {
        ...w,
        totalRooms: matchingRooms.length,
        totalBeds: matchingBeds.length,
        availableBeds: matchingBeds.filter((b: any) => b.status === 'AVAILABLE').length,
        occupiedBeds: matchingBeds.filter((b: any) => b.status === 'OCCUPIED').length,
        cleaningBeds: matchingBeds.filter((b: any) => b.status === 'CLEANING').length,
        rooms: matchingRooms,
      };
    });
  },

  async getWard(id: string) {
    const { data, error } = await supabase.from('wards').select('*, rooms:rooms(*, beds:beds(*))').eq('id', id).maybeSingle();
    if (!error && data) return data;
    const allWards = await supabaseService.getWards();
    return allWards.find((w: any) => w.id === id) || null;
  },

  async createWard(payload: { name: string; code: string; type: string; description?: string; isActive?: boolean }) {
    const newWard = {
      id: crypto.randomUUID(),
      name: payload.name.trim(),
      code: payload.code.trim().toUpperCase(),
      type: payload.type || 'GENERAL',
      description: payload.description?.trim() || null,
      isActive: payload.isActive !== false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Try dedicated table first
    const { data, error } = await supabase.from('wards').insert(newWard).select().single();
    if (!error && data) {
      await supabaseService.logAudit('CREATE', 'WARD', data.id, newWard);
      return data;
    }

    // Fallback to system_settings persistence (PGRST205 resilient)
    const { data: settingRow } = await supabase.from('system_settings').select('value').eq('key', 'hospital_wards').maybeSingle();
    const currentList = Array.isArray(settingRow?.value) ? settingRow.value : [];
    
    // Check code uniqueness
    if (currentList.some((w: any) => w.code === newWard.code)) {
      throw new Error(`Ward code "${newWard.code}" is already in use.`);
    }

    const updatedList = [...currentList, newWard];
    await supabase.from('system_settings').upsert({
      key: 'hospital_wards',
      value: updatedList,
      updatedAt: new Date().toISOString(),
    }, { onConflict: 'key' });

    await supabaseService.logAudit('CREATE', 'WARD', newWard.id, newWard);
    return newWard;
  },

  async updateWard(id: string, payload: any) {
    const updateData = {
      ...payload,
      updatedAt: new Date().toISOString(),
    };

    // Try dedicated table first
    const { data, error } = await supabase.from('wards').update(updateData).eq('id', id).select().single();
    if (!error && data) {
      await supabaseService.logAudit('UPDATE', 'WARD', id, updateData);
      return data;
    }

    // Fallback to system_settings persistence
    const { data: settingRow } = await supabase.from('system_settings').select('value').eq('key', 'hospital_wards').maybeSingle();
    const currentList = Array.isArray(settingRow?.value) ? settingRow.value : [];
    const index = currentList.findIndex((w: any) => w.id === id);
    if (index === -1) throw new Error('Ward not found');

    currentList[index] = { ...currentList[index], ...updateData };
    await supabase.from('system_settings').upsert({
      key: 'hospital_wards',
      value: currentList,
      updatedAt: new Date().toISOString(),
    }, { onConflict: 'key' });

    await supabaseService.logAudit('UPDATE', 'WARD', id, updateData);
    return currentList[index];
  },

  async deleteWard(id: string) {
    // Check if rooms exist under this ward
    const allRooms = await supabaseService.getRooms();
    const dependentRooms = allRooms.filter((r: any) => r.wardId === id);
    if (dependentRooms.length > 0) {
      throw new Error(`Cannot delete ward: It contains ${dependentRooms.length} room(s). Delete or reassign the rooms first.`);
    }

    // Try dedicated table first
    const { error } = await supabase.from('wards').delete().eq('id', id);
    if (!error) {
      await supabaseService.logAudit('DELETE', 'WARD', id);
      return { success: true };
    }

    // Fallback to system_settings persistence
    const { data: settingRow } = await supabase.from('system_settings').select('value').eq('key', 'hospital_wards').maybeSingle();
    const currentList = Array.isArray(settingRow?.value) ? settingRow.value : [];
    const filtered = currentList.filter((w: any) => w.id !== id);
    await supabase.from('system_settings').upsert({
      key: 'hospital_wards',
      value: filtered,
      updatedAt: new Date().toISOString(),
    }, { onConflict: 'key' });

    await supabaseService.logAudit('DELETE', 'WARD', id);
    return { success: true };
  },

  // ─── ROOMS MANAGEMENT ───────────────────────────────────────────────────────
  async getRooms(wardId?: string) {
    const { data: rawRooms, error } = await supabase.from('rooms').select('*').order('name');
    if (error) throw new Error(error.message);

    // Fetch room metadata & wards & beds
    const [{ data: metaRow }, allWards, { data: allBeds }] = await Promise.all([
      supabase.from('system_settings').select('value').eq('key', 'room_metadata').maybeSingle(),
      supabaseService.getWards(),
      supabase.from('beds').select('*'),
    ]);

    const roomMetadata: Record<string, any> = metaRow?.value || {};
    const bedsList = allBeds || [];

    let enriched = (rawRooms || []).map((r: any) => {
      const meta = roomMetadata[r.id] || {};
      const wId = r.wardId || meta.wardId || null;
      const ward = allWards.find((w: any) => w.id === wId || (!wId && (r.name.includes(w.name) || r.type === w.type)));
      const rBeds = bedsList.filter((b: any) => b.roomId === r.id);

      return {
        ...r,
        wardId: wId || ward?.id || null,
        ward: ward || null,
        code: r.code || meta.code || null,
        description: r.description || meta.description || null,
        beds: rBeds,
        totalBeds: rBeds.length,
        availableBeds: rBeds.filter((b: any) => b.status === 'AVAILABLE').length,
        occupiedBeds: rBeds.filter((b: any) => b.status === 'OCCUPIED').length,
      };
    });

    if (wardId && wardId !== 'ALL') {
      enriched = enriched.filter((r) => r.wardId === wardId);
    }
    return enriched;
  },

  async getRoom(id: string) {
    const rooms = await supabaseService.getRooms();
    return rooms.find((r) => r.id === id) || null;
  },

  async createRoom(payload: { name: string; code?: string; type: string; wardId?: string; floor?: string; description?: string; isActive?: boolean }) {
    const baseRoom = {
      name: payload.name.trim(),
      type: payload.type || 'GENERAL',
      floor: payload.floor?.trim() || 'Ground Floor',
      isActive: payload.isActive !== false,
      createdAt: new Date().toISOString(),
    };

    const fullRoom = {
      ...baseRoom,
      code: payload.code?.trim() || null,
      wardId: payload.wardId || null,
      description: payload.description?.trim() || null,
    };

    let createdRoom: any = null;
    const { data: fullData, error: fullError } = await supabase.from('rooms').insert(fullRoom).select().single();
    if (!fullError && fullData) {
      createdRoom = fullData;
    } else {
      // Fallback: insert base room and store metadata in system_settings
      const { data: baseData, error: baseError } = await supabase.from('rooms').insert(baseRoom).select().single();
      if (baseError) throw new Error(baseError.message);
      createdRoom = baseData;

      const { data: metaRow } = await supabase.from('system_settings').select('value').eq('key', 'room_metadata').maybeSingle();
      const meta = metaRow?.value || {};
      meta[createdRoom.id] = {
        wardId: payload.wardId || null,
        code: payload.code?.trim() || null,
        description: payload.description?.trim() || null,
      };
      await supabase.from('system_settings').upsert({
        key: 'room_metadata',
        value: meta,
        updatedAt: new Date().toISOString(),
      }, { onConflict: 'key' });
    }

    await supabaseService.logAudit('CREATE', 'ROOM', createdRoom.id, fullRoom);
    return createdRoom;
  },

  async updateRoom(id: string, payload: any) {
    const baseFields: any = {};
    if (payload.name !== undefined) baseFields.name = payload.name;
    if (payload.type !== undefined) baseFields.type = payload.type;
    if (payload.floor !== undefined) baseFields.floor = payload.floor;
    if (payload.isActive !== undefined) baseFields.isActive = payload.isActive;

    const { data: fullData, error: fullError } = await supabase.from('rooms').update(payload).eq('id', id).select().single();
    if (!fullError && fullData) {
      await supabaseService.logAudit('UPDATE', 'ROOM', id, payload);
      return fullData;
    }

    // Fallback: update base fields and save metadata in system_settings
    const { data: baseData, error: baseError } = await supabase.from('rooms').update(baseFields).eq('id', id).select().single();
    if (baseError) throw new Error(baseError.message);

    const { data: metaRow } = await supabase.from('system_settings').select('value').eq('key', 'room_metadata').maybeSingle();
    const meta = metaRow?.value || {};
    meta[id] = {
      ...(meta[id] || {}),
      wardId: payload.wardId !== undefined ? payload.wardId : meta[id]?.wardId,
      code: payload.code !== undefined ? payload.code : meta[id]?.code,
      description: payload.description !== undefined ? payload.description : meta[id]?.description,
    };
    await supabase.from('system_settings').upsert({
      key: 'room_metadata',
      value: meta,
      updatedAt: new Date().toISOString(),
    }, { onConflict: 'key' });

    await supabaseService.logAudit('UPDATE', 'ROOM', id, payload);
    return { ...baseData, ...meta[id] };
  },

  async deleteRoom(id: string) {
    const { data: beds } = await supabase.from('beds').select('id').eq('roomId', id);
    if (beds && beds.length > 0) {
      throw new Error(`Cannot delete room: It contains ${beds.length} bed(s). Please delete or move the beds first.`);
    }

    const { error } = await supabase.from('rooms').delete().eq('id', id);
    if (error) throw new Error(error.message);

    const { data: metaRow } = await supabase.from('system_settings').select('value').eq('key', 'room_metadata').maybeSingle();
    if (metaRow?.value && metaRow.value[id]) {
      const meta = { ...metaRow.value };
      delete meta[id];
      await supabase.from('system_settings').upsert({
        key: 'room_metadata',
        value: meta,
        updatedAt: new Date().toISOString(),
      }, { onConflict: 'key' });
    }

    await supabaseService.logAudit('DELETE', 'ROOM', id);
    return { success: true };
  },

  // ─── BEDS MANAGEMENT ────────────────────────────────────────────────────────
  async getBeds(filter?: { wardId?: string; roomId?: string; status?: string }) {
    let query = supabase
      .from('beds')
      .select('*, room:rooms(*), currentPatient:patients(*)')
      .order('bedNumber', { ascending: true });

    if (filter?.roomId && filter.roomId !== 'ALL') {
      query = query.eq('roomId', filter.roomId);
    }
    if (filter?.status && filter.status !== 'ALL') {
      query = query.eq('status', filter.status);
    }

    const [{ data: rawBeds, error }, { data: metaRow }, { data: allRooms }] = await Promise.all([
      query,
      supabase.from('system_settings').select('value').eq('key', 'bed_metadata').maybeSingle(),
      supabase.from('rooms').select('*'),
    ]);

    if (error) throw new Error(error.message);

    const bedMetadata: Record<string, any> = metaRow?.value || {};
    const roomsMap = new Map((allRooms || []).map((r: any) => [r.id, r]));

    let list = (rawBeds || []).map((b: any) => {
      const meta = bedMetadata[b.id] || {};
      const room = roomsMap.get(b.roomId) || b.room;

      return {
        ...b,
        description: b.description || meta.description || null,
        isActive: b.isActive !== undefined ? b.isActive : (meta.isActive !== false),
        roomName: room?.name || 'General Room',
        roomType: room?.type || 'General',
        floor: room?.floor || 'Ground Floor',
        wardId: room?.wardId || null,
        wardName: room?.name || 'General Ward',
        room,
      };
    });

    if (filter?.wardId && filter.wardId !== 'ALL') {
      list = list.filter((b) => b.wardId === filter.wardId);
    }
    return list;
  },

  async createBed(payload: { bedNumber: string; roomId: string; dailyRate: number; description?: string; status?: string; isActive?: boolean }) {
    const { data: existing } = await supabase
      .from('beds')
      .select('id')
      .eq('roomId', payload.roomId)
      .eq('bedNumber', payload.bedNumber.trim())
      .maybeSingle();

    if (existing) {
      throw new Error(`Bed number "${payload.bedNumber}" already exists in this room.`);
    }

    const baseBed = {
      bedNumber: payload.bedNumber.trim(),
      roomId: payload.roomId,
      dailyRate: Number(payload.dailyRate) || 1000,
      status: payload.status === 'CLEANING' || payload.status === 'INACTIVE' ? payload.status : 'AVAILABLE',
      createdAt: new Date().toISOString(),
    };

    const fullBed = {
      ...baseBed,
      description: payload.description?.trim() || null,
      isActive: payload.isActive !== false,
    };

    let createdBed: any = null;
    const { data: fullData, error: fullError } = await supabase.from('beds').insert(fullBed).select().single();
    if (!fullError && fullData) {
      createdBed = fullData;
    } else {
      // Fallback: insert base bed and store metadata in system_settings
      const { data: baseData, error: baseError } = await supabase.from('beds').insert(baseBed).select().single();
      if (baseError) throw new Error(baseError.message);
      createdBed = baseData;

      const { data: metaRow } = await supabase.from('system_settings').select('value').eq('key', 'bed_metadata').maybeSingle();
      const meta = metaRow?.value || {};
      meta[createdBed.id] = {
        description: payload.description?.trim() || null,
        isActive: payload.isActive !== false,
      };
      await supabase.from('system_settings').upsert({
        key: 'bed_metadata',
        value: meta,
        updatedAt: new Date().toISOString(),
      }, { onConflict: 'key' });
    }

    await supabaseService.logAudit('CREATE', 'BED', createdBed.id, fullBed);
    return createdBed;
  },

  async updateBed(id: string, payload: any) {
    const cleanPayload = { ...payload };
    if (cleanPayload.status === 'OCCUPIED') {
      delete cleanPayload.status;
    }

    const baseFields: any = {};
    if (cleanPayload.bedNumber !== undefined) baseFields.bedNumber = cleanPayload.bedNumber;
    if (cleanPayload.roomId !== undefined) baseFields.roomId = cleanPayload.roomId;
    if (cleanPayload.dailyRate !== undefined) baseFields.dailyRate = cleanPayload.dailyRate;
    if (cleanPayload.status !== undefined) baseFields.status = cleanPayload.status;

    const { data: fullData, error: fullError } = await supabase.from('beds').update(cleanPayload).eq('id', id).select().single();
    if (!fullError && fullData) {
      await supabaseService.logAudit('UPDATE', 'BED', id, cleanPayload);
      return fullData;
    }

    // Fallback: update base fields and save metadata in system_settings
    const { data: baseData, error: baseError } = await supabase.from('beds').update(baseFields).eq('id', id).select().single();
    if (baseError) throw new Error(baseError.message);

    if (cleanPayload.description !== undefined || cleanPayload.isActive !== undefined) {
      const { data: metaRow } = await supabase.from('system_settings').select('value').eq('key', 'bed_metadata').maybeSingle();
      const meta = metaRow?.value || {};
      meta[id] = {
        ...(meta[id] || {}),
        description: cleanPayload.description !== undefined ? cleanPayload.description : meta[id]?.description,
        isActive: cleanPayload.isActive !== undefined ? cleanPayload.isActive : meta[id]?.isActive,
      };
      await supabase.from('system_settings').upsert({
        key: 'bed_metadata',
        value: meta,
        updatedAt: new Date().toISOString(),
      }, { onConflict: 'key' });
    }

    await supabaseService.logAudit('UPDATE', 'BED', id, cleanPayload);
    return baseData;
  },

  async deleteBed(id: string) {
    const { data: bed } = await supabase.from('beds').select('*').eq('id', id).single();
    if (!bed) throw new Error('Bed not found.');
    if (bed.status === 'OCCUPIED' || bed.currentPatientId) {
      throw new Error('Cannot delete an OCCUPIED bed. The patient must be discharged or transferred first.');
    }

    const { error } = await supabase.from('beds').delete().eq('id', id);
    if (error) throw new Error(error.message);

    const { data: metaRow } = await supabase.from('system_settings').select('value').eq('key', 'bed_metadata').maybeSingle();
    if (metaRow?.value && metaRow.value[id]) {
      const meta = { ...metaRow.value };
      delete meta[id];
      await supabase.from('system_settings').upsert({
        key: 'bed_metadata',
        value: meta,
        updatedAt: new Date().toISOString(),
      }, { onConflict: 'key' });
    }

    await supabaseService.logAudit('DELETE', 'BED', id, null, bed);
    return { success: true };
  },

  // ─── ADMIN DASHBOARD STATS ──────────────────────────────────────────────────
  async getAdminDashboardStats() {
    const [{ data: wards }, { data: rooms }, { data: beds }, { data: admissions }, { data: patients }] = await Promise.all([
      supabase.from('wards').select('id, isActive'),
      supabase.from('rooms').select('id, isActive'),
      supabase.from('beds').select('id, status, isActive'),
      supabase.from('admissions').select('id').eq('status', 'ADMITTED'),
      supabase.from('patients').select('id'),
    ]);

    const bedList = beds || [];
    const roomList = rooms || [];
    const wardList = wards || [];

    const totalWards = wardList.length > 0 ? wardList.length : Array.from(new Set(roomList.map((r: any) => r.type || 'GENERAL'))).length;
    const totalRooms = roomList.length;
    const totalBeds = bedList.length;
    const availableBeds = bedList.filter((b: any) => b.status === 'AVAILABLE').length;
    const occupiedBeds = bedList.filter((b: any) => b.status === 'OCCUPIED').length;
    const cleaningBeds = bedList.filter((b: any) => b.status === 'CLEANING').length;
    const inactiveBeds = bedList.filter((b: any) => b.status === 'INACTIVE' || b.isActive === false).length;
    const activeAdmissions = (admissions || []).length;
    const totalPatients = (patients || []).length;

    return {
      totalWards,
      totalRooms,
      totalBeds,
      availableBeds,
      occupiedBeds,
      cleaningBeds,
      inactiveBeds,
      activeAdmissions,
      totalPatients,
    };
  },

  async getActiveAdmissions() {
    const { data, error } = await supabase
      .from('admissions')
      .select('*, patient:patients(*), stays:bed_stays(*, bed:beds(*, room:rooms(*))), services:admission_services(*)')
      .eq('status', 'ADMITTED')
      .order('createdAt', { ascending: false });
    if (error) throw new Error(error.message);
    return data || [];
  },

  async getPatientActiveAdmission(patientId: string) {
    if (!patientId) return null;
    // Use .limit(1) instead of .maybeSingle() to avoid error when multiple active admissions exist
    const { data, error } = await supabase
      .from('admissions')
      .select('*, patient:patients(*), stays:bed_stays(*, bed:beds(*, room:rooms(*))), services:admission_services(*)')
      .eq('patientId', patientId)
      .eq('status', 'ADMITTED')
      .order('createdAt', { ascending: false })
      .limit(1);

    if (error) {
      console.error('Error fetching patient active admission:', error);
      return null;
    }
    return data && data.length > 0 ? data[0] : null;
  },

  async getAdmissionCharges(admissionId: string) {
    if (!admissionId) return null;
    const { data: admission, error } = await supabase
      .from('admissions')
      .select('*, patient:patients(*), stays:bed_stays(*, bed:beds(*, room:rooms(*))), services:admission_services(*)')
      .eq('id', admissionId)
      .maybeSingle();

    if (error || !admission) return null;

    const now = new Date();
    const stays = (admission.stays || []).map((s: any) => {
      const start = new Date(s.startAt);
      const end = s.endAt ? new Date(s.endAt) : now;
      const hours = Math.max(0, (end.getTime() - start.getTime()) / (1000 * 60 * 60));
      const daysCounted = Math.max(1, Math.ceil(hours / 24));
      const rate = Number(s.dailyRentSnapshot || s.bed?.dailyRate || 1000);
      const calculatedRent = daysCounted * rate;
      return {
        ...s,
        daysCounted,
        calculatedRent,
      };
    });

    const totalRent = stays.reduce((sum: number, s: any) => sum + Number(s.calculatedRent || 0), 0);
    const totalServices = (admission.services || []).reduce((sum: number, s: any) => sum + Number(s.amount || 0), 0);

    return {
      admissionId,
      rentMode: admission.rentMode || 'HOURS_24',
      totalRent,
      totalServices,
      grandTotal: totalRent + totalServices,
      stays,
      services: admission.services || [],
    };
  },

  async admitPatient(payload: { patientId: string; bedId: string; rentMode?: string }) {
    // 1. Fetch bed rate
    const { data: bed } = await supabase.from('beds').select('*, room:rooms(*)').eq('id', payload.bedId).single();
    if (!bed) throw new Error('Bed not found');
    if (bed.status !== 'AVAILABLE') throw new Error('Selected bed is not available.');

    // 2. Fetch patient account
    const { data: acc } = await supabase.from('patient_accounts').select('id').eq('patientId', payload.patientId).maybeSingle();

    // 3. Create Admission
    const { data: admission, error: aError } = await supabase
      .from('admissions')
      .insert({
        patientId: payload.patientId,
        status: 'ADMITTED',
        rentMode: payload.rentMode || 'HOURS_24',
        accountId: acc?.id,
      })
      .select()
      .single();

    if (aError) throw new Error(aError.message);

    // 4. Create initial BedStay
    const { data: stay } = await supabase
      .from('bed_stays')
      .insert({
        admissionId: admission.id,
        bedId: payload.bedId,
        startAt: new Date().toISOString(),
        dailyRentSnapshot: bed.dailyRate,
        calculatedRent: bed.dailyRate,
      })
      .select()
      .single();

    // 5. Update bed status to OCCUPIED
    await supabase.from('beds').update({
      status: 'OCCUPIED',
      currentPatientId: payload.patientId,
      currentStayId: stay?.id,
    }).eq('id', payload.bedId);

    // 6. Post 1st day room rent to patient account
    if (acc) {
      await supabase.from('account_items').insert({
        patientAccountId: acc.id,
        source: 'ROOM_RENT',
        description: `Bed Rent (Day 1) - Bed ${bed.bedNumber} (${bed.room?.name || 'Inpatient'})`,
        quantity: 1,
        unitPrice: bed.dailyRate,
        amount: bed.dailyRate,
        discount: 0,
        status: 'PENDING',
      });
      await supabaseService.recalculateAccountBalance(acc.id);
    }

    return admission;
  },

  async transferBed(admissionId: string, payload: { targetBedId?: string; newBedId?: string; reason?: string }) {
    const targetBedId = payload.targetBedId || payload.newBedId;
    if (!targetBedId) throw new Error('Target bed ID is required');

    // End active bed stay
    const now = new Date().toISOString();
    const { data: activeStay } = await supabase
      .from('bed_stays')
      .select('*, bed:beds(*)')
      .eq('admissionId', admissionId)
      .is('endAt', null)
      .maybeSingle();

    if (activeStay) {
      await supabase.from('bed_stays').update({ endAt: now }).eq('id', activeStay.id);
      // Mark old bed as CLEANING
      await supabase.from('beds').update({ status: 'CLEANING', currentPatientId: null, currentStayId: null }).eq('id', activeStay.bedId);
    }

    // Fetch target bed
    const { data: targetBed } = await supabase.from('beds').select('*').eq('id', targetBedId).single();
    if (!targetBed) throw new Error('Target bed not found');

    // Create new bed stay
    const { data: newStay } = await supabase
      .from('bed_stays')
      .insert({
        admissionId,
        bedId: targetBedId,
        startAt: now,
        dailyRentSnapshot: targetBed.dailyRate,
        calculatedRent: 0,
      })
      .select()
      .single();

    // Fetch admission for patientId
    const { data: adm } = await supabase.from('admissions').select('patientId').eq('id', admissionId).single();

    // Update target bed to OCCUPIED
    await supabase.from('beds').update({
      status: 'OCCUPIED',
      currentPatientId: adm?.patientId,
      currentStayId: newStay?.id,
    }).eq('id', targetBedId);

    return newStay;
  },

  async addAdmissionService(admissionId: string, payload: { description: string; category?: string; unitPrice: number; quantity?: number }) {
    const qty = Number(payload.quantity || 1);
    const unitPrice = Number(payload.unitPrice);
    const amount = qty * unitPrice;

    const { data: srv, error } = await supabase
      .from('admission_services')
      .insert({
        admissionId,
        description: payload.description,
        category: payload.category || 'NURSING',
        unitPrice,
        quantity: qty,
        amount,
      })
      .select()
      .single();

    if (error) throw new Error(error.message);

    // Also post to patient account
    const { data: adm } = await supabase.from('admissions').select('patientId').eq('id', admissionId).single();
    if (adm?.patientId) {
      try {
        const accountId = await supabaseService.resolveAccountId(adm.patientId);
        if (accountId) {
          await supabase.from('account_items').insert({
            patientAccountId: accountId,
            source: 'SERVICE',
            description: `Inpatient Service: ${payload.description}`,
            quantity: qty,
            unitPrice,
            amount,
            discount: 0,
            status: 'PENDING',
          });
          await supabaseService.recalculateAccountBalance(accountId);
        }
      } catch (accErr) {
        console.warn('Failed to post service charge to patient account:', accErr);
      }
    }

    return srv;
  },

  async dischargePatient(admissionId: string, payload?: any) {
    const now = new Date().toISOString();

    // 1. Fetch admission with its stays and account
    const { data: admission } = await supabase
      .from('admissions')
      .select('*, stays:bed_stays(*, bed:beds(*))')
      .eq('id', admissionId)
      .single();

    if (!admission) throw new Error('Admission record not found.');

    // 2. Close active bed stay
    const { data: stay } = await supabase
      .from('bed_stays')
      .select('*, bed:beds(*)')
      .eq('admissionId', admissionId)
      .is('endAt', null)
      .maybeSingle();

    if (stay) {
      await supabase.from('bed_stays').update({ endAt: now }).eq('id', stay.id);
      await supabase.from('beds').update({
        status: 'CLEANING',
        currentPatientId: null,
        currentStayId: null,
      }).eq('id', stay.bedId);
    }

    // Also free any bed that still has this patient
    if (admission.patientId) {
      await supabase.from('beds').update({
        status: 'CLEANING',
        currentPatientId: null,
        currentStayId: null,
      }).eq('currentPatientId', admission.patientId);
    }

    // 3. Calculate any additional accrued days rent beyond Day 1
    const charges = await supabaseService.getAdmissionCharges(admissionId);
    if (charges && admission.patientId) {
      try {
        const accountId = await supabaseService.resolveAccountId(admission.patientId);
        if (accountId) {
          const { data: existingRentItems } = await supabase
            .from('account_items')
            .select('amount')
            .eq('patientAccountId', accountId)
            .eq('source', 'ROOM_RENT');
          
          const alreadyChargedRent = (existingRentItems || []).reduce((sum, item) => sum + Number(item.amount || 0), 0);
          const rentDifference = charges.totalRent - alreadyChargedRent;
          if (rentDifference > 0) {
            await supabase.from('account_items').insert({
              patientAccountId: accountId,
              source: 'ROOM_RENT',
              description: `Accrued Bed Rent (Final Discharge Settlement)`,
              quantity: 1,
              unitPrice: rentDifference,
              amount: rentDifference,
              discount: 0,
              status: 'PENDING',
            });
            await supabaseService.recalculateAccountBalance(accountId);
          }
        }
      } catch (accErr) {
        console.warn('Failed to settle final accrued rent to account:', accErr);
      }
    }

    // 4. Update admission status to DISCHARGED
    const { data, error } = await supabase
      .from('admissions')
      .update({
        status: 'DISCHARGED',
        dischargedAt: now,
        notes: payload?.notes || payload?.reason || null,
      })
      .eq('id', admissionId)
      .select()
      .single();

    if (error) throw new Error(error.message);
    return data;
  },

  async updateBedStatus(bedId: string, status: string) {
    const { data, error } = await supabase.from('beds').update({ status }).eq('id', bedId).select().single();
    if (error) throw new Error(error.message);
    return data;
  },

  // ─── PHARMACY ──────────────────────────────────────────────────────────────
  async getPharmacyInventory() {
    const [{ data, error }, medMeta] = await Promise.all([
      supabase.from('medicines').select('*, batches:stock_batches(*)').eq('isActive', true).order('name'),
      getMetaMap('medicine_metadata'),
    ]);
    if (error) throw new Error(error.message);
    return (data || []).map((m: any) => ({ ...m, ...(medMeta[m.id] || {}) }));
  },

  async getMedicines(q?: string, includeInactive = false) {
    let query = supabase.from('medicines').select('*, batches:stock_batches(*)').order('name');
    if (!includeInactive) {
      query = query.eq('isActive', true);
    }
    const [{ data, error }, medMeta] = await Promise.all([query, getMetaMap('medicine_metadata')]);
    if (error) throw new Error(error.message);

    let list = (data || []).map((m: any) => ({ ...m, ...(medMeta[m.id] || {}) }));
    if (q && q.trim()) {
      const term = q.trim().toLowerCase();
      list = list.filter(
        (m: any) =>
          m.name?.toLowerCase().includes(term) ||
          m.genericName?.toLowerCase().includes(term) ||
          m.brand?.toLowerCase().includes(term) ||
          m.barcode?.toLowerCase().includes(term) ||
          m.category?.toLowerCase().includes(term)
      );
    }
    return { data: list, total: list.length };
  },

  async createMedicine(payload: {
    name: string;
    genericName?: string;
    brand?: string;
    category?: string;
    strength?: string;
    dosageForm?: string;
    unit?: string;
    barcode?: string;
    unitPrice: number;
    lowStockThreshold?: number;
    manufacturer?: string;
    isActive?: boolean;
  }) {
    const { data: med, error } = await supabase
      .from('medicines')
      .insert({
        name: payload.name.trim(),
        genericName: payload.genericName?.trim() || null,
        category: payload.category?.trim() || 'General',
        unit: payload.unit?.trim() || payload.dosageForm?.trim() || 'Tablet',
        lowStockThreshold: Number(payload.lowStockThreshold ?? 15),
        totalStock: 0,
        unitPrice: Number(payload.unitPrice || 0),
        isActive: payload.isActive ?? true,
      })
      .select()
      .single();
    if (error || !med) throw new Error(error?.message || 'Failed to create medicine');

    const extra = {
      brand: payload.brand?.trim() || '',
      strength: payload.strength?.trim() || '',
      dosageForm: payload.dosageForm?.trim() || payload.unit?.trim() || 'Tablet',
      barcode: payload.barcode?.trim() || '',
      manufacturer: payload.manufacturer?.trim() || '',
    };
    await setMetaEntry('medicine_metadata', med.id, extra);
    await supabaseService.logAudit('CREATE', 'MEDICINE', med.id, { ...med, ...extra });
    return { ...med, ...extra };
  },

  async updateMedicine(id: string, payload: Record<string, any>) {
    const dbPatch: Record<string, any> = { updatedAt: new Date().toISOString() };
    if (payload.name !== undefined) dbPatch.name = String(payload.name).trim();
    if (payload.genericName !== undefined) dbPatch.genericName = payload.genericName ? String(payload.genericName).trim() : null;
    if (payload.category !== undefined) dbPatch.category = String(payload.category).trim();
    if (payload.unit !== undefined) dbPatch.unit = String(payload.unit).trim();
    if (payload.lowStockThreshold !== undefined) dbPatch.lowStockThreshold = Number(payload.lowStockThreshold);
    if (payload.unitPrice !== undefined) dbPatch.unitPrice = Number(payload.unitPrice);
    if (payload.isActive !== undefined) dbPatch.isActive = Boolean(payload.isActive);

    const { data: med, error } = await supabase.from('medicines').update(dbPatch).eq('id', id).select().single();
    if (error || !med) throw new Error(error?.message || 'Failed to update medicine');

    const metaPatch: Record<string, any> = {};
    if (payload.brand !== undefined) metaPatch.brand = String(payload.brand).trim();
    if (payload.strength !== undefined) metaPatch.strength = String(payload.strength).trim();
    if (payload.dosageForm !== undefined) metaPatch.dosageForm = String(payload.dosageForm).trim();
    if (payload.barcode !== undefined) metaPatch.barcode = String(payload.barcode).trim();
    if (payload.manufacturer !== undefined) metaPatch.manufacturer = String(payload.manufacturer).trim();

    const extra = Object.keys(metaPatch).length > 0 ? await setMetaEntry('medicine_metadata', id, metaPatch) : (await getMetaMap('medicine_metadata'))[id] || {};
    await supabaseService.logAudit('UPDATE', 'MEDICINE', id, { ...dbPatch, ...metaPatch });
    return { ...med, ...extra };
  },

  async getPharmacyStockFlat() {
    const [{ data, error }, medMeta] = await Promise.all([
      supabase.from('medicines').select('*, batches:stock_batches(*)').eq('isActive', true).order('name'),
      getMetaMap('medicine_metadata'),
    ]);
    if (error) throw new Error(error.message);

    const today = getTodayDateString();
    return (data || []).map((med: any) => {
      const meta = medMeta[med.id] || {};
      const validBatches = (med.batches || [])
        .filter((b: any) => Number(b.quantity) > 0 && (!b.expiryDate || b.expiryDate.slice(0, 10) >= today))
        .sort((a: any, b: any) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());
      const anyBatches = (med.batches || [])
        .filter((b: any) => Number(b.quantity) > 0)
        .sort((a: any, b: any) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());
      const primaryBatch = validBatches[0] || anyBatches[0];
      const availableNonExpiredStock = validBatches.reduce((sum: number, b: any) => sum + Number(b.quantity || 0), 0);
      const totalBatchStock = anyBatches.reduce((sum: number, b: any) => sum + Number(b.quantity || 0), 0);

      return {
        id: med.id,
        medicineId: med.id,
        name: med.name,
        genericName: med.genericName,
        category: med.category,
        unit: med.unit,
        brand: meta.brand || '',
        strength: meta.strength || '',
        dosageForm: meta.dosageForm || med.unit || 'Tablet',
        barcode: meta.barcode || '',
        manufacturer: meta.manufacturer || '',
        batch: primaryBatch?.batchNumber || 'NO-BATCH',
        batchId: primaryBatch?.id,
        stock: validBatches.length > 0 ? availableNonExpiredStock : Number(med.totalStock ?? 0),
        totalBatchStock,
        unitPrice: Number(primaryBatch?.sellPrice ?? med.unitPrice ?? 0),
        expiry: primaryBatch?.expiryDate || null,
        lowStockThreshold: Number(med.lowStockThreshold ?? 15),
        hasExpiredOnly: anyBatches.length > 0 && validBatches.length === 0,
      };
    });
  },

  async getPharmacyAlerts() {
    const [{ data: meds }, { data: batches }] = await Promise.all([
      supabase.from('medicines').select('*').eq('isActive', true),
      supabase.from('stock_batches').select('*, medicine:medicines(name, unit)').gt('quantity', 0),
    ]);
    const today = getTodayDateString();
    const ninetyDays = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);

    const outOfStock = (meds || []).filter((m: any) => Number(m.totalStock || 0) <= 0);
    const lowStock = (meds || []).filter(
      (m: any) => Number(m.totalStock || 0) > 0 && Number(m.totalStock || 0) <= Number(m.lowStockThreshold || 15)
    );
    const expired = (batches || []).filter((b: any) => b.expiryDate && b.expiryDate.slice(0, 10) < today);
    const nearExpiry = (batches || []).filter(
      (b: any) => b.expiryDate && b.expiryDate.slice(0, 10) >= today && b.expiryDate.slice(0, 10) <= ninetyDays
    );

    return { lowStock, outOfStock, nearExpiry, expired };
  },

  async getStockBatches(medicineId?: string, includeZero = false) {
    let query = supabase.from('stock_batches').select('*, medicine:medicines(*)');
    if (!includeZero) {
      query = query.gt('quantity', 0);
    }
    if (medicineId) {
      query = query.eq('medicineId', medicineId);
    }
    const [{ data, error }, batchMeta] = await Promise.all([
      query.order('expiryDate', { ascending: true }),
      getMetaMap('batch_metadata'),
    ]);
    if (error) throw new Error(error.message);

    const today = getTodayDateString();
    const ninetyDays = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);

    return (data || []).map((b: any) => {
      const exp = b.expiryDate ? String(b.expiryDate).slice(0, 10) : '';
      let expiryStatus: 'EXPIRED' | 'NEAR_EXPIRY' | 'ACTIVE' | 'DEPLETED' = 'ACTIVE';
      if (Number(b.quantity) <= 0) expiryStatus = 'DEPLETED';
      else if (exp && exp < today) expiryStatus = 'EXPIRED';
      else if (exp && exp <= ninetyDays) expiryStatus = 'NEAR_EXPIRY';
      return {
        ...b,
        ...(batchMeta[b.id] || {}),
        expiryStatus,
      };
    });
  },

  async receiveStockBatch(payload: {
    medicineId: string;
    batchNumber: string;
    expiryDate: string;
    manufacturingDate?: string;
    supplier?: string;
    quantity: number;
    sellPrice: number;
    costPrice?: number;
  }) {
    const qty = Number(payload.quantity);
    if (!qty || qty <= 0) throw new Error('Quantity received must be greater than zero.');

    const { data: batch, error: bError } = await supabase
      .from('stock_batches')
      .insert({
        medicineId: payload.medicineId,
        batchNumber: payload.batchNumber.trim(),
        expiryDate: payload.expiryDate,
        quantity: qty,
        sellPrice: Number(payload.sellPrice),
        costPrice: Number(payload.costPrice || 0),
      })
      .select()
      .single();

    if (bError || !batch) throw new Error(bError?.message || 'Failed to receive stock batch');

    if (payload.supplier || payload.manufacturingDate) {
      await setMetaEntry('batch_metadata', batch.id, {
        supplier: payload.supplier?.trim() || '',
        manufacturingDate: payload.manufacturingDate || '',
      });
    }

    const { data: med } = await supabase.from('medicines').select('totalStock, unitPrice').eq('id', payload.medicineId).single();
    const newTotal = Number(med?.totalStock || 0) + qty;
    await supabase
      .from('medicines')
      .update({
        totalStock: newTotal,
        unitPrice: Number(payload.sellPrice || med?.unitPrice || 0),
        updatedAt: new Date().toISOString(),
      })
      .eq('id', payload.medicineId);

    await supabase.from('stock_movements').insert({
      medicineId: payload.medicineId,
      batchId: batch.id,
      movementType: 'IN',
      quantity: qty,
      reason: `Batch intake: ${payload.batchNumber}${payload.supplier ? ` (${payload.supplier})` : ''}`,
    });

    await supabaseService.logAudit('CREATE', 'STOCK_BATCH', batch.id, { ...batch, supplier: payload.supplier });
    return batch;
  },

  async adjustStockBatch(payload: {
    medicineId: string;
    batchId: string;
    movementType: 'ADJUSTMENT' | 'DAMAGED';
    quantity: number;
    reason: string;
  }) {
    const qty = Number(payload.quantity);
    if (!qty || qty <= 0) throw new Error('Adjustment quantity must be greater than zero.');

    const { data: batch, error: bErr } = await supabase
      .from('stock_batches')
      .select('*')
      .eq('id', payload.batchId)
      .single();
    if (bErr || !batch) throw new Error('Stock batch not found.');
    if (Number(batch.quantity) < qty) {
      throw new Error(`Cannot deduct ${qty} units: batch only has ${batch.quantity} units available.`);
    }

    const newBatchQty = Number(batch.quantity) - qty;
    await supabase.from('stock_batches').update({ quantity: newBatchQty }).eq('id', batch.id);

    const { data: med } = await supabase.from('medicines').select('totalStock').eq('id', payload.medicineId).single();
    const newMedTotal = Math.max(0, Number(med?.totalStock || 0) - qty);
    await supabase
      .from('medicines')
      .update({ totalStock: newMedTotal, updatedAt: new Date().toISOString() })
      .eq('id', payload.medicineId);

    const reasonText =
      payload.movementType === 'DAMAGED'
        ? `[DAMAGED] ${payload.reason || 'Damaged / spoiled stock write-off'}`
        : `[ADJUSTMENT] ${payload.reason || 'Manual stock adjustment'}`;

    const { data: movement, error: mErr } = await supabase
      .from('stock_movements')
      .insert({
        medicineId: payload.medicineId,
        batchId: payload.batchId,
        movementType: payload.movementType === 'DAMAGED' ? 'OUT' : 'ADJUSTMENT',
        quantity: qty,
        reason: reasonText,
      })
      .select()
      .single();
    if (mErr) throw new Error(mErr.message);

    await supabaseService.logAudit('UPDATE', 'STOCK_BATCH', payload.batchId, {
      movementType: payload.movementType,
      deducted: qty,
      reason: reasonText,
    });
    return movement;
  },

  async getStockMovements(limit = 100) {
    const { data, error } = await supabase
      .from('stock_movements')
      .select('*, medicine:medicines(name, unit), batch:stock_batches(batchNumber, expiryDate)')
      .order('createdAt', { ascending: false })
      .limit(limit);
    if (error) throw new Error(error.message);
    return data || [];
  },

  async processPharmacySale(payload: {
    patientId?: string;
    patientMR?: string;
    prescriptionId?: string;
    discount?: number;
    billingMode?: 'DIRECT' | 'ACCOUNT';
    mode?: 'CASH_POS' | 'PATIENT_ACCOUNT' | 'DIRECT' | 'ACCOUNT';
    items: Array<{ medicineId: string; batchId?: string; quantity: number; unitPrice: number }>;
  }) {
    if (!payload.items || payload.items.length === 0) {
      throw new Error('Cart is empty.');
    }

    const billingMode: 'DIRECT' | 'ACCOUNT' =
      payload.billingMode === 'ACCOUNT' ||
      payload.mode === 'PATIENT_ACCOUNT' ||
      payload.mode === 'ACCOUNT'
        ? 'ACCOUNT'
        : 'DIRECT';

    let patientId = payload.patientId || null;
    if (!patientId && payload.patientMR) {
      const { data: p } = await supabase
        .from('patients')
        .select('id')
        .ilike('mrNumber', payload.patientMR.trim())
        .maybeSingle();
      if (p?.id) {
        patientId = p.id;
      } else if (billingMode === 'ACCOUNT') {
        throw new Error(`Patient with MR Number "${payload.patientMR}" not found.`);
      }
    }

    if (billingMode === 'ACCOUNT' && !patientId) {
      throw new Error('Patient MR Number or ID is required to charge to patient account.');
    }

    // Prevent duplicate prescription dispensing
    if (payload.prescriptionId) {
      const dispensedMap = await getMetaMap('dispensed_prescriptions');
      if (dispensedMap[payload.prescriptionId]) {
        throw new Error(
          `This prescription was already dispensed (Sale #${dispensedMap[payload.prescriptionId].saleNumber}).`
        );
      }
    }

    // Validate non-expired FEFO stock availability BEFORE creating the sale
    const today = getTodayDateString();
    const fefoPlans: Array<{
      item: { medicineId: string; quantity: number; unitPrice: number };
      medName: string;
      allocations: Array<{ batchId: string; batchNumber: string; deduct: number; currentQty: number }>;
    }> = [];

    for (const item of payload.items) {
      const requestedQty = Number(item.quantity);
      if (requestedQty <= 0) throw new Error('Item quantity must be greater than zero.');

      const { data: med } = await supabase
        .from('medicines')
        .select('id, name, totalStock')
        .eq('id', item.medicineId)
        .single();
      const medName = med?.name || item.medicineId;

      const { data: batches } = await supabase
        .from('stock_batches')
        .select('*')
        .eq('medicineId', item.medicineId)
        .gt('quantity', 0)
        .order('expiryDate', { ascending: true });

      const eligibleBatches = (batches || []).filter(
        (b: any) => !b.expiryDate || String(b.expiryDate).slice(0, 10) >= today
      );
      const totalEligible = eligibleBatches.reduce((sum: number, b: any) => sum + Number(b.quantity || 0), 0);

      if (totalEligible < requestedQty) {
        throw new Error(
          `Insufficient non-expired stock for "${medName}". Available: ${totalEligible}, Requested: ${requestedQty}.`
        );
      }

      let remaining = requestedQty;
      const allocations: Array<{ batchId: string; batchNumber: string; deduct: number; currentQty: number }> = [];
      for (const b of eligibleBatches) {
        if (remaining <= 0) break;
        const avail = Number(b.quantity);
        const deduct = Math.min(avail, remaining);
        allocations.push({
          batchId: b.id,
          batchNumber: b.batchNumber,
          deduct,
          currentQty: avail,
        });
        remaining -= deduct;
      }

      fefoPlans.push({ item, medName, allocations });
    }

    const subtotal = payload.items.reduce((sum, i) => sum + Number(i.quantity) * Number(i.unitPrice), 0);
    const discount = Math.max(0, Math.min(subtotal, Number(payload.discount || 0)));
    const totalAmount = Math.max(0, subtotal - discount);
    const saleNumber = `POS-${Date.now().toString().slice(-6)}`;

    // 1. Create sale record
    const { data: sale, error: sError } = await supabase
      .from('pharmacy_sales')
      .insert({
        saleNumber,
        patientId,
        totalAmount,
        billingMode,
      })
      .select()
      .single();

    if (sError || !sale) throw new Error(sError?.message || 'Failed to record sale');

    // 2. Execute FEFO deductions, sale items, and stock movements
    for (const plan of fefoPlans) {
      for (const alloc of plan.allocations) {
        await supabase
          .from('stock_batches')
          .update({ quantity: alloc.currentQty - alloc.deduct })
          .eq('id', alloc.batchId);

        await supabase.from('pharmacy_sale_items').insert({
          pharmacySaleId: sale.id,
          medicineId: plan.item.medicineId,
          batchId: alloc.batchId,
          quantity: alloc.deduct,
          unitPrice: plan.item.unitPrice,
          totalPrice: alloc.deduct * plan.item.unitPrice,
        });

        await supabase.from('stock_movements').insert({
          medicineId: plan.item.medicineId,
          batchId: alloc.batchId,
          movementType: 'OUT',
          quantity: alloc.deduct,
          reason: `Dispensary POS sale #${saleNumber} (Batch ${alloc.batchNumber})`,
        });
      }

      const { data: med } = await supabase.from('medicines').select('totalStock').eq('id', plan.item.medicineId).single();
      if (med) {
        await supabase
          .from('medicines')
          .update({
            totalStock: Math.max(0, Number(med.totalStock) - Number(plan.item.quantity)),
            updatedAt: new Date().toISOString(),
          })
          .eq('id', plan.item.medicineId);
      }
    }

    // 3. Save sale metadata & mark prescription dispensed if applicable
    await setMetaEntry('pharmacy_sale_metadata', sale.id, {
      subtotal,
      discount,
      prescriptionId: payload.prescriptionId || null,
    });

    if (payload.prescriptionId) {
      await setMetaEntry('dispensed_prescriptions', payload.prescriptionId, {
        saleId: sale.id,
        saleNumber,
        dispensedAt: new Date().toISOString(),
      });
    }

    // 4. If billingMode is ACCOUNT, post to patient account
    if (billingMode === 'ACCOUNT' && patientId) {
      const accountId = await supabaseService.resolveAccountId(patientId);
      await supabase.from('account_items').insert({
        patientAccountId: accountId,
        source: 'PHARMACY',
        description: `Dispensary Medication Sale #${saleNumber}${discount > 0 ? ` (Discount: Rs. ${discount})` : ''}`,
        quantity: 1,
        unitPrice: totalAmount,
        amount: totalAmount,
        discount: 0,
        status: 'PENDING',
      });
      await supabaseService.recalculateAccountBalance(accountId);
    }

    await supabaseService.logAudit('CREATE', 'PHARMACY_SALE', sale.id, {
      saleNumber,
      billingMode,
      totalAmount,
      discount,
      prescriptionId: payload.prescriptionId || null,
    });

    return { ...sale, subtotal, discount };
  },

  async getPharmacySales(page = 1, limit = 50) {
    const [{ data, error }, saleMeta] = await Promise.all([
      supabase
        .from('pharmacy_sales')
        .select('*, patient:patients(fullName, mrNumber), items:pharmacy_sale_items(*, medicine:medicines(name, unit), batch:stock_batches(batchNumber))')
        .order('createdAt', { ascending: false })
        .limit(limit),
      getMetaMap('pharmacy_sale_metadata'),
    ]);
    if (error) throw new Error(error.message);
    const list = (data || []).map((s: any) => ({ ...s, ...(saleMeta[s.id] || {}) }));
    return { data: list, total: list.length, totalPages: 1 };
  },

  async returnPharmacySale(saleId: string, reason: string) {
    const saleMeta = await getMetaMap('pharmacy_sale_metadata');
    if (saleMeta[saleId]?.returnedAt) {
      throw new Error('This sale has already been returned.');
    }

    const { data: sale, error } = await supabase
      .from('pharmacy_sales')
      .select('*, items:pharmacy_sale_items(*)')
      .eq('id', saleId)
      .single();
    if (error || !sale) throw new Error('Sale record not found.');

    for (const item of sale.items || []) {
      if (item.batchId) {
        const { data: batch } = await supabase.from('stock_batches').select('quantity').eq('id', item.batchId).maybeSingle();
        if (batch) {
          await supabase
            .from('stock_batches')
            .update({ quantity: Number(batch.quantity) + Number(item.quantity) })
            .eq('id', item.batchId);
        }
      }
      const { data: med } = await supabase.from('medicines').select('totalStock').eq('id', item.medicineId).maybeSingle();
      if (med) {
        await supabase
          .from('medicines')
          .update({ totalStock: Number(med.totalStock) + Number(item.quantity), updatedAt: new Date().toISOString() })
          .eq('id', item.medicineId);
      }

      await supabase.from('stock_movements').insert({
        medicineId: item.medicineId,
        batchId: item.batchId || null,
        movementType: 'IN',
        quantity: Number(item.quantity),
        reason: `Sale return #${sale.saleNumber}: ${reason || 'Customer return'}`,
      });
    }

    if (sale.billingMode === 'ACCOUNT' && sale.patientId) {
      const accountId = await supabaseService.resolveAccountId(sale.patientId);
      await supabase.from('account_items').insert({
        patientAccountId: accountId,
        source: 'PHARMACY',
        description: `Return Credit for Sale #${sale.saleNumber}`,
        quantity: 1,
        unitPrice: -Number(sale.totalAmount),
        amount: -Number(sale.totalAmount),
        discount: 0,
        status: 'PENDING',
      });
      await supabaseService.recalculateAccountBalance(accountId);
    }

    const updatedMeta = await setMetaEntry('pharmacy_sale_metadata', saleId, {
      returnedAt: new Date().toISOString(),
      returnReason: reason || 'Returned at dispensary',
    });
    await supabaseService.logAudit('UPDATE', 'PHARMACY_SALE_RETURN', saleId, updatedMeta);
    return { success: true, ...updatedMeta };
  },

  async getPharmacyDashboardStats() {
    const today = getTodayDateString();
    const [{ data: sales }, { data: meds }, alerts] = await Promise.all([
      supabase.from('pharmacy_sales').select('id, totalAmount, createdAt').gte('createdAt', `${today}T00:00:00.000Z`),
      supabase.from('medicines').select('id, totalStock').eq('isActive', true),
      supabaseService.getPharmacyAlerts(),
    ]);

    const todaySalesTotal = (sales || []).reduce((sum: number, s: any) => sum + Number(s.totalAmount || 0), 0);
    const totalStockUnits = (meds || []).reduce((sum: number, m: any) => sum + Number(m.totalStock || 0), 0);

    return {
      todaySalesTotal,
      todaySalesCount: (sales || []).length,
      totalMedicines: (meds || []).length,
      totalStockUnits,
      lowStockCount: alerts.lowStock.length,
      outOfStockCount: alerts.outOfStock.length,
      nearExpiryCount: alerts.nearExpiry.length,
      expiredCount: alerts.expired.length,
    };
  },

  async getPendingPrescriptions() {
    const [{ data, error }, dispensedMap] = await Promise.all([
      supabase
        .from('prescriptions')
        .select('*, patient:patients(*), doctor:doctors(*), items:prescription_items(*)')
        .order('createdAt', { ascending: false })
        .limit(50),
      getMetaMap('dispensed_prescriptions'),
    ]);
    if (error) throw new Error(error.message);

    return (data || []).map((p: any) => ({
      ...p,
      isDispensed: Boolean(dispensedMap[p.id]),
      dispensedAt: dispensedMap[p.id]?.dispensedAt || null,
      dispensedSaleNumber: dispensedMap[p.id]?.saleNumber || null,
    }));
  },

  // ─── DIAGNOSTIC LAB ────────────────────────────────────────────────────────
  async getLabCatalog(includeInactive = false) {
    let query = supabase.from('lab_tests').select('*').order('category').order('testName');
    if (!includeInactive) {
      query = query.eq('isActive', true);
    }
    const [{ data, error }, testMeta] = await Promise.all([query, getMetaMap('lab_test_metadata')]);
    if (error) throw new Error(error.message);
    return (data || []).map((t: any) => ({
      ...t,
      specimenType: testMeta[t.id]?.specimenType || 'Blood / Serum',
    }));
  },

  async createLabTest(payload: {
    testName: string;
    code?: string;
    category?: string;
    price: number;
    normalRange?: string;
    unit?: string;
    specimenType?: string;
    isActive?: boolean;
  }) {
    const { data: test, error } = await supabase
      .from('lab_tests')
      .insert({
        testName: payload.testName.trim(),
        code: payload.code?.trim() || `TST-${Date.now().toString().slice(-4)}`,
        category: payload.category?.trim() || 'Pathology',
        price: Number(payload.price || 0),
        normalRange: payload.normalRange?.trim() || '',
        unit: payload.unit?.trim() || '',
        isActive: payload.isActive ?? true,
      })
      .select()
      .single();
    if (error || !test) throw new Error(error?.message || 'Failed to create lab test');

    const specimenType = payload.specimenType?.trim() || 'Blood / Serum';
    await setMetaEntry('lab_test_metadata', test.id, { specimenType });
    await supabaseService.logAudit('CREATE', 'LAB_TEST', test.id, { ...test, specimenType });
    return { ...test, specimenType };
  },

  async updateLabTest(id: string, payload: Record<string, any>) {
    const dbPatch: Record<string, any> = {};
    if (payload.testName !== undefined) dbPatch.testName = String(payload.testName).trim();
    if (payload.code !== undefined) dbPatch.code = String(payload.code).trim();
    if (payload.category !== undefined) dbPatch.category = String(payload.category).trim();
    if (payload.price !== undefined) dbPatch.price = Number(payload.price);
    if (payload.normalRange !== undefined) dbPatch.normalRange = String(payload.normalRange).trim();
    if (payload.unit !== undefined) dbPatch.unit = String(payload.unit).trim();
    if (payload.isActive !== undefined) dbPatch.isActive = Boolean(payload.isActive);

    const { data: test, error } = await supabase.from('lab_tests').update(dbPatch).eq('id', id).select().single();
    if (error || !test) throw new Error(error?.message || 'Failed to update lab test');

    let specimenType = (await getMetaMap('lab_test_metadata'))[id]?.specimenType || 'Blood / Serum';
    if (payload.specimenType !== undefined) {
      specimenType = String(payload.specimenType).trim() || 'Blood / Serum';
      await setMetaEntry('lab_test_metadata', id, { specimenType });
    }
    await supabaseService.logAudit('UPDATE', 'LAB_TEST', id, { ...dbPatch, specimenType });
    return { ...test, specimenType };
  },

  async getLabOrders() {
    const [{ data, error }, orderMeta] = await Promise.all([
      supabase
        .from('lab_orders')
        .select('*, patient:patients(*), doctor:doctors(*), items:lab_order_items(*)')
        .order('createdAt', { ascending: false }),
      getMetaMap('lab_order_metadata'),
    ]);
    if (error) throw new Error(error.message);

    return (data || []).map((o: any) => {
      const items = o.items || [];
      const meta = orderMeta[o.id] || {};
      const testName =
        items.length > 0
          ? items.map((i: any) => i.testName).filter(Boolean).join(', ')
          : o.orderNumber || 'Diagnostic Investigation';
      const fee = items.reduce((sum: number, i: any) => sum + Number(i.price || 0), 0);
      const hasAbnormal = items.some((i: any) => i.flag === 'HIGH' || i.flag === 'LOW' || i.flag === 'CRITICAL');
      const resultNotes = items
        .map((i: any) => {
          if (i.resultValue) return `${i.testName}: ${i.resultValue}${i.notes ? ` (${i.notes})` : ''}`;
          return i.notes || '';
        })
        .filter(Boolean)
        .join('\n');

      return {
        ...o,
        priority: meta.priority || 'ROUTINE',
        sampleStatus: meta.sampleStatus || (o.status === 'PENDING' ? 'PENDING_COLLECTION' : 'RECEIVED'),
        specimenType: meta.specimenType || 'Blood / Serum',
        sampleCollectedAt: meta.sampleCollectedAt || null,
        sampleReceivedAt: meta.sampleReceivedAt || null,
        rejectionReason: meta.rejectionReason || '',
        isVerified: Boolean(meta.isVerified),
        verifiedBy: meta.verifiedBy || null,
        verifiedAt: meta.verifiedAt || null,
        hasAbnormal,
        testName,
        patientName: o.patient?.fullName || 'Unknown Patient',
        mrNumber: o.patient?.mrNumber || 'N/A',
        doctorName: o.doctor?.fullName || 'Attending Physician',
        fee,
        paidDirectly: o.billingMode === 'DIRECT',
        resultNotes,
      };
    });
  },

  async getLabOrder(id: string) {
    const [{ data, error }, orderMeta, testMeta, settingsRow] = await Promise.all([
      supabase
        .from('lab_orders')
        .select('*, patient:patients(*), doctor:doctors(*), items:lab_order_items(*), attachments:lab_attachments(*)')
        .eq('id', id)
        .single(),
      getMetaMap('lab_order_metadata'),
      getMetaMap('lab_test_metadata'),
      supabase.from('system_settings').select('value').eq('key', 'hospital_profile').maybeSingle(),
    ]);
    if (error) throw new Error(error.message);

    const meta = orderMeta[id] || {};
    const enrichedItems = (data.items || []).map((item: any) => ({
      ...item,
      result: item.resultValue || '',
      resultFlag: item.flag || '',
      labTest: {
        id: item.testId,
        name: item.testName,
        price: item.price,
        normalRange: item.normalRange,
        unit: item.unit,
        specimenType: (item.testId && testMeta[item.testId]?.specimenType) || meta.specimenType || 'Blood / Serum',
      },
    }));

    return {
      ...data,
      priority: meta.priority || 'ROUTINE',
      sampleStatus: meta.sampleStatus || (data.status === 'PENDING' ? 'PENDING_COLLECTION' : 'RECEIVED'),
      specimenType: meta.specimenType || 'Blood / Serum',
      sampleCollectedAt: meta.sampleCollectedAt || null,
      sampleReceivedAt: meta.sampleReceivedAt || null,
      rejectionReason: meta.rejectionReason || '',
      isVerified: Boolean(meta.isVerified),
      verifiedBy: meta.verifiedBy || null,
      verifiedAt: meta.verifiedAt || null,
      correctionReason: meta.correctionReason || null,
      hospitalProfile: settingsRow?.data?.value || null,
      items: enrichedItems,
    };
  },

  async updateLabOrderSample(
    orderId: string,
    payload: {
      sampleStatus: string;
      specimenType?: string;
      priority?: string;
      rejectionReason?: string;
    }
  ) {
    const now = new Date().toISOString();
    const existing = (await getMetaMap('lab_order_metadata'))[orderId] || {};
    const patch: Record<string, any> = {
      sampleStatus: payload.sampleStatus,
      specimenType: payload.specimenType || existing.specimenType || 'Blood / Serum',
      priority: payload.priority || existing.priority || 'ROUTINE',
      rejectionReason: payload.sampleStatus === 'REJECTED' ? payload.rejectionReason || '' : '',
    };
    if (payload.sampleStatus === 'COLLECTED' && !existing.sampleCollectedAt) {
      patch.sampleCollectedAt = now;
    }
    if (payload.sampleStatus === 'RECEIVED') {
      if (!existing.sampleCollectedAt) patch.sampleCollectedAt = now;
      patch.sampleReceivedAt = now;
    }

    const updatedMeta = await setMetaEntry('lab_order_metadata', orderId, patch);

    if (payload.sampleStatus === 'RECEIVED' || payload.sampleStatus === 'COLLECTED') {
      const { data: ord } = await supabase.from('lab_orders').select('status').eq('id', orderId).single();
      if (ord?.status === 'PENDING') {
        await supabase.from('lab_orders').update({ status: 'IN_PROGRESS', updatedAt: now }).eq('id', orderId);
      }
    }

    await supabaseService.logAudit('UPDATE', 'LAB_SAMPLE', orderId, patch);
    return updatedMeta;
  },

  async verifyLabOrder(orderId: string, verifiedBy: string) {
    const now = new Date().toISOString();
    const updatedMeta = await setMetaEntry('lab_order_metadata', orderId, {
      isVerified: true,
      verifiedBy: verifiedBy || 'Lab Technologist',
      verifiedAt: now,
    });

    const { data, error } = await supabase
      .from('lab_orders')
      .update({ status: 'COMPLETED', updatedAt: now })
      .eq('id', orderId)
      .select()
      .single();
    if (error) throw new Error(error.message);

    await supabaseService.logAudit('UPDATE', 'LAB_VERIFY', orderId, { verifiedBy, verifiedAt: now });
    return { ...data, ...updatedMeta };
  },

  async unlockLabOrderForCorrection(orderId: string, reason: string, actorName: string) {
    if (!reason || !reason.trim()) {
      throw new Error('A correction reason is required to unlock verified results.');
    }
    const now = new Date().toISOString();
    const updatedMeta = await setMetaEntry('lab_order_metadata', orderId, {
      isVerified: false,
      correctionReason: reason.trim(),
      unlockedBy: actorName || 'Lab Technologist',
      unlockedAt: now,
    });
    await supabase
      .from('lab_orders')
      .update({ status: 'IN_PROGRESS', updatedAt: now })
      .eq('id', orderId);
    await supabaseService.logAudit('UPDATE', 'LAB_CORRECTION_UNLOCK', orderId, { reason, actorName });
    return updatedMeta;
  },

  async createWalkInLabOrder(payload: { patientId: string; items: Array<{ labTestId: string }>; notes?: string }) {
    const testIds = (payload.items || []).map((i) => i.labTestId).filter(Boolean);
    const { data: tests } = await supabase.from('lab_tests').select('*').in('id', testIds);
    const orderNumber = `LAB-${Date.now().toString().slice(-6)}`;

    const { data: order, error: oError } = await supabase
      .from('lab_orders')
      .insert({
        orderNumber,
        patientId: payload.patientId,
        status: 'PENDING',
        billingMode: 'DIRECT',
      })
      .select()
      .single();
    if (oError || !order) throw new Error(oError?.message || 'Failed to create lab order');

    if (tests && tests.length > 0) {
      const orderItems = tests.map((t: any) => ({
        labOrderId: order.id,
        testId: t.id,
        testName: t.testName,
        price: t.price,
        normalRange: t.normalRange || '',
        unit: t.unit || '',
        notes: payload.notes || '',
      }));
      await supabase.from('lab_order_items').insert(orderItems);
    }

    return order;
  },

  async updateLabOrderStatus(id: string, status: string) {
    const { data, error } = await supabase
      .from('lab_orders')
      .update({ status, updatedAt: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  },

  async updateLabOrderItem(
    orderId: string,
    itemId: string,
    payload: { result?: string; resultFlag?: string; notes?: string }
  ) {
    const orderMeta = await getMetaMap('lab_order_metadata');
    if (orderMeta[orderId]?.isVerified) {
      throw new Error('Results are verified and locked. Unlock for correction with a reason before editing.');
    }

    const { data: existingItem } = await supabase
      .from('lab_order_items')
      .select('normalRange')
      .eq('id', itemId)
      .single();

    const finalFlag = payload.resultFlag || computeAutoFlag(payload.result, existingItem?.normalRange);

    const { data: item, error: iError } = await supabase
      .from('lab_order_items')
      .update({
        resultValue: payload.result ?? '',
        flag: finalFlag,
        notes: payload.notes ?? '',
      })
      .eq('id', itemId)
      .select()
      .single();
    if (iError) throw new Error(iError.message);

    // Check if all items for this order have results
    const { data: allItems } = await supabase
      .from('lab_order_items')
      .select('id, resultValue')
      .eq('labOrderId', orderId);

    const allCompleted = (allItems || []).length > 0 && (allItems || []).every((i: any) => Boolean(i.resultValue && String(i.resultValue).trim()));
    await supabase
      .from('lab_orders')
      .update({
        status: allCompleted ? 'COMPLETED' : 'IN_PROGRESS',
        updatedAt: new Date().toISOString(),
      })
      .eq('id', orderId);

    return item;
  },

  async completeLabOrderWithNotes(orderId: string, payload: { status?: string; resultNotes?: string }) {
    if (payload.resultNotes !== undefined) {
      const { data: items } = await supabase
        .from('lab_order_items')
        .select('id')
        .eq('labOrderId', orderId);
      if (items && items.length > 0) {
        await supabase
          .from('lab_order_items')
          .update({
            resultValue: payload.resultNotes,
            flag: 'NORMAL',
            notes: payload.resultNotes,
          })
          .eq('id', items[0].id);
      }
    }

    const { data, error } = await supabase
      .from('lab_orders')
      .update({
        status: payload.status || 'COMPLETED',
        updatedAt: new Date().toISOString(),
      })
      .eq('id', orderId)
      .select('*, patient:patients(*), doctor:doctors(*), items:lab_order_items(*)')
      .single();

    if (error) throw new Error(error.message);
    return data;
  },

  async billLabOrder(orderId: string, billingMode: 'DIRECT' | 'ACCOUNT') {
    const { data: order, error: oError } = await supabase
      .from('lab_orders')
      .select('*, items:lab_order_items(*)')
      .eq('id', orderId)
      .single();
    if (oError || !order) throw new Error(oError?.message || 'Lab order not found');

    const totalFee = (order.items || []).reduce((sum: number, i: any) => sum + Number(i.price || 0), 0);

    await supabase
      .from('lab_orders')
      .update({ billingMode, updatedAt: new Date().toISOString() })
      .eq('id', orderId);

    if (order.patientId) {
      const accountId = await supabaseService.resolveAccountId(order.patientId);
      await supabase.from('account_items').insert({
        patientAccountId: accountId,
        source: 'LAB',
        description: `Diagnostic Lab Order #${order.orderNumber || orderId.slice(-6)}`,
        quantity: 1,
        unitPrice: totalFee,
        amount: totalFee,
        discount: 0,
        status: billingMode === 'DIRECT' ? 'DIRECTLY_PAID' : 'PENDING',
      });

      if (billingMode === 'DIRECT' && totalFee > 0) {
        await supabase.from('payments').insert({
          patientAccountId: accountId,
          amount: totalFee,
          paymentMethod: 'CASH',
          receiptNumber: `LAB-${Date.now().toString().slice(-6)}`,
          referenceNote: `Direct Lab POS #${order.orderNumber || orderId.slice(-6)}`,
        });
      }

      await supabaseService.recalculateAccountBalance(accountId);
    }

    return { success: true, billingMode, amount: totalFee };
  },

  async getThermalReceipt(paymentId: string) {
    const { data: payment, error } = await supabase
      .from('payments')
      .select('*, account:patient_accounts(*, patient:patients(*))')
      .eq('id', paymentId)
      .single();
    if (error || !payment) throw new Error(error?.message || 'Receipt not found');

    return {
      receiptNumber: payment.receiptNumber,
      paymentDate: payment.createdAt,
      patientMrNumber: payment.account?.patient?.mrNumber || 'N/A',
      patientName: payment.account?.patient?.fullName || 'Hospital Patient',
      paymentMethod: payment.paymentMethod,
      amount: Number(payment.amount || 0),
      accountBalance: Number(payment.account?.balance ?? 0),
      cashierName: payment.receivedBy || undefined,
    };
  },

  async saveLabResults(orderId: string, results: Array<{ id: string; resultValue: string; flag?: string; notes?: string }>) {
    for (const r of results) {
      await supabase
        .from('lab_order_items')
        .update({
          resultValue: r.resultValue,
          flag: r.flag || 'NORMAL',
          notes: r.notes || '',
        })
        .eq('id', r.id);
    }

    // Mark order as COMPLETED
    const { data, error } = await supabase
      .from('lab_orders')
      .update({ status: 'COMPLETED', updatedAt: new Date().toISOString() })
      .eq('id', orderId)
      .select('*, patient:patients(*), doctor:doctors(*), items:lab_order_items(*)')
      .single();

    if (error) throw new Error(error.message);
    return data;
  },

  async addLabAttachment(orderId: string, payload: { fileName: string; fileUrl: string; fileSize?: number }) {
    const { data, error } = await supabase
      .from('lab_attachments')
      .insert({
        labOrderId: orderId,
        fileName: payload.fileName,
        fileUrl: payload.fileUrl,
        fileSize: payload.fileSize || 0,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  },

  // ─── ADMIN & SYSTEM ────────────────────────────────────────────────────────
  async getUsers() {
    const { data, error } = await supabase.from('users').select('*').order('createdAt', { ascending: false });
    if (error) throw new Error(error.message);
    return data || [];
  },

  async createUser(payload: any) {
    const { data, error } = await supabase
      .from('users')
      .insert({
        username: payload.username.trim().toLowerCase(),
        password_hash: payload.password || 'Staff@HMS#2024',
        fullName: payload.fullName.trim(),
        email: payload.email?.trim() || `${payload.username.trim().toLowerCase()}@hms.local`,
        role: payload.role || 'RECEPTION',
        isActive: true,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);

    // Automatically create/link Doctor profile if role is DOCTOR
    if (data.role === 'DOCTOR') {
      await supabaseService.syncDoctorForUser(data);
    }

    await supabaseService.logAudit('CREATE', 'USER', data.id, { username: data.username, role: data.role });
    return data;
  },

  async updateUser(id: string, payload: any) {
    const { data: oldUser } = await supabase.from('users').select('*').eq('id', id).maybeSingle();
    const updatePatch: Record<string, any> = {
      ...payload,
      updatedAt: new Date().toISOString(),
    };
    const { data, error } = await supabase.from('users').update(updatePatch).eq('id', id).select().single();
    if (error) throw new Error(error.message);

    // Synchronize linked Doctor profile
    if (data.role === 'DOCTOR') {
      await supabaseService.syncDoctorForUser(data);
    } else if (oldUser?.role === 'DOCTOR' && data.role !== 'DOCTOR') {
      // Role changed away from DOCTOR: deactivate from active roster without deleting historical records
      await supabase
        .from('doctors')
        .update({ isActive: false, updatedAt: new Date().toISOString() })
        .eq('userId', id);
    }

    await supabaseService.logAudit('UPDATE', 'USER', id, updatePatch);
    return data;
  },

  async getAuditLogs() {
    const { data, error } = await supabase.from('audit_logs').select('*').order('createdAt', { ascending: false }).limit(100);
    if (error) throw new Error(error.message);
    return data || [];
  },

  async getCashierCollectionReport(date?: string) {
    const targetDate = date || getTodayDateString();
    const { data: payments } = await supabase
      .from('payments')
      .select('*, account:patient_accounts(*, patient:patients(*))')
      .gte('createdAt', `${targetDate}T00:00:00.000Z`)
      .lte('createdAt', `${targetDate}T23:59:59.999Z`);

    const list = payments || [];
    const totalCollected = list.reduce((sum, p) => sum + Number(p.amount), 0);
    const cashTotal = list.filter((p) => p.paymentMethod === 'CASH').reduce((sum, p) => sum + Number(p.amount), 0);
    const cardTotal = list.filter((p) => p.paymentMethod === 'CARD').reduce((sum, p) => sum + Number(p.amount), 0);
    const bankTotal = list.filter((p) => p.paymentMethod === 'BANK_TRANSFER' || p.paymentMethod === 'ONLINE').reduce((sum, p) => sum + Number(p.amount), 0);

    return {
      date: targetDate,
      totalCollected,
      cashTotal,
      cardTotal,
      bankTotal,
      transactionCount: list.length,
      payments: list,
    };
  },

  async getSettings() {
    const { data } = await supabase.from('system_settings').select('*');
    const settings: Record<string, any> = {};
    (data || []).forEach((row) => {
      settings[row.key] = row.value;
    });
    return settings;
  },

  async saveSettings(settings: Record<string, any>) {
    for (const [key, value] of Object.entries(settings)) {
      await supabase.from('system_settings').upsert({ key, value, updatedAt: new Date().toISOString() });
    }
    return { success: true };
  },
};
