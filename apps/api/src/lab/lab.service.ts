import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  CreateWalkInLabOrderDto,
  UpdateLabOrderItemDto,
  CreateLabBillDto,
  CreateLabTestDto,
  UpdateLabTestDto,
} from './dto';
import { Prisma } from '@prisma/client';
import Decimal from 'decimal.js';
import {
  LabOrderStatus,
  LabBillingMode,
  AccountItemStatus,
  AccountItemSource,
} from '@hms/shared';

@Injectable()
export class LabService {
  private readonly logger = new Logger(LabService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Helper to format Decimal values into strings for responses
   */
  private formatOrder(order: any) {
    if (!order) return order;

    return {
      ...order,
      billing: order.billing
        ? {
            ...order.billing,
            amount: order.billing.amount?.toString(),
          }
        : null,
      items: Array.isArray(order.items)
        ? order.items.map((item: any) => ({
            ...item,
            labTest: item.labTest
              ? {
                  ...item.labTest,
                  price: item.labTest.price?.toString(),
                }
              : item.labTest,
          }))
        : order.items,
    };
  }

  /**
   * Helper to format test entities
   */
  private formatTest(test: any) {
    if (!test) return test;
    return {
      ...test,
      price: test.price?.toString(),
    };
  }

  /**
   * Find paginated list of lab orders, optionally filtered by status and patientId.
   */
  async findOrders(params: {
    skip: number;
    limit: number;
    status?: LabOrderStatus;
    patientId?: string;
  }) {
    const where: Prisma.LabOrderWhereInput = {};

    if (params.status) where.status = params.status;
    if (params.patientId) where.patientId = params.patientId;

    const [total, orders] = await Promise.all([
      this.prisma.labOrder.count({ where }),
      this.prisma.labOrder.findMany({
        where,
        skip: params.skip,
        take: params.limit,
        orderBy: { createdAt: 'desc' },
        include: {
          patient: {
            select: {
              id: true,
              mrNumber: true,
              fullName: true,
              phone: true,
              gender: true,
              dob: true,
            },
          },
          visit: {
            select: {
              id: true,
              doctorId: true,
            },
          },
          items: {
            include: {
              labTest: true,
            },
          },
          billing: true,
        },
      }),
    ]);

    return {
      data: orders.map((order) => this.formatOrder(order)),
      total,
      page: Math.floor(params.skip / params.limit) + 1,
      limit: params.limit,
      totalPages: Math.ceil(total / params.limit) || 1,
    };
  }

  /**
   * Find single order with patient, visit, items, and billing details.
   */
  async findOrder(id: string) {
    const order = await this.prisma.labOrder.findUnique({
      where: { id },
      include: {
        patient: {
          select: {
            id: true,
            mrNumber: true,
            fullName: true,
            phone: true,
            gender: true,
            dob: true,
            bloodGroup: true,
            allergies: true,
            address: true,
          },
        },
        visit: {
          include: {
            appointment: {
              include: {
                doctor: {
                  select: {
                    id: true,
                    fullName: true,
                    specialization: true,
                  },
                },
              },
            },
          },
        },
        items: {
          include: {
            labTest: true,
            attachments: true,
          },
        },
        billing: true,
      },
    });

    if (!order) {
      throw new NotFoundException(`Lab order with ID ${id} not found`);
    }

    return this.formatOrder(order);
  }

  /**
   * Create walk-in lab order with status PENDING.
   */
  async createWalkInOrder(
    dto: CreateWalkInLabOrderDto,
    actorId: string,
    ip?: string,
    userAgent?: string,
  ) {
    const patient = await this.prisma.patient.findUnique({
      where: { id: dto.patientId },
    });

    if (!patient || !patient.isActive) {
      throw new NotFoundException(
        `Patient with ID ${dto.patientId} not found or inactive`,
      );
    }

    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('At least one lab test is required to create an order');
    }

    const testIds = dto.items.map((i) => i.labTestId);
    const tests = await this.prisma.labTest.findMany({
      where: {
        id: { in: testIds },
        isActive: true,
      },
    });

    if (tests.length !== testIds.length) {
      const foundIds = new Set(tests.map((t) => t.id));
      const missingIds = testIds.filter((id) => !foundIds.has(id));
      throw new BadRequestException(
        `Invalid or inactive lab test ID(s): ${missingIds.join(', ')}`,
      );
    }

    const createdOrder = await this.prisma.$transaction(async (tx) => {
      return tx.labOrder.create({
        data: {
          patientId: dto.patientId,
          status: LabOrderStatus.PENDING,
          notes: dto.notes || null,
          createdById: actorId,
          items: {
            create: dto.items.map((item) => ({
              labTestId: item.labTestId,
            })),
          },
        },
        include: {
          patient: {
            select: {
              id: true,
              mrNumber: true,
              fullName: true,
              phone: true,
            },
          },
          items: {
            include: {
              labTest: true,
            },
          },
        },
      });
    });

    await this.auditService.log({
      actorId,
      action: 'LAB_ORDER_CREATE',
      entity: 'LAB_ORDER',
      entityId: createdOrder.id,
      newValues: {
        patientId: dto.patientId,
        testCount: dto.items.length,
      },
      ip,
      userAgent,
    });

    return this.formatOrder(createdOrder);
  }

