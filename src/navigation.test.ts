import { describe, expect, it } from 'vitest';
import { DEFAULT_NAV, buildUrl, readLocation } from './navigation';
import type { Page } from './pages/types';

const screen = (page: Page, categoryFilter = 'all', account = 'all') =>
  ({ page, categoryFilter, account }) as const;

describe('buildUrl', () => {
  it('gives every page a readable path', () => {
    expect(buildUrl(screen('Overview'))).toBe('/');
    expect(buildUrl(screen('Transactions'))).toBe('/transactions');
    expect(buildUrl(screen('Accounts'))).toBe('/accounts');
    expect(buildUrl(screen('Budgets'))).toBe('/budgets');
    expect(buildUrl(screen('Savings / DPS'))).toBe('/savings');
    expect(buildUrl(screen('Donation'))).toBe('/donation');
    expect(buildUrl(screen('Given Loan'))).toBe('/given-loan');
    expect(buildUrl(screen('Received Loan'))).toBe('/received-loan');
  });
  it('carries the category and account filters only on Transactions', () => {
    expect(buildUrl(screen('Transactions', 'cat-groceries'))).toBe(
      '/transactions?category=cat-groceries'
    );
    expect(buildUrl(screen('Transactions', 'all', 'account-1'))).toBe(
      '/transactions?account=account-1'
    );
    expect(buildUrl(screen('Transactions', 'cat-dining', 'account-1'))).toBe(
      '/transactions?category=cat-dining&account=account-1'
    );
    // Other pages ignore filters entirely.
    expect(buildUrl(screen('Budgets', 'cat-dining'))).toBe('/budgets');
  });
});

describe('readLocation', () => {
  it('round-trips every page', () => {
    for (const page of [
      'Overview',
      'Transactions',
      'Accounts',
      'Budgets',
      'Savings / DPS',
      'Donation',
      'Given Loan',
      'Received Loan',
    ] as Page[]) {
      expect(readLocation(buildUrl(screen(page))).page).toBe(page);
    }
  });
  it('restores the filters from the query string', () => {
    const state = readLocation('/transactions?category=cat-dining&account=account-1');
    expect(state).toMatchObject({
      page: 'Transactions',
      categoryFilter: 'cat-dining',
      account: 'account-1',
    });
  });
  it('defaults to the overview and no filters for an unknown path', () => {
    expect(readLocation('/nowhere')).toMatchObject({
      page: 'Overview',
      categoryFilter: 'all',
      account: 'all',
      depth: 0,
    });
    expect(readLocation('/')).toMatchObject({ page: 'Overview', depth: 0 });
  });
  it('reads the depth carried in the history entry', () => {
    expect(readLocation('/', { depth: 3 }).depth).toBe(3);
    expect(readLocation('/', null).depth).toBe(0);
    expect(readLocation('/', { depth: 'x' }).depth).toBe(0);
  });
  it('tolerates a malformed url', () => {
    expect(readLocation('http://[bad')).toEqual(DEFAULT_NAV);
  });
});
