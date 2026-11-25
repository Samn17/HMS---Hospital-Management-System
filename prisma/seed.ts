import { PrismaClient, RentMode, BedStatus, UserStatus } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  console.log('--- Starting HMS Database Seed ---');

  // 1. Permissions
  const permissionsList = [
    // Patients
    { action: 'patients:create', label: 'Create Patients' },
    { action: 'patients:read', label: 'View Patients' },
    { action: 'patients:update', label: 'Update Patients' },

    // Appointments
    { action: 'appointments:create', label: 'Create Appointments' },
    { action: 'appointments:read', label: 'View Appointments' },
    { action: 'appointments:update', label: 'Update Appointments' },
    { action: 'appointments:cancel', label: 'Cancel Appointments' },

    // Visits
    { action: 'visits:create', label: 'Create Clinical Visits' },
    { action: 'visits:update', label: 'Update Clinical Visits' },
    { action: 'visits:read', label: 'View Clinical Visits' },

    // Prescriptions
    { action: 'prescriptions:create', label: 'Create Prescriptions' },
    { action: 'prescriptions:read', label: 'View Prescriptions' },

    // Lab Orders & Tests
    { action: 'lab-orders:create', label: 'Create Lab Orders' },
    { action: 'lab-orders:read', label: 'View Lab Orders' },
    { action: 'lab-orders:update', label: 'Update Lab Orders' },
    { action: 'lab-orders:bill', label: 'Bill Lab Orders' },
    { action: 'lab-tests:manage', label: 'Manage Lab Test Catalog' },

    // Pharmacy
    { action: 'pharmacy:sell', label: 'Pharmacy POS Sell' },
    { action: 'pharmacy:stock', label: 'Pharmacy Stock Management' },
    { action: 'pharmacy:read', label: 'View Pharmacy Catalog & Alerts' },

    // Admissions
    { action: 'admissions:create', label: 'Admit Patients' },
    { action: 'admissions:update', label: 'Update Admissions & Transfer' },
    { action: 'admissions:read', label: 'View Admissions' },

    // Billing
    { action: 'billing:read', label: 'View Billing Accounts & Items' },
    { action: 'billing:collect', label: 'Collect Payments' },
    { action: 'billing:discount', label: 'Apply Discounts' },
    { action: 'billing:refund', label: 'Process Refunds' },
    { action: 'billing:checkout', label: 'Discharge & Final Settlement' },

    // Reports
    { action: 'reports:read', label: 'View All System Reports' },
    { action: 'reports:own', label: 'View Own Departmental Reports' },

    // Management
    { action: 'users:manage', label: 'Manage Staff Users' },
    { action: 'doctors:manage', label: 'Manage Doctor Profiles & Schedules' },
    { action: 'settings:manage', label: 'Manage System Settings' },
    { action: 'audit:read', label: 'View System Audit Logs' },
  ];

  const dbPermissions = new Map<string, string>();
  for (const perm of permissionsList) {
    const created = await prisma.permission.upsert({
      where: { action: perm.action },
      update: { label: perm.label },
      create: { action: perm.action, label: perm.label },
    });
    dbPermissions.set(created.action, created.id);
  }
  console.log(`Seeded ${dbPermissions.size} permissions`);

  // 2. Roles & Permissions Mapping
  const rolePermissionMap: Record<string, { displayName: string; permissions: string[] }> = {
    ADMIN: {
      displayName: 'System Administrator',
      permissions: permissionsList.map(p => p.action), // ALL permissions
    },
    RECEPTION: {
      displayName: 'Reception Desk',
      permissions: [
        'patients:create',
        'patients:read',
        'patients:update',
        'appointments:create',
        'appointments:read',
        'appointments:update',
        'appointments:cancel',
        'admissions:create',
        'admissions:update',
        'admissions:read',
        'billing:read',
        'billing:collect',
        'billing:checkout',
        'reports:own',
      ],
    },
    DOCTOR: {
      displayName: 'Consultant / Medical Doctor',
      permissions: [
        'patients:read',
        'appointments:read',
        'appointments:update',
        'visits:create',
        'visits:update',
        'visits:read',
        'prescriptions:create',
        'prescriptions:read',
        'lab-orders:create',
        'lab-orders:read',
        'admissions:create',
      ],
    },
    LAB: {
      displayName: 'Laboratory Technician',
      permissions: [
        'patients:read',
        'lab-orders:read',
        'lab-orders:update',
        'lab-orders:bill',
        'lab-orders:create',
        'lab-tests:manage',
        'reports:own',
      ],
    },
    PHARMACY: {
      displayName: 'Pharmacy Dispenser',
      permissions: [
        'patients:read',
        'prescriptions:read',
        'pharmacy:sell',
        'pharmacy:stock',
        'pharmacy:read',
        'reports:own',
      ],
    },
  };

  const dbRoles = new Map<string, string>();
  for (const [roleName, info] of Object.entries(rolePermissionMap)) {
    const role = await prisma.role.upsert({
      where: { name: roleName },
      update: { displayName: info.displayName },
      create: { name: roleName, displayName: info.displayName },
    });
    dbRoles.set(roleName, role.id);

    // Sync permissions for this role
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    for (const permAction of info.permissions) {
      const permId = dbPermissions.get(permAction);
      if (permId) {
        await prisma.rolePermission.create({
          data: {
            roleId: role.id,
            permissionId: permId,
          },
        });
      }
    }
  }
  console.log(`Seeded ${dbRoles.size} roles and permission relationships`);

  // 3. Admin User
  const adminRoleId = dbRoles.get('ADMIN')!;
  const adminPasswordHash = await argon2.hash('Admin@HMS#2024');
  const adminUser = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {
      passwordHash: adminPasswordHash,
      roleId: adminRoleId,
      status: UserStatus.ACTIVE,
    },
    create: {
      username: 'admin',
      fullName: 'System Administrator',
      email: 'admin@hms.local',
      passwordHash: adminPasswordHash,
      roleId: adminRoleId,
      status: UserStatus.ACTIVE,
      mustChangePassword: true,
    },
  });
  console.log(`Seeded admin user: ${adminUser.username}`);

  // 4. System Settings (Singleton id=1)
  await prisma.systemSettings.upsert({
    where: { id: 1 },
    update: {
      hospitalName: 'HMS City Hospital',
      hospitalAddress: 'Main Healthcare Boulevard, Karachi',
      hospitalPhone: '+92 21 35000000',
      timezone: 'Asia/Karachi',
      rentMode: RentMode.HOURS_24,
      rentCompletedPeriodsOnly: true,
      nearExpiryDays: 90,
      lowStockGlobalThreshold: 20,
      checkoutRequiresZeroBalance: true,
      taxEnabled: false,
    },
    create: {
      id: 1,
      hospitalName: 'HMS City Hospital',
      hospitalAddress: 'Main Healthcare Boulevard, Karachi',
      hospitalPhone: '+92 21 35000000',
      timezone: 'Asia/Karachi',
      rentMode: RentMode.HOURS_24,
      rentCompletedPeriodsOnly: true,
      nearExpiryDays: 90,
      lowStockGlobalThreshold: 20,
      checkoutRequiresZeroBalance: true,
      taxEnabled: false,
    },
  });
  console.log('Seeded SystemSettings singleton');

  // 5. Sample Doctors and User Accounts
  const doctorRoleId = dbRoles.get('DOCTOR')!;
  const doctorAccounts = [
    {
      username: 'dr.ahmed',
      fullName: 'Dr. Tariq Ahmed',
      email: 'dr.ahmed@hms.local',
      specialization: 'General Medicine',
      qualifications: 'MBBS, FCPS',
      fee: '2000.00',
      schedules: [
        { dayOfWeek: 1, startTime: '09:00', endTime: '13:00', slotDurationMinutes: 15, maxAppointments: 16 },
        { dayOfWeek: 2, startTime: '09:00', endTime: '13:00', slotDurationMinutes: 15, maxAppointments: 16 },
        { dayOfWeek: 3, startTime: '09:00', endTime: '13:00', slotDurationMinutes: 15, maxAppointments: 16 },
        { dayOfWeek: 4, startTime: '09:00', endTime: '13:00', slotDurationMinutes: 15, maxAppointments: 16 },
        { dayOfWeek: 5, startTime: '09:00', endTime: '13:00', slotDurationMinutes: 15, maxAppointments: 16 },
      ],
    },
    {
      username: 'dr.fatima',
      fullName: 'Dr. Fatima Zahra',
      email: 'dr.fatima@hms.local',
      specialization: 'Cardiology',
      qualifications: 'MBBS, MRCP (Cardiology)',
      fee: '3000.00',
      schedules: [
        { dayOfWeek: 1, startTime: '14:00', endTime: '18:00', slotDurationMinutes: 20, maxAppointments: 12 },
        { dayOfWeek: 3, startTime: '14:00', endTime: '18:00', slotDurationMinutes: 20, maxAppointments: 12 },
        { dayOfWeek: 5, startTime: '14:00', endTime: '18:00', slotDurationMinutes: 20, maxAppointments: 12 },
      ],
    },
    {
      username: 'dr.kamran',
      fullName: 'Dr. Kamran Malik',
      email: 'dr.kamran@hms.local',
      specialization: 'Pediatrics',
      qualifications: 'MBBS, DCH, MCPS',
      fee: '2500.00',
      schedules: [
        { dayOfWeek: 2, startTime: '10:00', endTime: '14:00', slotDurationMinutes: 15, maxAppointments: 16 },
        { dayOfWeek: 4, startTime: '10:00', endTime: '14:00', slotDurationMinutes: 15, maxAppointments: 16 },
        { dayOfWeek: 6, startTime: '10:00', endTime: '14:00', slotDurationMinutes: 15, maxAppointments: 16 },
      ],
    },
  ];

  const defaultDoctorPassword = await argon2.hash('Doctor@HMS#2024');
  for (const doc of doctorAccounts) {
    const user = await prisma.user.upsert({
      where: { username: doc.username },
      update: {
        fullName: doc.fullName,
        email: doc.email,
        roleId: doctorRoleId,
      },
      create: {
        username: doc.username,
        fullName: doc.fullName,
        email: doc.email,
        passwordHash: defaultDoctorPassword,
        roleId: doctorRoleId,
        status: UserStatus.ACTIVE,
        mustChangePassword: false,
      },
    });

    const doctor = await prisma.doctor.upsert({
      where: { userId: user.id },
      update: {
        fullName: doc.fullName,
        specialization: doc.specialization,
        qualifications: doc.qualifications,
        consultationFee: doc.fee,
      },
      create: {
        userId: user.id,
        fullName: doc.fullName,
        specialization: doc.specialization,
        qualifications: doc.qualifications,
        consultationFee: doc.fee,
      },
    });

    await prisma.doctorSchedule.deleteMany({ where: { doctorId: doctor.id } });
    for (const sch of doc.schedules) {
      await prisma.doctorSchedule.create({
        data: {
          doctorId: doctor.id,
          dayOfWeek: sch.dayOfWeek,
          startTime: sch.startTime,
          endTime: sch.endTime,
          slotDurationMinutes: sch.slotDurationMinutes,
          maxAppointments: sch.maxAppointments,
        },
      });
    }
  }
  console.log('Seeded sample doctors and schedules');

  // 6. Sample Staff: Reception, Lab, Pharmacy
  const receptionRoleId = dbRoles.get('RECEPTION')!;
  const labRoleId = dbRoles.get('LAB')!;
  const pharmacyRoleId = dbRoles.get('PHARMACY')!;
  const staffPassword = await argon2.hash('Staff@HMS#2024');

  await prisma.user.upsert({
    where: { username: 'reception' },
    update: { roleId: receptionRoleId },
    create: {
      username: 'reception',
      fullName: 'Ayesha Khan',
      email: 'reception@hms.local',
      passwordHash: staffPassword,
      roleId: receptionRoleId,
      status: UserStatus.ACTIVE,
      mustChangePassword: false,
    },
  });

  await prisma.user.upsert({
    where: { username: 'lab_tech' },
    update: { roleId: labRoleId },
    create: {
      username: 'lab_tech',
      fullName: 'Bilal Siddiqui',
      email: 'lab@hms.local',
      passwordHash: staffPassword,
      roleId: labRoleId,
      status: UserStatus.ACTIVE,
      mustChangePassword: false,
    },
  });

  await prisma.user.upsert({
    where: { username: 'pharmacist' },
    update: { roleId: pharmacyRoleId },
    create: {
      username: 'pharmacist',
      fullName: 'Zainab Noor',
      email: 'pharmacy@hms.local',
      passwordHash: staffPassword,
      roleId: pharmacyRoleId,
      status: UserStatus.ACTIVE,
      mustChangePassword: false,
    },
  });
  console.log('Seeded sample staff users (reception, lab_tech, pharmacist)');

  // 7. Sample Lab Tests
  const labTests = [
    { code: 'CBC', name: 'Complete Blood Count (CBC)', category: 'Hematology', normalRange: '4.5 - 11.0 x10^9/L', unit: '/uL', price: '1200.00' },
    { code: 'LIPID', name: 'Lipid Profile', category: 'Biochemistry', normalRange: 'Cholesterol < 200 mg/dL', unit: 'mg/dL', price: '2500.00' },
    { code: 'BSF', name: 'Blood Sugar Fasting', category: 'Biochemistry', normalRange: '70 - 100 mg/dL', unit: 'mg/dL', price: '400.00' },
    { code: 'LFT', name: 'Liver Function Test (LFT)', category: 'Biochemistry', normalRange: 'ALT: 7 - 56 U/L', unit: 'U/L', price: '2200.00' },
    { code: 'RFT', name: 'Renal Function Test (RFT)', category: 'Biochemistry', normalRange: 'Creatinine: 0.6 - 1.2 mg/dL', unit: 'mg/dL', price: '1800.00' },
    { code: 'URINE-RE', name: 'Urine Routine Examination', category: 'Clinical Pathology', normalRange: 'Normal', unit: 'N/A', price: '600.00' },
    { code: 'HBA1C', name: 'Glycated Hemoglobin (HbA1c)', category: 'Biochemistry', normalRange: '< 5.7 %', unit: '%', price: '2000.00' },
    { code: 'CRP', name: 'C-Reactive Protein (Quantitative)', category: 'Serology', normalRange: '< 5.0 mg/L', unit: 'mg/L', price: '1500.00' },
  ];

  for (const test of labTests) {
    await prisma.labTest.upsert({
      where: { code: test.code },
      update: { name: test.name, category: test.category, normalRange: test.normalRange, unit: test.unit, price: test.price },
      create: test,
    });
  }
  console.log(`Seeded ${labTests.length} sample lab tests`);

  // 8. Sample Rooms & Beds
  const roomsData = [
    {
      name: 'General Ward Male',
      type: 'WARD',
      floor: '1st Floor',
      beds: [
        { bedNumber: 'GWM-01', dailyRate: '1500.00' },
        { bedNumber: 'GWM-02', dailyRate: '1500.00' },
        { bedNumber: 'GWM-03', dailyRate: '1500.00' },
        { bedNumber: 'GWM-04', dailyRate: '1500.00' },
      ],
    },
    {
      name: 'General Ward Female',
      type: 'WARD',
      floor: '1st Floor',
      beds: [
        { bedNumber: 'GWF-01', dailyRate: '1500.00' },
        { bedNumber: 'GWF-02', dailyRate: '1500.00' },
        { bedNumber: 'GWF-03', dailyRate: '1500.00' },
        { bedNumber: 'GWF-04', dailyRate: '1500.00' },
      ],
    },
    {
      name: 'Executive Suite Room 201',
      type: 'PRIVATE',
      floor: '2nd Floor',
      beds: [
        { bedNumber: '201-A', dailyRate: '8000.00' },
      ],
    },
    {
      name: 'Semi-Private Room 202',
      type: 'SEMI-PRIVATE',
      floor: '2nd Floor',
      beds: [
        { bedNumber: '202-A', dailyRate: '4500.00' },
        { bedNumber: '202-B', dailyRate: '4500.00' },
      ],
    },
  ];

  for (const roomInfo of roomsData) {
    let room = await prisma.room.findFirst({ where: { name: roomInfo.name } });
    if (!room) {
      room = await prisma.room.create({
        data: {
          name: roomInfo.name,
          type: roomInfo.type,
          floor: roomInfo.floor,
        },
      });
    }

    for (const b of roomInfo.beds) {
      await prisma.bed.upsert({
        where: {
          roomId_bedNumber: {
            roomId: room.id,
            bedNumber: b.bedNumber,
          },
        },
        update: { dailyRate: b.dailyRate },
        create: {
          roomId: room.id,
          bedNumber: b.bedNumber,
          dailyRate: b.dailyRate,
          status: BedStatus.AVAILABLE,
        },
      });
    }
  }
  console.log('Seeded sample rooms and beds');

  // 9. Sample Medicines and Batches
  const medicinesData = [
    {
      name: 'Panadol 500mg',
      genericName: 'Paracetamol',
      category: 'Analgesics',
      unit: 'Tablets',
      lowStockThreshold: 50,
      batch: { batchNumber: 'B-PAN-2024A', expiryDate: new Date('2026-06-30'), quantity: 500, costPrice: '2.50', sellPrice: '4.00' },
    },
    {
      name: 'Augmentin 625mg',
      genericName: 'Amoxicillin + Clavulanic Acid',
      category: 'Antibiotics',
      unit: 'Tablets',
      lowStockThreshold: 30,
      batch: { batchNumber: 'B-AUG-2024B', expiryDate: new Date('2025-12-31'), quantity: 150, costPrice: '45.00', sellPrice: '65.00' },
    },
    {
      name: 'Omeprazole 20mg (Risek)',
      genericName: 'Omeprazole',
      category: 'Gastrointestinal',
      unit: 'Capsules',
      lowStockThreshold: 40,
      batch: { batchNumber: 'B-RSK-2024C', expiryDate: new Date('2026-03-31'), quantity: 200, costPrice: '18.00', sellPrice: '28.00' },
    },
    {
      name: 'Brufen 400mg',
      genericName: 'Ibuprofen',
      category: 'NSAID',
      unit: 'Tablets',
      lowStockThreshold: 30,
      batch: { batchNumber: 'B-BRU-2024D', expiryDate: new Date('2025-10-31'), quantity: 300, costPrice: '5.00', sellPrice: '8.50' },
    },
    {
      name: 'Ceftriaxone 1g Injection',
      genericName: 'Ceftriaxone Sodium',
      category: 'Antibiotics / Injectable',
      unit: 'Vial',
      lowStockThreshold: 20,
      batch: { batchNumber: 'B-CEF-2024E', expiryDate: new Date('2026-08-31'), quantity: 80, costPrice: '180.00', sellPrice: '250.00' },
    },
    {
      name: 'Loprin 75mg',
      genericName: 'Aspirin',
      category: 'Cardiovascular',
      unit: 'Tablets',
      lowStockThreshold: 50,
      batch: { batchNumber: 'B-LOP-2024F', expiryDate: new Date('2026-01-31'), quantity: 400, costPrice: '2.00', sellPrice: '3.50' },
    },
  ];

  for (const medData of medicinesData) {
    let med = await prisma.medicine.findFirst({ where: { name: medData.name } });
    if (!med) {
      med = await prisma.medicine.create({
        data: {
          name: medData.name,
          genericName: medData.genericName,
          category: medData.category,
          unit: medData.unit,
          lowStockThreshold: medData.lowStockThreshold,
        },
      });
    }

    const existingBatch = await prisma.stockBatch.findFirst({
      where: {
        medicineId: med.id,
        batchNumber: medData.batch.batchNumber,
      },
    });

    if (!existingBatch) {
      const createdBatch = await prisma.stockBatch.create({
        data: {
          medicineId: med.id,
          batchNumber: medData.batch.batchNumber,
          expiryDate: medData.batch.expiryDate,
          quantity: medData.batch.quantity,
          costPrice: medData.batch.costPrice,
          sellPrice: medData.batch.sellPrice,
          receivedById: adminUser.id,
        },
      });

      await prisma.stockMovement.create({
        data: {
          medicineId: med.id,
          batchId: createdBatch.id,
          type: 'IN',
          quantity: medData.batch.quantity,
          reference: 'INITIAL_SEED',
          notes: 'Initial inventory intake',
          createdById: adminUser.id,
        },
      });
    }
  }
  console.log(`Seeded ${medicinesData.length} medicines and inventory batches`);

  // 10. Sample Patients with MR Number sequence
  const samplePatients = [
    {
      fullName: 'Muhammad Usman',
      cnic: '42101-1234567-1',
      phone: '03001234567',
      dob: new Date('1988-04-15'),
      gender: 'Male',
      bloodGroup: 'B+',
      address: 'House 42, Block 5, Gulshan-e-Iqbal, Karachi',
      allergies: 'Penicillin allergy',
    },
    {
      fullName: 'Saima Bano',
      cnic: '42201-7654321-2',
      phone: '03219876543',
      dob: new Date('1994-09-22'),
      gender: 'Female',
      bloodGroup: 'O+',
      address: 'Flat 302, Al-Razi Heights, PECHS, Karachi',
      allergies: 'None',
    },
    {
      fullName: 'Abdul Rehman',
      cnic: '42301-9988776-3',
      phone: '03334567890',
      dob: new Date('1965-11-05'),
      gender: 'Male',
      bloodGroup: 'A+',
      address: 'Street 14, Phase 2, DHA, Karachi',
      allergies: 'Sulfa drugs',
    },
  ];

  for (const patientData of samplePatients) {
    const existing = await prisma.patient.findFirst({
      where: { cnic: patientData.cnic },
    });

    if (!existing) {
      // Generate MR number via mr_sequence
      const seqRecord = await prisma.mrSequence.create({ data: {} });
      const mrNumber = `MR-${String(seqRecord.id).padStart(6, '0')}`;

      const patient = await prisma.patient.create({
        data: {
          mrNumber,
          fullName: patientData.fullName,
          cnic: patientData.cnic,
          phone: patientData.phone,
          dob: patientData.dob,
          gender: patientData.gender,
          bloodGroup: patientData.bloodGroup,
          address: patientData.address,
          allergies: patientData.allergies,
          createdById: adminUser.id,
        },
      });

      // Initialize PatientAccount
      await prisma.patientAccount.create({
        data: {
          patientId: patient.id,
        },
      });
      console.log(`Created patient: ${patient.fullName} (${patient.mrNumber})`);
    }
  }

  console.log('--- Database Seeding Completed Successfully ---');
}

main()
  .catch((e) => {
    console.error('Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
