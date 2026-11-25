import {
  Injectable,
  ConflictException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import * as argon2 from 'argon2';
import { UserStatus } from '@hms/shared';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  // Field selector safely omitting passwordHash
  private readonly userSelect = {
    id: true,
    username: true,
    fullName: true,
    email: true,
    roleId: true,
    role: {
      select: {
        id: true,
        name: true,
        displayName: true,
      },
    },
    status: true,
    mustChangePassword: true,
    lastLoginAt: true,
    createdAt: true,
    updatedAt: true,
  };

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async findAll(params: { skip: number; limit: number; q?: string }) {
    const where: any = {};
    if (params.q) {
      where.OR = [
        { username: { contains: params.q, mode: 'insensitive' } },
        { fullName: { contains: params.q, mode: 'insensitive' } },
        { email: { contains: params.q, mode: 'insensitive' } },
      ];
    }

    const [total, users] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        skip: params.skip,
        take: params.limit,
        orderBy: { createdAt: 'desc' },
        select: this.userSelect,
      }),
    ]);

    return {
      data: users,
      total,
      page: Math.floor(params.skip / params.limit) + 1,
      limit: params.limit,
      totalPages: Math.ceil(total / params.limit) || 1,
    };
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: this.userSelect,
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    return user;
  }

  async create(dto: CreateUserDto, actorId: string, ip?: string, userAgent?: string) {
    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [
          { username: dto.username },
          ...(dto.email ? [{ email: dto.email }] : []),
        ],
      },
    });

    if (existing) {
      throw new ConflictException('Username or email already in use');
    }

    const passwordHash = await argon2.hash(dto.password);

    const created = await this.prisma.user.create({
      data: {
        username: dto.username,
        fullName: dto.fullName,
        email: dto.email,
        passwordHash,
        roleId: dto.roleId,
        status: dto.status || UserStatus.ACTIVE,
        mustChangePassword: true,
      },
      select: this.userSelect,
    });

    await this.auditService.log({
      actorId,
      action: 'USER_CREATE',
      entity: 'USER',
      entityId: created.id,
      newValues: { username: created.username, roleId: created.roleId },
      ip,
      userAgent,
    });

    return created;
  }

  async update(id: string, dto: UpdateUserDto, actorId: string, ip?: string, userAgent?: string) {
    const existing = await this.findOne(id);

    const data: any = {};
    if (dto.fullName) data.fullName = dto.fullName;
    if (dto.email !== undefined) data.email = dto.email;
    if (dto.roleId) data.roleId = dto.roleId;
    if (dto.status) data.status = dto.status;
    if (dto.password) {
      data.passwordHash = await argon2.hash(dto.password);
      data.mustChangePassword = true;
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data,
      select: this.userSelect,
    });

    await this.auditService.log({
      actorId,
      action: 'USER_UPDATE',
      entity: 'USER',
      entityId: id,
      oldValues: { fullName: existing.fullName, status: existing.status, roleId: existing.roleId },
      newValues: { fullName: updated.fullName, status: updated.status, roleId: updated.roleId },
      ip,
      userAgent,
    });

    return updated;
  }
}
