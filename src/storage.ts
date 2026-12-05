import {
  ACCOUNT_COLORS,
  ACCOUNT_TYPE_IDS,
  ADDED_CATEGORY_IDS,
  CATEGORY_COLORS,
  DEFAULT_CATEGORIES,
  SAVING_FREQUENCY_IDS,
  isValidDate,
  newId,
  type Account,
  type AccountType,
  type Category,
  type CategoryKind,
  type SavingFrequency,
  type Transaction,
} from './data';
import { isCurrency, isMinorAmount, type CurrencyCode } from './money';

/**
 * Persistence layer: every value read from localStorage is validated before the app
 * uses it, so a damaged or outdated entry can never crash the UI. Anything that cannot
 * be read is kept under a recovery key instead of being silently overwritten.
 */

export const STORAGE_KEYS = {
  settings: 'folio-settings',
  accounts: 'folio-accounts',
  categories: 'folio-categories',
  transactions: 'folio-transactions-v3',
} as const;
/** Keys written by older versions. Their data is cleaned up on first start. */
export const LEGACY_KEYS = {
  theme: 'folio-theme',
  name: 'folio-name',
  others: [
    'folio-transactions',
    'folio-transactions-v2',
    'folio-goals',
    'folio-budgets',
    'folio-goals-v3',
  ],
} as const;
const LEGACY_DEMO_NAME = 'Alex Morgan';
const APP_PREFIX = 'folio-';
export const RECOVERY_PREFIX = 'folio-recovery:';
/** Bumped to 3 when savings goals were replaced by savings deposits. */
export const BACKUP_SCHEMA = 3;
export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;

/**
 * The user's appearance preference. "system" is stored as-is and resolved to a concrete theme at
 * render time, so the choice survives an OS change and restores correctly from a backup.
 */
export type Theme = 'light' | 'dark' | 'system';
/** What is actually painted: the preference, with "system" following the operating system. */
export type ResolvedTheme = 'light' | 'dark';

export const THEMES: { id: Theme; label: string }[] = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
];

/** Turns a preference into the theme to paint. An explicit light/dark always wins. */
export function resolveTheme(preference: Theme, prefersDark: boolean): ResolvedTheme {
  if (preference === 'system') return prefersDark ? 'dark' : 'light';
  return preference;
}

export type Settings = { name: string; theme: Theme; currency: CurrencyCode };
export const DEFAULT_SETTINGS: Settings = { name: '', theme: 'light', currency: 'BDT' };

export type AppData = {
  settings: Settings;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
};
/** A validated value plus the number of entries that had to be skipped or repaired. */
export type Validated<T> = { value: T; issues: number };
export type Validator<T> = (value: unknown) => Validated<T> | null;

