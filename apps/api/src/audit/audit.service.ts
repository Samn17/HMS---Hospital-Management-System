import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

export interface CreateAuditLogDto {
  actorId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  oldValues?: Record<string, any> | null;
  newValues?: Record<string, any> | null;
  ip?: string | null;
  userAgent?: string | null;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  private sanitize(data?: Record<string, any> | null): Prisma.InputJsonValue | undefined {
    if (!data || typeof data !== 'object') {
      return undefined;
    }
    const clean = { ...data };
    const sensitiveKeys = ['password', 'passwordHash', 'token', 'refreshToken', 'secret'];
    for (const key of Object.keys(clean)) {
      if (sensitiveKeys.some((s) => key.toLowerCase().includes(s.toLowerCase()))) {
        clean[key] = '[REDACTED]';
      }
    }
    return clean as Prisma.InputJsonValue;
  }

  async log(dto: CreateAuditLogDto): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          actorId: dto.actorId ?? null,
          action: dto.action,
          entity: dto.entity,
          entityId: dto.entityId ?? null,
          oldValues: this.sanitize(dto.oldValues),
          newValues: this.sanitize(dto.newValues),
          ip: dto.ip ?? null,
          userAgent: dto.userAgent ?? null,
        },
      });
    } catch (error) {
      // Audit log write failure must not break main transaction unless required, but log heavily
      this.logger.error(`Failed to record audit log: ${dto.action} on ${dto.entity}`, error);
    }
  }

  async findMany(params: {
    entity?: string;
    entityId?: string;
    actorId?: string;
    skip?: number;
    take?: number;
  }) {
    const where: Prisma.AuditLogWhereInput = {};
    if (params.entity) where.entity = params.entity;
    if (params.entityId) where.entityId = params.entityId;
    if (params.actorId) where.actorId = params.actorId;

    const [total, data] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        skip: params.skip || 0,
        take: params.take || 20,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return { total, data };
  }
}
