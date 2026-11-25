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
import { PatientsService } from './patients.service';
import { CreatePatientDto } from './dto/create-patient.dto';
import { UpdatePatientDto } from './dto/update-patient.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Pagination, PaginationParams } from '../common/decorators/pagination.decorator';
import { PermissionAction } from '@hms/shared';

@Controller('patients')
@UseGuards(JwtAuthGuard, PermissionGuard)
export class PatientsController {
  constructor(private readonly patientsService: PatientsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PermissionAction.PATIENTS_CREATE)
  async create(
    @Body() dto: CreatePatientDto,
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.patientsService.create(dto, actorId, ip, userAgent);
  }

  @Get('search')
  @RequirePermission(PermissionAction.PATIENTS_READ)
  async search(@Query('q') q: string) {
    return this.patientsService.search(q);
  }

  @Get()
  @RequirePermission(PermissionAction.PATIENTS_READ)
  async findAll(@Pagination() pagination: PaginationParams) {
    return this.patientsService.findAll(pagination);
  }

  @Get(':id')
  @RequirePermission(PermissionAction.PATIENTS_READ)
  async findOne(@Param('id') id: string) {
    return this.patientsService.findOne(id);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(PermissionAction.PATIENTS_UPDATE)
  async update(
    @Param('id') id: string,
    @Body() dto: UpdatePatientDto,
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.patientsService.update(id, dto, actorId, ip, userAgent);
  }

  @Get(':id/timeline')
  @RequirePermission(PermissionAction.PATIENTS_READ)
  async getTimeline(@Param('id') id: string) {
    return this.patientsService.getTimeline(id);
  }
}
