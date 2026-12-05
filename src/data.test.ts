import { describe, expect, it } from 'vitest';
import {
  ACCOUNT_TYPE_IDS,
  DEFAULT_CATEGORIES,
  accountBalance,
  applySectionOrder,
  balancesAt,
  budgetPeriodFactor,
  categorySummary,
  datePresets,
  getCashFlow,
  getSavings,
  getSummary,
  groupAccounts,
  isValidDate,
  makeTransfer,
  moveId,
  parseTransactionsCSV,
  previousRange,
  savingsSummary,
  sortAccounts,
  spendingByCategory,
  spendingTrendByCategory,
  transactionsToCSV,
  upsertAccount,
  type Account,
  type Transaction,
} from './data';

const accounts: Account[] = [
  { id: 'bank', name: 'City Bank', type: 'bank', openingBalance: 1_000_000, color: '#376fa1' },
  { id: 'card', name: 'Visa card', type: 'card', openingBalance: -200_000, color: '#8370a0' },
];
const categories = DEFAULT_CATEGORIES.map(c => ({ ...c }));
const tx = (
  t: Partial<Transaction> & Pick<Transaction, 'id' | 'date' | 'amount'>
): Transaction => ({
  name: t.id,
  kind: t.amount > 0 ? 'income' : 'expense',
  accountId: 'bank',
  categoryId: null,
  ...t,
});
const [transferOut, transferIn] = makeTransfer({
  date: '2026-05-20',
  name: 'Card payment',
  amount: 200_000,
  fromId: 'bank',
  toId: 'card',
});
const transactions: Transaction[] = [
  tx({ id: 'apr-salary', date: '2026-04-10', amount: 5_000_000, categoryId: 'cat-salary' }),
  tx({ id: 'may-salary', date: '2026-05-01', amount: 5_000_000, categoryId: 'cat-salary' }),
  tx({ id: 'groceries', date: '2026-05-03', amount: -150_050, categoryId: 'cat-groceries' }),
  tx({
    id: 'dinner',
    date: '2026-05-10',
    amount: -300_000,
    accountId: 'card',
    categoryId: 'cat-dining',
  }),
  transferOut,
  transferIn,
  tx({ id: 'misc', date: '2026-05-25', amount: -50_000 }),
];
const may = { start: '2026-05-01', end: '2026-05-31' };

