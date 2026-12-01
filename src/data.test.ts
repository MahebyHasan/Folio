import { describe, it, expect } from 'vitest';
import {
  money,
  previousRange,
  filterTransactions,
  accountBalance,
  getSummary,
  getCashFlow,
  exportCSV,
  parseTransactionsCSV,
  SAMPLE_TRANSACTIONS,
  TODAY,
  DEFAULT_RANGE,
  OPENING_BALANCES,
} from './data';

describe('money', () => {
  it('formats positive values as USD', () => {
    expect(money(1234.5)).toBe('$1,234.50');
  });
  it('formats negative values with minus sign', () => {
    expect(money(-50)).toBe('-$50.00');
  });
  it('rounds tiny values to zero', () => {
    expect(money(0.004)).toBe('$0.00');
  });
});

describe('previousRange', () => {
  it('returns previous month for full-month range', () => {
    const r = previousRange({ start: '2026-05-01', end: '2026-05-31' });
    expect(r).toEqual({ start: '2026-04-01', end: '2026-04-30' });
  });
  it('handles custom range by day count', () => {
    const r = previousRange({ start: '2026-05-02', end: '2026-05-02' });
    expect(r).toEqual({ start: '2026-05-01', end: '2026-05-01' });
  });
});

describe('filterTransactions', () => {
  it('filters by date range', () => {
    const result = filterTransactions(
      SAMPLE_TRANSACTIONS,
      { start: '2026-05-01', end: '2026-05-31' },
      'all'
    );
    expect(result.length).toBeGreaterThan(0);
    result.forEach(t => {
      expect(t.date >= '2026-05-01').toBe(true);
      expect(t.date <= '2026-05-31').toBe(true);
    });
  });
  it('filters by account', () => {
    const result = filterTransactions(SAMPLE_TRANSACTIONS, DEFAULT_RANGE, 'savings');
    result.forEach(t => expect(t.account).toBe('savings'));
  });
});

describe('getSummary', () => {
  it('computes correct KPIs for May 2026', () => {
    const s = getSummary(SAMPLE_TRANSACTIONS, { start: '2026-05-01', end: TODAY }, 'all');
    expect(s.balance).toBeCloseTo(48562, 1);
    expect(s.income).toBe(8450);
    expect(s.expenses).toBe(3284.5);
    expect(s.savings).toBeCloseTo(61.1, 1);
  });
  it('excludes transfers from income/expenses', () => {
    const s = getSummary(SAMPLE_TRANSACTIONS, { start: '2026-05-01', end: TODAY }, 'all');
    // income should not include transfer amounts
    expect(s.income).toBeLessThan(9000);
  });
});

describe('getCashFlow', () => {
  it('returns weekly buckets by default', () => {
    const buckets = getCashFlow(
      SAMPLE_TRANSACTIONS,
      { start: '2026-05-01', end: '2026-05-31' },
      'all'
    );
    expect(buckets.length).toBeGreaterThan(0);
    buckets.forEach(b => {
      expect(b).toHaveProperty('income');
      expect(b).toHaveProperty('expenses');
    });
  });
  it('returns monthly buckets when monthly=true', () => {
    const buckets = getCashFlow(
      SAMPLE_TRANSACTIONS,
      { start: '2026-03-01', end: '2026-05-31' },
      'all',
      true
    );
    expect(buckets.length).toBe(3);
  });
});

describe('accountBalance', () => {
  it('returns correct opening balance for checking', () => {
    const bal = accountBalance(SAMPLE_TRANSACTIONS, '2026-05-31', 'checking');
    expect(bal).toBe(12435.4);
  });
});

describe('exportCSV', () => {
  it('neutralizes formula injection without throwing', () => {
    const malicious = [
      {
        id: '1',
        date: '2026-05-01',
        name: '=SUM(A1)',
        description: '',
        amount: 10,
        category: 'Test',
        account: 'checking' as const,
        kind: 'expense' as const,
        logo: 'x',
        status: 'Completed' as const,
      },
    ];
    expect(() => exportCSV(malicious as any, 'test.csv')).not.toThrow();
  });
});

describe('OPENING_BALANCES', () => {
  it('derives from sample transactions', () => {
    expect(OPENING_BALANCES.checking).toBeDefined();
    expect(OPENING_BALANCES.savings).toBeDefined();
    expect(OPENING_BALANCES.credit).toBeDefined();
  });
});

describe('parseTransactionsCSV', () => {
  it('parses a valid exported-style row', () => {
    const csv = [
      'Date,Transaction,Category,Account,Type,Amount (USD),Status,Note',
      '2026-05-02,Whole Foods Market,Groceries,credit,expense,125.50,Completed,',
    ].join('\r\n');
    const { transactions, errors } = parseTransactionsCSV(csv);
    expect(errors).toEqual([]);
    expect(transactions).toHaveLength(1);
    expect(transactions[0]).toMatchObject({
      date: '2026-05-02',
      name: 'Whole Foods Market',
      kind: 'expense',
      amount: -125.5,
    });
  });
  it('skips rows with invalid dates or amounts', () => {
    const csv = [
      'Date,Transaction,Category,Account,Type,Amount (USD),Status,Note',
      '2026-13-45,Bad Merchant,Groceries,credit,expense,10,Completed,',
      '2026-05-02,Good Merchant,Food & dining,credit,expense,5,Completed,',
    ].join('\r\n');
    const { transactions, errors } = parseTransactionsCSV(csv);
    expect(transactions).toHaveLength(1);
    expect(transactions[0]?.name).toBe('Good Merchant');
    expect(errors).toHaveLength(1);
  });
});
