import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  Ip,
  Headers,
} from '@nestjs/common';
import { PharmacyService } from './pharmacy.service';
import { CreateMedicineDto, CreateBatchDto, CreateSaleDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { PermissionAction, AuthUser } from '@hms/shared';

@Controller('pharmacy')
@UseGuards(JwtAuthGuard, PermissionGuard)
export class PharmacyController {
  constructor(private readonly pharmacyService: PharmacyService) {}

  @Get('medicines')
  @RequirePermission(PermissionAction.PHARMACY_READ)
  async getMedicines(
    @Query('q') q?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.pharmacyService.getMedicines(
      q,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
    );
  }

  @Post('medicines')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PermissionAction.PHARMACY_STOCK)
  async createMedicine(
    @Body() dto: CreateMedicineDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.pharmacyService.createMedicine(dto, user.id);
  }

  @Get('stock')
  @RequirePermission(PermissionAction.PHARMACY_READ)
  async getStock(@Query('q') q?: string) {
    return this.pharmacyService.getStock(q);
  }

  @Get('alerts')
  @RequirePermission(PermissionAction.PHARMACY_READ)
  async getAlerts(@Query('days') days?: string) {
    return this.pharmacyService.getAlerts(days ? parseInt(days, 10) : 90);
  }

  @Post('batches')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PermissionAction.PHARMACY_STOCK)
  async createBatch(
    @Body() dto: CreateBatchDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.pharmacyService.createBatch(dto, user.id);
  }

  @Get('patients/:patientId/prescriptions')
  @RequirePermission(PermissionAction.PRESCRIPTIONS_READ)
  async getPatientPrescriptions(@Param('patientId') patientId: string) {
    return this.pharmacyService.getPatientPrescriptions(patientId);
  }

  @Post('sales')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PermissionAction.PHARMACY_SELL)
  async createSale(
    @Body() dto: CreateSaleDto,
    @CurrentUser() user: AuthUser,
    @Ip() ip?: string,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.pharmacyService.createSale(dto, user.id, ip, userAgent);
  }

  @Post('dispense')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PermissionAction.PHARMACY_SELL)
  async dispense(
    @Body() dto: CreateSaleDto,
    @CurrentUser() user: AuthUser,
    @Ip() ip?: string,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.pharmacyService.createSale(dto, user.id, ip, userAgent);
  }

  @Get('sales')
  @RequirePermission(PermissionAction.PHARMACY_READ)
  async getSales(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.pharmacyService.getSales(
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
    );
  }
}
