import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateMedicineDto, CreateBatchDto, CreateSaleDto } from './dto';
import {
  SaleBillingMode,
  StockMovementType,
  AccountItemStatus,
  AccountItemSource,
} from '@hms/shared';
import Decimal from 'decimal.js';

@Injectable()
export class PharmacyService {
  private readonly logger = new Logger(PharmacyService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Search and list medicines with aggregated stock from active batches.
   */
  async getMedicines(q?: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const where: any = { isActive: true };

    if (q) {
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { genericName: { contains: q, mode: 'insensitive' } },
        { category: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [medicines, total] = await Promise.all([
      this.prisma.medicine.findMany({
        where,
        include: {
          batches: {
            where: {
              quantity: { gt: 0 },
              expiryDate: { gt: new Date() },
            },
            select: {
              id: true,
              batchNumber: true,
              quantity: true,
              expiryDate: true,
              sellPrice: true,
            },
            orderBy: { expiryDate: 'asc' },
          },
        },
        skip,
        take: limit,
        orderBy: { name: 'asc' },
      }),
      this.prisma.medicine.count({ where }),
    ]);

    const data = medicines.map((med) => {
      const totalStock = med.batches.reduce((sum, b) => sum + b.quantity, 0);
      const latestBatch = med.batches[0];
      return {
        id: med.id,
        name: med.name,
        genericName: med.genericName,
        category: med.category,
        unit: med.unit,
        lowStockThreshold: med.lowStockThreshold,
        totalStock,
        unitPrice: latestBatch ? parseFloat(latestBatch.sellPrice.toString()) : 0,
        batches: med.batches.map((b) => ({
          ...b,
          sellPrice: parseFloat(b.sellPrice.toString()),
        })),
        createdAt: med.createdAt,
      };
    });

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  /**
   * Return flattened stock items for POS catalog table.
   */
  async getStock(q?: string) {
    const { data } = await this.getMedicines(q, 1, 100);
    return data.map((med) => {
      const topBatch = med.batches[0];
      return {
        id: med.id,
        name: med.name,
        batch: topBatch ? topBatch.batchNumber : 'N/A',
        stock: med.totalStock,
        unitPrice: med.unitPrice,
        expiry: topBatch ? topBatch.expiryDate : null,
      };
    });
  }

  /**
   * Get inventory alerts: low stock items and near-expiry batches (90 days).
   */
  async getAlerts(expiryDays = 90) {
    const expiryThreshold = new Date();
    expiryThreshold.setDate(expiryThreshold.getDate() + expiryDays);

    const [allMedicines, nearExpiryBatches] = await Promise.all([
      this.prisma.medicine.findMany({
        where: { isActive: true },
        include: {
          batches: {
            where: { quantity: { gt: 0 } },
            select: { quantity: true },
          },
        },
      }),
      this.prisma.stockBatch.findMany({
        where: {
          quantity: { gt: 0 },
          expiryDate: {
            gt: new Date(),
            lte: expiryThreshold,
          },
        },
        include: {
          medicine: {
            select: { id: true, name: true, unit: true },
          },
        },
        orderBy: { expiryDate: 'asc' },
      }),
    ]);

    const lowStock = allMedicines
      .map((med) => {
        const currentStock = med.batches.reduce((sum, b) => sum + b.quantity, 0);
        return {
          id: med.id,
          name: med.name,
          currentStock,
          lowStockThreshold: med.lowStockThreshold,
          deficit: Math.max(0, med.lowStockThreshold - currentStock),
        };
      })
      .filter((med) => med.currentStock < med.lowStockThreshold);

    const nearExpiry = nearExpiryBatches.map((b) => ({
      id: b.id,
      batchNumber: b.batchNumber,
      medicineId: b.medicine.id,
      medicineName: b.medicine.name,
      quantity: b.quantity,
      expiryDate: b.expiryDate,
      daysRemaining: Math.ceil((b.expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)),
    }));

    return {
      lowStock,
      nearExpiry,
    };
  }

  /**
   * Create a new medicine entry in catalog.
   */
  async createMedicine(dto: CreateMedicineDto, actorId: string) {
    const existing = await this.prisma.medicine.findFirst({
      where: { name: { equals: dto.name, mode: 'insensitive' } },
    });
    if (existing) {
      throw new BadRequestException(`Medicine "${dto.name}" already exists`);
    }

    const medicine = await this.prisma.medicine.create({
      data: {
        name: dto.name,
        genericName: dto.genericName,
        category: dto.category,
        unit: dto.unit,
        lowStockThreshold: dto.lowStockThreshold ?? 20,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'CREATE',
      entity: 'MEDICINE',
      entityId: medicine.id,
      newValues: dto,
    });

    return medicine;
  }

  /**
   * Receive stock batch into inventory.
   */
  async createBatch(dto: CreateBatchDto, actorId: string) {
    const medicine = await this.prisma.medicine.findUnique({
      where: { id: dto.medicineId },
    });
    if (!medicine) {
      throw new NotFoundException(`Medicine with ID ${dto.medicineId} not found`);
    }

    const expiry = new Date(dto.expiryDate);
    if (expiry <= new Date()) {
      throw new BadRequestException('Expiry date must be in the future');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const batch = await tx.stockBatch.create({
        data: {
          medicineId: dto.medicineId,
          batchNumber: dto.batchNumber,
          expiryDate: expiry,
          quantity: dto.quantity,
          sellPrice: dto.sellPrice,
          costPrice: dto.costPrice ? dto.costPrice : null,
          receivedById: actorId,
        },
      });

      await tx.stockMovement.create({
        data: {
          medicineId: dto.medicineId,
          batchId: batch.id,
          type: StockMovementType.IN,
          quantity: dto.quantity,
          reference: `BATCH-${dto.batchNumber}`,
          notes: 'Initial batch stock intake',
          createdById: actorId,
        },
      });

      return batch;
    });

    await this.auditService.log({
      actorId,
      action: 'STOCK_RECEIVE',
      entity: 'STOCK_BATCH',
      entityId: result.id,
      newValues: {
        medicineName: medicine.name,
        batchNumber: dto.batchNumber,
        quantity: dto.quantity,
        expiryDate: dto.expiryDate,
      },
    });

    return {
      ...result,
      sellPrice: parseFloat(result.sellPrice.toString()),
      costPrice: result.costPrice ? parseFloat(result.costPrice.toString()) : null,
    };
  }

  /**
   * Get past prescriptions for a patient to populate POS cart.
   */
  async getPatientPrescriptions(patientId: string) {
    const prescriptions = await this.prisma.prescription.findMany({
      where: {
        visit: { patientId },
      },
      include: {
        visit: {
          include: {
            appointment: {
              include: {
                doctor: true,
              },
            },
          },
        },
        items: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    return prescriptions.map((p) => ({
      id: p.id,
      visitId: p.visitId,
      doctorName: p.visit?.appointment?.doctor?.fullName || 'Attending Physician',
      createdAt: p.createdAt,
      items: p.items.map((i) => ({
        id: i.id,
        medicineName: i.medicineName,
        medicineId: i.medicineId,
        dose: i.dose,
        frequency: i.frequency,
        durationDays: i.durationDays,
        instructions: i.instructions,
      })),
    }));
  }

  /**
   * Execute Pharmacy POS Sale with FEFO (First Expired First Out) stock deduction.
   * Atomically decrements batch quantities, logs stock movement, and posts billing.
   */
  async createSale(dto: CreateSaleDto, actorId: string, ip?: string, userAgent?: string) {
    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('Sale must include at least one item');
    }

    // Determine billing mode
    const modeKey = (dto.billingMode || dto.mode || 'DIRECT').toUpperCase();
    const billingMode: SaleBillingMode =
      modeKey === 'ACCOUNT' || modeKey === 'PATIENT_ACCOUNT'
        ? SaleBillingMode.ACCOUNT
        : SaleBillingMode.DIRECT;

    // Resolve patient if patientMR or patientId is provided
    let patientId = dto.patientId;
    if (!patientId && dto.patientMR) {
      const patient = await this.prisma.patient.findUnique({
        where: { mrNumber: dto.patientMR.trim() },
      });
      if (!patient) {
        throw new NotFoundException(`Patient with MR# ${dto.patientMR} not found`);
      }
      patientId = patient.id;
    }

    if (billingMode === SaleBillingMode.ACCOUNT && !patientId) {
      throw new BadRequestException('Patient is required when charging to patient account');
    }

    // Process FEFO allocations in a strict atomic transaction
    const saleResult = await this.prisma.$transaction(async (tx) => {
      // 1. Fetch medicines and check stock
      const allocations: Array<{
        medicineId: string;
        batchId: string;
        quantity: number;
        unitPrice: Decimal;
        totalPrice: Decimal;
      }> = [];

      let grandTotal = new Decimal(0);

      for (const itemInput of dto.items) {
        let remainingNeeded = itemInput.quantity;

        // Fetch valid batches ordered by expiryDate ASC (FEFO)
        const availableBatches = await tx.stockBatch.findMany({
          where: {
            medicineId: itemInput.medicineId,
            quantity: { gt: 0 },
            expiryDate: { gt: new Date() },
          },
          orderBy: { expiryDate: 'asc' },
        });

        const totalStock = availableBatches.reduce((acc, b) => acc + b.quantity, 0);
        if (totalStock < remainingNeeded) {
          const med = await tx.medicine.findUnique({ where: { id: itemInput.medicineId } });
          const medName = med ? med.name : itemInput.medicineId;
          throw new BadRequestException(
            `Insufficient stock for "${medName}". Available: ${totalStock}, Requested: ${remainingNeeded}`,
          );
        }

        // Deduct from batches FEFO
        for (const batch of availableBatches) {
          if (remainingNeeded <= 0) break;

          const allocQty = Math.min(batch.quantity, remainingNeeded);
          const unitPrice = new Decimal(batch.sellPrice.toString());
          const totalPrice = unitPrice.times(allocQty);

          // Update batch stock
          await tx.stockBatch.update({
            where: { id: batch.id },
            data: { quantity: batch.quantity - allocQty },
          });

          allocations.push({
            medicineId: itemInput.medicineId,
            batchId: batch.id,
            quantity: allocQty,
            unitPrice,
            totalPrice,
          });

          grandTotal = grandTotal.plus(totalPrice);
          remainingNeeded -= allocQty;
        }
      }

      // 2. Create PharmacySale record
      const sale = await tx.pharmacySale.create({
        data: {
          patientId: patientId || null,
          walkInName: dto.walkInName || null,
          walkInPhone: dto.walkInPhone || null,
          prescriptionId: dto.prescriptionId || null,
          billingMode,
          subtotal: grandTotal.toFixed(2),
          taxAmount: 0,
          totalAmount: grandTotal.toFixed(2),
          soldById: actorId,
        },
      });

      // 3. Create PharmacySaleItems and StockMovements
      for (const alloc of allocations) {
        await tx.pharmacySaleItem.create({
          data: {
            saleId: sale.id,
            medicineId: alloc.medicineId,
            batchId: alloc.batchId,
            quantity: alloc.quantity,
            unitPrice: alloc.unitPrice.toFixed(2),
            totalPrice: alloc.totalPrice.toFixed(2),
          },
        });

        await tx.stockMovement.create({
          data: {
            medicineId: alloc.medicineId,
            batchId: alloc.batchId,
            type: StockMovementType.OUT,
            quantity: alloc.quantity,
            reference: `SALE-${sale.id.slice(-6)}`,
            notes: `Pharmacy POS Sale #${sale.id.slice(-6)}`,
            createdById: actorId,
          },
        });
      }

      // 4. Handle Billing integration
      let accountItemId: string | null = null;
      let paymentId: string | null = null;

      if (patientId) {
        let account = await tx.patientAccount.findUnique({
          where: { patientId },
        });
        if (!account) {
          account = await tx.patientAccount.create({
            data: { patientId },
          });
        }

        const description = `Pharmacy Dispense - Sale #${sale.id.slice(-6)}`;

        if (billingMode === SaleBillingMode.DIRECT) {
          // DIRECT CASH SETTLEMENT
          const accountItem = await tx.accountItem.create({
            data: {
              accountId: account.id,
              source: AccountItemSource.PHARMACY,
              description,
              quantity: 1,
              unitPrice: grandTotal.toFixed(2),
              amount: grandTotal.toFixed(2),
              status: AccountItemStatus.DIRECTLY_PAID,
              createdById: actorId,
            },
          });
          accountItemId = accountItem.id;

          const receiptRef = `RCP-PHR-${Date.now().toString().slice(-6)}`;
          const payment = await tx.payment.create({
            data: {
              accountId: account.id,
              accountItemId: accountItem.id,
              amount: grandTotal.toFixed(2),
              method: (dto.paymentMethod || 'CASH').toUpperCase(),
              collectedById: actorId,
              receiptRef,
            },
          });
          paymentId = payment.id;
        } else {
          // ACCOUNT BILLING (PENDING CHARGE)
          const accountItem = await tx.accountItem.create({
            data: {
              accountId: account.id,
              source: AccountItemSource.PHARMACY,
              description,
              quantity: 1,
              unitPrice: grandTotal.toFixed(2),
              amount: grandTotal.toFixed(2),
              status: AccountItemStatus.PENDING,
              createdById: actorId,
            },
          });
          accountItemId = accountItem.id;
        }

        // Link references back to sale
        await tx.pharmacySale.update({
          where: { id: sale.id },
          data: {
            accountItemId,
            paymentId,
          },
        });
      }

      return {
        saleId: sale.id,
        totalAmount: grandTotal.toFixed(2),
        billingMode,
        itemsCount: allocations.length,
        accountItemId,
        paymentId,
      };
    });

    await this.auditService.log({
      actorId,
      action: 'PHARMACY_SALE',
      entity: 'PHARMACY_SALE',
      entityId: saleResult.saleId,
      newValues: {
        totalAmount: saleResult.totalAmount,
        billingMode: saleResult.billingMode,
        patientId,
      },
      ip,
      userAgent,
    });

    return saleResult;
  }

  /**
   * Get paginated sales history.
   */
  async getSales(page = 1, limit = 20) {
    const skip = (page - 1) * limit;

    const [sales, total] = await Promise.all([
      this.prisma.pharmacySale.findMany({
        skip,
        take: limit,
        include: {
          patient: {
            select: { id: true, mrNumber: true, fullName: true, phone: true },
          },
          items: {
            include: {
              medicine: { select: { id: true, name: true, unit: true } },
              batch: { select: { id: true, batchNumber: true } },
            },
          },
        },
        orderBy: { soldAt: 'desc' },
      }),
      this.prisma.pharmacySale.count(),
    ]);

    return {
      data: sales.map((s) => ({
        ...s,
        subtotal: parseFloat(s.subtotal.toString()),
        totalAmount: parseFloat(s.totalAmount.toString()),
        items: s.items.map((i) => ({
          ...i,
          unitPrice: parseFloat(i.unitPrice.toString()),
          totalPrice: parseFloat(i.totalPrice.toString()),
        })),
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }
}
