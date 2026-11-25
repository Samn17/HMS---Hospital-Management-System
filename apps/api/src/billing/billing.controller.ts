import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  Ip,
  Headers,
} from '@nestjs/common';
import { BillingService } from './billing.service';
import {
  CreatePaymentDto,
  CreateRefundDto,
  CreateManualItemDto,
  CreateDueApprovalDto,
} from './dto/create-payment.dto';
import { CreateDiscountDto } from './dto/create-discount.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { PermissionAction, AuthUser, RoleName } from '@hms/shared';

@Controller()
@UseGuards(JwtAuthGuard, PermissionGuard)
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @Get('accounts/by-patient/:patientId')
  @RequirePermission(PermissionAction.BILLING_READ)
  async getByPatientId(@Param('patientId') patientId: string) {
    return this.billingService.getAccountByPatientId(patientId);
  }

  @Get('accounts/:id')
  @RequirePermission(PermissionAction.BILLING_READ)
  async getAccount(@Param('id') id: string) {
    return this.billingService.getAccountById(id);
  }

  @Post('accounts/:id/items')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PermissionAction.BILLING_COLLECT)
  async addItem(
    @Param('id') id: string,
    @Body() dto: CreateManualItemDto,
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.billingService.addAccountItem(id, dto, actorId, ip, userAgent);
  }

  @Post('accounts/:id/payments')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PermissionAction.BILLING_COLLECT)
  async recordPayment(
    @Param('id') id: string,
    @Body() dto: CreatePaymentDto,
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.billingService.recordPayment(id, dto, actorId, ip, userAgent);
  }

  @Post('accounts/:id/discount')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(PermissionAction.BILLING_DISCOUNT)
  async applyDiscount(
    @Param('id') id: string,
    @Body() dto: CreateDiscountDto,
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.billingService.applyDiscount(id, dto, actorId, ip, userAgent);
  }

  @Post('accounts/:id/due-approval')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PermissionAction.BILLING_CHECKOUT)
  async approveDue(
    @Param('id') id: string,
    @Body() dto: CreateDueApprovalDto,
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.billingService.approveDue(id, dto, actorId, ip, userAgent);
  }

  @Post('accounts/:id/checkout')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(PermissionAction.BILLING_CHECKOUT)
  async checkout(
    @Param('id') id: string,
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.billingService.checkout(id, actorId, ip, userAgent);
  }

  @Post('payments/:id/refund')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PermissionAction.BILLING_REFUND)
  async processRefund(
    @Param('id') id: string,
    @Body() dto: CreateRefundDto,
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.billingService.processRefund(id, dto, actorId, ip, userAgent);
  }

  @Get('receipts/:id/thermal')
  @RequirePermission(PermissionAction.BILLING_READ)
  async getReceiptThermal(@Param('id') id: string) {
    return this.billingService.getReceiptThermal(id);
  }

  @Get('reports/daily-collection')
  async getDailyCollection(
    @CurrentUser() user: AuthUser,
    @Query('date') date?: string,
  ) {
    // If not Admin, restrict report strictly to current collector
    const collectorId = user.roleName === RoleName.ADMIN ? undefined : user.id;
    return this.billingService.getDailyCollection(date, collectorId);
  }
}
