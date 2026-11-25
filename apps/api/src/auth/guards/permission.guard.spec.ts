import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionGuard } from './permission.guard';
import { RoleName, UserStatus } from '@hms/shared';

describe('PermissionGuard', () => {
  let guard: PermissionGuard;
  let reflector: Reflector;

  beforeEach(() => {
    reflector = new Reflector();
    guard = new PermissionGuard(reflector);
  });

  const createMockContext = (user: any): ExecutionContext => {
    return {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    } as unknown as ExecutionContext;
  };

  it('should allow access if no permissions are required', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    const context = createMockContext(null);

    expect(guard.canActivate(context)).toBe(true);
  });

  it('should throw UnauthorizedException if required permissions exist but user is not authenticated', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['patients:create']);
    const context = createMockContext(null);

    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });

  it('should allow access if user has ADMIN role regardless of individual permissions', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['patients:create']);
    const context = createMockContext({
      id: 'admin-1',
      roleName: RoleName.ADMIN,
      permissions: [],
    });

    expect(guard.canActivate(context)).toBe(true);
  });

  it('should allow access if non-admin user possesses all required permissions', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['patients:create', 'patients:read']);
    const context = createMockContext({
      id: 'reception-1',
      roleName: RoleName.RECEPTION,
      permissions: ['patients:create', 'patients:read', 'appointments:create'],
    });

    expect(guard.canActivate(context)).toBe(true);
  });

  it('should throw ForbiddenException (403) if user lacks one or more required permissions', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['patients:create']);
    const context = createMockContext({
      id: 'doctor-1',
      roleName: RoleName.DOCTOR,
      permissions: ['patients:read', 'visits:create'],
    });

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });
});
