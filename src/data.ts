import { parseAmount, toDecimalString, type CurrencyCode } from './money';

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type AccountType = 'bank' | 'mobile' | 'cash' | 'savings' | 'card' | 'other';
export type Account = {
  id: string;
  name: string;
  type: AccountType;
  /** Balance before the first recorded transaction, in minor units. Debts are negative. */
  openingBalance: number;
  color: string;
};

export type CategoryKind = 'expense' | 'income';
export type Category = {
  id: string;
  name: string;
  kind: CategoryKind;
  color: string;
  /** Monthly limit in minor units; 0 means no budget. Only used for expense categories. */
  budget: number;
};

/**
 * Savings deposits move money out of an account into a savings/DPS scheme. They reduce the
 * account balance and appear on the Overview, but never count as income or spending.
 */
export type TransactionKind = 'income' | 'expense' | 'transfer' | 'saving';

export type SavingFrequency = 'weekly' | 'monthly' | 'quarterly' | 'yearly' | 'one-off';
export const SAVING_FREQUENCIES: { id: SavingFrequency; label: string; perMonth: number }[] = [
  { id: 'weekly', label: 'Weekly', perMonth: 52 / 12 },
  { id: 'monthly', label: 'Monthly', perMonth: 1 },
  { id: 'quarterly', label: 'Quarterly', perMonth: 1 / 3 },
  { id: 'yearly', label: 'Yearly', perMonth: 1 / 12 },
  { id: 'one-off', label: 'One-off', perMonth: 0 },
];
export const SAVING_FREQUENCY_IDS = SAVING_FREQUENCIES.map(f => f.id);
export const frequencyLabel = (id: SavingFrequency) =>
  SAVING_FREQUENCIES.find(f => f.id === id)?.label ?? 'One-off';

export type Transaction = {
  id: string;
  date: string;
  name: string;
  /** Minor units. Income is positive, expenses negative, transfer legs either sign. */
  amount: number;
  kind: TransactionKind;
  accountId: string;
  /** null for transfers and uncategorised entries. */
  categoryId: string | null;
  /** Shared by the two legs of a transfer between accounts. */
  transferId?: string;
  /** Present on savings deposits only. */
  frequency?: SavingFrequency;
  note?: string;
};

export type DateRange = { start: string; end: string };

export const ACCOUNT_TYPES: Record<
  AccountType,
  { label: string; plural: string; liability: boolean }
> = {
  bank: { label: 'Bank account', plural: 'Bank accounts', liability: false },
  mobile: { label: 'Mobile banking', plural: 'Mobile banking', liability: false },
  cash: { label: 'Cash', plural: 'Cash', liability: false },
  savings: { label: 'Savings / deposit', plural: 'Savings', liability: false },
  card: { label: 'Credit card', plural: 'Credit cards', liability: true },
  other: { label: 'Other', plural: 'Other', liability: false },
};
/** Also the order the sections appear in on the Accounts page. */
export const ACCOUNT_TYPE_IDS = Object.keys(ACCOUNT_TYPES) as AccountType[];

export const ACCOUNT_COLORS = ['#376fa1', '#8370a0', '#527f69', '#c0793f', '#4f9c9a', '#a3473f'];
export const CATEGORY_COLORS = [
  '#287c59',
  '#7ca180',
  '#5b8db8',
  '#b5a6ce',
  '#d9a05b',
  '#c46f6a',
  '#8370a0',
  '#4f9c9a',
  '#a3a86b',
  '#9c7b5b',
  '#b4c99d',
  '#7f8c8d',
];
export const UNCATEGORIZED = { id: 'uncategorized', name: 'Uncategorized', color: '#9aa39d' };

