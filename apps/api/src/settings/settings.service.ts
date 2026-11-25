import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { RentMode } from '@prisma/client';
import Decimal from 'decimal.js';

@Injectable()
export class SettingsService {
  private readonly logger = new Logger(SettingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private mapSettingsResponse(settings: any) {
    return {
      ...settings,
      taxRate: settings.taxRate ? settings.taxRate.toString() : '0.0000',
    };
  }

  async getSettings() {
    let settings = await this.prisma.systemSettings.findUnique({
      where: { id: 1 },
    });

    if (!settings) {
      settings = await this.prisma.systemSettings.create({
        data: {
          id: 1,
          hospitalName: 'HMS Hospital',
          timezone: 'Asia/Karachi',
          rentMode: RentMode.HOURS_24,
          rentCompletedPeriodsOnly: true,
          nearExpiryDays: 90,
          lowStockGlobalThreshold: 20,
          checkoutRequiresZeroBalance: true,
          taxEnabled: false,
        },
      });
    }

    return this.mapSettingsResponse(settings);
  }

  async updateSettings(dto: UpdateSettingsDto, actorId: string, ip?: string, userAgent?: string) {
    const existing = await this.getSettings();

    const data: any = {};
    if (dto.hospitalName !== undefined) data.hospitalName = dto.hospitalName;
    if (dto.hospitalAddress !== undefined) data.hospitalAddress = dto.hospitalAddress;
    if (dto.hospitalPhone !== undefined) data.hospitalPhone = dto.hospitalPhone;
    if (dto.timezone !== undefined) data.timezone = dto.timezone;
    if (dto.rentMode !== undefined) data.rentMode = dto.rentMode as RentMode;
    if (dto.rentCompletedPeriodsOnly !== undefined) data.rentCompletedPeriodsOnly = dto.rentCompletedPeriodsOnly;
    if (dto.nearExpiryDays !== undefined) data.nearExpiryDays = dto.nearExpiryDays;
    if (dto.lowStockGlobalThreshold !== undefined) data.lowStockGlobalThreshold = dto.lowStockGlobalThreshold;
    if (dto.checkoutRequiresZeroBalance !== undefined) data.checkoutRequiresZeroBalance = dto.checkoutRequiresZeroBalance;
    if (dto.taxEnabled !== undefined) data.taxEnabled = dto.taxEnabled;
    if (dto.taxRate !== undefined) data.taxRate = new Decimal(dto.taxRate).toFixed(4);
    if (dto.taxLabel !== undefined) data.taxLabel = dto.taxLabel;
    if (dto.taxInclusive !== undefined) data.taxInclusive = dto.taxInclusive;

    const updated = await this.prisma.systemSettings.update({
      where: { id: 1 },
      data,
    });

    await this.auditService.log({
      actorId,
      action: 'SETTINGS_UPDATE',
      entity: 'SYSTEM_SETTINGS',
      entityId: '1',
      oldValues: existing,
      newValues: this.mapSettingsResponse(updated),
      ip,
      userAgent,
    });

    return this.mapSettingsResponse(updated);
  }
}
