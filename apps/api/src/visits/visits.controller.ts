import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  Ip,
  Headers,
} from '@nestjs/common';
import { VisitsService } from './visits.service';
import {
  CreateVisitDto,
  UpdateVisitDto,
  CreatePrescriptionDto,
  CreateLabOrderDto,
  CreateAdmissionRequestDto,
} from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Permission as PermissionAction, AuthUser } from '@hms/shared';

@Controller('visits')
@UseGuards(JwtAuthGuard, PermissionGuard)
export class VisitsController {
  constructor(private readonly visitsService: VisitsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PermissionAction.VISITS_CREATE)
  async startVisit(
    @Body() dto: CreateVisitDto,
    @CurrentUser() user: AuthUser,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.visitsService.startVisit(dto, user.id, user.doctorId, ip, userAgent);
  }

  @Get(':id/prescription')
  @RequirePermission(PermissionAction.PRESCRIPTIONS_READ)
  async getPrescriptionData(@Param('id') id: string) {
    return this.visitsService.getPrescriptionData(id);
  }

  @Get(':id')
  @RequirePermission(PermissionAction.VISITS_READ)
  async getVisit(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.visitsService.getVisit(id, user.id, user.roleName, user.doctorId);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(PermissionAction.VISITS_UPDATE)
  async updateVisit(
    @Param('id') id: string,
    @Body() dto: UpdateVisitDto,
    @CurrentUser() user: AuthUser,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.visitsService.updateVisit(id, dto, user.id, user.doctorId, ip, userAgent);
  }

  @Post(':id/prescription')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PermissionAction.PRESCRIPTIONS_CREATE)
  async createPrescription(
    @Param('id') id: string,
    @Body() dto: CreatePrescriptionDto,
    @CurrentUser() user: AuthUser,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.visitsService.createPrescription(id, dto, user.id, user.doctorId, ip, userAgent);
  }

  @Post(':id/lab-orders')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PermissionAction.LAB_ORDERS_CREATE)
  async createLabOrder(
    @Param('id') id: string,
    @Body() dto: CreateLabOrderDto,
    @CurrentUser() user: AuthUser,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.visitsService.createLabOrder(id, dto, user.id, user.doctorId, ip, userAgent);
  }

  @Post(':id/admission-request')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PermissionAction.ADMISSIONS_CREATE)
  async createAdmissionRequest(
    @Param('id') id: string,
    @Body() dto: CreateAdmissionRequestDto,
    @CurrentUser() user: AuthUser,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.visitsService.createAdmissionRequest(id, dto, user.id, user.doctorId, ip, userAgent);
  }
}
