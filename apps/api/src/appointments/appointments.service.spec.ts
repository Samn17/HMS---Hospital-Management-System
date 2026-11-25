import { Test, TestingModule } from '@nestjs/testing';
import { AppointmentsService } from './appointments.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { Prisma } from '@prisma/client';
import Decimal from 'decimal.js';

describe('AppointmentsService', () => {
  let service: AppointmentsService;
  let prisma: PrismaService;
  let auditService: AuditService;

  const mockPrismaService = {
    patient: {
      findUnique: jest.fn(),
    },
    doctor: {
      findUnique: jest.fn(),
    },
    appointment: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    patientAccount: {
      create: jest.fn(),
    },
    accountItem: {
      create: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const mockAuditService = {
    log: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AppointmentsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: AuditService,
          useValue: mockAuditService,
        },
      ],
    }).compile();

    service = module.get<AppointmentsService>(AppointmentsService);
    prisma = module.get<PrismaService>(PrismaService);
    auditService = module.get<AuditService>(AuditService);
    jest.clearAllMocks();
  });

  describe('create and getNextToken', () => {
    it('should assign token 1 when no prior appointments exist for the doctor on that date', async () => {
      const mockPatient = {
        id: 'patient-1',
        fullName: 'Muhammad Usman',
        isActive: true,
        account: { id: 'account-1' },
      };

      const mockDoctor = {
        id: 'doc-1',
        fullName: 'Dr. Tariq Ahmed',
        specialization: 'General Medicine',
        consultationFee: new Decimal('2000.00'),
        isActive: true,
      };

      mockPrismaService.patient.findUnique.mockResolvedValue(mockPatient);
      mockDoctor.consultationFee = new Decimal('2000.00');
      mockPrismaService.doctor.findUnique.mockResolvedValue(mockDoctor);

      const createdAppointmentRecord = {
        id: 'apt-1',
        patientId: 'patient-1',
        doctorId: 'doc-1',
        appointmentDate: new Date('2026-11-01T00:00:00Z'),
        tokenNo: 1,
        status: 'BOOKED',
        doctor: mockDoctor,
        patient: mockPatient,
      };

      mockPrismaService.$transaction.mockImplementation(async (callback) => {
        const tx = {
          $queryRaw: jest.fn().mockResolvedValue([]), // No existing appointments
          appointment: {
            findFirst: jest.fn().mockResolvedValue(null),
            create: jest.fn().mockResolvedValue(createdAppointmentRecord),
          },
          patientAccount: {
            create: jest.fn(),
          },
          accountItem: {
            create: jest.fn().mockResolvedValue({ id: 'item-1' }),
          },
        };
        return callback(tx);
      });

      const result = await service.create(
        {
          patientId: 'patient-1',
          doctorId: 'doc-1',
          appointmentDate: '2026-11-01',
        },
        'user-reception',
      );

      expect(result).toBeDefined();
      expect(result.tokenNo).toBe(1);
      expect(result.doctor.consultationFee).toBe('2000.00');
    });

    it('should increment token to 6 when max token for doctor and date is 5 (concurrent-safe)', async () => {
      const mockPatient = {
        id: 'patient-2',
        fullName: 'Saima Bano',
        isActive: true,
        account: { id: 'account-2' },
      };

      const mockDoctor = {
        id: 'doc-1',
        fullName: 'Dr. Tariq Ahmed',
        specialization: 'General Medicine',
        consultationFee: new Decimal('2000.00'),
        isActive: true,
      };

      mockPrismaService.patient.findUnique.mockResolvedValue(mockPatient);
      mockPrismaService.doctor.findUnique.mockResolvedValue(mockDoctor);

      const createdAppointmentRecord = {
        id: 'apt-2',
        patientId: 'patient-2',
        doctorId: 'doc-1',
        appointmentDate: new Date('2026-11-01T00:00:00Z'),
        tokenNo: 6,
        status: 'BOOKED',
        doctor: mockDoctor,
        patient: mockPatient,
      };

      let createdAccountItemPayload: any = null;
      mockPrismaService.$transaction.mockImplementation(async (callback) => {
        const tx = {
          $queryRaw: jest.fn().mockResolvedValue([{ token_no: 5 }]),
          appointment: {
            create: jest.fn().mockResolvedValue(createdAppointmentRecord),
          },
          accountItem: {
            create: jest.fn().mockImplementation((args) => {
              createdAccountItemPayload = args.data;
              return { id: 'item-2', ...args.data };
            }),
          },
        };
        return callback(tx);
      });

      const result = await service.create(
        {
          patientId: 'patient-2',
          doctorId: 'doc-1',
          appointmentDate: '2026-11-01',
        },
        'user-reception',
      );

      expect(result.tokenNo).toBe(6);
      expect(createdAccountItemPayload).toBeDefined();
      expect(createdAccountItemPayload.source).toBe('CONSULTATION');
      expect(createdAccountItemPayload.appointmentId).toBe('apt-2');
    });
  });
});
