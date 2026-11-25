import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { AdmissionsService } from './admissions.service';
import { AdmissionStatus, AccountItemSource, AccountItemStatus } from '@hms/shared';
import Decimal from 'decimal.js';

@Injectable()
export class RentScheduleService {
  private readonly logger = new Logger(RentScheduleService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly admissionsService: AdmissionsService,
  ) {}

  /**
   * Automatically recalculates and updates Room Rent account items
   * for all currently admitted patients every day at midnight.
   */
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async handleNightlyRentRefresh() {
    this.logger.log('Starting scheduled nightly inpatient room rent calculation job...');
    const result = await this.refreshActiveAdmissionsRent();
    this.logger.log(`Nightly rent calculation completed. Processed ${result.processedCount} admissions.`);
  }

  /**
   * Refreshes the ROOM_RENT line item on the patient account for every active admission.
   */
  async refreshActiveAdmissionsRent(): Promise<{ processedCount: number; updatedAdmissions: string[] }> {
    const activeAdmissions = await this.prisma.admission.findMany({
      where: { status: AdmissionStatus.ADMITTED },
      include: {
        stays: {
          include: { bed: true },
        },
      },
    });

    const updatedAdmissions: string[] = [];

    for (const admission of activeAdmissions) {
      try {
        const liveCharges = await this.admissionsService.getLiveCharges(admission.id);
        const totalRent = new Decimal(liveCharges.totalRent);

        if (totalRent.greaterThan(0)) {
          // Find existing ROOM_RENT line item for this admission
          const descriptionPrefix = `Inpatient Room Rent`;
          const existingItem = await this.prisma.accountItem.findFirst({
            where: {
              accountId: admission.accountId,
              source: AccountItemSource.ROOM_RENT,
              status: AccountItemStatus.PENDING,
              description: { contains: admission.id.slice(-6) },
            },
          });

          const description = `${descriptionPrefix} (${admission.stays.length} stay segment(s)) - Admission #${admission.id.slice(-6)}`;

          if (existingItem) {
            await this.prisma.accountItem.update({
              where: { id: existingItem.id },
              data: {
                description,
                unitPrice: totalRent.toFixed(2),
                amount: totalRent.toFixed(2),
              },
            });
          } else {
            await this.prisma.accountItem.create({
              data: {
                accountId: admission.accountId,
                source: AccountItemSource.ROOM_RENT,
                description,
                quantity: 1,
                unitPrice: totalRent.toFixed(2),
                amount: totalRent.toFixed(2),
                status: AccountItemStatus.PENDING,
                createdById: admission.admittedById,
              },
            });
          }

          updatedAdmissions.push(admission.id);
        }
      } catch (err: any) {
        this.logger.error(`Failed to refresh rent for admission ${admission.id}: ${err.message}`, err.stack);
      }
    }

    return {
      processedCount: updatedAdmissions.length,
      updatedAdmissions,
    };
  }
}
