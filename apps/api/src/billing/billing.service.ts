import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  CreatePaymentDto,
  CreateRefundDto,
  CreateManualItemDto,
  CreateDueApprovalDto,
} from './dto/create-payment.dto';
import { CreateDiscountDto } from './dto/create-discount.dto';
import Decimal from 'decimal.js';
import { AccountItemStatus } from '@hms/shared';

export interface AccountWithItemsAndPayments {
  id: string;
  items: Array<{
    id: string;
    amount: Decimal | string;
    status: string;
    itemDiscount?: { amount: Decimal | string } | null;
  }>;
  discounts: Array<{
    id: string;
    amount: Decimal | string;
  }>;
  payments: Array<{
    id: string;
    amount: Decimal | string;
    accountItemId?: string | null;
    refunds: Array<{ amount: Decimal | string }>;
  }>;
}

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  calculateBalance(account: AccountWithItemsAndPayments): {
    charges: Decimal;
    directPaid: Decimal;
    accountPaid: Decimal;
    totalPaid: Decimal;
    refunded: Decimal;
    balance: Decimal;
  } {
    const charges = account.items
      .filter((i) => i.status !== 'CANCELLED')
      .reduce((sum, i) => {
        const itemAmount = new Decimal(i.amount.toString());
        const discount = i.itemDiscount
          ? new Decimal(i.itemDiscount.amount.toString())
          : new Decimal(0);
        return sum.plus(itemAmount.minus(discount));
      }, new Decimal(0));

    const acctDiscounts = account.discounts.reduce(
      (sum, d) => sum.plus(new Decimal(d.amount.toString())),
      new Decimal(0),
    );

    const netCharges = Decimal.max(charges.minus(acctDiscounts), new Decimal(0));

    const directPaid = account.payments
      .filter((p) => p.accountItemId !== null && p.accountItemId !== undefined)
      .reduce(
        (sum, p) => sum.plus(new Decimal(p.amount.toString())),
        new Decimal(0),
      );

    const accountPaid = account.payments
      .filter((p) => p.accountItemId === null || p.accountItemId === undefined)
      .reduce(
        (sum, p) => sum.plus(new Decimal(p.amount.toString())),
        new Decimal(0),
      );

    const totalPaid = directPaid.plus(accountPaid);

    const refunded = account.payments
      .flatMap((p) => p.refunds)
      .reduce(
        (sum, r) => sum.plus(new Decimal(r.amount.toString())),
        new Decimal(0),
      );

    const balance = netCharges.minus(totalPaid).plus(refunded);

    return {
      charges: netCharges,
      directPaid,
      accountPaid,
      totalPaid,
      refunded,
      balance,
    };
  }

  private mapAccountResponse(account: any) {
    const calc = this.calculateBalance(account);

    return {
      id: account.id,
      patientId: account.patientId,
      patient: account.patient,
      createdAt: account.createdAt,
      summary: {
        charges: calc.charges.toFixed(2),
        directPaid: calc.directPaid.toFixed(2),
        accountPaid: calc.accountPaid.toFixed(2),
        totalPaid: calc.totalPaid.toFixed(2),
        refunded: calc.refunded.toFixed(2),
        balance: calc.balance.toFixed(2),
      },
      items: account.items.map((item: any) => ({
        ...item,
        unitPrice: item.unitPrice ? item.unitPrice.toString() : '0.00',
        amount: item.amount ? item.amount.toString() : '0.00',
        itemDiscount: item.itemDiscount
          ? {
              ...item.itemDiscount,
              amount: item.itemDiscount.amount.toString(),
            }
          : null,
      })),
      discounts: account.discounts.map((d: any) => ({
        ...d,
        amount: d.amount ? d.amount.toString() : '0.00',
      })),
      payments: account.payments.map((p: any) => ({
        ...p,
        amount: p.amount ? p.amount.toString() : '0.00',
        refunds: p.refunds
          ? p.refunds.map((r: any) => ({
              ...r,
              amount: r.amount ? r.amount.toString() : '0.00',
            }))
          : [],
      })),
      dueApprovals: account.dueApprovals
        ? account.dueApprovals.map((da: any) => ({
            ...da,
            balanceAtApproval: da.balanceAtApproval.toString(),
          }))
        : [],
    };
  }

  async getAccountByPatientId(patientId: string) {
    let account = await this.prisma.patientAccount.findUnique({
      where: { patientId },
      include: {
        patient: {
          select: { id: true, mrNumber: true, fullName: true, phone: true },
        },
        items: {
          orderBy: { createdAt: 'desc' },
          include: { itemDiscount: true },
        },
        discounts: {
          orderBy: { appliedAt: 'desc' },
        },
        payments: {
          orderBy: { collectedAt: 'desc' },
          include: { refunds: true },
        },
        dueApprovals: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!account) {
      // Lazy initialize account if not found
      account = await this.prisma.patientAccount.create({
        data: { patientId },
        include: {
          patient: {
            select: { id: true, mrNumber: true, fullName: true, phone: true },
          },
          items: { include: { itemDiscount: true } },
          discounts: true,
          payments: { include: { refunds: true } },
          dueApprovals: true,
        },
      });
    }

    return this.mapAccountResponse(account);
  }

  async getAccountById(id: string) {
    const account = await this.prisma.patientAccount.findUnique({
      where: { id },
      include: {
        patient: {
          select: { id: true, mrNumber: true, fullName: true, phone: true },
        },
        items: {
          orderBy: { createdAt: 'desc' },
          include: { itemDiscount: true },
        },
        discounts: {
          orderBy: { appliedAt: 'desc' },
        },
        payments: {
          orderBy: { collectedAt: 'desc' },
          include: { refunds: true },
        },
        dueApprovals: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!account) {
      throw new NotFoundException(`Patient account with ID ${id} not found`);
    }

    return this.mapAccountResponse(account);
  }

  async addAccountItem(
    accountId: string,
    dto: CreateManualItemDto,
    actorId: string,
    ip?: string,
    userAgent?: string,
  ) {
    const account = await this.prisma.patientAccount.findUnique({ where: { id: accountId } });
    if (!account) {
      throw new NotFoundException(`Account ${accountId} not found`);
    }

    const qty = dto.quantity && dto.quantity > 0 ? dto.quantity : 1;
    const unitPrice = new Decimal(dto.unitPrice);
    const amount = unitPrice.times(qty);

    const item = await this.prisma.accountItem.create({
      data: {
        accountId,
        source: dto.source.toUpperCase(),
        description: dto.description,
        quantity: qty,
        unitPrice: unitPrice.toFixed(2),
        amount: amount.toFixed(2),
        status: AccountItemStatus.PENDING,
        createdById: actorId,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'ACCOUNT_ITEM_ADD',
      entity: 'ACCOUNT_ITEM',
      entityId: item.id,
      newValues: { accountId, description: dto.description, amount: amount.toFixed(2) },
      ip,
      userAgent,
    });

    return {
      ...item,
      unitPrice: item.unitPrice.toString(),
      amount: item.amount.toString(),
    };
  }

  async recordPayment(
    accountId: string,
    dto: CreatePaymentDto,
    actorId: string,
    ip?: string,
    userAgent?: string,
  ) {
    const account = await this.prisma.patientAccount.findUnique({ where: { id: accountId } });
    if (!account) {
      throw new NotFoundException(`Account ${accountId} not found`);
    }

    const payAmount = new Decimal(dto.amount);
    if (payAmount.lessThanOrEqualTo(0)) {
      throw new BadRequestException('Payment amount must be greater than zero');
    }

    const createdPayment = await this.prisma.$transaction(async (tx) => {
      // Generate receipt reference: REC-YYMMDD-XXXX
      const today = new Date();
      const datePrefix = today.toISOString().slice(2, 10).replace(/-/g, '');
      const countToday = await tx.payment.count({
        where: {
          collectedAt: {
            gte: new Date(today.setUTCHours(0, 0, 0, 0)),
          },
        },
      });
      const receiptRef = `REC-${datePrefix}-${String(countToday + 1).padStart(4, '0')}`;

      const payment = await tx.payment.create({
        data: {
          accountId,
          accountItemId: dto.accountItemId || null,
          amount: payAmount.toFixed(2),
          method: dto.method ? dto.method.toUpperCase() : 'CASH',
          collectedById: actorId,
          receiptRef,
        },
      });

      // If directly paying a specific item, update status
      if (dto.accountItemId) {
        await tx.accountItem.update({
          where: { id: dto.accountItemId },
          data: { status: AccountItemStatus.DIRECTLY_PAID },
        });
      }

      return payment;
    });

    await this.auditService.log({
      actorId,
      action: 'BILLING_PAYMENT_COLLECT',
      entity: 'PAYMENT',
      entityId: createdPayment.id,
      newValues: {
        accountId,
        amount: payAmount.toFixed(2),
        receiptRef: createdPayment.receiptRef,
      },
      ip,
      userAgent,
    });

    return {
      ...createdPayment,
      amount: createdPayment.amount.toString(),
    };
  }

  async applyDiscount(
    accountId: string,
    dto: CreateDiscountDto,
    actorId: string,
    ip?: string,
    userAgent?: string,
  ) {
    const account = await this.prisma.patientAccount.findUnique({ where: { id: accountId } });
    if (!account) {
      throw new NotFoundException(`Account ${accountId} not found`);
    }

    const discountAmount = new Decimal(dto.amount);
    if (discountAmount.lessThanOrEqualTo(0)) {
      throw new BadRequestException('Discount amount must be greater than zero');
    }

    if (dto.accountItemId) {
      const item = await this.prisma.accountItem.findUnique({
        where: { id: dto.accountItemId },
        include: { itemDiscount: true },
      });

      if (!item || item.accountId !== accountId) {
        throw new NotFoundException('Account item not found on this account');
      }

      if (discountAmount.greaterThan(new Decimal(item.amount.toString()))) {
        throw new BadRequestException('Discount cannot exceed the total item amount');
      }

      const itemDiscount = await this.prisma.itemDiscount.upsert({
        where: { accountItemId: dto.accountItemId },
        update: {
          amount: discountAmount.toFixed(2),
          reason: dto.reason,
          authorizedById: actorId,
          appliedAt: new Date(),
        },
        create: {
          accountItemId: dto.accountItemId,
          amount: discountAmount.toFixed(2),
          reason: dto.reason,
          authorizedById: actorId,
        },
      });

      await this.auditService.log({
        actorId,
        action: 'ITEM_DISCOUNT_APPLY',
        entity: 'ITEM_DISCOUNT',
        entityId: itemDiscount.id,
        newValues: { accountItemId: dto.accountItemId, amount: discountAmount.toFixed(2), reason: dto.reason },
        ip,
        userAgent,
      });

      return {
        ...itemDiscount,
        amount: itemDiscount.amount.toString(),
      };
    } else {
      const accountDiscount = await this.prisma.accountDiscount.create({
        data: {
          accountId,
          amount: discountAmount.toFixed(2),
          reason: dto.reason,
          authorizedById: actorId,
        },
      });

      await this.auditService.log({
        actorId,
        action: 'ACCOUNT_DISCOUNT_APPLY',
        entity: 'ACCOUNT_DISCOUNT',
        entityId: accountDiscount.id,
        newValues: { accountId, amount: discountAmount.toFixed(2), reason: dto.reason },
        ip,
        userAgent,
      });

      return {
        ...accountDiscount,
        amount: accountDiscount.amount.toString(),
      };
    }
  }

  async processRefund(
    paymentId: string,
    dto: CreateRefundDto,
    actorId: string,
    ip?: string,
    userAgent?: string,
  ) {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: { refunds: true },
    });

    if (!payment) {
      throw new NotFoundException(`Payment with ID ${paymentId} not found`);
    }

    const refundAmount = new Decimal(dto.amount);
    if (refundAmount.lessThanOrEqualTo(0)) {
      throw new BadRequestException('Refund amount must be greater than zero');
    }

    const alreadyRefunded = payment.refunds.reduce(
      (sum, r) => sum.plus(new Decimal(r.amount.toString())),
      new Decimal(0),
    );

    const paymentAmount = new Decimal(payment.amount.toString());
    const availableToRefund = paymentAmount.minus(alreadyRefunded);

    if (refundAmount.greaterThan(availableToRefund)) {
      throw new BadRequestException(
        `Refund amount exceeds remaining payment capacity. Maximum refundable: ${availableToRefund.toFixed(2)}`,
      );
    }

    const refund = await this.prisma.refund.create({
      data: {
        paymentId,
        accountId: payment.accountId,
        amount: refundAmount.toFixed(2),
        reason: dto.reason,
        authorizedById: actorId,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'PAYMENT_REFUND',
      entity: 'REFUND',
      entityId: refund.id,
      newValues: { paymentId, amount: refundAmount.toFixed(2), reason: dto.reason },
      ip,
      userAgent,
    });

    return {
      ...refund,
      amount: refund.amount.toString(),
    };
  }

  async approveDue(
    accountId: string,
    dto: CreateDueApprovalDto,
    actorId: string,
    ip?: string,
    userAgent?: string,
  ) {
    const account = await this.getAccountById(accountId);
    const balance = new Decimal(account.summary.balance);

    if (balance.lessThanOrEqualTo(0)) {
      throw new BadRequestException('Cannot approve due when outstanding balance is zero');
    }

    const approval = await this.prisma.dueApproval.create({
      data: {
        accountId,
        approvedById: actorId,
        reason: dto.reason,
        balanceAtApproval: balance.toFixed(2),
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'DUE_APPROVAL_CREATE',
      entity: 'DUE_APPROVAL',
      entityId: approval.id,
      newValues: { accountId, balance: balance.toFixed(2), reason: dto.reason },
      ip,
      userAgent,
    });

    return {
      ...approval,
      balanceAtApproval: approval.balanceAtApproval.toString(),
    };
  }

  async checkout(accountId: string, actorId: string, ip?: string, userAgent?: string) {
    const account = await this.getAccountById(accountId);
    const balance = new Decimal(account.summary.balance);

    // Fetch system settings to verify checkout policy
    const settings = await this.prisma.systemSettings.findFirst();
    const enforceZero = settings?.checkoutRequiresZeroBalance ?? true;

    if (enforceZero && balance.greaterThan(0)) {
      // Check for active due approval
      const activeApproval = await this.prisma.dueApproval.findFirst({
        where: {
          accountId,
          OR: [
            { expiresAt: null },
            { expiresAt: { gte: new Date() } },
          ],
        },
        orderBy: { createdAt: 'desc' },
      });

      if (!activeApproval) {
        throw new BadRequestException(
          `Checkout blocked: Patient has an unpaid balance of PKR ${balance.toFixed(2)}. Settlement or authorized due approval required.`,
        );
      }
    }

    await this.auditService.log({
      actorId,
      action: 'CHECKOUT_COMPLETE',
      entity: 'PATIENT_ACCOUNT',
      entityId: accountId,
      newValues: { balance: balance.toFixed(2) },
      ip,
      userAgent,
    });

    return {
      message: 'Checkout completed successfully',
      accountId,
      finalBalance: balance.toFixed(2),
      checkoutAt: new Date().toISOString(),
    };
  }

  async getDailyCollection(targetDate?: string, collectorId?: string) {
    const date = targetDate ? new Date(targetDate) : new Date();
    const startOfDay = new Date(date);
    startOfDay.setUTCHours(0, 0, 0, 0);

    const endOfDay = new Date(date);
    endOfDay.setUTCHours(23, 59, 59, 999);

    const where: any = {
      collectedAt: {
        gte: startOfDay,
        lte: endOfDay,
      },
    };

    if (collectorId) {
      where.collectedById = collectorId;
    }

    const payments = await this.prisma.payment.findMany({
      where,
      include: {
        account: {
          include: {
            patient: { select: { fullName: true, mrNumber: true } },
          },
        },
        refunds: true,
      },
      orderBy: { collectedAt: 'asc' },
    });

    const totalCollected = payments.reduce(
      (sum, p) => sum.plus(new Decimal(p.amount.toString())),
      new Decimal(0),
    );

    const totalRefunded = payments
      .flatMap((p) => p.refunds)
      .reduce((sum, r) => sum.plus(new Decimal(r.amount.toString())), new Decimal(0));

    const netCollection = totalCollected.minus(totalRefunded);

    return {
      date: startOfDay.toISOString().slice(0, 10),
      totalCollected: totalCollected.toFixed(2),
      totalRefunded: totalRefunded.toFixed(2),
      netCollection: netCollection.toFixed(2),
      paymentsCount: payments.length,
      payments: payments.map((p) => ({
        ...p,
        amount: p.amount.toString(),
        refunds: p.refunds.map((r) => ({
          ...r,
          amount: r.amount.toString(),
        })),
      })),
    };
  }

  async getReceiptThermal(paymentId: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        account: {
          include: {
            patient: true,
          },
        },
        refunds: true,
      },
    });

    if (!payment) {
      throw new NotFoundException(`Payment with ID ${paymentId} not found`);
    }

    const settings = await this.prisma.systemSettings.findFirst();

    return {
      receiptRef: payment.receiptRef || `REC-${payment.id.slice(-6)}`,
      hospitalName: settings?.hospitalName || 'HMS Hospital',
      hospitalPhone: settings?.hospitalPhone || '',
      hospitalAddress: settings?.hospitalAddress || '',
      date: payment.collectedAt.toISOString(),
      patientName: payment.account.patient.fullName,
      mrNumber: payment.account.patient.mrNumber,
      amountPaid: payment.amount.toString(),
      paymentMethod: payment.method,
      collectedById: payment.collectedById,
    };
  }
}