const category = (id: string, name: string, kind: CategoryKind, index: number): Category => ({
  id: `cat-${id}`,
  name,
  kind,
  color: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
  budget: 0,
});
/** Starting categories for a new workspace. Users can rename, recolour or delete them. */
export const DEFAULT_CATEGORIES: readonly Category[] = [
  category('housing', 'Housing & rent', 'expense', 0),
  category('groceries', 'Groceries', 'expense', 1),
  category('dining', 'Dining out', 'expense', 4),
  category('transport', 'Transport', 'expense', 2),
  category('bills', 'Bills & utilities', 'expense', 3),
  category('education', 'Education', 'expense', 7),
  category('health', 'Health', 'expense', 5),
  category('shopping', 'Shopping', 'expense', 6),
  category('family', 'Family & gifts', 'expense', 8),
  category('family-parents', 'Family Cost (Parents)', 'expense', 9),
  category('family-self', 'Family Cost (Self)', 'expense', 10),
  category('myself', 'Myself', 'expense', 6),
  category('productivity', 'Productivity', 'expense', 11),
  category('entertainment', 'Entertainment', 'expense', 9),
  category('donation', 'Donation', 'expense', 7),
  category('given-loan', 'Given Loan', 'expense', 5),
  category('other-expense', 'Other expenses', 'expense', 11),
  category('salary', 'Salary', 'income', 0),
  category('business', 'Business', 'income', 2),
  category('freelance', 'Freelance', 'income', 7),
  category('gifts-received', 'Gifts received', 'income', 8),
  category('received-loan', 'Received Loan', 'income', 3),
  category('other-income', 'Other income', 'income', 11),
];

/**
 * Categories introduced after the first release. Existing workspaces receive these once, by id,
 * without affecting anything the user has already renamed or removed.
 */
export const ADDED_CATEGORY_IDS: readonly string[] = [
  'cat-family-parents',
  'cat-family-self',
  'cat-myself',
  'cat-productivity',
  'cat-donation',
  'cat-given-loan',
  'cat-received-loan',
];

export const newId = (prefix: string) => `${prefix}-${crypto.randomUUID()}`;

/* ------------------------------------------------------------------ */
/* Accounts: sections and custom order                                 */
/* ------------------------------------------------------------------ */

export type AccountGroup = { type: AccountType; accounts: Account[] };

/** Accounts grouped by type in display order. Types with no accounts are left out. */
export function groupAccounts(accounts: Account[]): AccountGroup[] {
  return ACCOUNT_TYPE_IDS.map(type => ({
    type,
    accounts: accounts.filter(account => account.type === type),
  })).filter(group => group.accounts.length > 0);
}

const accountSectionRank = (type: AccountType) => {
  const index = ACCOUNT_TYPE_IDS.indexOf(type);
  return index === -1 ? ACCOUNT_TYPE_IDS.length : index;
};

/**
 * Section order first, then the saved order inside each section. The sort is stable, so the
 * user's arrangement is what decides the order of two accounts of the same type.
 */
export const sortAccounts = (accounts: Account[]) =>
  [...accounts].sort((a, b) => accountSectionRank(a.type) - accountSectionRank(b.type));

/** Moves `id` to `target`. Returns null when the id is unknown or the place does not change. */
export function moveId(ids: string[], id: string, target: number): string[] | null {
  const from = ids.indexOf(id);
  if (from === -1) return null;
  const to = Math.max(0, Math.min(ids.length - 1, target));
  if (to === from) return null;
  const next = [...ids];
  next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}

/**
 * Writes the new order of one type's accounts into the places those accounts already hold, so
 * every other section stays exactly where it was. The order must cover that section exactly;
 * anything else (unknown or repeated ids, ids from two sections, a partial list) is ignored and
 * the accounts are returned untouched.
 */
export function applySectionOrder(accounts: Account[], orderedIds: string[]): Account[] {
  if (orderedIds.length === 0 || new Set(orderedIds).size !== orderedIds.length) return accounts;
  const byId = new Map(accounts.map(account => [account.id, account]));
  const ordered: Account[] = [];
  for (const id of orderedIds) {
    const account = byId.get(id);
    if (!account) return accounts;
    ordered.push(account);
  }
  const section = ordered[0].type;
  if (ordered.some(account => account.type !== section)) return accounts;
  const places: number[] = [];
  accounts.forEach((account, index) => {
    if (account.type === section) places.push(index);
  });
  if (places.length !== ordered.length) return accounts;
  const next = [...accounts];
  places.forEach((place, index) => {
    next[place] = ordered[index];
  });
  return next.every((account, index) => account === accounts[index]) ? accounts : next;
}

