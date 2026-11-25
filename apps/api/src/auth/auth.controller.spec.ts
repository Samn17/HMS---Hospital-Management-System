import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { Response } from 'express';
import { UserStatus } from '@hms/shared';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: AuthService;

  const mockUser = {
    id: 'user-1',
    username: 'admin',
    fullName: 'System Administrator',
    email: 'admin@hms.local',
    roleId: 'role-admin',
    roleName: 'ADMIN',
    permissions: ['patients:create', 'users:manage'],
    doctorId: null,
    status: UserStatus.ACTIVE,
    mustChangePassword: false,
  };

  const mockAuthService = {
    login: jest.fn().mockResolvedValue({
      accessToken: 'mock-access-token',
      refreshToken: 'mock-refresh-token',
      user: mockUser,
    }),
    refresh: jest.fn().mockResolvedValue({
      accessToken: 'new-mock-access-token',
    }),
    changePassword: jest.fn().mockResolvedValue({
      message: 'Password successfully updated',
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: mockAuthService,
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
    authService = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('login', () => {
    it('should set httpOnly cookie and return accessToken and user without refreshToken in body', async () => {
      const mockResponse = {
        cookie: jest.fn(),
      } as unknown as Response;

      const result = await controller.login(
        { username: 'admin', password: 'Password123' },
        mockResponse,
        '127.0.0.1',
        'jest-agent',
      );

      expect(authService.login).toHaveBeenCalledWith(
        { username: 'admin', password: 'Password123' },
        '127.0.0.1',
        'jest-agent',
      );

      expect(mockResponse.cookie).toHaveBeenCalledWith(
        'refresh_token',
        'mock-refresh-token',
        expect.objectContaining({
          httpOnly: true,
          path: '/api/v1/auth',
        }),
      );

      expect(result).toEqual({
        accessToken: 'mock-access-token',
        user: mockUser,
      });
      expect((result as any).refreshToken).toBeUndefined();
    });
  });

  describe('getProfile', () => {
    it('should return the current user object', () => {
      const profile = controller.getProfile(mockUser);
      expect(profile).toEqual(mockUser);
    });
  });
});