  /**
   * Update the status of an existing lab order.
   */
  async updateOrderStatus(
    id: string,
    status: LabOrderStatus,
    actorId: string,
    ip?: string,
    userAgent?: string,
  ) {
    const order = await this.prisma.labOrder.findUnique({
      where: { id },
    });

    if (!order) {
      throw new NotFoundException(`Lab order with ID ${id} not found`);
    }

    const updated = await this.prisma.labOrder.update({
      where: { id },
      data: { status },
      include: {
        patient: {
          select: {
            id: true,
            mrNumber: true,
            fullName: true,
            phone: true,
          },
        },
        items: {
          include: {
            labTest: true,
          },
        },
        billing: true,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'LAB_ORDER_STATUS_UPDATE',
      entity: 'LAB_ORDER',
      entityId: id,
      oldValues: { status: order.status },
      newValues: { status: updated.status },
      ip,
      userAgent,
    });

    return this.formatOrder(updated);
  }

  /**
   * Enter test result for a single order item.
   * If all items have non-empty results, auto-update the order status to COMPLETED.
   */
  async updateOrderItem(
    orderId: string,
    itemId: string,
    dto: UpdateLabOrderItemDto,
    actorId: string,
    ip?: string,
    userAgent?: string,
  ) {
    const item = await this.prisma.labOrderItem.findFirst({
      where: {
        id: itemId,
        labOrderId: orderId,
      },
      include: {
        labOrder: true,
      },
    });

    if (!item) {
      throw new NotFoundException(
        `Lab order item with ID ${itemId} not found for order ${orderId}`,
      );
    }

    const isEnteringResult =
      dto.result !== undefined && dto.result !== null && dto.result.trim() !== '';

    const updated = await this.prisma.$transaction(async (tx) => {
      const updatedItem = await tx.labOrderItem.update({
        where: { id: itemId },
        data: {
          result: dto.result !== undefined ? dto.result : item.result,
          resultFlag: dto.resultFlag !== undefined ? dto.resultFlag : item.resultFlag,
          notes: dto.notes !== undefined ? dto.notes : item.notes,
          completedAt: isEnteringResult ? new Date() : item.completedAt,
        },
        include: {
          labTest: true,
        },
      });

      // Check all items in order
      const allItems = await tx.labOrderItem.findMany({
        where: { labOrderId: orderId },
      });

      const allCompleted =
        allItems.length > 0 &&
        allItems.every(
          (i) => i.result !== null && i.result !== undefined && i.result.trim() !== '',
        );

      if (allCompleted) {
        await tx.labOrder.update({
          where: { id: orderId },
          data: { status: LabOrderStatus.COMPLETED },
        });
      } else if (isEnteringResult && item.labOrder.status === LabOrderStatus.PENDING) {
        await tx.labOrder.update({
          where: { id: orderId },
          data: { status: LabOrderStatus.IN_PROGRESS },
        });
      }

      return updatedItem;
    });

    await this.auditService.log({
      actorId,
      action: 'LAB_RESULT_ENTER',
      entity: 'LAB_ORDER_ITEM',
      entityId: itemId,
      newValues: {
        orderId,
        result: dto.result,
        resultFlag: dto.resultFlag,
      },
      ip,
      userAgent,
    });

    return {
      ...updated,
      labTest: {
        ...updated.labTest,
        price: updated.labTest.price.toString(),
      },
    };
  }

  /**
   * Upload and attach diagnostic report document / scan (e.g. ECG, X-Ray, Culture PDF)
   */
  async addAttachment(
    orderId: string,
    itemId: string,
    dto: { fileName: string; fileUrl: string; fileType: string },
    actorId: string,
  ) {
    const item = await this.prisma.labOrderItem.findUnique({
      where: { id: itemId },
    });
    if (!item || item.labOrderId !== orderId) {
      throw new NotFoundException(`Lab order item ${itemId} not found for order ${orderId}`);
    }

    const attachment = await this.prisma.labAttachment.create({
      data: {
        labOrderItemId: itemId,
        fileName: dto.fileName,
        fileUrl: dto.fileUrl,
        fileType: dto.fileType,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'LAB_ATTACHMENT_ADD',
      entity: 'LAB_ATTACHMENT',
      entityId: attachment.id,
      newValues: {
        orderId,
        itemId,
        fileName: dto.fileName,
      },
    });

    return attachment;
  }

  /**
   * Delete an attachment
   */
  async deleteAttachment(orderId: string, attachmentId: string, actorId: string) {
    const attachment = await this.prisma.labAttachment.findUnique({
      where: { id: attachmentId },
      include: { labOrderItem: true },
    });
    if (!attachment || attachment.labOrderItem.labOrderId !== orderId) {
      throw new NotFoundException(`Attachment ${attachmentId} not found`);
    }

    await this.prisma.labAttachment.delete({
      where: { id: attachmentId },
    });

    await this.auditService.log({
      actorId,
      action: 'LAB_ATTACHMENT_DELETE',
      entity: 'LAB_ATTACHMENT',
      entityId: attachmentId,
      oldValues: {
        fileName: attachment.fileName,
      },
    });

    return { success: true };
  }

  /**
   * ATOMIC billing for a lab order.
   * Calculates total from lab test catalog prices.
   * DIRECT mode: creates AccountItem as DIRECTLY_PAID + Payment record.
   * ACCOUNT mode: creates AccountItem as PENDING on patient account.
   * Prevents double billing.
   */
  async billOrder(
    orderId: string,
    dto: CreateLabBillDto,
    actorId: string,
    ip?: string,
    userAgent?: string,
  ) {
    const order = await this.prisma.labOrder.findUnique({
      where: { id: orderId },
      include: {
        billing: true,
        patient: {
          include: { account: true },
        },
        items: {
          include: {
            labTest: true,
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundException(`Lab order with ID ${orderId} not found`);
    }

    if (order.billing) {
      throw new BadRequestException('Lab order has already been billed');
    }

    if (!order.items || order.items.length === 0) {
      throw new BadRequestException('Lab order has no items to bill');
    }

    // Calculate total from test prices
    const totalAmount = order.items.reduce(
      (sum, item) => sum.plus(new Decimal(item.labTest.price.toString())),
      new Decimal(0),
    );

    if (totalAmount.lessThanOrEqualTo(0)) {
      throw new BadRequestException('Billing total must be greater than zero');
    }

    const testNames = order.items.map((i) => i.labTest.name).join(', ');
    const description = `Lab Tests Billing - Order #${order.id.slice(-6)} (${testNames})`;

    const result = await this.prisma.$transaction(async (tx) => {
      // Ensure patient account exists
      let accountId = order.patient.account?.id;
      if (!accountId) {
        const newAccount = await tx.patientAccount.create({
          data: { patientId: order.patientId },
        });
        accountId = newAccount.id;
      }

      if (dto.billingMode === LabBillingMode.DIRECT) {
        // Direct cash payment
        const accountItem = await tx.accountItem.create({
          data: {
            accountId,
            source: AccountItemSource.LAB,
            description,
            quantity: 1,
            unitPrice: totalAmount.toFixed(2),
            amount: totalAmount.toFixed(2),
            status: AccountItemStatus.DIRECTLY_PAID,
            createdById: actorId,
          },
        });

        // Generate receipt reference: REC-YYMMDD-XXXX
        const today = new Date();
        const datePrefix = today.toISOString().slice(2, 10).replace(/-/g, '');
        const countToday = await tx.payment.count({
          where: {
            collectedAt: {
              gte: new Date(new Date().setUTCHours(0, 0, 0, 0)),
            },
          },
        });
        const receiptRef = `REC-${datePrefix}-${String(countToday + 1).padStart(4, '0')}`;

        const payment = await tx.payment.create({
          data: {
            accountId,
            accountItemId: accountItem.id,
            amount: totalAmount.toFixed(2),
            method: 'CASH',
            collectedById: actorId,
            receiptRef,
          },
        });

        const billing = await tx.labBilling.create({
          data: {
            labOrderId: order.id,
            billingMode: LabBillingMode.DIRECT,
            amount: totalAmount.toFixed(2),
            accountItemId: accountItem.id,
            paymentId: payment.id,
          },
        });

        return { billing, payment, accountItem };
      } else {
        // Account billing: add pending charge to patient account
        const accountItem = await tx.accountItem.create({
          data: {
            accountId,
            source: AccountItemSource.LAB,
            description,
            quantity: 1,
            unitPrice: totalAmount.toFixed(2),
            amount: totalAmount.toFixed(2),
            status: AccountItemStatus.PENDING,
            createdById: actorId,
          },
        });

        const billing = await tx.labBilling.create({
          data: {
            labOrderId: order.id,
            billingMode: LabBillingMode.ACCOUNT,
            amount: totalAmount.toFixed(2),
            accountItemId: accountItem.id,
            paymentId: null,
          },
        });

        return { billing, accountItem, payment: null };
      }
    });

    await this.auditService.log({
      actorId,
      action: 'LAB_ORDER_BILL',
      entity: 'LAB_BILLING',
      entityId: result.billing.id,
      newValues: {
        orderId,
        billingMode: dto.billingMode,
        amount: totalAmount.toFixed(2),
        paymentId: result.payment?.id || null,
      },
      ip,
      userAgent,
    });

    return {
      ...result.billing,
      amount: result.billing.amount.toString(),
      payment: result.payment
        ? {
            ...result.payment,
            amount: result.payment.amount.toString(),
          }
        : null,
      accountItem: {
        ...result.accountItem,
        unitPrice: result.accountItem.unitPrice.toString(),
        amount: result.accountItem.amount.toString(),
      },
    };
  }

  /**
   * Get full report data for an order ready for A4 printing.
   */
  async getOrderReport(orderId: string) {
    const order = await this.prisma.labOrder.findUnique({
      where: { id: orderId },
      include: {
        patient: {
          select: {
            id: true,
            mrNumber: true,
            fullName: true,
            gender: true,
            dob: true,
            phone: true,
            bloodGroup: true,
            allergies: true,
            address: true,
          },
        },
        visit: {
          include: {
            appointment: {
              include: {
                doctor: {
                  select: {
                    id: true,
                    fullName: true,
                    specialization: true,
                    qualifications: true,
                  },
                },
              },
            },
          },
        },
        items: {
          include: {
            labTest: true,
          },
        },
        billing: true,
      },
    });

    if (!order) {
      throw new NotFoundException(`Lab order with ID ${orderId} not found`);
    }

    const settings = await this.prisma.systemSettings.findFirst();

    return {
      hospital: {
        name: settings?.hospitalName || 'HMS Hospital',
        address: settings?.hospitalAddress || '',
        phone: settings?.hospitalPhone || '',
      },
      order: {
        id: order.id,
        status: order.status,
        createdAt: order.createdAt,
        notes: order.notes,
      },
      patient: {
        id: order.patient.id,
        mrNumber: order.patient.mrNumber,
        fullName: order.patient.fullName,
        gender: order.patient.gender,
        dob: order.patient.dob,
        phone: order.patient.phone,
        bloodGroup: order.patient.bloodGroup,
        allergies: order.patient.allergies,
        address: order.patient.address,
      },
      doctor: order.visit?.appointment?.doctor
        ? {
            fullName: order.visit.appointment.doctor.fullName,
            specialization: order.visit.appointment.doctor.specialization,
            qualifications: order.visit.appointment.doctor.qualifications,
          }
        : null,
      items: order.items.map((item) => ({
        id: item.id,
        testName: item.labTest.name,
        testCode: item.labTest.code,
        category: item.labTest.category,
        normalRange: item.labTest.normalRange,
        unit: item.labTest.unit,
        price: item.labTest.price.toString(),
        result: item.result,
        resultFlag: item.resultFlag,
        notes: item.notes,
        completedAt: item.completedAt,
      })),
      billing: order.billing
        ? {
            id: order.billing.id,
            billingMode: order.billing.billingMode,
            amount: order.billing.amount.toString(),
            createdAt: order.billing.createdAt,
          }
        : null,
    };
  }

  /**
   * Find tests in catalog with pagination and optional search filter.
   */
  async findTests(params: {
    skip: number;
    limit: number;
    q?: string;
    category?: string;
  }) {
    const where: Prisma.LabTestWhereInput = {
      isActive: true,
    };

    if (params.category) {
      where.category = params.category;
    }

    if (params.q) {
      where.OR = [
        { name: { contains: params.q, mode: 'insensitive' } },
        { code: { contains: params.q, mode: 'insensitive' } },
        { category: { contains: params.q, mode: 'insensitive' } },
      ];
    }

    const [total, tests] = await Promise.all([
      this.prisma.labTest.count({ where }),
      this.prisma.labTest.findMany({
        where,
        skip: params.skip,
        take: params.limit,
        orderBy: { name: 'asc' },
      }),
    ]);

    return {
      data: tests.map((test) => this.formatTest(test)),
      total,
      page: Math.floor(params.skip / params.limit) + 1,
      limit: params.limit,
      totalPages: Math.ceil(total / params.limit) || 1,
    };
  }

  /**
   * Create a new lab test catalog entry.
   */
  async createTest(
    dto: CreateLabTestDto,
    actorId: string,
    ip?: string,
    userAgent?: string,
  ) {
    const code = dto.code.trim().toUpperCase();
    const existing = await this.prisma.labTest.findUnique({
      where: { code },
    });

    if (existing) {
      throw new BadRequestException(`Lab test with code '${code}' already exists`);
    }

    const test = await this.prisma.labTest.create({
      data: {
        name: dto.name.trim(),
        code,
        normalRange: dto.normalRange || null,
        unit: dto.unit || null,
        price: new Decimal(dto.price).toFixed(2),
        category: dto.category || null,
        isActive: true,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'LAB_TEST_CREATE',
      entity: 'LAB_TEST',
      entityId: test.id,
      newValues: {
        name: test.name,
        code: test.code,
        price: test.price.toString(),
      },
      ip,
      userAgent,
    });

    return this.formatTest(test);
  }

  /**
   * Update an existing lab test catalog entry.
   */
  async updateTest(
    id: string,
    dto: UpdateLabTestDto,
    actorId: string,
    ip?: string,
    userAgent?: string,
  ) {
    const existing = await this.prisma.labTest.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Lab test with ID ${id} not found`);
    }

    const updateData: Prisma.LabTestUpdateInput = {};

    if (dto.name !== undefined) updateData.name = dto.name.trim();
    if (dto.normalRange !== undefined) updateData.normalRange = dto.normalRange;
    if (dto.unit !== undefined) updateData.unit = dto.unit;
    if (dto.price !== undefined) updateData.price = new Decimal(dto.price).toFixed(2);
    if (dto.category !== undefined) updateData.category = dto.category;

    const updated = await this.prisma.labTest.update({
      where: { id },
      data: updateData,
    });

    await this.auditService.log({
      actorId,
      action: 'LAB_TEST_UPDATE',
      entity: 'LAB_TEST',
      entityId: id,
      oldValues: {
        name: existing.name,
        price: existing.price.toString(),
      },
      newValues: {
        name: updated.name,
        price: updated.price.toString(),
      },
      ip,
      userAgent,
    });

    return this.formatTest(updated);
  }
}
