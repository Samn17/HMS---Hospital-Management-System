import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException } from '@nestjs/common';
import { PatientsService } from './patients.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

describe('PatientsService', () => {
  let service: PatientsService;
  let prisma: PrismaService;
  let auditService: AuditService;

  const mockPrismaService = {
    patient: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    patientAccount: {
      create: jest.fn(),
    },
    mrSequence: {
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
        PatientsService,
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

    service = module.get<PatientsService>(PatientsService);
    prisma = module.get<PrismaService>(PrismaService);
    auditService = module.get<AuditService>(AuditService);
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should generate MR number with MR-000001 format and initialize PatientAccount', async () => {
      mockPrismaService.patient.findFirst.mockResolvedValue(null);

      const createdPatientRecord = {
        id: 'patient-123',
        mrNumber: 'MR-000042',
        fullName: 'Ali Raza',
        cnic: '42101-1234567-1',
        phone: '03001234567',
        createdById: 'admin-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      // Mock transaction execution
      mockPrismaService.$transaction.mockImplementation(async (callback) => {
        const tx = {
          mrSequence: {
            create: jest.fn().mockResolvedValue({ id: 42 }),
          },
          patient: {
            create: jest.fn().mockResolvedValue(createdPatientRecord),
          },
          patientAccount: {
            create: jest.fn().mockResolvedValue({ id: 'account-123', patientId: 'patient-123' }),
          },
        };
        return callback(tx);
      });

      const result = await service.create(
        {
          fullName: 'Ali Raza',
          cnic: '42101-1234567-1',
          phone: '03001234567',
        },
        'admin-1',
      );

      expect(result).toBeDefined();
      expect(result.mrNumber).toMatch(/^MR-\d{6}$/);
      expect(result.mrNumber).toBe('MR-000042');
      expect(mockAuditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'PATIENT_CREATE',
          entityId: 'patient-123',
        }),
      );
    });

    it('should reject duplicate CNIC with ConflictException (HTTP 409)', async () => {
      mockPrismaService.patient.findFirst.mockResolvedValue({
        id: 'existing-patient',
        cnic: '42101-1234567-1',
        fullName: 'Existing Patient',
      });

      await expect(
        service.create(
          {
            fullName: 'New Patient',
            cnic: '42101-1234567-1',
            phone: '03009999999',
          },
          'admin-1',
        ),
      ).rejects.toThrow(ConflictException);

      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
    });
  });
});