/**
 * Saves an account. A new account joins the end of its section, and so does an account whose
 * type was changed, because its old place was chosen for the previous section.
 */
export function upsertAccount(accounts: Account[], account: Account): Account[] {
  const existing = accounts.find(item => item.id === account.id);
  if (!existing) return [...accounts, account];
  if (existing.type !== account.type) {
    return [...accounts.filter(item => item.id !== account.id), account];
  }
  return accounts.map(item => (item.id === account.id ? account : item));
}

/* ------------------------------------------------------------------ */
/* Dates (YYYY-MM-DD strings in local time)                            */
/* ------------------------------------------------------------------ */

export const parseDate = (date: string) => new Date(`${date}T12:00:00`);
export const isoDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const todayISO = () => isoDate(new Date());

/** True for a real calendar date in YYYY-MM-DD form (rejects e.g. 2026-02-30). */
export function isValidDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

export const formatDate = (
  date: string,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }
) => parseDate(date).toLocaleDateString('en-US', options);

export const daysInRange = (range: DateRange) =>
  Math.round((parseDate(range.end).getTime() - parseDate(range.start).getTime()) / 86400000) + 1;

export function addDays(date: string, days: number) {
  const value = parseDate(date);
  value.setDate(value.getDate() + days);
  return isoDate(value);
}

const monthStart = (date: Date, offset = 0) =>
  isoDate(new Date(date.getFullYear(), date.getMonth() + offset, 1));
const monthEnd = (date: Date, offset = 0) =>
  isoDate(new Date(date.getFullYear(), date.getMonth() + offset + 1, 0));

export function rangeLabel(range: DateRange) {
  const start = parseDate(range.start);
  const end = parseDate(range.end);
  if (start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth()) {
    return `${start.toLocaleDateString('en-US', { month: 'short' })} ${start.getDate()} - ${end.getDate()}, ${end.getFullYear()}`;
  }
  return `${formatDate(range.start, { month: 'short', day: 'numeric' })} - ${formatDate(range.end)}`;
}

export function thisMonth(today: string): DateRange {
  return { start: monthStart(parseDate(today)), end: today };
}

export function datePresets(today: string): { label: string; range: DateRange }[] {
  const now = parseDate(today);
  return [
    { label: 'This month', range: thisMonth(today) },
    { label: 'Last month', range: { start: monthStart(now, -1), end: monthEnd(now, -1) } },
    { label: 'Last 3 months', range: { start: monthStart(now, -2), end: today } },
    {
      label: 'This year',
      range: { start: isoDate(new Date(now.getFullYear(), 0, 1)), end: today },
    },
    { label: 'Last 12 months', range: { start: monthStart(now, -11), end: today } },
  ];
}

/** The period of equal length right before `range` (whole months compare to the prior month). */
export function previousRange(range: DateRange): DateRange {
  const start = parseDate(range.start);
  const end = parseDate(range.end);
  const lastDay = new Date(end.getFullYear(), end.getMonth() + 1, 0).getDate();
  if (start.getDate() === 1 && end.getDate() === lastDay && start.getMonth() === end.getMonth()) {
    return { start: monthStart(start, -1), end: monthEnd(start, -1) };
  }
  const days = daysInRange(range);
  return { start: addDays(range.start, -days), end: addDays(range.start, -1) };
}

/** Share of a month covered by the range, used to scale monthly budgets. */
export function budgetPeriodFactor(range: DateRange) {
  let total = 0;
  const current = parseDate(range.start);
  const end = parseDate(range.end);
  while (current <= end) {
    total += 1 / new Date(current.getFullYear(), current.getMonth() + 1, 0).getDate();
    current.setDate(current.getDate() + 1);
  }
  return total;
}

/* ------------------------------------------------------------------ */
/* Calculations                                                        */
/* ------------------------------------------------------------------ */

export const sortTransactions = (transactions: Transaction[]) =>
  [...transactions].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

