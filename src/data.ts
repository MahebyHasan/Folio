export type AccountId = 'checking' | 'savings' | 'credit';
export type TransactionKind = 'income' | 'expense' | 'transfer';
export type Transaction = {
  id: string;
  date: string;
  name: string;
  description: string;
  amount: number;
  category: string;
  account: AccountId;
  kind: TransactionKind;
  logo: string;
  status: 'Completed' | 'Pending';
  note?: string;
};
export type DateRange = { start: string; end: string };
export type Goal = {
  id: string;
  name: string;
  target: number;
  saved: number;
  icon: string;
};

export const TODAY = '2026-05-31';
export const DEFAULT_RANGE: DateRange = { start: '2026-05-01', end: TODAY };
export const DEMO_BOUNDS = {
  open: '2025-10-01',
  today: TODAY,
  maxAmount: 10000000,
} as const;
export const ACCOUNTS = [
  {
    id: 'checking' as const,
    name: 'Everyday checking',
    bank: 'Chase',
    number: '4829',
    balance: 12435.4,
    color: '#376fa1',
  },
  {
    id: 'savings' as const,
    name: 'High-yield savings',
    bank: 'Ally Bank',
    number: '9012',
    balance: 38492.1,
    color: '#8370a0',
  },
  {
    id: 'credit' as const,
    name: 'Everyday credit',
    bank: 'American Express',
    number: '1008',
    balance: -2365.5,
    color: '#527f69',
  },
];
export const CATEGORIES = [
  { name: 'Housing', color: '#287c59', budget: 1600 },
  { name: 'Food & dining', color: '#7ca180', budget: 750 },
  { name: 'Shopping', color: '#b4c99d', budget: 600 },
  { name: 'Transport', color: '#d8e5c4', budget: 300 },
  { name: 'Bills & utilities', color: '#b5a6ce', budget: 400 },
  { name: 'Subscriptions', color: '#ded5ea', budget: 180 },
];
export const DEFAULT_BUDGETS: Readonly<Record<string, number>> = Object.fromEntries(
  CATEGORIES.map(category => [category.name, category.budget])
);
export const DEFAULT_GOALS: Goal[] = [
  {
    id: 'emergency',
    name: 'Emergency fund',
    target: 20000,
    saved: 16250,
    icon: 'shield',
  },
  {
    id: 'japan',
    name: 'A summer in Japan',
    target: 6000,
    saved: 3850,
    icon: 'plane',
  },
  {
    id: 'home',
    name: 'A place of my own',
    target: 40000,
    saved: 12500,
    icon: 'home',
  },
];

export const money = (value: number, decimals = 2) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(value) < 0.005 ? 0 : Number(value.toFixed(2)));
export const shortMoney = (value: number) =>
  Math.abs(value) >= 1000
    ? `${value < 0 ? '-' : ''}$${Number((Math.abs(value) / 1000).toFixed(1))}k`
    : money(value, 0);
export const parseDate = (date: string) => new Date(`${date}T12:00:00`);
export const isoDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const formatDate = (
  date: string,
  options: Intl.DateTimeFormatOptions = {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }
) => parseDate(date).toLocaleDateString('en-US', options);
export function rangeLabel(range: DateRange) {
  const start = parseDate(range.start);
  const end = parseDate(range.end);
  if (start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth()) {
    return `${start.toLocaleDateString('en-US', { month: 'short' })} ${start.getDate()} - ${end.getDate()}, ${end.getFullYear()}`;
  }
  return `${formatDate(range.start, { month: 'short', day: 'numeric' })} - ${formatDate(range.end)}`;
}

