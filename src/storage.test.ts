import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_BUDGETS, type Transaction } from './data';
import {
  RECOVERY_PREFIX,
  STORAGE_KEYS,
  clearAppStorage,
  isValidDate,
  parseBackup,
  readStored,
  serializeBackup,
  serializeRawStorage,
  subscribeStorageIssues,
  validateBudgets,
  validateGoals,
  validateTransactions,
  type AppData,
  type StorageIssue,
} from './storage';

const transaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: 'txn-1',
  date: '2026-05-02',
  name: 'Coffee',
  description: 'Morning',
  amount: -4.5,
  category: 'Food & dining',
  account: 'checking',
  kind: 'expense',
  logo: 'coffee',
  status: 'Completed',
  ...overrides,
});

const appData = (overrides: Partial<AppData> = {}): AppData => ({
  name: 'Jamie Taylor',
  theme: 'dark',
  transactions: [transaction()],
  goals: [{ id: 'goal-1', name: 'Trip', target: 1000, saved: 250, icon: 'plane' }],
  budgets: { ...DEFAULT_BUDGETS, Housing: 1750 },
  ...overrides,
});

describe('isValidDate', () => {
  it('accepts real calendar dates', () => {
    expect(isValidDate('2026-02-28')).toBe(true);
    expect(isValidDate('2028-02-29')).toBe(true);
  });
  it('rejects impossible or malformed dates', () => {
    expect(isValidDate('2026-02-30')).toBe(false);
    expect(isValidDate('2026-13-01')).toBe(false);
    expect(isValidDate('2026-5-1')).toBe(false);
    expect(isValidDate(20260501)).toBe(false);
  });
});

describe('validateTransactions', () => {
  it('rejects values that are not a list', () => {
    expect(validateTransactions({})).toBeNull();
    expect(validateTransactions(null)).toBeNull();
  });
  it('keeps valid entries and counts the skipped ones', () => {
    const result = validateTransactions([
      transaction(),
      transaction({ id: 'txn-2', amount: Number.NaN }),
      transaction({ id: 'txn-3', account: 'unknown' as Transaction['account'] }),
      'not a transaction',
    ]);
    expect(result?.value.map(t => t.id)).toEqual(['txn-1']);
    expect(result?.issues).toBe(3);
  });
  it('gives duplicate ids a new unique id instead of dropping the entry', () => {
    const result = validateTransactions([transaction(), transaction({ name: 'Tea' })]);
    expect(result?.value).toHaveLength(2);
    expect(new Set(result?.value.map(t => t.id)).size).toBe(2);
    expect(result?.issues).toBe(1);
  });
});

describe('validateGoals', () => {
  it('drops goals with impossible targets', () => {
    const result = validateGoals([
      { id: 'a', name: 'Ok', target: 100, saved: 0, icon: 'home' },
      { id: 'b', name: 'Zero target', target: 0, saved: 0, icon: 'home' },
    ]);
    expect(result?.value.map(g => g.id)).toEqual(['a']);
    expect(result?.issues).toBe(1);
  });
});

describe('validateBudgets', () => {
  it('fills missing categories from defaults so limits are never NaN', () => {
    const result = validateBudgets({ Housing: 2000 });
    expect(result?.value.Housing).toBe(2000);
    expect(result?.value.Shopping).toBe(DEFAULT_BUDGETS.Shopping);
    expect(result?.issues).toBe(0);
  });
  it('ignores negative or non-numeric limits', () => {
    const result = validateBudgets({ Housing: -5, Shopping: 'lots' });
    expect(result?.value.Housing).toBe(DEFAULT_BUDGETS.Housing);
    expect(result?.issues).toBe(2);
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
    expect(readStored(STORAGE_KEYS.goals, [], validateGoals)).toEqual([]);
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
  it('falls back when the stored shape is wrong (the old crash case)', () => {
    localStorage.setItem(STORAGE_KEYS.goals, '{}');
    expect(readStored(STORAGE_KEYS.goals, [], validateGoals)).toEqual([]);
    expect(issues[0]?.kind).toBe('reset');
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

describe('backups', () => {
  beforeEach(() => localStorage.clear());

  it('round-trips all data through a backup file', () => {
    const data = appData();
    const result = parseBackup(serializeBackup(data, new Date('2026-12-01T10:00:00Z')), appData());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.backup.data).toEqual(data);
    expect(result.backup.exportedAt).toBe('2026-12-01T10:00:00.000Z');
    expect(result.backup.issues).toBe(0);
  });
  it('rejects files that are not Folio backups', () => {
    expect(parseBackup('not json', appData()).ok).toBe(false);
    expect(parseBackup(JSON.stringify({ app: 'other', schema: 1 }), appData()).ok).toBe(false);
    expect(parseBackup(JSON.stringify({ app: 'folio', schema: 99, data: {} }), appData())).toEqual({
      ok: false,
      error: 'This backup was made by a newer version of Folio.',
    });
  });
  it('keeps current values for sections missing from the backup', () => {
    const current = appData({ name: 'Current Name' });
    const text = JSON.stringify({ app: 'folio', schema: 1, data: { transactions: [] } });
    const result = parseBackup(text, current);
    expect(result.ok && result.backup.data.name).toBe('Current Name');
    expect(result.ok && result.backup.data.goals).toEqual(current.goals);
  });
  it('restores an emergency raw backup, using the recovery copy when needed', () => {
    localStorage.setItem(STORAGE_KEYS.transactions, '{broken');
    localStorage.setItem(
      `${RECOVERY_PREFIX}${STORAGE_KEYS.transactions}`,
      JSON.stringify([transaction()])
    );
    localStorage.setItem(STORAGE_KEYS.name, JSON.stringify('Raw Name'));
    const result = parseBackup(serializeRawStorage(), appData());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.backup.data.transactions).toHaveLength(1);
    expect(result.backup.data.name).toBe('Raw Name');
  });
  it('clearAppStorage removes only Folio entries', () => {
    localStorage.setItem(STORAGE_KEYS.name, '"x"');
    localStorage.setItem(`${RECOVERY_PREFIX}${STORAGE_KEYS.name}`, 'x');
    localStorage.setItem('other-app', 'keep');
    clearAppStorage();
    expect(localStorage.length).toBe(1);
    expect(localStorage.getItem('other-app')).toBe('keep');
  });
});
