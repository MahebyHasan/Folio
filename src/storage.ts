import {
  ACCOUNTS,
  DEFAULT_BUDGETS,
  type AccountId,
  type Goal,
  type Transaction,
  type TransactionKind,
} from './data';

/**
 * Persistence layer: every value read from localStorage is validated before the app
 * uses it, so a damaged or outdated entry can never crash the UI. Anything that cannot
 * be read is kept under a recovery key instead of being silently overwritten.
 */

export const STORAGE_KEYS = {
  theme: 'folio-theme',
  name: 'folio-name',
  transactions: 'folio-transactions-v2',
  goals: 'folio-goals',
  budgets: 'folio-budgets',
} as const;
const APP_PREFIX = 'folio-';
export const RECOVERY_PREFIX = 'folio-recovery:';
export const BACKUP_SCHEMA = 1;
export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;

export type Theme = 'light' | 'dark';
export type AppData = {
  name: string;
  theme: Theme;
  transactions: Transaction[];
  goals: Goal[];
  budgets: Record<string, number>;
};
/** A validated value plus the number of entries that had to be skipped or repaired. */
export type Validated<T> = { value: T; issues: number };
export type Validator<T> = (value: unknown) => Validated<T> | null;

export type StorageIssue = { kind: 'recovered' | 'reset' | 'write-failed'; key: string };

const ACCOUNT_IDS: readonly string[] = ACCOUNTS.map(account => account.id);
const KINDS: readonly string[] = ['income', 'expense', 'transfer'] satisfies TransactionKind[];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const isText = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '';

/** True for a real calendar date in YYYY-MM-DD form (rejects e.g. 2026-02-30). */
export function isValidDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

export const newId = (prefix: string) => `${prefix}-${crypto.randomUUID()}`;

function toTransaction(value: unknown): Transaction | null {
  if (!isRecord(value)) return null;
  const { id, date, name, description, amount, category, account, kind, logo, status, note } =
    value;
  if (
    !isText(id) ||
    !isValidDate(date) ||
    !isText(name) ||
    !isFiniteNumber(amount) ||
    !isText(category) ||
    typeof account !== 'string' ||
    !ACCOUNT_IDS.includes(account) ||
    typeof kind !== 'string' ||
    !KINDS.includes(kind)
  ) {
    return null;
  }
  return {
    id,
    date,
    name,
    description: typeof description === 'string' ? description : '',
    amount,
    category,
    account: account as AccountId,
    kind: kind as TransactionKind,
    logo: typeof logo === 'string' && logo ? logo : 'custom',
    status: status === 'Pending' ? 'Pending' : 'Completed',
    ...(typeof note === 'string' && note ? { note } : {}),
  };
}

function toGoal(value: unknown): Goal | null {
  if (!isRecord(value)) return null;
  const { id, name, target, saved, icon } = value;
  if (
    !isText(id) ||
    !isText(name) ||
    !isFiniteNumber(target) ||
    target <= 0 ||
    !isFiniteNumber(saved) ||
    saved < 0
  ) {
    return null;
  }
  return { id, name, target, saved, icon: typeof icon === 'string' && icon ? icon : 'plane' };
}

/** Validates a list item by item; duplicate ids are replaced so React keys stay unique. */
function validateList<T extends { id: string }>(
  value: unknown,
  convert: (item: unknown) => T | null,
  idPrefix: string
): Validated<T[]> | null {
  if (!Array.isArray(value)) return null;
  const seen = new Set<string>();
  const items: T[] = [];
  let issues = 0;
  for (const raw of value) {
    const item = convert(raw);
    if (!item) {
      issues += 1;
      continue;
    }
    if (seen.has(item.id)) {
      item.id = newId(idPrefix);
      issues += 1;
    }
    seen.add(item.id);
    items.push(item);
  }
  return { value: items, issues };
}

export const validateTransactions: Validator<Transaction[]> = value =>
  validateList(value, toTransaction, 'custom');

export const validateGoals: Validator<Goal[]> = value => validateList(value, toGoal, 'goal');

/** Keeps valid limits and fills any missing category from the defaults (prevents $NaN). */
export const validateBudgets: Validator<Record<string, number>> = value => {
  if (!isRecord(value)) return null;
  const budgets: Record<string, number> = { ...DEFAULT_BUDGETS };
  let issues = 0;
  for (const [category, limit] of Object.entries(value)) {
    if (isFiniteNumber(limit) && limit >= 0) budgets[category] = limit;
    else issues += 1;
  }
  return { value: budgets, issues };
};

export const validateTheme: Validator<Theme> = value =>
  value === 'light' || value === 'dark' ? { value, issues: 0 } : null;

export const validateName: Validator<string> = value =>
  isText(value) ? { value: value.trim().slice(0, 40), issues: 0 } : null;