describe('default categories', () => {
  it('includes the later categories with the right kind', () => {
    const byName = new Map(DEFAULT_CATEGORIES.map(c => [c.name, c.kind]));
    expect(byName.get('Productivity')).toBe('expense');
    expect(byName.get('Family Cost (Parents)')).toBe('expense');
    expect(byName.get('Family Cost (Self)')).toBe('expense');
    expect(byName.get('Myself')).toBe('expense');
    expect(byName.get('Given Loan')).toBe('expense');
    expect(byName.get('Donation')).toBe('expense');
    expect(byName.get('Received Loan')).toBe('income');
    expect(byName.get('Gifts received')).toBe('income');
  });
  it('groups Donation and Given Loan with spending, loans received and gifts with income', () => {
    const expense = DEFAULT_CATEGORIES.filter(c => c.kind === 'expense').map(c => c.name);
    const income = DEFAULT_CATEGORIES.filter(c => c.kind === 'income').map(c => c.name);
    expect(expense).toContain('Donation');
    expect(expense).toContain('Given Loan');
    expect(income).toContain('Received Loan');
    expect(income).toContain('Gifts received');
    expect(income).not.toContain('Given Loan');
  });
  it('uses unique ids', () => {
    const ids = DEFAULT_CATEGORIES.map(c => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('account sections and order', () => {
  const account = (id: string, type: Account['type']): Account => ({
    id,
    name: id,
    type,
    openingBalance: 0,
    color: '#376fa1',
  });
  // Deliberately out of section order, with two banks whose saved order must survive.
  const list = [
    account('card-1', 'card'),
    account('bank-2', 'bank'),
    account('cash-1', 'cash'),
    account('bank-1', 'bank'),
  ];

  it('groups by type in display order and leaves out types with no accounts', () => {
    const groups = groupAccounts(list);
    expect(groups.map(g => g.type)).toEqual(['bank', 'cash', 'card']);
    expect(groups[0].accounts.map(a => a.id)).toEqual(['bank-2', 'bank-1']);
    expect(groups.some(g => g.type === 'mobile' || g.type === 'savings')).toBe(false);
  });

  it('sorts sections into display order but keeps the saved order inside a section', () => {
    expect(sortAccounts(list).map(a => a.id)).toEqual(['bank-2', 'bank-1', 'cash-1', 'card-1']);
    expect(sortAccounts([])).toEqual([]);
  });

  it('moves a section order back into the places its accounts already hold', () => {
    // Only the banks are reordered; the card and cash keep their exact positions.
    const next = applySectionOrder(list, ['bank-1', 'bank-2']);
    expect(next.map(a => a.id)).toEqual(['card-1', 'bank-1', 'cash-1', 'bank-2']);
    expect(next).toHaveLength(list.length);
  });

  it('returns the same array when the order did not change', () => {
    expect(applySectionOrder(list, ['bank-2', 'bank-1'])).toBe(list);
  });

  it('refuses an order that does not describe one whole section', () => {
    // Ids from two sections, an unknown id, a repeated id, and a partial list are all ignored,
    // so a stale drag can never scramble the stored order.
    expect(applySectionOrder(list, ['bank-1', 'cash-1'])).toBe(list);
    expect(applySectionOrder(list, ['bank-1', 'missing'])).toBe(list);
    expect(applySectionOrder(list, ['bank-1', 'bank-1'])).toBe(list);
    expect(applySectionOrder(list, ['bank-1'])).toBe(list);
    expect(applySectionOrder(list, [])).toBe(list);
  });

  it('moves one id and clamps at both ends', () => {
    expect(moveId(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b']);
    expect(moveId(['a', 'b', 'c'], 'a', 2)).toEqual(['b', 'c', 'a']);
    // A target past either end lands on that end rather than falling out of the list.
    expect(moveId(['a', 'b', 'c'], 'b', -5)).toEqual(['b', 'a', 'c']);
    expect(moveId(['a', 'b', 'c'], 'b', 99)).toEqual(['a', 'c', 'b']);
    // An item already at the requested end does not move, and nothing is saved.
    expect(moveId(['a', 'b', 'c'], 'a', -5)).toBeNull();
    expect(moveId(['a', 'b', 'c'], 'c', 99)).toBeNull();
    expect(moveId(['a', 'b', 'c'], 'a', 0)).toBeNull();
    expect(moveId(['a', 'b', 'c'], 'missing', 1)).toBeNull();
  });

  it('adds a new account at the end and replaces an edited one in place', () => {
    const added = upsertAccount(list, account('cash-2', 'cash'));
    expect(added.map(a => a.id)).toEqual([...list.map(a => a.id), 'cash-2']);

    const renamed = { ...list[3], name: 'Renamed' };
    const edited = upsertAccount(list, renamed);
    expect(edited[3].name).toBe('Renamed');
    expect(edited).toHaveLength(list.length);
  });

  it('moves an account to the end of its new section when its type changes', () => {
    const retyped = { ...list[1], type: 'cash' as const };
    const next = upsertAccount(list, retyped);
    // It leaves the bank section and lands last among the cash accounts.
    expect(next.map(a => a.id)).toEqual(['card-1', 'cash-1', 'bank-1', 'bank-2']);
    expect(
      groupAccounts(next)
        .find(g => g.type === 'cash')
        ?.accounts.map(a => a.id)
    ).toEqual(['cash-1', 'bank-2']);
  });

  it('covers every account type exactly once in section order', () => {
    const all = ACCOUNT_TYPE_IDS.map(type => account(`a-${type}`, type));
    expect(groupAccounts(all).map(g => g.type)).toEqual(ACCOUNT_TYPE_IDS);
    expect(sortAccounts([...all].reverse()).map(a => a.type)).toEqual(ACCOUNT_TYPE_IDS);
  });
});

describe('dates', () => {
  it('validates real calendar dates only', () => {
    expect(isValidDate('2028-02-29')).toBe(true);
    expect(isValidDate('2026-02-30')).toBe(false);
    expect(isValidDate('2026-5-1')).toBe(false);
  });
  it('compares a whole month with the month before, across years', () => {
    expect(previousRange(may)).toEqual({ start: '2026-04-01', end: '2026-04-30' });
    expect(previousRange({ start: '2026-01-01', end: '2026-01-31' })).toEqual({
      start: '2025-12-01',
      end: '2025-12-31',
    });
  });
  it('compares other ranges with the same number of days before', () => {
    expect(previousRange({ start: '2026-05-11', end: '2026-05-20' })).toEqual({
      start: '2026-05-01',
      end: '2026-05-10',
    });
  });
  it('builds presets from the real current date', () => {
    const presets = Object.fromEntries(datePresets('2026-03-15').map(p => [p.label, p.range]));
    expect(presets['This month']).toEqual({ start: '2026-03-01', end: '2026-03-15' });
    expect(presets['Last month']).toEqual({ start: '2026-02-01', end: '2026-02-28' });
    expect(presets['Last 3 months']).toEqual({ start: '2026-01-01', end: '2026-03-15' });
    expect(presets['This year']).toEqual({ start: '2026-01-01', end: '2026-03-15' });
    expect(presets['Last 12 months']).toEqual({ start: '2025-04-01', end: '2026-03-15' });
  });
  it('scales monthly budgets to the selected days', () => {
    expect(budgetPeriodFactor(may)).toBeCloseTo(1, 10);
    expect(budgetPeriodFactor({ start: '2026-06-01', end: '2026-06-15' })).toBeCloseTo(0.5, 10);
  });
});

describe('getSummary', () => {
  const summary = getSummary(transactions, accounts, may, 'all');
  it('adds up income and expenses in exact minor units', () => {
    expect(summary.income).toBe(5_000_000);
    expect(summary.expenses).toBe(500_050);
    expect(summary.net).toBe(4_499_950);
    expect(summary.savings).toBeCloseTo(89.999, 3);
    expect(summary.count).toBe(6);
  });
  it('includes opening balances and every transaction up to the end date', () => {
    expect(summary.balance).toBe(1_000_000 - 200_000 + 5_000_000 + 4_499_950);
  });
  it('keeps transfers out of income and expenses but moves account balances', () => {
    expect(getSummary(transactions, accounts, may, 'card').income).toBe(0);
    expect(accountBalance(transactions, accounts, '2026-05-31', 'bank')).toBe(
      1_000_000 + 10_000_000 - 150_050 - 200_000 - 50_000
    );
    expect(accountBalance(transactions, accounts, '2026-05-31', 'card')).toBe(
      -200_000 - 300_000 + 200_000
    );
  });
  it('reports a zero savings rate when there is no income', () => {
    const range = { start: '2026-05-02', end: '2026-05-31' };
    expect(getSummary(transactions, accounts, range, 'all').savings).toBe(0);
  });
  it('counts received loans and gifts as income, and donee loans as spending', () => {
    const incomeRows = [
      tx({ id: 'rl', date: '2026-05-06', amount: 4_000_000, categoryId: 'cat-received-loan' }),
      tx({ id: 'gift', date: '2026-05-08', amount: 500_000, categoryId: 'cat-gifts-received' }),
    ];
    const incomeSummary = getSummary(incomeRows, accounts, may, 'all');
    expect(incomeSummary.income).toBe(4_500_000);
    expect(incomeSummary.expenses).toBe(0);

    // Money lent out is spending, so it must land in expenses and never in income.
    const loanRows = [
      tx({ id: 'gl', date: '2026-05-07', amount: -1_000_000, categoryId: 'cat-given-loan' }),
    ];
    const loanSummary = getSummary(loanRows, accounts, may, 'all');
    expect(loanSummary.expenses).toBe(1_000_000);
    expect(loanSummary.income).toBe(0);
  });
});

describe('balancesAt', () => {
  it('returns balances in the order the dates were asked for', () => {
    expect(
      balancesAt(transactions, accounts, 'bank', ['2026-05-31', '2026-01-01', '2026-04-10'])
    ).toEqual([10_599_950, 1_000_000, 6_000_000]);
  });
});

describe('transfers are never spending or income', () => {
  const [out, into] = makeTransfer({
    date: '2026-05-12',
    name: 'Card payment',
    amount: 500_000,
    fromId: 'bank',
    toId: 'card',
  });

  it('leaves both legs out of the expense, income and net totals', () => {
    const before = getSummary(transactions, accounts, may, 'all');
    const after = getSummary([...transactions, out, into], accounts, may, 'all');
    expect(after.expenses).toBe(before.expenses);
    expect(after.income).toBe(before.income);
    expect(after.net).toBe(before.net);
  });

  it('keeps transfers out of the cash-flow buckets', () => {
    const before = getCashFlow(transactions, may, 'all');
    const after = getCashFlow([...transactions, out, into], may, 'all');
    expect(after.map(bucket => bucket.expenses)).toEqual(before.map(bucket => bucket.expenses));
    expect(after.map(bucket => bucket.income)).toEqual(before.map(bucket => bucket.income));
  });

  it('keeps transfers out of the spending breakdown', () => {
    expect(spendingByCategory([...transactions, out, into], categories, may, 'all')).toEqual(
      spendingByCategory(transactions, categories, may, 'all')
    );
  });

  it('still moves the money between the two accounts', () => {
    const withTransfer = [...transactions, out, into];
    // The paying account goes down by the amount, even though it is not spending.
    expect(accountBalance(withTransfer, accounts, '2026-05-12', 'bank')).toBe(
      accountBalance(transactions, accounts, '2026-05-12', 'bank') - 500_000
    );
    expect(accountBalance(withTransfer, accounts, '2026-05-12', 'card')).toBe(
      accountBalance(transactions, accounts, '2026-05-12', 'card') + 500_000
    );
  });

  it('counts the two entries without changing the money totals', () => {
    const before = getSummary(transactions, accounts, may, 'all');
    const after = getSummary([...transactions, out, into], accounts, may, 'all');
    expect(after.count).toBe(before.count + 2);
    expect(after.expenses).toBe(before.expenses);
  });
});

describe('spendingByCategory', () => {
  it('groups expenses by category, largest first, including uncategorized', () => {
    expect(spendingByCategory(transactions, categories, may, 'all')).toEqual([
      expect.objectContaining({ id: 'cat-dining', value: 300_000 }),
      expect.objectContaining({ id: 'cat-groceries', value: 150_050 }),
      expect.objectContaining({ id: 'uncategorized', name: 'Uncategorized', value: 50_000 }),
    ]);
  });
});

describe('getCashFlow', () => {
  it('groups by week by default and by month on request', () => {
    const weekly = getCashFlow(transactions, may, 'all');
    expect(weekly).toHaveLength(5);
    expect(weekly[0]).toMatchObject({ income: 5_000_000, expenses: 150_050 });
    const range = { start: '2026-04-01', end: '2026-05-31' };
    const monthly = getCashFlow(transactions, range, 'all', true);
    expect(monthly.map(m => m.income)).toEqual([5_000_000, 5_000_000]);
  });
});

describe('makeTransfer', () => {
  it('creates two linked legs that cancel out', () => {
    expect(transferOut.transferId).toBe(transferIn.transferId);
    expect(transferOut.amount + transferIn.amount).toBe(0);
    expect(transferOut.accountId).toBe('bank');
    expect(transferIn.accountId).toBe('card');
  });
});

describe('savings', () => {
  const saving = (
    id: string,
    date: string,
    amount: number,
    frequency?: Transaction['frequency']
  ): Transaction => ({
    id,
    date,
    name: id,
    amount: -Math.abs(amount),
    kind: 'saving',
    accountId: 'bank',
    categoryId: null,
    ...(frequency ? { frequency } : {}),
  });
  const withSavings = [
    ...transactions,
    saving('dps-may', '2026-05-04', 500_000, 'monthly'),
    saving('dps-apr', '2026-04-04', 120_000, 'yearly'),
  ];

  it('reduces the account balance like money leaving the account', () => {
    // Both deposits (April and May) have happened by 31 May.
    expect(accountBalance(withSavings, accounts, '2026-05-31', 'bank')).toBe(
      1_000_000 + 10_000_000 - 150_050 - 200_000 - 50_000 - 500_000 - 120_000
    );
  });

  it('never counts as income, spending or savings rate', () => {
    const plain = getSummary(transactions, accounts, may, 'all');
    const withDeposits = getSummary(withSavings, accounts, may, 'all');
    expect(withDeposits.income).toBe(plain.income);
    expect(withDeposits.expenses).toBe(plain.expenses);
    expect(withDeposits.savings).toBeCloseTo(plain.savings, 10);
    expect(withDeposits.count).toBe(plain.count + 1);
  });

  it('totals the period and projects a monthly pace from the frequency', () => {
    const summary = savingsSummary(getSavings(withSavings, may, 'all'));
    expect(summary.total).toBe(500_000);
    expect(summary.count).toBe(1);
    expect(summary.expectedMonthly).toBe(500_000);

    const year = savingsSummary(
      getSavings(withSavings, { start: '2026-01-01', end: '2026-12-31' }, 'all')
    );
    expect(year.total).toBe(620_000);
    expect(year.count).toBe(2);
    // 5,000 monthly + 1,200 yearly (1,200 / 12 = 100).
    expect(year.expectedMonthly).toBe(510_000);
  });

  it('ignores one-off deposits in the monthly expectation', () => {
    const summary = savingsSummary([saving('once', '2026-05-09', 300_000, 'one-off')]);
    expect(summary.total).toBe(300_000);
    expect(summary.expectedMonthly).toBe(0);
  });
});

describe('categorySummary', () => {
  it('totals one category and buckets it by month', () => {
    const rows = [
      ...transactions,
      tx({ id: 'gift-1', date: '2026-03-02', amount: -100_000, categoryId: 'cat-donation' }),
      tx({ id: 'gift-2', date: '2026-05-02', amount: -250_000, categoryId: 'cat-donation' }),
    ];
    const summary = categorySummary(
      rows,
      categories,
      { start: '2026-01-01', end: '2026-12-31' },
      'all',
      'cat-donation'
    );
    expect(summary.total).toBe(350_000);
    expect(summary.count).toBe(2);
    expect(summary.series.map(point => point.amount)).toEqual([100_000, 250_000]);
    expect(summary.isIncome).toBe(false);
  });
});

describe('spendingTrendByCategory', () => {
  it('buckets by day for short ranges so the line always has shape', () => {
    const week = { start: '2026-05-01', end: '2026-05-07' };
    expect(spendingTrendByCategory(transactions, categories, week, 'all').buckets).toHaveLength(7);
    const oneDay = { start: '2026-05-03', end: '2026-05-03' };
    expect(spendingTrendByCategory(transactions, categories, oneDay, 'all').buckets).toHaveLength(
      1
    );
  });

  it('buckets by week for a month and by month for a quarter', () => {
    const month = { start: '2026-05-01', end: '2026-05-31' };
    const quarter = { start: '2026-01-01', end: '2026-03-31' };
    expect(spendingTrendByCategory(transactions, categories, month, 'all').buckets).toHaveLength(5);
    expect(spendingTrendByCategory(transactions, categories, quarter, 'all').buckets).toHaveLength(
      3
    );
  });

  it('buckets spending into one line per category', () => {
    const trend = spendingTrendByCategory(transactions, categories, may, 'all');
    // May 2026 is 31 days, which buckets into 5 weeks.
    expect(trend.buckets).toHaveLength(5);
    expect(trend.series.map(s => s.name)).toEqual(
      expect.arrayContaining(['Groceries', 'Dining out'])
    );
    // Every line is as long as the bucket list, zero-filled.
    for (const series of trend.series) {
      expect(series.values).toHaveLength(trend.buckets.length);
    }
  });

  it('agrees with spendingByCategory on what counts as spending', () => {
    const trend = spendingTrendByCategory(transactions, categories, may, 'all');
    const flat = spendingByCategory(transactions, categories, may, 'all');
    const trendTotal = trend.series.reduce((sum, series) => sum + series.total, 0);
    const flatTotal = flat.reduce((sum, entry) => sum + entry.value, 0);
    expect(trendTotal).toBe(flatTotal);
  });

  it('folds the smaller categories into a single Other line', () => {
    const trend = spendingTrendByCategory(transactions, categories, may, 'all', 1);
    expect(trend.series).toHaveLength(2);
    expect(trend.series[0].name).toBe('Dining out'); // the largest single expense
    expect(trend.series[1].name).toBe('Other');
    // Totals are preserved after folding.
    const sum = trend.series.reduce((total, series) => total + series.total, 0);
    expect(sum).toBe(
      spendingByCategory(transactions, categories, may, 'all').reduce(
        (total, entry) => total + entry.value,
        0
      )
    );
  });

  it('leaves transfers and savings out of the trend', () => {
    const row = (
      id: string,
      date: string,
      amount: number,
      kind: Transaction['kind']
    ): Transaction => ({
      id,
      date,
      name: id,
      amount,
      kind,
      accountId: 'bank',
      categoryId: null,
    });
    const trend = spendingTrendByCategory(
      [
        ...transactions,
        row('tr-out', '2026-05-12', -500_000, 'transfer'),
        row('tr-in', '2026-05-12', 500_000, 'transfer'),
        row('dps', '2026-05-13', -300_000, 'saving'),
      ],
      categories,
      may,
      'all'
    );
    const names = trend.series.map(s => s.name);
    expect(names).not.toContain('Transfer');
    expect(names).not.toContain('Savings');
  });

  it('returns no series when nothing was spent', () => {
    expect(spendingTrendByCategory([], categories, may, 'all')).toEqual({
      buckets: expect.any(Array),
      series: [],
    });
  });
});

describe('CSV export and import', () => {
  const context = { accounts, categories, existing: [] as Transaction[] };

  it('round-trips every kind of transaction through its own export', () => {
    const csv = transactionsToCSV(transactions, accounts, categories, 'BDT');
    const result = parseTransactionsCSV(csv, context);
    expect(result.errors).toEqual([]);
    const strip = (t: Transaction) => [t.date, t.name, t.amount, t.kind, t.accountId, t.categoryId];
    expect(result.transactions.map(strip)).toEqual(transactions.map(strip));
  });
  it('skips rows that are already recorded, so importing twice is safe', () => {
    const csv = transactionsToCSV(transactions, accounts, categories, 'BDT');
    const result = parseTransactionsCSV(csv, { ...context, existing: transactions });
    expect(result.transactions).toHaveLength(0);
    expect(result.duplicates).toBe(transactions.length);
  });
  it('neutralises formulas on export and restores the text on import', () => {
    const risky = tx({ id: 'x', date: '2026-05-05', amount: -100, name: '=SUM(A1)', note: '@cmd' });
    const csv = transactionsToCSV([risky], accounts, categories, 'USD');
    expect(csv).toContain(`"'=SUM(A1)"`);
    expect(csv).toContain(`"'@cmd"`);
    const [imported] = parseTransactionsCSV(csv, context).transactions;
    expect(imported).toMatchObject({ name: '=SUM(A1)', note: '@cmd' });
  });
  it('accepts simple spreadsheets and infers the type from the sign', () => {
    const csv = [
      'Date,Description,Account,Amount,Category',
      '2026-05-02,Rickshaw,city bank,-80,Transport',
      '2026-05-03,Tuition,City Bank,"1,500.00",',
    ].join('\n');
    const result = parseTransactionsCSV(csv, context);
    expect(result.errors).toEqual([]);
    expect(result.transactions.map(t => [t.kind, t.amount, t.categoryId])).toEqual([
      ['expense', -8000, 'cat-transport'],
      ['income', 150000, null],
    ]);
    expect(result.uncategorized).toBe(1);
  });
  it('explains rows it cannot read', () => {
    const csv = [
      'Date,Name,Account,Amount',
      '2026-02-30,Bad date,City Bank,10',
      '2026-05-02,Unknown account,Pubali,10',
      '2026-05-02,Zero,City Bank,0',
    ].join('\n');
    const result = parseTransactionsCSV(csv, context);
    expect(result.transactions).toHaveLength(0);
    expect(result.errors).toHaveLength(3);
    expect(result.errors[1]).toContain('no account named "Pubali"');
  });
  it('requires the essential columns', () => {
    expect(parseTransactionsCSV('Date,Name\n2026-05-01,x', context).errors[0]).toContain(
      'missing: account, amount'
    );
  });
});