const inAccount = (transaction: Transaction, accountId: string) =>
  accountId === 'all' || transaction.accountId === accountId;

export function filterTransactions(
  transactions: Transaction[],
  range: DateRange,
  accountId: string
) {
  return transactions.filter(
    t => t.date >= range.start && t.date <= range.end && inAccount(t, accountId)
  );
}

export function openingBalance(accounts: Account[], accountId: string) {
  return accounts
    .filter(account => accountId === 'all' || account.id === accountId)
    .reduce((sum, account) => sum + account.openingBalance, 0);
}

/** Balances at the end of each given date, computed in one pass over sorted transactions. */
export function balancesAt(
  transactions: Transaction[],
  accounts: Account[],
  accountId: string,
  dates: string[]
): number[] {
  const relevant = transactions
    .filter(t => inAccount(t, accountId))
    .sort((a, b) => a.date.localeCompare(b.date));
  const order = dates
    .map((date, index) => ({ date, index }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const result = new Array<number>(dates.length);
  let balance = openingBalance(accounts, accountId);
  let cursor = 0;
  for (const { date, index } of order) {
    while (cursor < relevant.length && relevant[cursor].date <= date) {
      balance += relevant[cursor].amount;
      cursor += 1;
    }
    result[index] = balance;
  }
  return result;
}

export function accountBalance(
  transactions: Transaction[],
  accounts: Account[],
  date: string,
  accountId: string
) {
  return balancesAt(transactions, accounts, accountId, [date])[0];
}

export type Summary = {
  balance: number;
  income: number;
  expenses: number;
  /** Percentage of income kept after expenses. */
  savings: number;
  net: number;
  count: number;
};

/**
 * Only real spending counts towards expenses. Transfers move money between your own accounts, so
 * both legs are excluded — as are savings deposits, which are money set aside rather than spent.
 */
const isSpending = (t: Transaction) => t.kind === 'expense';
/** Only real earnings count. Transfer legs and savings deposits are not income. */
const isEarning = (t: Transaction) => t.kind === 'income';

export function getSummary(
  transactions: Transaction[],
  accounts: Account[],
  range: DateRange,
  accountId: string
): Summary {
  const filtered = filterTransactions(transactions, range, accountId);
  const income = filtered.filter(isEarning).reduce((sum, t) => sum + t.amount, 0);
  // `0 || 0` keeps this a positive zero when there is no spending, so it formats without a minus.
  const expenses = -filtered.filter(isSpending).reduce((sum, t) => sum + t.amount, 0) || 0;
  return {
    balance: accountBalance(transactions, accounts, range.end, accountId),
    income,
    expenses,
    savings: income > 0 ? ((income - expenses) / income) * 100 : 0,
    net: income - expenses,
    count: filtered.length,
  };
}

export function getBalanceSeries(
  transactions: Transaction[],
  accounts: Account[],
  range: DateRange,
  accountId: string
) {
  const previous = previousRange(range);
  const days = daysInRange(range);
  const previousDays = daysInRange(previous) - 1;
  const points = Math.min(days, 45);
  const dates: string[] = [];
  const pastDates: string[] = [];
  for (let i = 0; i < points; i += 1) {
    const fraction = points === 1 ? 1 : i / (points - 1);
    dates.push(addDays(range.start, Math.round(fraction * (days - 1))));
    pastDates.push(addDays(previous.start, Math.round(fraction * previousDays)));
  }
  const balances = balancesAt(transactions, accounts, accountId, dates);
  const pastBalances = balancesAt(transactions, accounts, accountId, pastDates);
  return dates.map((date, i) => ({
    date,
    label: formatDate(date, { month: 'short', day: 'numeric' }),
    balance: balances[i],
    previous: pastBalances[i],
  }));
}

export function getCashFlow(
  transactions: Transaction[],
  range: DateRange,
  accountId: string,
  monthly = false
) {
  const selected = filterTransactions(transactions, range, accountId);
  const days = daysInRange(range);
  const buckets = new Map<
    string,
    { label: string; fullLabel: string; income: number; expenses: number }
  >();
  for (let day = 0; day < days; day += 1) {
    const date = addDays(range.start, day);
    const key = monthly ? date.slice(0, 7) : String(Math.floor(day / 7));
    if (!buckets.has(key)) {
      buckets.set(key, {
        label: monthly
          ? parseDate(date).toLocaleDateString('en-US', { month: 'short' })
          : formatDate(date, { month: 'short', day: 'numeric' }),
        fullLabel: monthly
          ? parseDate(date).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
          : `Week of ${formatDate(date, { month: 'short', day: 'numeric' })}`,
        income: 0,
        expenses: 0,
      });
    }
  }
  for (const t of selected) {
    const offset = daysInRange({ start: range.start, end: t.date }) - 1;
    const bucket = buckets.get(monthly ? t.date.slice(0, 7) : String(Math.floor(offset / 7)));
    if (!bucket) continue;
    if (t.kind === 'income') bucket.income += t.amount;
    if (t.kind === 'expense') bucket.expenses -= t.amount;
  }
  return [...buckets.values()];
}

export function findCategory(categories: Category[], id: string | null) {
  return (id && categories.find(c => c.id === id)) || null;
}

/** The label shown for a transaction's category ("Transfer" / "Uncategorized" included). */
export function categoryLabel(categories: Category[], transaction: Transaction) {
  if (transaction.kind === 'transfer') return 'Transfer';
  if (transaction.kind === 'saving') return 'Savings';
  return findCategory(categories, transaction.categoryId)?.name ?? UNCATEGORIZED.name;
}

/** Spending per expense category (largest first), including uncategorised spending. */
export function spendingByCategory(
  transactions: Transaction[],
  categories: Category[],
  range: DateRange,
  accountId: string
) {
  const totals = new Map<string, number>();
  for (const t of filterTransactions(transactions, range, accountId)) {
    if (t.kind !== 'expense') continue;
    const key = findCategory(categories, t.categoryId)?.id ?? UNCATEGORIZED.id;
    totals.set(key, (totals.get(key) ?? 0) - t.amount);
  }
  return [...totals.entries()]
    .map(([id, value]) => {
      const match = categories.find(c => c.id === id);
      return {
        id,
        name: match?.name ?? UNCATEGORIZED.name,
        color: match?.color ?? UNCATEGORIZED.color,
        value,
      };
    })
    .filter(entry => entry.value > 0)
    .sort((a, b) => b.value - a.value);
}

export type SpendingTrendBucket = { key: string; label: string; fullLabel: string };
export type SpendingTrendSeries = {
  id: string;
  name: string;
  color: string;
  total: number;
  /** One value per bucket, zero-filled and in the same order. */
  values: number[];
};
export type SpendingTrend = { buckets: SpendingTrendBucket[]; series: SpendingTrendSeries[] };

/**
 * Spending per category over time, for the trend line chart. Buckets by week for ranges up to 63
 * days and by month beyond that, matching the cash-flow chart so the two read consistently.
 *
 * Only the largest `maxSeries` categories get their own line; the remainder are folded into a
 * single "Other" line so the totals still add up and the chart stays readable.
 */
export function spendingTrendByCategory(
  transactions: Transaction[],
  categories: Category[],
  range: DateRange,
  accountId: string,
  maxSeries = 5
): SpendingTrend {
  const days = daysInRange(range);
  // Short ranges bucket per day so the line always has shape: a single weekly bucket would draw a
  // lone point, which Recharts cannot join into a line and therefore renders as an empty plot.
  const monthly = days > 63;
  const daily = days <= 14;
  const keyFor = (date: string, offset: number) => {
    if (monthly) return date.slice(0, 7);
    if (daily) return date;
    return String(Math.floor(offset / 7));
  };
  const buckets: SpendingTrendBucket[] = [];
  const bucketIndex = new Map<string, number>();
  for (let day = 0; day < days; day += 1) {
    const date = addDays(range.start, day);
    const key = keyFor(date, day);
    if (bucketIndex.has(key)) continue;
    bucketIndex.set(key, buckets.length);
    buckets.push({
      key,
      label: monthly
        ? parseDate(date).toLocaleDateString('en-US', { month: 'short' })
        : formatDate(date, { month: 'short', day: 'numeric' }),
      fullLabel: monthly
        ? parseDate(date).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
        : daily
          ? formatDate(date)
          : `Week of ${formatDate(date, { month: 'short', day: 'numeric' })}`,
    });
  }

  // Category totals and their per-bucket values, keyed by category id.
  const totals = new Map<string, number>();
  const points = new Map<string, number[]>();
  for (const t of filterTransactions(transactions, range, accountId)) {
    if (t.kind !== 'expense') continue;
    const id = findCategory(categories, t.categoryId)?.id ?? UNCATEGORIZED.id;
    const offset = daysInRange({ start: range.start, end: t.date }) - 1;
    const index = bucketIndex.get(keyFor(t.date, offset));
    if (index === undefined) continue;
    const value = -t.amount;
    totals.set(id, (totals.get(id) ?? 0) + value);
    let values = points.get(id);
    if (!values) {
      values = new Array<number>(buckets.length).fill(0);
      points.set(id, values);
    }
    values[index] += value;
  }

  const describe = (id: string) => {
    if (id === 'other') return { name: 'Other', color: 'var(--text-faint)' };
    const match = categories.find(c => c.id === id);
    return {
      name: match?.name ?? UNCATEGORIZED.name,
      color: match?.color ?? UNCATEGORIZED.color,
    };
  };

  const ranked = [...totals.entries()].filter(([, total]) => total > 0).sort((a, b) => b[1] - a[1]);
  const named = ranked.slice(0, maxSeries);
  const rest = ranked.slice(maxSeries);

  const series: SpendingTrendSeries[] = named.map(([id, total]) => ({
    id,
    ...describe(id),
    total,
    values: points.get(id) ?? new Array<number>(buckets.length).fill(0),
  }));

  if (rest.length) {
    const values = new Array<number>(buckets.length).fill(0);
    let total = 0;
    for (const [id, sum] of rest) {
      total += sum;
      const source = points.get(id);
      if (source) source.forEach((value, i) => (values[i] += value));
    }
    series.push({ id: 'other', ...describe('other'), total, values });
  }

  return { buckets, series };
}

/* ------------------------------------------------------------------ */
/* Transfers                                                           */
/* ------------------------------------------------------------------ */

/** The two linked legs of a transfer: money leaves `fromId` and arrives in `toId`. */
export function makeTransfer(input: {
  date: string;
  name: string;
  amount: number;
  fromId: string;
  toId: string;
  note?: string;
  transferId?: string;
}): Transaction[] {
  const transferId = input.transferId ?? newId('transfer');
  const base = {
    date: input.date,
    name: input.name,
    kind: 'transfer' as const,
    categoryId: null,
    transferId,
    ...(input.note ? { note: input.note } : {}),
  };
  const legs: Transaction[] = [
    { ...base, id: newId('txn'), amount: -Math.abs(input.amount), accountId: input.fromId },
    { ...base, id: newId('txn'), amount: Math.abs(input.amount), accountId: input.toId },
  ];
  // A transfer must never be recorded as spending or income. The kind is fixed here, so this
  // guards against a future refactor that builds the legs from user input.
  for (const leg of legs) {
    if (leg.kind !== 'transfer' || leg.categoryId !== null) {
      throw new Error('Transfer legs must use kind "transfer" and no category');
    }
  }
  return legs;
}

/* ------------------------------------------------------------------ */
/* Savings / DPS                                                       */
/* ------------------------------------------------------------------ */

/** Deposits into savings or DPS inside the range; they are never income or spending. */
export function getSavings(transactions: Transaction[], range: DateRange, accountId: string) {
  return filterTransactions(transactions, range, accountId).filter(t => t.kind === 'saving');
}

/**
 * Total set aside, number of deposits, and what the chosen frequencies amount to per month.
 * One-off deposits do not contribute to the monthly expectation.
 */
export function savingsSummary(deposits: Transaction[]) {
  let total = 0;
  let expectedMonthly = 0;
  for (const deposit of deposits) {
    const value = Math.abs(deposit.amount);
    total += value;
    const frequency = SAVING_FREQUENCIES.find(f => f.id === deposit.frequency);
    if (frequency) expectedMonthly += value * frequency.perMonth;
  }
  return { total, count: deposits.length, expectedMonthly: Math.round(expectedMonthly) };
}

/**
 * Totals for one category inside the range, plus a monthly series for the trend line.
 * Used by the Donation and loan pages.
 */
export function categorySummary(
  transactions: Transaction[],
  categories: Category[],
  range: DateRange,
  accountId: string,
  categoryId: string
) {
  const matching = filterTransactions(transactions, range, accountId).filter(
    t => t.kind !== 'transfer' && t.kind !== 'saving' && t.categoryId === categoryId
  );
  const isIncome = findCategory(categories, categoryId)?.kind === 'income';
  let total = 0;
  const buckets = new Map<string, number>();
  for (const t of matching) {
    total += Math.abs(t.amount);
    const key = t.date.slice(0, 7);
    buckets.set(key, (buckets.get(key) ?? 0) + Math.abs(t.amount));
  }
  const series = [...buckets.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, amount]) => ({
      month,
      label: parseDate(`${month}-01`).toLocaleDateString('en-US', { month: 'short' }),
      amount,
    }));
  return { total, count: matching.length, series, isIncome };
}

