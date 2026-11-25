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
import { AdmissionsService } from './admissions.service';
import { RentScheduleService } from './rent-schedule.service';
import {
  CreateAdmissionDto,
  TransferBedDto,
  AddAdmissionServiceDto,
  DischargePatientDto,
} from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { PermissionAction, AuthUser, RentMode } from '@hms/shared';

@Controller('admissions')
@UseGuards(JwtAuthGuard, PermissionGuard)
export class AdmissionsController {
  constructor(
    private readonly admissionsService: AdmissionsService,
    private readonly rentScheduleService: RentScheduleService,
  ) {}

  @Post('cron/refresh-rent')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(PermissionAction.ADMISSIONS_UPDATE)
  async triggerRentRefresh() {
    return this.rentScheduleService.refreshActiveAdmissionsRent();
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PermissionAction.ADMISSIONS_CREATE)
  async createAdmission(
    @Body() dto: CreateAdmissionDto,
    @CurrentUser() user: AuthUser,
    @Ip() ip?: string,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.admissionsService.createAdmission(dto, user.id, ip, userAgent);
  }

  @Get(':id')
  @RequirePermission(PermissionAction.ADMISSIONS_READ)
  async getAdmission(@Param('id') id: string) {
    return this.admissionsService.getAdmission(id);
  }

  @Get('patient/:patientId')
  @RequirePermission(PermissionAction.ADMISSIONS_READ)
  async getActiveAdmissionByPatient(@Param('patientId') patientId: string) {
    return this.admissionsService.getActiveAdmissionByPatient(patientId);
  }

  @Post(':id/transfer')
  @RequirePermission(PermissionAction.ADMISSIONS_UPDATE)
  async transferBed(
    @Param('id') id: string,
    @Body() dto: TransferBedDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.admissionsService.transferBed(id, dto, user.id);
  }

  @Post(':id/services')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PermissionAction.ADMISSIONS_UPDATE)
  async addService(
    @Param('id') id: string,
    @Body() dto: AddAdmissionServiceDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.admissionsService.addService(id, dto, user.id);
  }

  @Get(':id/charges')
  @RequirePermission(PermissionAction.ADMISSIONS_READ)
  async getLiveCharges(
    @Param('id') id: string,
    @Query('mode') mode?: string,
  ) {
    const rentMode =
      mode && mode.toUpperCase() === 'CALENDAR'
        ? RentMode.CALENDAR
        : RentMode.HOURS_24;
    return this.admissionsService.getLiveCharges(id, rentMode);
  }

  @Post(':id/discharge')
  @RequirePermission(PermissionAction.ADMISSIONS_UPDATE)
  async dischargePatient(
    @Param('id') id: string,
    @Body() dto: DischargePatientDto,
    @CurrentUser() user: AuthUser,
    @Ip() ip?: string,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.admissionsService.dischargePatient(id, dto, user.id, ip, userAgent);
  }
}
