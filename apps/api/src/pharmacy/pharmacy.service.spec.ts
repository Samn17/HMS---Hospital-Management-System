import { Test, TestingModule } from '@nestjs/testing';
import { PharmacyService } from './pharmacy.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { BadRequestException } from '@nestjs/common';

describe('PharmacyService - FEFO & Stock Deductions (PHR-04, PHR-05)', () => {
  let service: PharmacyService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      medicine: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      stockBatch: {
        findMany: jest.fn(),
        update: jest.fn(),
        create: jest.fn(),
      },
      stockMovement: {
        create: jest.fn(),
      },
      pharmacySale: {
        create: jest.fn(),
        update: jest.fn(),
      },
      pharmacySaleItem: {
        create: jest.fn(),
      },
      patientAccount: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      accountItem: {
        create: jest.fn(),
      },
      payment: {
        create: jest.fn(),
      },
      $transaction: jest.fn((cb) => cb(prisma)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PharmacyService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
        {
          provide: AuditService,
          useValue: { log: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<PharmacyService>(PharmacyService);
  });

  it('rejects sale when requested quantity exceeds total non-expired stock (PHR-05)', async () => {
    prisma.stockBatch.findMany.mockResolvedValue([
      {
        id: 'batch-1',
        medicineId: 'med-1',
        quantity: 5,
        expiryDate: new Date('2027-01-01'),
        sellPrice: '50.00',
      },
    ]);
    prisma.medicine.findUnique.mockResolvedValue({
      id: 'med-1',
      name: 'Augmentin 625mg',
    });

    await expect(
      service.createSale(
        {
          items: [{ medicineId: 'med-1', quantity: 10 }],
        },
        'user-1',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('allocates sale quantities in FEFO order (earliest expiry first) (PHR-04)', async () => {
    // Two batches: batch-1 expires sooner (2026-12-01), batch-2 expires later (2027-06-01)
    prisma.stockBatch.findMany.mockResolvedValue([
      {
        id: 'batch-1',
        medicineId: 'med-1',
        quantity: 10,
        expiryDate: new Date('2026-12-01'),
        sellPrice: '20.00',
      },
      {
        id: 'batch-2',
        medicineId: 'med-1',
        quantity: 20,
        expiryDate: new Date('2027-06-01'),
        sellPrice: '20.00',
      },
    ]);

    prisma.pharmacySale.create.mockResolvedValue({
      id: 'sale-1',
      totalAmount: '300.00',
    });

    const result = await service.createSale(
      {
        items: [{ medicineId: 'med-1', quantity: 15 }],
      },
      'user-1',
    );

    expect(result.saleId).toBe('sale-1');
    // Batch 1 should be fully deducted (10 units)
    expect(prisma.stockBatch.update).toHaveBeenCalledWith({
      where: { id: 'batch-1' },
      data: { quantity: 0 },
    });
    // Batch 2 should be partially deducted (5 units)
    expect(prisma.stockBatch.update).toHaveBeenCalledWith({
      where: { id: 'batch-2' },
      data: { quantity: 15 },
    });
  });
});