export type StorageIssue = {
  kind: 'recovered' | 'reset' | 'write-failed' | 'demo-removed' | 'external-change';
  key: string;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '';
const isColor = (value: unknown): value is string =>
  typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
const optionalText = (value: unknown) => (typeof value === 'string' && value ? value : undefined);

function toAccount(value: unknown, index: number): Account | null {
  if (!isRecord(value)) return null;
  const { id, name, type, openingBalance, color } = value;
  if (
    !isText(id) ||
    !isText(name) ||
    !ACCOUNT_TYPE_IDS.includes(type as AccountType) ||
    !isMinorAmount(openingBalance)
  ) {
    return null;
  }
  return {
    id,
    name: name.trim(),
    type: type as AccountType,
    openingBalance,
    color: isColor(color) ? color : ACCOUNT_COLORS[index % ACCOUNT_COLORS.length],
  };
}

function toCategory(value: unknown, index: number): Category | null {
  if (!isRecord(value)) return null;
  const { id, name, kind, color, budget } = value;
  if (!isText(id) || !isText(name) || (kind !== 'expense' && kind !== 'income')) return null;
  return {
    id,
    name: name.trim(),
    kind,
    color: isColor(color) ? color : CATEGORY_COLORS[index % CATEGORY_COLORS.length],
    budget: kind === 'expense' && isMinorAmount(budget) && budget > 0 ? budget : 0,
  };
}

function toTransaction(value: unknown): Transaction | null {
  if (!isRecord(value)) return null;
  const { id, date, name, amount, kind, accountId, categoryId, transferId, frequency, note } =
    value;
  if (
    !isText(id) ||
    !isValidDate(date) ||
    !isText(name) ||
    !isMinorAmount(amount) ||
    amount === 0 ||
    !isText(accountId) ||
    (kind === 'income' && amount < 0) ||
    (kind === 'expense' && amount > 0) ||
    (kind === 'saving' && amount > 0) ||
    (kind !== 'income' && kind !== 'expense' && kind !== 'transfer' && kind !== 'saving')
  ) {
    return null;
  }
  const transaction: Transaction = {
    id,
    date,
    name,
    amount,
    kind,
    accountId,
    categoryId: kind !== 'transfer' && kind !== 'saving' && isText(categoryId) ? categoryId : null,
  };
  const linked = optionalText(transferId);
  if (kind === 'transfer' && linked) transaction.transferId = linked;
  if (kind === 'saving' && SAVING_FREQUENCY_IDS.includes(frequency as SavingFrequency)) {
    transaction.frequency = frequency as SavingFrequency;
  }
  const text = optionalText(note);
  if (text) transaction.note = text;
  return transaction;
}

/** Validates a list item by item; duplicate ids are replaced so React keys stay unique. */
function validateList<T extends { id: string }>(
  value: unknown,
  convert: (item: unknown, index: number) => T | null,
  idPrefix: string
): Validated<T[]> | null {
  if (!Array.isArray(value)) return null;
  const seen = new Set<string>();
  const items: T[] = [];
  let issues = 0;
  value.forEach((raw, index) => {
    const item = convert(raw, index);
    if (!item) {
      issues += 1;
      return;
    }
    if (seen.has(item.id)) {
      item.id = newId(idPrefix);
      issues += 1;
    }
    seen.add(item.id);
    items.push(item);
  });
  return { value: items, issues };
}

export const validateAccounts: Validator<Account[]> = value =>
  validateList(value, toAccount, 'account');
export const validateCategories: Validator<Category[]> = value =>
  validateList(value, toCategory, 'cat');
export const validateTransactions: Validator<Transaction[]> = value =>
  validateList(value, toTransaction, 'txn');

/** Each setting falls back to its default on its own, so one bad field does not reset all. */
export const validateSettings: Validator<Settings> = value => {
  if (!isRecord(value)) return null;
  let issues = 0;
  const pick = <T>(valid: boolean, field: T, fallback: T) => {
    if (valid) return field;
    issues += 1;
    return fallback;
  };
  const settings: Settings = {
    name: pick(
      typeof value.name === 'string',
      String(value.name ?? '')
        .trim()
        .slice(0, 40),
      ''
    ),
    theme: pick(
      value.theme === 'light' || value.theme === 'dark' || value.theme === 'system',
      value.theme as Theme,
      'light'
    ),
    currency: pick(isCurrency(value.currency), value.currency as CurrencyCode, 'BDT'),
  };
  return { value: settings, issues };
};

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

/** Reports that another tab changed a value this tab had loaded. */
export function reportExternalChange(key: string) {
  reportIssue({ kind: 'external-change', key });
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

/**
 * Removes the sample data of the old demo version. The theme and a real (non-demo) name
 * are carried over into the new settings. Runs once, before the app reads its data.
 */
export function removeLegacyDemoData() {
  try {
    const legacy = [LEGACY_KEYS.theme, LEGACY_KEYS.name, ...LEGACY_KEYS.others];
    if (!legacy.some(key => localStorage.getItem(key) !== null)) return false;
    if (localStorage.getItem(STORAGE_KEYS.settings) === null) {
      const read = (key: string) => {
        try {
          return JSON.parse(localStorage.getItem(key) ?? 'null') as unknown;
        } catch {
          return null;
        }
      };
      const theme = read(LEGACY_KEYS.theme);
      const name = read(LEGACY_KEYS.name);
      const settings: Settings = {
        ...DEFAULT_SETTINGS,
        theme: theme === 'dark' ? 'dark' : 'light',
        name: typeof name === 'string' && name.trim() !== LEGACY_DEMO_NAME ? name.trim() : '',
      };
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    }
    for (const key of legacy) {
      localStorage.removeItem(key);
      localStorage.removeItem(`${RECOVERY_PREFIX}${key}`);
    }
    reportIssue({ kind: 'demo-removed', key: 'legacy' });
    return true;
  } catch {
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
  return Object.fromEntries(
    Object.entries(STORAGE_KEYS).map(([section, key]) => [section, read(key)])
  );
}

export type ParsedBackup = { data: AppData; exportedAt: string | null; issues: number };
export type BackupResult = { ok: true; backup: ParsedBackup } | { ok: false; error: string };

/**
 * Parses a backup file. Accounts and transactions are required; any other section that is
 * missing or unreadable keeps the value from `current`.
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
  if (typeof parsed.schema !== 'number' || parsed.schema > BACKUP_SCHEMA) {
    return { ok: false, error: 'This backup was made by a newer version of Folio.' };
  }
  // Schema 2 files still restore; their savings-goal section is simply no longer used.
  if (parsed.schema < 2) {
    return {
      ok: false,
      error: 'This backup comes from the old demo version and cannot be restored.',
    };
  }
  const source = isRecord(parsed.data)
    ? parsed.data
    : isRecord(parsed.raw)
      ? decodeRaw(parsed.raw)
      : null;
  if (!source) return { ok: false, error: 'This backup does not contain any data.' };

  const accounts = validateAccounts(source.accounts);
  const transactions = validateTransactions(source.transactions);
  if (!accounts || !transactions) {
    return { ok: false, error: 'This backup does not contain readable accounts and transactions.' };
  }
  const categories = validateCategories(source.categories);
  const settings = validateSettings(source.settings);
  const issues = [accounts, transactions, categories].reduce(
    (sum, section) => sum + (section ? section.issues : 0),
    0
  );
  return {
    ok: true,
    backup: {
      data: {
        accounts: accounts.value,
        transactions: transactions.value,
        categories: categories ? categories.value : current.categories,
        settings: settings ? settings.value : current.settings,
      },
      exportedAt:
        typeof parsed.exportedAt === 'string' && !Number.isNaN(Date.parse(parsed.exportedAt))
          ? parsed.exportedAt
          : null,
      issues,
    },
  };
}

export const freshCategories = (): Category[] => DEFAULT_CATEGORIES.map(c => ({ ...c }));

/**
 * Adds categories that shipped after the user's workspace was created. Matches by id, so it is
 * safe to run on every start: nothing is duplicated, and renamed categories are left untouched.
 */
export function withAddedCategories(categories: Category[]): Category[] {
  const existing = new Set(categories.map(c => c.id));
  const missing = DEFAULT_CATEGORIES.filter(
    c => ADDED_CATEGORY_IDS.includes(c.id) && !existing.has(c.id)
  );
  return missing.length ? [...categories, ...missing.map(c => ({ ...c }))] : categories;
}

/**
 * Categories whose type changed after release. Existing workspaces are moved once, by id.
 * Given Loan is spending: money you lend leaves your balance and belongs in total expenses.
 * Received Loan and Gifts received stay income.
 */
export const RETYPED_CATEGORIES: Record<string, CategoryKind> = {
  'cat-given-loan': 'expense',
};

/** Applies category type changes to a stored list. Returns the same array when nothing changes. */
export function withRetypedCategories(categories: Category[]): Category[] {
  let changed = false;
  const next = categories.map(c => {
    const kind = RETYPED_CATEGORIES[c.id];
    if (!kind || c.kind === kind) return c;
    changed = true;
    // Income categories never carry a monthly budget.
    return { ...c, kind, budget: kind === 'expense' ? c.budget : 0 };
  });
  return changed ? next : categories;
}
