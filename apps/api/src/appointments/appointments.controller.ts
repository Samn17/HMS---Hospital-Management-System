import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  ForbiddenException,
  Ip,
  Headers,
} from '@nestjs/common';
import { AppointmentsService } from './appointments.service';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { UpdateAppointmentDto } from './dto/update-appointment.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Pagination, PaginationParams } from '../common/decorators/pagination.decorator';
import { AuthUser, PermissionAction, AppointmentStatus } from '@hms/shared';

@Controller('appointments')
@UseGuards(JwtAuthGuard, PermissionGuard)
export class AppointmentsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PermissionAction.APPOINTMENTS_CREATE)
  async create(
    @Body() dto: CreateAppointmentDto,
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.appointmentsService.create(dto, actorId, ip, userAgent);
  }

  @Get('my-today')
  @RequirePermission(PermissionAction.APPOINTMENTS_READ)
  async findMyToday(
    @CurrentUser() user: AuthUser,
    @Query('date') date?: string,
  ) {
    if (!user.doctorId) {
      throw new ForbiddenException('Current logged-in account is not linked to an active doctor profile');
    }
    return this.appointmentsService.findMyToday(user.doctorId, date);
  }

  @Get()
  @RequirePermission(PermissionAction.APPOINTMENTS_READ)
  async findAll(
    @Pagination() pagination: PaginationParams,
    @Query('doctorId') doctorId?: string,
    @Query('patientId') patientId?: string,
    @Query('date') date?: string,
    @Query('status') status?: AppointmentStatus,
  ) {
    return this.appointmentsService.findAll({
      skip: pagination.skip,
      limit: pagination.limit,
      doctorId,
      patientId,
      date,
      status,
    });
  }

  @Get(':id')
  @RequirePermission(PermissionAction.APPOINTMENTS_READ)
  async findOne(@Param('id') id: string) {
    return this.appointmentsService.findOne(id);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(PermissionAction.APPOINTMENTS_UPDATE)
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateAppointmentDto,
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.appointmentsService.update(id, dto, actorId, ip, userAgent);
  }

  @Patch(':id/status')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(PermissionAction.APPOINTMENTS_UPDATE)
  async updateStatus(
    @Param('id') id: string,
    @Body('status') status: AppointmentStatus,
    @CurrentUser() user: AuthUser,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.appointmentsService.updateStatus(
      id,
      status,
      user.id,
      user.doctorId,
      user.roleName,
      ip,
      userAgent,
    );
  }
}
