import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { LoginDto, ChangePasswordDto } from './dto/login.dto';
import * as argon2 from 'argon2';
import { JwtPayload, AuthUser, UserStatus } from '@hms/shared';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly auditService: AuditService,
  ) {}

  async validateUserCredentials(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { username: dto.username },
      include: {
        role: {
          include: {
            permissions: {
              include: {
                permission: true,
              },
            },
          },
        },
        doctor: {
          select: { id: true },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid username or password');
    }

    if (user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('Account is inactive. Contact system administrator.');
    }

    const isPasswordValid = await argon2.verify(user.passwordHash, dto.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid username or password');
    }

    // Update last login timestamp
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const permissions = user.role.permissions.map((rp) => rp.permission.action);

    const authUser: AuthUser = {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      roleId: user.roleId,
      roleName: user.role.name,
      permissions,
      doctorId: user.doctor?.id || null,
      status: user.status as UserStatus,
      mustChangePassword: user.mustChangePassword,
    };

    return authUser;
  }

  async generateTokens(user: { id: string; username: string; roleId: string; roleName: string }) {
    const payload: JwtPayload = {
      sub: user.id,
      username: user.username,
      roleId: user.roleId,
      roleName: user.roleName,
    };

    const accessToken = this.jwtService.sign(payload, {
      secret: process.env.JWT_ACCESS_SECRET || 'super-secret-jwt-access-key-replace-in-production-min-32-chars',
      expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    });

    const refreshToken = this.jwtService.sign(payload, {
      secret: process.env.JWT_REFRESH_SECRET || 'super-secret-jwt-refresh-key-replace-in-production-min-32-chars',
      expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    });

    return { accessToken, refreshToken };
  }

  async login(dto: LoginDto, ip?: string, userAgent?: string) {
    const user = await this.validateUserCredentials(dto);
    const { accessToken, refreshToken } = await this.generateTokens(user);

    await this.auditService.log({
      actorId: user.id,
      action: 'AUTH_LOGIN',
      entity: 'USER',
      entityId: user.id,
      newValues: { username: user.username, role: user.roleName },
      ip,
      userAgent,
    });

    return {
      accessToken,
      refreshToken,
      user,
    };
  }

  async refresh(user: { id: string; username: string; roleId: string; roleName: string }) {
    const payload: JwtPayload = {
      sub: user.id,
      username: user.username,
      roleId: user.roleId,
      roleName: user.roleName,
    };

    const accessToken = this.jwtService.sign(payload, {
      secret: process.env.JWT_ACCESS_SECRET || 'super-secret-jwt-access-key-replace-in-production-min-32-chars',
      expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    });

    return { accessToken };
  }

  async changePassword(userId: string, dto: ChangePasswordDto, ip?: string, userAgent?: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const isMatch = await argon2.verify(user.passwordHash, dto.currentPassword);
    if (!isMatch) {
      throw new BadRequestException('Current password is incorrect');
    }

    const newHash = await argon2.hash(dto.newPassword);
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: newHash,
        mustChangePassword: false,
      },
    });

    await this.auditService.log({
      actorId: userId,
      action: 'PASSWORD_CHANGE',
      entity: 'USER',
      entityId: userId,
      ip,
      userAgent,
    });

    return { message: 'Password successfully updated' };
  }
}
