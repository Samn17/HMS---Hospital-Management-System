import { Module } from '@nestjs/common';
import { AdmissionsController } from './admissions.controller';
import { BedsController } from './beds.controller';
import { AdmissionsService } from './admissions.service';
import { RentScheduleService } from './rent-schedule.service';
import { PrismaModule } from '../prisma/prisma.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [PrismaModule, AuditModule],
  controllers: [AdmissionsController, BedsController],
  providers: [AdmissionsService, RentScheduleService],
  exports: [AdmissionsService, RentScheduleService],
})
export class AdmissionsModule {}