function makeSampleData(): Transaction[] {
  const transactions: Transaction[] = [];
  let sequence = 0;
  const categoryTemplates = [
    {
      category: 'Housing',
      total: 1450,
      merchants: [['Rent payment', 'Oakwood Apartments', 'home']],
      dates: [2],
    },
    {
      category: 'Food & dining',
      total: 620.5,
      merchants: [
        ['Whole Foods Market', 'Groceries', 'wholefoods'],
        ["Trader Joe's", 'Groceries', 'groceries'],
        ['Blue Bottle Coffee', 'Coffee & a little pick-me-up', 'coffee'],
        ['Sweetgreen', 'Lunch', 'food'],
        ['The Good Fork', 'Dinner with friends', 'food'],
      ],
      dates: [2, 4, 6, 8, 10, 12, 14, 17, 19, 21, 23, 25, 28, 30],
    },
    {
      category: 'Shopping',
      total: 489.7,
      merchants: [
        ['Amazon', 'Online shopping', 'amazon'],
        ['Uniqlo', 'Clothing', 'uniqlo'],
        ['Apple', 'Accessories', 'apple'],
        ['Bookshop.org', 'Books', 'book'],
      ],
      dates: [5, 10, 13, 20, 26, 31],
    },
    {
      category: 'Transport',
      total: 235.8,
      merchants: [
        ['Uber', 'Getting around', 'uber'],
        ['Shell', 'Fuel', 'fuel'],
        ['City Transit', 'Monthly pass & rides', 'transit'],
      ],
      dates: [3, 7, 11, 14, 18, 22, 27, 30],
    },
    {
      category: 'Bills & utilities',
      total: 329,
      merchants: [
        ['AT&T', 'Mobile plan', 'phone'],
        ['Pacific Gas & Electric', 'Electricity', 'energy'],
        ['Xfinity', 'Home internet', 'wifi'],
      ],
      dates: [6, 16, 24],
    },
    {
      category: 'Subscriptions',
      total: 159.5,
      merchants: [
        ['Spotify', 'Premium subscription', 'spotify'],
        ['Netflix', 'Standard subscription', 'netflix'],
        ['Figma', 'Professional plan', 'figma'],
        ['Adobe', 'Creative Cloud', 'adobe'],
        ['The Movement Studio', 'Monthly membership', 'health'],
        ['iCloud+', 'Cloud storage', 'apple'],
      ],
      dates: [5, 11, 18, 24, 28, 31],
    },
  ];

  // The seeded variation keeps the demo repeatable while preserving realistic monthly totals.
  for (let monthIndex = 0; monthIndex < 8; monthIndex++) {
    const month = new Date(2025, 9 + monthIndex, 1);
    const lastDay = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const dateAt = (day: number) =>
      isoDate(new Date(month.getFullYear(), month.getMonth(), Math.min(day, lastDay)));
    const isMay = monthIndex === 7;
    const factor = isMay ? 1 : [1.14, 1.08, 1.31, 1.12, 1.04, 1.1, 1.044][monthIndex];
    const add = (data: Omit<Transaction, 'id' | 'status'>) =>
      transactions.push({
        ...data,
        id: `txn-${++sequence}`,
        status: 'Completed',
      });
    categoryTemplates.forEach((template, categoryIndex) => {
      const target = Math.round(
        template.total * (categoryIndex === 0 || categoryIndex === 5 ? 1 : factor) * 100
      );
      const weights = template.dates.map(
        (_, i) => 0.6 + ((i * 13 + monthIndex * 7 + categoryIndex * 11) % 19) / 14
      );
      const sum = weights.reduce((a, b) => a + b, 0);
      let allocated = 0;
      template.dates.forEach((day, i) => {
        const cents =
          categoryIndex === 5
            ? [1199, 1799, 1500, 5999, 4454, 999][i]
            : i === template.dates.length - 1
              ? target - allocated
              : Math.round((target * weights[i]) / sum);
        allocated += cents;
        const merchant = template.merchants[i % template.merchants.length];
        add({
          date: dateAt(day),
          name: merchant[0],
          description: merchant[1],
          logo: merchant[2],
          amount: -cents / 100,
          category: template.category,
          kind: 'expense',
          account: categoryIndex === 0 || categoryIndex === 4 ? 'checking' : 'credit',
        });
      });
    });
    const incomeFactor = isMay ? 1 : [0.87, 0.92, 1.02, 0.93, 0.89, 0.96, 0.89][monthIndex];
    [
      {
        day: 1,
        name: 'Salary deposit',
        description: 'Linear, Inc.',
        amount: 3400,
        category: 'Salary',
        logo: 'linear',
      },
      {
        day: 9,
        name: 'Freelance payment',
        description: 'Brand design project',
        amount: 450,
        category: 'Freelance',
        logo: 'paypal',
      },
      {
        day: 15,
        name: 'Salary deposit',
        description: 'Linear, Inc.',
        amount: 3400,
        category: 'Salary',
        logo: 'linear',
      },
      {
        day: 22,
        name: 'Freelance payment',
        description: 'Website design project',
        amount: 975,
        category: 'Freelance',
        logo: 'paypal',
      },
      {
        day: 29,
        name: 'Marketplace sale',
        description: 'A little less clutter',
        amount: 175,
        category: 'Other income',
        logo: 'sale',
      },
      {
        day: 31,
        name: 'Interest earned',
        description: 'Monthly savings interest',
        amount: 50,
        category: 'Interest',
        logo: 'bank',
      },
    ].forEach(({ day, ...income }) =>
      add({
        ...income,
        date: dateAt(day),
        amount: Math.round(income.amount * incomeFactor * 100) / 100,
        kind: 'income',
        account: income.category === 'Interest' ? 'savings' : 'checking',
      })
    );
    for (const [account, amount, name, day] of [
      ['checking', -3000, 'Transfer to savings', 16],
      ['savings', 3000, 'Transfer from checking', 16],
      ['checking', -1600, 'Credit card payment', 25],
      ['credit', 1600, 'Payment received', 25],
    ] as const) {
      add({
        date: dateAt(day),
        name,
        description: 'Between your accounts',
        amount,
        category: 'Transfer',
        account,
        kind: 'transfer',
        logo: 'transfer',
      });
    }
  }
  return transactions.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}

