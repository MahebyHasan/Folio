import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Transaction } from './data';
import {
  DEFAULT_SETTINGS,
  RECOVERY_PREFIX,
  STORAGE_KEYS,
  clearAppStorage,
  freshCategories,
  parseBackup,
  readStored,
  removeLegacyDemoData,
  resolveTheme,
  serializeBackup,
  serializeRawStorage,
  subscribeStorageIssues,
  validateAccounts,
  validateCategories,
  validateSettings,
  validateTransactions,
  withAddedCategories,
  withRetypedCategories,
  type AppData,
  type StorageIssue,
} from './storage';

const transaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: 'txn-1',
  date: '2026-05-02',
  name: 'Groceries',
  amount: -45_000,
  kind: 'expense',
  accountId: 'account-1',
  categoryId: 'cat-groceries',
  ...overrides,
});

const appData = (overrides: Partial<AppData> = {}): AppData => ({
  settings: { name: 'Rahim', theme: 'dark', currency: 'BDT' },
  accounts: [
    { id: 'account-1', name: 'bKash', type: 'mobile', openingBalance: 500_000, color: '#376fa1' },
  ],
  categories: freshCategories(),
  transactions: [transaction()],
  ...overrides,
});

describe('validators', () => {
  it('rejects values that are not lists', () => {
    expect(validateTransactions({})).toBeNull();
    expect(validateAccounts('x')).toBeNull();
  });
  it('keeps valid transactions and counts the skipped ones', () => {
    const result = validateTransactions([
      transaction(),
      transaction({ id: 'txn-2', amount: 10.5 }),
      transaction({ id: 'txn-3', kind: 'income', amount: -100 }),
      transaction({ id: 'txn-4', date: '2026-02-30' }),
      'not a transaction',
    ]);
    expect(result?.value.map(t => t.id)).toEqual(['txn-1']);
    expect(result?.issues).toBe(4);
  });
  it('gives duplicate ids a new id instead of dropping the entry', () => {
    const result = validateTransactions([transaction(), transaction({ name: 'Tea' })]);
    expect(result?.value).toHaveLength(2);
    expect(new Set(result?.value.map(t => t.id)).size).toBe(2);
    expect(result?.issues).toBe(1);
  });
  it('clears categories on transfers and drops unknown fields', () => {
    const [transfer] =
      validateTransactions([
        { ...transaction({ kind: 'transfer', transferId: 'tr-1' }), extra: true },
      ])?.value ?? [];
    expect(transfer).toEqual({
      ...transaction({ kind: 'transfer', transferId: 'tr-1' }),
      categoryId: null,
    });
  });
  it('validates accounts and categories', () => {
    expect(
      validateAccounts([{ id: 'a', name: 'Cash', type: 'cash', openingBalance: 0 }])?.value[0]
    ).toMatchObject({ id: 'a', color: expect.stringMatching(/^#/) });
    expect(
      validateAccounts([{ id: 'a', name: 'Cash', type: 'wallet', openingBalance: 0 }])?.issues
    ).toBe(1);
    expect(
      validateCategories([{ id: 'c', name: 'Salary', kind: 'income', budget: 500 }])?.value[0]
        .budget
    ).toBe(0);
  });
  it('repairs settings field by field', () => {
    expect(validateSettings({ name: 'Rahim', theme: 'blue', currency: 'EUR' })).toEqual({
      value: { name: 'Rahim', theme: 'light', currency: 'BDT' },
      issues: 2,
    });
  });
  it('accepts the system theme', () => {
    // Only theme is supplied, so name and currency still fall back (2 issues); the theme must not.
    const result = validateSettings({ theme: 'system' });
    expect(result?.value.theme).toBe('system');
    expect(result?.issues).toBe(2);
  });
});

describe('resolveTheme', () => {
  it('follows the operating system in system mode', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });
  it('lets an explicit choice win over the operating system', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
});

describe('withAddedCategories', () => {
  it('adds every later category once, and only once', () => {
    const base = freshCategories().filter(c => c.id !== 'cat-donation');
    const once = withAddedCategories(base);
    expect(once.map(c => c.id)).toContain('cat-donation');
    expect(withAddedCategories(once)).toBe(once);
  });
  it('leaves an existing category untouched, including a renamed one', () => {
    const renamed = freshCategories().map(c =>
      c.id === 'cat-donation' ? { ...c, name: 'Charity' } : c
    );
    const result = withAddedCategories(renamed);
    expect(result.find(c => c.id === 'cat-donation')?.name).toBe('Charity');
  });
  it('does nothing for a workspace that already has every category', () => {
    const complete = freshCategories();
    expect(withAddedCategories(complete)).toBe(complete);
  });
});

describe('withRetypedCategories', () => {
  it('moves Given Loan into spending once, keeping any budget', () => {
    const old = [
      {
        id: 'cat-given-loan',
        name: 'Given Loan',
        kind: 'income' as const,
        color: '#376fa1',
        budget: 0,
      },
    ];
    const moved = withRetypedCategories(old);
    expect(moved[0]).toMatchObject({ kind: 'expense' });
    expect(withRetypedCategories(moved)).toBe(moved);
  });
  it('leaves every other category untouched', () => {
    const categories = freshCategories();
    expect(withRetypedCategories(categories)).toBe(categories);
  });
});

describe('readStored', () => {
  let issues: StorageIssue[] = [];
  let unsubscribe: () => void = () => {};
  beforeEach(() => {
    localStorage.clear();
    issues = [];
    unsubscribe = subscribeStorageIssues(issue => issues.push(issue));
  });
  afterEach(() => unsubscribe());

  it('returns the fallback when nothing is stored', () => {
    expect(readStored(STORAGE_KEYS.categories, [], validateCategories)).toEqual([]);
    expect(issues).toEqual([]);
  });
  it('falls back and keeps a recovery copy when stored JSON is broken', () => {
    localStorage.setItem(STORAGE_KEYS.transactions, '{not json');
    expect(readStored(STORAGE_KEYS.transactions, [], validateTransactions)).toEqual([]);
    expect(localStorage.getItem(`${RECOVERY_PREFIX}${STORAGE_KEYS.transactions}`)).toBe(
      '{not json'
    );
    expect(issues).toEqual([{ kind: 'reset', key: STORAGE_KEYS.transactions }]);
  });
  it('salvages valid entries and reports the repair', () => {
    localStorage.setItem(
      STORAGE_KEYS.transactions,
      JSON.stringify([transaction(), { broken: true }])
    );
    expect(readStored(STORAGE_KEYS.transactions, [], validateTransactions)).toHaveLength(1);
    expect(issues).toEqual([{ kind: 'recovered', key: STORAGE_KEYS.transactions }]);
  });
});

describe('removeLegacyDemoData', () => {
  beforeEach(() => localStorage.clear());

  it('removes the old sample data but keeps the theme and a real name', () => {
    localStorage.setItem('folio-theme', '"dark"');
    localStorage.setItem('folio-name', '"Karim Uddin"');
    localStorage.setItem('folio-transactions-v2', '[{"id":"txn-1"}]');
    localStorage.setItem('folio-budgets', '{}');
    localStorage.setItem('folio-recovery:folio-goals', '{}');
    localStorage.setItem('other-app', 'keep');
    expect(removeLegacyDemoData()).toBe(true);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.settings)!)).toEqual({
      ...DEFAULT_SETTINGS,
      theme: 'dark',
      name: 'Karim Uddin',
    });
    expect(Object.keys(localStorage).sort()).toEqual([STORAGE_KEYS.settings, 'other-app']);
  });
  it('drops the demo name', () => {
    localStorage.setItem('folio-name', '"Alex Morgan"');
    removeLegacyDemoData();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.settings)!).name).toBe('');
  });
  it('does nothing when there is no old data', () => {
    localStorage.setItem(STORAGE_KEYS.accounts, '[]');
    expect(removeLegacyDemoData()).toBe(false);
    expect(localStorage.getItem(STORAGE_KEYS.accounts)).toBe('[]');
  });
});

