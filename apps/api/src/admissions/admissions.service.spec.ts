import { Test, TestingModule } from '@nestjs/testing';
import { AdmissionsService } from './admissions.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { RentMode } from '@hms/shared';
import Decimal from 'decimal.js';

describe('AdmissionsService - Room Rent Calculations', () => {
  let service: AdmissionsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdmissionsService,
        {
          provide: PrismaService,
          useValue: {},
        },
        {
          provide: AuditService,
          useValue: { log: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<AdmissionsService>(AdmissionsService);
  });

  describe('24H Cycle Rent Mode (ADM-08, ADM-09)', () => {
    const dailyRate = 2500;

    it('case 1: stay of 4 hours counts as 1 day', () => {
      const start = new Date('2026-11-10T10:00:00Z');
      const end = new Date('2026-11-10T14:00:00Z');

      const res = service.calculateStayRent(start, end, dailyRate, RentMode.HOURS_24);
      expect(res.days).toBe(1);
      expect(res.rentAmount.toString()).toBe('2500');
    });

    it('case 2: stay of exactly 24 hours counts as 1 day', () => {
      const start = new Date('2026-11-10T10:00:00Z');
      const end = new Date('2026-11-11T10:00:00Z');

      const res = service.calculateStayRent(start, end, dailyRate, RentMode.HOURS_24);
      expect(res.days).toBe(1);
      expect(res.rentAmount.toString()).toBe('2500');
    });

    it('case 3: stay of 24 hours and 1 minute counts as 2 days (next 24h block started)', () => {
      const start = new Date('2026-11-10T10:00:00Z');
      const end = new Date('2026-11-11T10:01:00Z');

      const res = service.calculateStayRent(start, end, dailyRate, RentMode.HOURS_24);
      expect(res.days).toBe(2);
      expect(res.rentAmount.toString()).toBe('5000');
    });

    it('case 4: stay of 48 hours counts as 2 days', () => {
      const start = new Date('2026-11-10T10:00:00Z');
      const end = new Date('2026-11-12T10:00:00Z');

      const res = service.calculateStayRent(start, end, dailyRate, RentMode.HOURS_24);
      expect(res.days).toBe(2);
      expect(res.rentAmount.toString()).toBe('5000');
    });

    it('case 5: stay of 49 hours counts as 3 days', () => {
      const start = new Date('2026-11-10T10:00:00Z');
      const end = new Date('2026-11-12T11:00:00Z');

      const res = service.calculateStayRent(start, end, dailyRate, RentMode.HOURS_24);
      expect(res.days).toBe(3);
      expect(res.rentAmount.toString()).toBe('7500');
    });

    it('case 6: zero duration boundary counts as 1 day minimum', () => {
      const start = new Date('2026-11-10T10:00:00Z');
      const end = new Date('2026-11-10T10:00:00Z');

      const res = service.calculateStayRent(start, end, dailyRate, RentMode.HOURS_24);
      expect(res.days).toBe(1);
      expect(res.rentAmount.toString()).toBe('2500');
    });
  });

  describe('Calendar Rent Mode (ADM-08)', () => {
    const dailyRate = 1800;

    it('case 1: same calendar day counts as 1 day', () => {
      const start = new Date('2026-11-10T08:00:00');
      const end = new Date('2026-11-10T22:00:00');

      const res = service.calculateStayRent(start, end, dailyRate, RentMode.CALENDAR);
      expect(res.days).toBe(1);
      expect(res.rentAmount.toString()).toBe('1800');
    });

    it('case 2: crossing midnight (e.g. 11:30 PM to 1:00 AM) counts as 2 calendar days', () => {
      const start = new Date('2026-11-10T23:30:00');
      const end = new Date('2026-11-11T01:00:00');

      const res = service.calculateStayRent(start, end, dailyRate, RentMode.CALENDAR);
      expect(res.days).toBe(2);
      expect(res.rentAmount.toString()).toBe('3600');
    });
  });
});
