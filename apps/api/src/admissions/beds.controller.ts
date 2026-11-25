import {
  Controller,
  Get,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AdmissionsService } from './admissions.service';
import { UpdateBedStatusDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { PermissionAction, AuthUser, BedStatus } from '@hms/shared';

@Controller('beds')
@UseGuards(JwtAuthGuard, PermissionGuard)
export class BedsController {
  constructor(private readonly admissionsService: AdmissionsService) {}

  @Get()
  @RequirePermission(PermissionAction.ADMISSIONS_READ)
  async getBeds(@Query('status') status?: string) {
    const bedStatus = status ? (status.toUpperCase() as BedStatus) : undefined;
    return this.admissionsService.getBeds(bedStatus);
  }

  @Patch(':id/status')
  @RequirePermission(PermissionAction.ADMISSIONS_UPDATE)
  async updateBedStatus(
    @Param('id') id: string,
    @Body() dto: UpdateBedStatusDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.admissionsService.updateBedStatus(
      id,
      dto.status as BedStatus,
      user.id,
    );
  }
}