describe('backups', () => {
  beforeEach(() => localStorage.clear());

  it('round-trips all data through a backup file', () => {
    const data = appData();
    const result = parseBackup(serializeBackup(data, new Date('2026-12-01T10:00:00Z')), appData());
    expect(result).toEqual({
      ok: true,
      backup: { data, exportedAt: '2026-12-01T10:00:00.000Z', issues: 0 },
    });
  });
  it('rejects files that are not current Folio backups', () => {
    expect(parseBackup('not json', appData()).ok).toBe(false);
    expect(parseBackup(JSON.stringify({ app: 'other', schema: 2 }), appData()).ok).toBe(false);
    expect(parseBackup(JSON.stringify({ app: 'folio', schema: 1, data: {} }), appData())).toEqual({
      ok: false,
      error: 'This backup comes from the old demo version and cannot be restored.',
    });
    expect(parseBackup(JSON.stringify({ app: 'folio', schema: 9, data: {} }), appData()).ok).toBe(
      false
    );
  });
  it('keeps current settings when the backup omits them', () => {
    const current = appData();
    const text = JSON.stringify({
      app: 'folio',
      schema: 3,
      data: { accounts: [], transactions: [] },
    });
    const result = parseBackup(text, current);
    expect(result.ok && result.backup.data.settings).toEqual(current.settings);
  });
  it('still restores a schema-2 backup, ignoring its savings goals', () => {
    const result = parseBackup(
      JSON.stringify({
        app: 'folio',
        schema: 2,
        data: {
          accounts: [],
          transactions: [],
          categories: freshCategories(),
          goals: [{ id: 'goal-1', name: 'Laptop', target: 8_000_000, saved: 1_000_000 }],
        },
      }),
      appData()
    );
    expect(result.ok).toBe(true);
    expect(result.ok && 'goals' in result.backup.data).toBe(false);
  });
  it('restores an emergency raw backup, using the recovery copy when needed', () => {
    const data = appData();
    localStorage.setItem(STORAGE_KEYS.accounts, JSON.stringify(data.accounts));
    localStorage.setItem(STORAGE_KEYS.transactions, '{broken');
    localStorage.setItem(
      `${RECOVERY_PREFIX}${STORAGE_KEYS.transactions}`,
      JSON.stringify(data.transactions)
    );
    const result = parseBackup(serializeRawStorage(), appData({ transactions: [] }));
    expect(result.ok && result.backup.data.transactions).toEqual(data.transactions);
  });
  it('clearAppStorage removes only Folio entries', () => {
    localStorage.setItem(STORAGE_KEYS.settings, '{}');
    localStorage.setItem(`${RECOVERY_PREFIX}${STORAGE_KEYS.settings}`, 'x');
    localStorage.setItem('other-app', 'keep');
    clearAppStorage();
    expect(Object.keys(localStorage)).toEqual(['other-app']);
  });
});
