import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import * as cookieParser from 'cookie-parser';
import * as argon2 from 'argon2';
import { RoleName, UserStatus } from '@hms/shared';
import { JwtService } from '@nestjs/jwt';
import Decimal from 'decimal.js';

describe('HMS API E2E Integration Tests', () => {
  let app: INestApplication;
  let jwtService: JwtService;

  let receptionToken: string;
  let doctor1Token: string;
  let doctor2Token: string;

  const mockAdminUser = {
    id: 'user-admin-1',
    username: 'admin',
    passwordHash: '',
    fullName: 'System Administrator',
    email: 'admin@hms.local',
    roleId: 'role-admin',
    status: UserStatus.ACTIVE,
    mustChangePassword: false,
    role: {
      id: 'role-admin',
      name: RoleName.ADMIN,
      displayName: 'Administrator',
      permissions: [],
    },
    doctor: null,
  };

  const mockReceptionUser = {
    id: 'user-rec-1',
    username: 'reception1',
    passwordHash: '',
    fullName: 'Reception Staff',
    email: 'reception@hms.local',
    roleId: 'role-reception',
    status: UserStatus.ACTIVE,
    mustChangePassword: false,
    role: {
      id: 'role-reception',
      name: RoleName.RECEPTION,
      displayName: 'Receptionist',
      permissions: [
        { permission: { action: 'patients:create' } },
        { permission: { action: 'patients:read' } },
        { permission: { action: 'patients:update' } },
        { permission: { action: 'appointments:create' } },
        { permission: { action: 'appointments:read' } },
        { permission: { action: 'appointments:update' } },
        { permission: { action: 'billing:read' } },
        { permission: { action: 'billing:collect' } },
      ],
    },
    doctor: null,
  };

  const mockDoctor1User = {
    id: 'user-doc-1',
    username: 'dr.tariq',
    passwordHash: '',
    fullName: 'Dr. Tariq Ahmed',
    email: 'dr.tariq@hms.local',
    roleId: 'role-doctor',
    status: UserStatus.ACTIVE,
    mustChangePassword: false,
    role: {
      id: 'role-doctor',
      name: RoleName.DOCTOR,
      displayName: 'Doctor',
      permissions: [
        { permission: { action: 'patients:read' } },
        { permission: { action: 'appointments:read' } },
        { permission: { action: 'visits:create' } },
      ],
    },
    doctor: { id: 'doc-profile-1' },
  };

  const mockDoctor2User = {
    id: 'user-doc-2',
    username: 'dr.ayesha',
    passwordHash: '',
    fullName: 'Dr. Ayesha Malik',
    email: 'dr.ayesha@hms.local',
    roleId: 'role-doctor',
    status: UserStatus.ACTIVE,
    mustChangePassword: false,
    role: {
      id: 'role-doctor',
      name: RoleName.DOCTOR,
      displayName: 'Doctor',
      permissions: [
        { permission: { action: 'patients:read' } },
        { permission: { action: 'appointments:read' } },
      ],
    },
    doctor: { id: 'doc-profile-2' },
  };

  const mockPatientRecord = {
    id: 'patient-test-1',
    mrNumber: 'MR-000001',
    fullName: 'Zainab Bibi',
    cnic: '42101-1111111-1',
    phone: '03001234567',
    isActive: true,
    account: { id: 'acc-test-1' },
  };

  const mockDoctorRecord = {
    id: 'doc-profile-1',
    userId: 'user-doc-1',
    fullName: 'Dr. Tariq Ahmed',
    specialization: 'Cardiology',
    consultationFee: new Decimal('2500.00'),
    isActive: true,
  };

  beforeAll(async () => {
    // Generate valid Argon2 password hash
    const hash = await argon2.hash('Admin@HMS#2024');
    mockAdminUser.passwordHash = hash;
    mockReceptionUser.passwordHash = hash;
    mockDoctor1User.passwordHash = hash;
    mockDoctor2User.passwordHash = hash;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue({
        $connect: jest.fn(),
        $disconnect: jest.fn(),
        user: {
          findUnique: jest.fn().mockImplementation(({ where }) => {
            if (where.username === 'admin' || where.id === 'user-admin-1') return Promise.resolve(mockAdminUser);
            if (where.username === 'reception1' || where.id === 'user-rec-1') return Promise.resolve(mockReceptionUser);
            if (where.username === 'dr.tariq' || where.id === 'user-doc-1') return Promise.resolve(mockDoctor1User);
            if (where.username === 'dr.ayesha' || where.id === 'user-doc-2') return Promise.resolve(mockDoctor2User);
            return Promise.resolve(null);
          }),
          update: jest.fn().mockResolvedValue(mockAdminUser),
        },
        patient: {
          findFirst: jest.fn().mockImplementation(({ where }) => {
            if (where.cnic === '42101-1111111-1') {
              return Promise.resolve(mockPatientRecord);
            }
            return Promise.resolve(null);
          }),
          findUnique: jest.fn().mockImplementation(({ where }) => {
            if (where.id === 'patient-test-1') return Promise.resolve(mockPatientRecord);
            return Promise.resolve(null);
          }),
          findMany: jest.fn().mockResolvedValue([mockPatientRecord]),
          create: jest.fn().mockResolvedValue(mockPatientRecord),
        },
        patientAccount: {
          create: jest.fn().mockResolvedValue({ id: 'acc-test-1', patientId: 'patient-test-1' }),
        },
        accountItem: {
          create: jest.fn().mockResolvedValue({ id: 'item-1' }),
        },
        mrSequence: {
          create: jest.fn().mockResolvedValue({ id: 1 }),
        },
        doctor: {
          findUnique: jest.fn().mockImplementation(({ where }) => {
            if (where.id === 'doc-profile-1') return Promise.resolve(mockDoctorRecord);
            return Promise.resolve(null);
          }),
        },
        appointment: {
          findFirst: jest.fn().mockResolvedValue(null),
          findMany: jest.fn().mockResolvedValue([]),
          create: jest.fn().mockResolvedValue({
            id: 'apt-test-1',
            patientId: 'patient-test-1',
            doctorId: 'doc-profile-1',
            appointmentDate: new Date('2026-11-01'),
            tokenNo: 1,
            status: 'BOOKED',
            doctor: mockDoctorRecord,
            patient: mockPatientRecord,
          }),
        },
        auditLog: {
          create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
        },
        $transaction: jest.fn().mockImplementation(async (cb) => {
          return cb({
            mrSequence: { create: jest.fn().mockResolvedValue({ id: 1 }) },
            patient: { create: jest.fn().mockResolvedValue(mockPatientRecord) },
            patientAccount: { create: jest.fn().mockResolvedValue({ id: 'acc-test-1' }) },
            appointment: {
              findFirst: jest.fn().mockResolvedValue(null),
              create: jest.fn().mockResolvedValue({
                id: 'apt-test-1',
                patientId: 'patient-test-1',
                doctorId: 'doc-profile-1',
                appointmentDate: new Date('2026-11-01'),
                tokenNo: 1,
                status: 'BOOKED',
                doctor: mockDoctorRecord,
                patient: mockPatientRecord,
              }),
            },
            accountItem: { create: jest.fn().mockResolvedValue({ id: 'item-1' }) },
            $queryRaw: jest.fn().mockResolvedValue([]),
          });
        }),
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());

    await app.init();

    jwtService = moduleFixture.get<JwtService>(JwtService);
    const secret = process.env.JWT_ACCESS_SECRET || 'super-secret-jwt-access-key-replace-in-production-min-32-chars';

    receptionToken = jwtService.sign(
      {
        sub: mockReceptionUser.id,
        username: mockReceptionUser.username,
        roleId: mockReceptionUser.roleId,
        roleName: mockReceptionUser.role.name,
      },
      { secret, expiresIn: '15m' },
    );

    doctor1Token = jwtService.sign(
      {
        sub: mockDoctor1User.id,
        username: mockDoctor1User.username,
        roleId: mockDoctor1User.roleId,
        roleName: mockDoctor1User.role.name,
      },
      { secret, expiresIn: '15m' },
    );

    doctor2Token = jwtService.sign(
      {
        sub: mockDoctor2User.id,
        username: mockDoctor2User.username,
        roleId: mockDoctor2User.roleId,
        roleName: mockDoctor2User.role.name,
      },
      { secret, expiresIn: '15m' },
    );
  });

  afterAll(async () => {
    await app.close();
  });

  // 1. POST /api/v1/auth/login → 200 with token
  it('1. POST /api/v1/auth/login → 200 with token', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        username: 'admin',
        password: 'Admin@HMS#2024',
      })
      .expect(200);

    expect(res.body).toHaveProperty('accessToken');
    expect(res.body).toHaveProperty('user');
    expect(res.body.user.username).toBe('admin');
    expect(res.headers['set-cookie']).toBeDefined();
  });

  // 2. GET /api/v1/auth/me without token → 401
  it('2. GET /api/v1/auth/me without token → 401', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .expect(401);

    expect(res.body.statusCode).toBe(401);
  });

  // 3. POST /api/v1/patients as Reception → 201 with MR number
  it('3. POST /api/v1/patients as Reception → 201 with MR number', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/patients')
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({
        fullName: 'Zainab Bibi',
        cnic: '42101-2222222-2',
        phone: '03001234567',
      })
      .expect(201);

    expect(res.body).toHaveProperty('mrNumber');
    expect(res.body.mrNumber).toBe('MR-000001');
  });

  // 4. POST /api/v1/patients with duplicate CNIC → 409
  it('4. POST /api/v1/patients with duplicate CNIC → 409', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/patients')
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({
        fullName: 'Duplicate Patient',
        cnic: '42101-1111111-1', // Matches mock existing
        phone: '03009999999',
      })
      .expect(409);

    expect(res.body.statusCode).toBe(409);
    expect(res.body.message).toContain('already exists');
  });

  // 5. GET /api/v1/patients/search?q=MR-000001 → 200 with results
  it('5. GET /api/v1/patients/search?q=MR-000001 → 200 with results', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/patients/search?q=MR-000001')
      .set('Authorization', `Bearer ${receptionToken}`)
      .expect(200);

    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body[0].mrNumber).toBe('MR-000001');
  });

  // 6. POST /api/v1/appointments as Reception → 201 with token
  it('6. POST /api/v1/appointments as Reception → 201 with token', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({
        patientId: 'patient-test-1',
        doctorId: 'doc-profile-1',
        appointmentDate: '2026-11-01',
      })
      .expect(201);

    expect(res.body).toHaveProperty('tokenNo');
    expect(res.body.tokenNo).toBe(1);
    expect(res.body.doctor.consultationFee).toBe('2500.00');
  });

  // 7. GET /api/v1/appointments/my-today as user without doctor profile → 403
  it('7. GET /api/v1/appointments/my-today as user without doctor profile → 403', async () => {
    // Reception user lacks doctor profile link
    const res = await request(app.getHttpServer())
      .get('/api/v1/appointments/my-today')
      .set('Authorization', `Bearer ${receptionToken}`)
      .expect(403);

    expect(res.body.statusCode).toBe(403);
  });

  // 8. GET /api/v1/appointments/my-today as Doctor 1 → 200 with appointments
  it('8. GET /api/v1/appointments/my-today as Doctor 1 → 200', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/appointments/my-today')
      .set('Authorization', `Bearer ${doctor1Token}`)
      .expect(200);

    expect(Array.isArray(res.body)).toBe(true);
  });

  // 9. GET /api/v1/appointments/my-today as Doctor 2 → 200
  it('9. GET /api/v1/appointments/my-today as Doctor 2 → 200', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/appointments/my-today')
      .set('Authorization', `Bearer ${doctor2Token}`)
      .expect(200);

    expect(Array.isArray(res.body)).toBe(true);
  });
});
