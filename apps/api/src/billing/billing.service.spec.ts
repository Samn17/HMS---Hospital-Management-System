import { Test, TestingModule } from '@nestjs/testing';
import { BillingService, AccountWithItemsAndPayments } from './billing.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import Decimal from 'decimal.js';

describe('BillingService - calculateBalance', () => {
  let service: BillingService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BillingService,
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

    service = module.get<BillingService>(BillingService);
  });

  it('case 1: zero balance for empty account', () => {
    const account: AccountWithItemsAndPayments = {
      id: 'acc-empty',
      items: [],
      discounts: [],
      payments: [],
    };

    const res = service.calculateBalance(account);
    expect(res.charges.toString()).toBe('0');
    expect(res.totalPaid.toString()).toBe('0');
    expect(res.balance.toString()).toBe('0');
  });

  it('case 2: pure charges without payments', () => {
    const account: AccountWithItemsAndPayments = {
      id: 'acc-1',
      items: [
        { id: 'item-1', amount: new Decimal('2000.00'), status: 'PENDING' },
        { id: 'item-2', amount: '1500.00', status: 'PENDING' },
      ],
      discounts: [],
      payments: [],
    };

    const res = service.calculateBalance(account);
    expect(res.charges.toString()).toBe('3500');
    expect(res.totalPaid.toString()).toBe('0');
    expect(res.balance.toString()).toBe('3500');
  });

  it('case 3: cancelled items must be excluded from charges', () => {
    const account: AccountWithItemsAndPayments = {
      id: 'acc-2',
      items: [
        { id: 'item-1', amount: '2000.00', status: 'PENDING' },
        { id: 'item-2', amount: '1500.00', status: 'CANCELLED' },
      ],
      discounts: [],
      payments: [],
    };

    const res = service.calculateBalance(account);
    expect(res.charges.toString()).toBe('2000');
    expect(res.balance.toString()).toBe('2000');
  });

  it('case 4: item discounts reduce specific item charge', () => {
    const account: AccountWithItemsAndPayments = {
      id: 'acc-3',
      items: [
        {
          id: 'item-1',
          amount: '2000.00',
          status: 'PENDING',
          itemDiscount: { amount: '500.00' },
        },
        { id: 'item-2', amount: '1000.00', status: 'PENDING' },
      ],
      discounts: [],
      payments: [],
    };

    const res = service.calculateBalance(account);
    // (2000 - 500) + 1000 = 2500
    expect(res.charges.toString()).toBe('2500');
    expect(res.balance.toString()).toBe('2500');
  });

  it('case 5: account-level discounts reduce total charges and cannot drop net charges below 0', () => {
    const account: AccountWithItemsAndPayments = {
      id: 'acc-4',
      items: [{ id: 'item-1', amount: '3000.00', status: 'PENDING' }],
      discounts: [{ id: 'disc-1', amount: '1000.00' }],
      payments: [],
    };

    const res = service.calculateBalance(account);
    expect(res.charges.toString()).toBe('2000');
    expect(res.balance.toString()).toBe('2000');

    // Test cap at 0
    const overDiscountAccount: AccountWithItemsAndPayments = {
      id: 'acc-4b',
      items: [{ id: 'item-1', amount: '500.00', status: 'PENDING' }],
      discounts: [{ id: 'disc-1', amount: '1000.00' }],
      payments: [],
    };
    const resOver = service.calculateBalance(overDiscountAccount);
    expect(resOver.charges.toString()).toBe('0');
    expect(resOver.balance.toString()).toBe('0');
  });

  it('case 6: direct and account payments both reduce balance correctly', () => {
    const account: AccountWithItemsAndPayments = {
      id: 'acc-5',
      items: [
        { id: 'item-1', amount: '2000.00', status: 'DIRECTLY_PAID' },
        { id: 'item-2', amount: '3000.00', status: 'PENDING' },
      ],
      discounts: [],
      payments: [
        { id: 'pay-1', amount: '2000.00', accountItemId: 'item-1', refunds: [] },
        { id: 'pay-2', amount: '1000.00', accountItemId: null, refunds: [] },
      ],
    };

    const res = service.calculateBalance(account);
    expect(res.charges.toString()).toBe('5000');
    expect(res.directPaid.toString()).toBe('2000');
    expect(res.accountPaid.toString()).toBe('1000');
    expect(res.totalPaid.toString()).toBe('3000');
    expect(res.balance.toString()).toBe('2000');
  });

  it('case 7: refunds add back to outstanding balance', () => {
    const account: AccountWithItemsAndPayments = {
      id: 'acc-6',
      items: [{ id: 'item-1', amount: '5000.00', status: 'PENDING' }],
      discounts: [],
      payments: [
        {
          id: 'pay-1',
          amount: '5000.00',
          accountItemId: null,
          refunds: [{ amount: '1500.00' }],
        },
      ],
    };

    const res = service.calculateBalance(account);
    // Net charges: 5000, Total paid: 5000, Refunded: 1500 => Balance: 5000 - 5000 + 1500 = 1500
    expect(res.charges.toString()).toBe('5000');
    expect(res.totalPaid.toString()).toBe('5000');
    expect(res.refunded.toString()).toBe('1500');
    expect(res.balance.toString()).toBe('1500');
  });

  it('case 8: exact settlement produces 0 balance', () => {
    const account: AccountWithItemsAndPayments = {
      id: 'acc-7',
      items: [
        { id: 'item-1', amount: '4000.00', status: 'PENDING', itemDiscount: { amount: '500.00' } },
      ],
      discounts: [{ id: 'disc-1', amount: '500.00' }],
      payments: [{ id: 'pay-1', amount: '3000.00', accountItemId: null, refunds: [] }],
    };

    // 4000 - 500 = 3500; 3500 - 500 = 3000 charges; 3000 paid => 0 balance
    const res = service.calculateBalance(account);
    expect(res.charges.toString()).toBe('3000');
    expect(res.totalPaid.toString()).toBe('3000');
    expect(res.balance.toString()).toBe('0');
  });
});