export const SAMPLE_TRANSACTIONS = makeSampleData();
export const OPENING_BALANCES = Object.fromEntries(
  ACCOUNTS.map(account => [
    account.id,
    account.balance -
      SAMPLE_TRANSACTIONS.filter(t => t.account === account.id).reduce(
        (sum, t) => sum + t.amount,
        0
      ),
  ])
) as Record<AccountId, number>;

export function previousRange(range: DateRange): DateRange {
  const start = parseDate(range.start);
  const end = parseDate(range.end);
  const lastDay = new Date(end.getFullYear(), end.getMonth() + 1, 0).getDate();
  if (start.getDate() === 1 && end.getDate() === lastDay && start.getMonth() === end.getMonth()) {
    return {
      start: isoDate(new Date(start.getFullYear(), start.getMonth() - 1, 1)),
      end: isoDate(new Date(start.getFullYear(), start.getMonth(), 0)),
    };
  }
  const days = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
  const prevEnd = new Date(start);
  prevEnd.setDate(prevEnd.getDate() - 1);
  const prevStart = new Date(start);
  prevStart.setDate(prevStart.getDate() - days);
  return { start: isoDate(prevStart), end: isoDate(prevEnd) };
}

export function filterTransactions(transactions: Transaction[], range: DateRange, account: string) {
  return transactions.filter(
    t =>
      t.date >= range.start && t.date <= range.end && (account === 'all' || t.account === account)
  );
}
export function accountBalance(transactions: Transaction[], date: string, account: string) {
  const opening = ACCOUNTS.filter(a => account === 'all' || a.id === account).reduce(
    (sum, a) => sum + OPENING_BALANCES[a.id],
    0
  );
  return (
    opening +
    transactions
      .filter(t => t.date <= date && (account === 'all' || t.account === account))
      .reduce((sum, t) => sum + t.amount, 0)
  );
}
export function getSummary(transactions: Transaction[], range: DateRange, account: string) {
  const filtered = filterTransactions(transactions, range, account);
  const income = filtered.filter(t => t.kind === 'income').reduce((sum, t) => sum + t.amount, 0);
  const expenses = -filtered
    .filter(t => t.kind === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);
  return {
    balance: accountBalance(transactions, range.end, account),
    income,
    expenses,
    savings: income ? ((income - expenses) / income) * 100 : 0,
    net: income - expenses,
    count: filtered.length,
  };
}
export function getBalanceSeries(transactions: Transaction[], range: DateRange, account: string) {
  const prev = previousRange(range);
  const start = parseDate(range.start);
  const days = Math.round((parseDate(range.end).getTime() - start.getTime()) / 86400000) + 1;
  const prevDays = Math.round(
    (parseDate(prev.end).getTime() - parseDate(prev.start).getTime()) / 86400000
  );
  const points = Math.min(days, 45);
  return Array.from({ length: points }, (_, i) => {
    const fraction = points === 1 ? 1 : i / (points - 1);
    const date = new Date(start);
    date.setDate(start.getDate() + Math.round(fraction * (days - 1)));
    const past = parseDate(prev.start);
    past.setDate(past.getDate() + Math.round(fraction * prevDays));
    return {
      date: isoDate(date),
      label: formatDate(isoDate(date), { month: 'short', day: 'numeric' }),
      balance: accountBalance(transactions, isoDate(date), account),
      previous: accountBalance(transactions, isoDate(past), account),
    };
  });
}
export function getCashFlow(
  transactions: Transaction[],
  range: DateRange,
  account: string,
  monthly = false
) {
  const selected = filterTransactions(transactions, range, account);
  const start = parseDate(range.start);
  const days = Math.round((parseDate(range.end).getTime() - start.getTime()) / 86400000) + 1;
  const grouped = monthly;
  const buckets = new Map<
    string,
    { label: string; income: number; expenses: number; fullLabel: string }
  >();
  for (let day = 0; day < days; day++) {
    const date = new Date(start);
    date.setDate(start.getDate() + day);
    const key = grouped ? isoDate(date).slice(0, 7) : String(Math.floor(day / 7));
    if (!buckets.has(key))
      buckets.set(key, {
        label: grouped
          ? date.toLocaleDateString('en-US', { month: 'short' })
          : formatDate(isoDate(date), { month: 'short', day: 'numeric' }),
        fullLabel: grouped
          ? date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
          : `Week of ${formatDate(isoDate(date), { month: 'short', day: 'numeric' })}`,
        income: 0,
        expenses: 0,
      });
  }
  selected.forEach(t => {
    const offset = Math.round((parseDate(t.date).getTime() - start.getTime()) / 86400000);
    const key = grouped ? t.date.slice(0, 7) : String(Math.floor(offset / 7));
    const bucket = buckets.get(key);
    if (bucket && t.kind === 'income') bucket.income += t.amount;
    if (bucket && t.kind === 'expense') bucket.expenses -= t.amount;
  });
  return [...buckets.values()];
}
export function exportCSV(transactions: Transaction[], filename: string) {
  const rows = [
    ['Date', 'Transaction', 'Category', 'Account', 'Type', 'Amount (USD)', 'Status', 'Note'],
    ...transactions.map(t => [
      t.date,
      t.name,
      t.category,
      ACCOUNTS.find(a => a.id === t.account)?.name,
      t.kind,
      t.amount.toFixed(2),
      t.status,
      t.note || '',
    ]),
  ];
  const csv = rows
    .map((row, rowIndex) =>
      row
        .map((value, columnIndex) => {
          const raw = String(value ?? '');
          // Keep user-written merchant names and notes from becoming spreadsheet formulas.
          const safe =
            rowIndex > 0 && columnIndex !== 5 && /^\s*[=+\-@]/.test(raw) ? `'${raw}` : raw;
          return `"${safe.replace(/"/g, '""')}"`;
        })
        .join(',')
    )
    .join('\r\n');
  downloadFile('\uFEFF' + csv, filename, 'text/csv;charset=utf-8;');
}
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

function parseCSVRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let index = 0;
  const endField = () => {
    row.push(field);
    field = '';
  };
  const endRow = () => {
    endField();
    rows.push(row);
    row = [];
  };
  while (index < text.length) {
    const char = text[index];
    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 2;
        } else {
          inQuotes = false;
          index += 1;
        }
      } else {
        field += char;
        index += 1;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
      index += 1;
      continue;
    }
    if (char === ',') {
      endField();
      index += 1;
      continue;
    }
    if (char === '\r' || char === '\n') {
      if (char === '\r' && text[index + 1] === '\n') index += 1;
      endRow();
      index += 1;
      continue;
    }
    field += char;
    index += 1;
  }
  if (field !== '' || row.length > 0) endRow();
  return rows.filter(r => r.length > 1 || (r.length === 1 && r[0].trim() !== ''));
}

export function parseTransactionsCSV(text: string): {
  transactions: Transaction[];
  errors: string[];
} {
  const errors: string[] = [];
  const transactions: Transaction[] = [];
  const rows = parseCSVRows(text);
  for (let i = 1; i < rows.length; i += 1) {
    const row = rows[i];
    const date = row[0] ?? '';
    const name = (row[1] ?? '').trim();
    const category = (row[2] ?? '').trim();
    const accountRaw = (row[3] ?? '').trim().toLowerCase();
    const typeRaw = (row[4] ?? '').trim().toLowerCase();
    const amount = Number((row[5] ?? '').trim());
    const status = (row[6] ?? '').trim() || 'Completed';
    const note = (row[7] ?? '').trim();

    let kind: TransactionKind | null = null;
    if (typeRaw === 'income' || typeRaw === 'in') kind = 'income';
    else if (typeRaw === 'expense' || typeRaw === 'out') kind = 'expense';
    else if (typeRaw === 'transfer') kind = 'transfer';
    const account: AccountId = accountRaw.includes('checking')
      ? 'checking'
      : accountRaw.includes('saving')
        ? 'savings'
        : 'credit';

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < DEMO_BOUNDS.open || date > TODAY) {
      errors.push(`Row ${i + 1}: skipped — "${date}" is outside the supported date range.`);
      continue;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      errors.push(`Row ${i + 1}: skipped — invalid amount "${row[5] ?? ''}".`);
      continue;
    }
    if (!kind) {
      errors.push(`Row ${i + 1}: skipped — unknown transaction type "${row[4] ?? ''}".`);
      continue;
    }
    if (!name) {
      errors.push(`Row ${i + 1}: skipped — missing transaction name.`);
      continue;
    }
    transactions.push({
      // Random IDs stay unique across reloads and repeated imports.
      id: `custom-${crypto.randomUUID()}`,
      date,
      name,
      description: category || name,
      amount:
        kind === 'income' ? Math.round(amount * 100) / 100 : -(Math.round(amount * 100) / 100),
      category: category || 'Other',
      account,
      kind,
      logo: 'custom',
      status: status === 'Pending' ? 'Pending' : 'Completed',
      note: note || undefined,
    });
  }
  return { transactions, errors };
}
