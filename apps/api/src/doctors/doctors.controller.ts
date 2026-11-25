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
  Ip,
  Headers,
} from '@nestjs/common';
import { DoctorsService } from './doctors.service';
import { CreateDoctorDto } from './dto/create-doctor.dto';
import { UpdateDoctorDto } from './dto/update-doctor.dto';
import { CreateScheduleDto } from './dto/create-schedule.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Pagination, PaginationParams } from '../common/decorators/pagination.decorator';
import { PermissionAction } from '@hms/shared';

@Controller('doctors')
@UseGuards(JwtAuthGuard, PermissionGuard)
export class DoctorsController {
  constructor(private readonly doctorsService: DoctorsService) {}

  @Get()
  async findAll(@Pagination() pagination: PaginationParams) {
    return this.doctorsService.findAll(pagination);
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.doctorsService.findOne(id);
  }

  @Get(':id/slots')
  async getSlots(@Param('id') id: string, @Query('date') date: string) {
    return this.doctorsService.getSlots(id, date);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PermissionAction.DOCTORS_MANAGE)
  async create(
    @Body() dto: CreateDoctorDto,
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.doctorsService.create(dto, actorId, ip, userAgent);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(PermissionAction.DOCTORS_MANAGE)
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateDoctorDto,
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.doctorsService.update(id, dto, actorId, ip, userAgent);
  }

  @Post(':id/schedules')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(PermissionAction.DOCTORS_MANAGE)
  async setSchedules(
    @Param('id') id: string,
    @Body() schedules: CreateScheduleDto[],
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.doctorsService.setSchedules(id, schedules, actorId, ip, userAgent);
  }
}