// Issues found before the UI is ready to listen are queued and delivered on subscribe.
const pendingIssues: StorageIssue[] = [];
const issueListeners = new Set<(issue: StorageIssue) => void>();
function reportIssue(issue: StorageIssue) {
  if (issueListeners.size === 0) pendingIssues.push(issue);
  else issueListeners.forEach(listener => listener(issue));
}
export function subscribeStorageIssues(listener: (issue: StorageIssue) => void) {
  issueListeners.add(listener);
  pendingIssues.splice(0).forEach(listener);
  return () => {
    issueListeners.delete(listener);
  };
}

function preserveRaw(key: string, raw: string) {
  try {
    localStorage.setItem(`${RECOVERY_PREFIX}${key}`, raw);
  } catch {
    /* Storage is full or unavailable; nothing more can be done here. */
  }
}

/** Reads and validates a stored value, falling back safely when it is missing or damaged. */
export function readStored<T>(key: string, fallback: T, validate: Validator<T>): T {
  let raw: string | null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    return fallback;
  }
  if (raw === null) return fallback;
  let result: Validated<T> | null = null;
  try {
    result = validate(JSON.parse(raw));
  } catch {
    result = null;
  }
  if (!result || result.issues > 0) {
    preserveRaw(key, raw);
    reportIssue({ kind: result ? 'recovered' : 'reset', key });
  }
  return result ? result.value : fallback;
}

export function writeStored(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    reportIssue({ kind: 'write-failed', key });
    return false;
  }
}

function appStorageKeys(): string[] {
  const keys: string[] = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (key?.startsWith(APP_PREFIX)) keys.push(key);
  }
  return keys;
}

/** Removes every Folio entry, including recovery copies. */
export function clearAppStorage() {
  appStorageKeys().forEach(key => localStorage.removeItem(key));
}

export function serializeBackup(data: AppData, exportedAt = new Date()): string {
  return JSON.stringify(
    { app: 'folio', schema: BACKUP_SCHEMA, exportedAt: exportedAt.toISOString(), data },
    null,
    2
  );
}

/**
 * Emergency export of the raw stored strings, used when the app cannot render.
 * It does not depend on the data being valid, and parseBackup can read it back.
 */
export function serializeRawStorage(exportedAt = new Date()): string {
  const raw: Record<string, string> = {};
  for (const key of appStorageKeys()) raw[key] = localStorage.getItem(key) ?? '';
  return JSON.stringify(
    { app: 'folio', schema: BACKUP_SCHEMA, exportedAt: exportedAt.toISOString(), raw },
    null,
    2
  );
}

function decodeRaw(raw: Record<string, unknown>): Record<string, unknown> {
  const read = (key: string) => {
    for (const candidate of [raw[key], raw[`${RECOVERY_PREFIX}${key}`]]) {
      if (typeof candidate !== 'string') continue;
      try {
        return JSON.parse(candidate) as unknown;
      } catch {
        /* Try the recovery copy next. */
      }
    }
    return undefined;
  };
  return {
    name: read(STORAGE_KEYS.name),
    theme: read(STORAGE_KEYS.theme),
    transactions: read(STORAGE_KEYS.transactions),
    goals: read(STORAGE_KEYS.goals),
    budgets: read(STORAGE_KEYS.budgets),
  };
}

export type ParsedBackup = { data: AppData; exportedAt: string | null; issues: number };
export type BackupResult = { ok: true; backup: ParsedBackup } | { ok: false; error: string };

/**
 * Parses a backup file. Transactions are required; any other section that is missing
 * or unreadable keeps the value from `current`.
 */
export function parseBackup(text: string, current: AppData): BackupResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    return { ok: false, error: 'This file is not a valid backup. It could not be read as JSON.' };
  }
  if (!isRecord(parsed) || parsed.app !== 'folio') {
    return { ok: false, error: 'This file is not a Folio backup.' };
  }
  if (!isFiniteNumber(parsed.schema) || parsed.schema > BACKUP_SCHEMA) {
    return { ok: false, error: 'This backup was made by a newer version of Folio.' };
  }
  const source = isRecord(parsed.data)
    ? parsed.data
    : isRecord(parsed.raw)
      ? decodeRaw(parsed.raw)
      : null;
  if (!source) return { ok: false, error: 'This backup does not contain any data.' };

  const transactions = validateTransactions(source.transactions);
  if (!transactions) {
    return { ok: false, error: 'This backup does not contain any readable transactions.' };
  }
  const goals = validateGoals(source.goals);
  const budgets = validateBudgets(source.budgets);
  const name = validateName(source.name);
  const theme = validateTheme(source.theme);
  const issues = [transactions, goals, budgets].reduce(
    (sum, section) => sum + (section ? section.issues : 0),
    0
  );
  return {
    ok: true,
    backup: {
      data: {
        transactions: transactions.value,
        goals: goals ? goals.value : current.goals,
        budgets: budgets ? budgets.value : current.budgets,
        name: name ? name.value : current.name,
        theme: theme ? theme.value : current.theme,
      },
      exportedAt:
        typeof parsed.exportedAt === 'string' && !Number.isNaN(Date.parse(parsed.exportedAt))
          ? parsed.exportedAt
          : null,
      issues,
    },
  };
}