/* ------------------------------------------------------------------ */
/* Files: CSV export / import                                          */
/* ------------------------------------------------------------------ */

export function downloadFile(content: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const TYPE_LABELS: Record<TransactionKind, string> = {
  income: 'Income',
  expense: 'Expense',
  transfer: 'Transfer',
  saving: 'Saving',
};

/** Prevents text that starts like a formula from running when opened in a spreadsheet. */
const neutralizeFormula = (value: string) =>
  /^[\t\r]|^\s*[=+\-@]/.test(value) ? `'${value}` : value;

export function transactionsToCSV(
  transactions: Transaction[],
  accounts: Account[],
  categories: Category[],
  currency: CurrencyCode
) {
  const rows = [
    ['Date', 'Name', 'Type', 'Category', 'Account', `Amount (${currency})`, 'Note'],
    ...transactions.map(t => [
      t.date,
      neutralizeFormula(t.name),
      TYPE_LABELS[t.kind],
      neutralizeFormula(
        t.kind === 'transfer' ? '' : (findCategory(categories, t.categoryId)?.name ?? '')
      ),
      neutralizeFormula(accounts.find(a => a.id === t.accountId)?.name ?? ''),
      toDecimalString(t.amount),
      neutralizeFormula(t.note ?? ''),
    ]),
  ];
  return rows.map(row => row.map(value => `"${value.replace(/"/g, '""')}"`).join(',')).join('\r\n');
}

export function exportCSV(
  transactions: Transaction[],
  accounts: Account[],
  categories: Category[],
  currency: CurrencyCode,
  filename: string
) {
  downloadFile(
    '\uFEFF' + transactionsToCSV(transactions, accounts, categories, currency),
    filename,
    'text/csv;charset=utf-8;'
  );
}

function parseCSVRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (inQuotes) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\r' || char === '\n') {
      if (char === '\r' && text[index + 1] === '\n') index += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter(r => r.some(cell => cell.trim() !== ''));
}

export const MAX_IMPORT_ROWS = 50_000;

export type ImportResult = {
  transactions: Transaction[];
  /** Human-readable reasons for skipped rows. */
  errors: string[];
  duplicates: number;
  uncategorized: number;
};

const duplicateKey = (t: Pick<Transaction, 'date' | 'name' | 'amount' | 'accountId'>) =>
  `${t.date}|${t.name.trim().toLowerCase()}|${t.amount}|${t.accountId}`;

/**
 * Reads transactions from CSV. Columns are found by their header names, so files exported
 * by Folio (and simple spreadsheets with Date, Name, Account, Amount) can be imported.
 * Rows already present in `existing` are skipped, so importing the same file twice is safe.
 */
export function parseTransactionsCSV(
  text: string,
  context: { accounts: Account[]; categories: Category[]; existing: Transaction[] }
): ImportResult {
  const result: ImportResult = { transactions: [], errors: [], duplicates: 0, uncategorized: 0 };
  const rows = parseCSVRows(text.replace(/^\uFEFF/, ''));
  if (rows.length < 2) {
    result.errors.push('The file has no transaction rows.');
    return result;
  }
  if (rows.length - 1 > MAX_IMPORT_ROWS) {
    result.errors.push(`The file has more than ${MAX_IMPORT_ROWS.toLocaleString()} rows.`);
    return result;
  }
  const header = rows[0].map(cell => cell.trim().toLowerCase());
  const column = (...names: string[]) =>
    header.findIndex(cell => names.some(name => cell === name || cell.startsWith(`${name} (`)));
  const columns = {
    date: column('date'),
    name: column('name', 'transaction', 'description'),
    type: column('type'),
    category: column('category'),
    account: column('account'),
    amount: column('amount'),
    note: column('note', 'notes'),
  };
  const missing = (['date', 'name', 'account', 'amount'] as const).filter(key => columns[key] < 0);
  if (missing.length) {
    result.errors.push(`The header row is missing: ${missing.join(', ')}.`);
    return result;
  }

  const byName = <T extends { name: string }>(items: T[], value: string) =>
    items.find(item => item.name.trim().toLowerCase() === value.trim().toLowerCase());
  const existingKeys = new Map<string, number>();
  for (const t of context.existing) {
    const key = duplicateKey(t);
    existingKeys.set(key, (existingKeys.get(key) ?? 0) + 1);
  }
  // Undo the apostrophe that the exporter adds in front of formula-like text.
  const cell = (row: string[], index: number) => {
    const value = index >= 0 ? (row[index] ?? '').trim() : '';
    return /^'[=+\-@]/.test(value) ? value.slice(1) : value;
  };

  rows.slice(1).forEach((row, offset) => {
    const line = offset + 2;
    const skip = (reason: string) => result.errors.push(`Row ${line}: ${reason}`);
    const date = cell(row, columns.date);
    const name = cell(row, columns.name);
    const typeText = cell(row, columns.type).toLowerCase();
    const accountName = cell(row, columns.account);
    const amount = parseAmount(cell(row, columns.amount), { allowNegative: true });

    if (!isValidDate(date)) return skip(`"${date}" is not a date in YYYY-MM-DD form.`);
    if (!name) return skip('the name is empty.');
    if (amount === null || amount === 0) {
      return skip(`"${cell(row, columns.amount)}" is not a valid amount.`);
    }
    const account = byName(context.accounts, accountName);
    if (!account) return skip(`there is no account named "${accountName}".`);

    let kind: TransactionKind;
    if (typeText === 'income' || typeText === 'expense' || typeText === 'transfer') kind = typeText;
    else if (!typeText) kind = amount > 0 ? 'income' : 'expense';
    else return skip(`unknown type "${typeText}".`);

    const signed =
      kind === 'income' ? Math.abs(amount) : kind === 'expense' ? -Math.abs(amount) : amount;
    let categoryId: string | null = null;
    if (kind !== 'transfer') {
      const categoryName = cell(row, columns.category);
      const match = categoryName
        ? byName(
            context.categories.filter(c => c.kind === kind),
            categoryName
          )
        : undefined;
      if (match) categoryId = match.id;
    }

    const transaction: Transaction = {
      id: newId('txn'),
      date,
      name: name.slice(0, 120),
      amount: signed,
      kind,
      accountId: account.id,
      categoryId,
    };
    const note = cell(row, columns.note);
    if (note) transaction.note = note.slice(0, 500);

    const key = duplicateKey(transaction);
    const seen = existingKeys.get(key) ?? 0;
    if (seen > 0) {
      existingKeys.set(key, seen - 1);
      result.duplicates += 1;
      return;
    }
    if (kind !== 'transfer' && !categoryId) result.uncategorized += 1;
    result.transactions.push(transaction);
  });
  return result;
}
