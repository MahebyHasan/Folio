import { test, expect, type Page } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';

/*
 * Every test runs on a fixed "today" (2026-05-20) so date ranges are predictable.
 * Tests that need data start from the small workspace below; the expected numbers
 * are worked out by hand in the comments.
 */
const TODAY = new Date('2026-05-20T10:00:00');

const ACCOUNTS = [
  { id: 'bank', name: 'City Bank', type: 'bank', openingBalance: 5_000_000, color: '#376fa1' },
  { id: 'bkash', name: 'bKash', type: 'mobile', openingBalance: 200_000, color: '#8370a0' },
  { id: 'card', name: 'Visa Card', type: 'card', openingBalance: -1_000_000, color: '#527f69' },
];
const leg = (
  id: string,
  date: string,
  name: string,
  amount: number,
  accountId: string,
  transferId: string
) => ({
  id,
  date,
  name,
  amount,
  kind: 'transfer',
  accountId,
  categoryId: null,
  transferId,
});
const TRANSACTIONS = [
  {
    id: 't01',
    date: '2026-04-01',
    name: 'April salary',
    amount: 6_000_000,
    kind: 'income',
    accountId: 'bank',
    categoryId: 'cat-salary',
  },
  {
    id: 't02',
    date: '2026-04-05',
    name: 'April rent',
    amount: -2_000_000,
    kind: 'expense',
    accountId: 'bank',
    categoryId: 'cat-housing',
  },
  {
    id: 't03',
    date: '2026-05-01',
    name: 'May salary',
    amount: 6_000_000,
    kind: 'income',
    accountId: 'bank',
    categoryId: 'cat-salary',
  },
  {
    id: 't04',
    date: '2026-05-03',
    name: 'May rent',
    amount: -2_000_000,
    kind: 'expense',
    accountId: 'bank',
    categoryId: 'cat-housing',
  },
  {
    id: 't05',
    date: '2026-05-06',
    name: 'Shwapno groceries',
    amount: -350_050,
    kind: 'expense',
    accountId: 'bkash',
    categoryId: 'cat-groceries',
  },
  {
    id: 't06',
    date: '2026-05-10',
    name: 'Restaurant',
    amount: -240_000,
    kind: 'expense',
    accountId: 'card',
    categoryId: 'cat-dining',
  },
  leg('t07', '2026-05-12', 'bKash cash-in', -500_000, 'bank', 'tr-1'),
  leg('t08', '2026-05-12', 'bKash cash-in', 500_000, 'bkash', 'tr-1'),
  leg('t09', '2026-05-15', 'Card payment', -800_000, 'bank', 'tr-2'),
  leg('t10', '2026-05-15', 'Card payment', 800_000, 'card', 'tr-2'),
  {
    id: 't11',
    date: '2026-05-18',
    name: 'Pharmacy',
    amount: -65_000,
    kind: 'expense',
    accountId: 'bkash',
    categoryId: null,
  },
];
// This month (May 1-20): income 60,000; expenses 20,000 + 3,500.50 + 2,400 + 650 = 26,550.50.
// Balances: bank 1,17,000; bKash 2,849.50; card -4,400; total 1,15,449.50.

let runtimeErrors: string[] = [];
test.beforeEach(async ({ page }) => {
  runtimeErrors = [];
  page.on('pageerror', error => runtimeErrors.push(error.message));
  // Only the error-screen reset still uses a native dialog; in-app deletes use the styled one.
  page.on('dialog', dialog => dialog.accept());
  await page.clock.setFixedTime(TODAY);
});
test.afterEach(() => {
  expect(runtimeErrors).toEqual([]);
});

/** Confirms the styled confirmation dialog (replaces the old native window.confirm). */
async function confirmDeletion(page: Page) {
  const panel = page.getByRole('alertdialog');
  await expect(panel).toBeVisible();
  await panel
    .getByRole('button', { name: /delete|restore|remove/i })
    .last()
    .click();
  await expect(panel).toHaveCount(0);
}

/** Loads the sample workspace once per test; later reloads keep the user's changes. */
async function seed(page: Page, extra: Record<string, string> = {}) {
  await page.addInitScript(
    ({ accounts, transactions, extra }) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('folio-accounts', JSON.stringify(accounts));
      localStorage.setItem('folio-transactions-v3', JSON.stringify(transactions));
      for (const [key, value] of Object.entries(extra)) localStorage.setItem(key, value);
    },
    { accounts: ACCOUNTS, transactions: TRANSACTIONS, extra }
  );
  await page.goto('/');
  await expect(page.locator('.kpi-value').first()).toHaveText('৳1,15,449.50');
}
/** Opens a page from the sidebar; exactly one page must be on screen afterwards. */
async function navigate(page: Page, name: string) {
  await page.locator('.sidebar .nav-item').filter({ hasText: name }).first().click();
  await expect(page.locator('.breadcrumbs strong')).toHaveText(name);
  await expect(page.locator('[data-page]')).toHaveCount(1);
  await expect(page.locator('[data-page]')).toHaveAttribute('data-page', name);
}
async function preset(page: Page, name: string) {
  await page.locator('.date-filter').click();
  await page.locator('.date-presets').getByRole('button', { name, exact: true }).click();
}
async function selectAccount(page: Page, name: string) {
  await page.locator('.account-filter').click();
  await page
    .locator('.account-popover')
    .getByRole('button', { name: new RegExp(name) })
    .click();
}
const dialog = (page: Page) => page.getByRole('dialog');
const kpis = (page: Page) => page.locator('.kpi-value');
/** A KPI card's value, looked up by its label so card order does not matter. */
const kpi = (page: Page, label: string) =>
  page.locator('.kpi-card').filter({ hasText: label }).locator('.kpi-value');
const accountBalance = (page: Page, name: string) =>
  page.locator('.account-row').filter({ hasText: name }).locator('.account-row-balance strong');

test.describe('a brand-new workspace', () => {
  test('starts empty with a welcome guide instead of sample data', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: "Let's set up your money picture." })
    ).toBeVisible();
    await expect(page.locator('.kpi-value')).toHaveCount(0);
    await expect(page.locator('.sidebar-accounts .nav-group-label')).toContainText('0');
    await expect(page.locator('.page-footer')).toContainText('Amounts in BDT');
  });

  test('removes data left by the old demo version but keeps the theme', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('folio-theme', '"dark"');
      localStorage.setItem('folio-name', '"Alex Morgan"');
      localStorage.setItem('folio-transactions-v2', '[{"id":"txn-1"}]');
      localStorage.setItem('folio-goals', '[]');
    });
    await page.goto('/');
    await expect(page.locator('.toast')).toContainText('sample data has been removed');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(
      page.getByRole('heading', { name: "Let's set up your money picture." })
    ).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('folio-transactions-v2'))).toBeNull();
    await expect(page.locator('.page-heading')).not.toContainText('Alex');
  });

  test('a new user can add accounts and record income, spending and transfers', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Add your first account' }).click();
    await page.getByLabel('Account name').fill('Dutch-Bangla Bank');
    await page.getByLabel('Starting balance (৳)').fill('10,000');
    await dialog(page).getByRole('button', { name: 'Add account' }).click();
    await expect(dialog(page)).toHaveCount(0);

    await page.locator('.sidebar').getByRole('button', { name: 'Add account' }).click();
    await page.getByLabel('Account name').fill('Cash');
    await dialog(page).getByLabel('Type', { exact: true }).selectOption('cash');
    await dialog(page).getByRole('button', { name: 'Add account' }).click();
    await expect(
      page.locator('.sidebar-account').filter({ hasText: 'Cash' }).first()
    ).toBeVisible();

    await page.locator('.setup-banner').getByRole('button', { name: 'Add transaction' }).click();
    await dialog(page).getByRole('button', { name: 'Income', exact: true }).click();
    await page.getByLabel('Description').fill('Salary');
    await page.getByLabel('Amount (৳)').fill('50000');
    await dialog(page).getByRole('button', { name: 'Add transaction' }).click();
    await expect(kpi(page, 'Total balance')).toHaveText('৳60,000.00');
    await expect(kpi(page, 'Total expenses')).toHaveText('৳0.00');
    await expect(kpi(page, 'Total income')).toHaveText('৳50,000.00');
    await expect(kpi(page, 'Savings rate')).toHaveText('100.0%');

    await page.getByRole('button', { name: 'View all' }).click();
    await expect(page.locator('[data-page]')).toHaveCount(1);
    const addButton = page
      .locator('.panel-heading')
      .getByRole('button', { name: 'Add transaction' });
    await addButton.click();
    await page.getByLabel('Description').fill('Groceries');
    await page.getByLabel('Amount (৳)').fill('1250.50');
    await dialog(page).getByLabel('Category', { exact: true }).selectOption({ label: 'Groceries' });
    await dialog(page).getByRole('button', { name: 'Add transaction' }).click();
    await expect(dialog(page)).toHaveCount(0);

    await addButton.click();
    await dialog(page).getByRole('button', { name: 'Transfer', exact: true }).click();
    await page.getByLabel('Description').fill('ATM withdrawal');
    await page.getByLabel('Amount (৳)').fill('2000');
    await page.getByLabel('To account').selectOption({ label: 'Cash' });
    await dialog(page).getByRole('button', { name: 'Add transaction' }).click();
    await expect(page.locator('.transaction-summary')).toContainText('Money out৳1,250.50');

    await navigate(page, 'Accounts');
    await expect(accountBalance(page, 'Dutch-Bangla Bank')).toHaveText('৳56,749.50');
    await expect(accountBalance(page, 'Cash')).toHaveText('৳2,000.00');
  });

  test('typing mistakes are explained instead of saved', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Add your first account' }).click();
    await dialog(page).getByRole('button', { name: 'Add account' }).click();
    await expect(dialog(page).getByRole('alert')).toContainText('name');
    await page.getByLabel('Account name').fill('Bank');
    await page.getByLabel('Starting balance (৳)').fill('12.345');
    await dialog(page).getByRole('button', { name: 'Add account' }).click();
    await expect(dialog(page).getByRole('alert')).toContainText('balance');
    await page.getByLabel('Starting balance (৳)').fill('-500');
    await dialog(page).getByRole('button', { name: 'Add account' }).click();
    await expect(dialog(page)).toHaveCount(0);

    await page.locator('.setup-banner').getByRole('button', { name: 'Add transaction' }).click();
    await page.getByLabel('Description').fill('Tea');
    await page.getByLabel('Amount (৳)').fill('abc');
    await dialog(page).getByRole('button', { name: 'Add transaction' }).click();
    await expect(dialog(page).getByRole('alert')).toContainText('amount');
  });

  test('a category can be created while recording a transaction', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Add your first account' }).click();
    await page.getByLabel('Account name').fill('Cash');
    await dialog(page).getByRole('button', { name: 'Add account' }).click();

    await page.locator('.setup-banner').getByRole('button', { name: 'Add transaction' }).click();
    await page.getByLabel('Description').fill('New keyboard');
    await page.getByLabel('Amount (৳)').fill('1200');
    await dialog(page).getByRole('button', { name: 'New', exact: true }).click();
    await page.getByLabel('New category name').fill('Work tools');
    await dialog(page).getByRole('button', { name: 'Add', exact: true }).click();

    // The new category is selected and saved with the transaction.
    await expect(dialog(page).getByLabel('Category', { exact: true })).toHaveValue(/^cat-/);
    await expect(
      dialog(page).getByLabel('Category', { exact: true }).locator('option:checked')
    ).toHaveText('Work tools');
    await dialog(page).getByRole('button', { name: 'Add transaction' }).click();
    await expect(dialog(page)).toHaveCount(0);

    await navigate(page, 'Budgets');
    await expect(page.locator('.budget-item').filter({ hasText: 'Work tools' })).toBeVisible();
  });
});

test.describe('with recorded data', () => {
  test.beforeEach(async ({ page }) => {
    await seed(page);
  });

  test('KPIs, charts and the table agree for this month', async ({ page }) => {
    await expect(kpi(page, 'Total balance')).toHaveText('৳1,15,449.50');
    await expect(kpi(page, 'Total expenses')).toHaveText('৳26,550.50');
    await expect(kpi(page, 'Total income')).toHaveText('৳60,000.00');
    await expect(kpi(page, 'Savings rate')).toHaveText('55.7%');
    await expect(page.locator('.donut-center strong')).toHaveText('৳26,550.50');
    await expect(page.locator('.category-legend')).toContainText('Uncategorized');
    await expect(page.locator('.cashflow-footer strong')).toHaveText('+৳33,449.50');
    await expect(page.locator('.date-filter')).toContainText('May 1 - 20, 2026');
    await expect(page.locator('.count-label').first()).toHaveText('9');
  });

  test('every category in the spending legend stays inside its card', async ({ page }) => {
    // Many categories with spending, so the legend needs several rows. The card used to have a
    // fixed height, so the last rows were painted outside its border.
    const accounts = [
      { id: 'wallet', name: 'Wallet', type: 'bank', openingBalance: 10_000_000, color: '#376fa1' },
    ];
    const spend = [
      ['cat-housing', -900_000],
      ['cat-groceries', -420_000],
      ['cat-dining', -180_000],
      ['cat-transport', -150_000],
      ['cat-bills', -120_000],
      ['cat-education', -100_000],
      ['cat-health', -90_000],
      ['cat-shopping', -80_000],
      ['cat-family', -70_000],
      ['cat-family-parents', -65_000],
      ['cat-family-self', -60_000],
      ['cat-myself', -55_000],
      ['cat-productivity', -50_000],
      ['cat-entertainment', -45_000],
      ['cat-donation', -40_000],
      ['cat-given-loan', -35_000],
    ] as const;
    const transactions = spend.map(([categoryId, amount], index) => ({
      id: `many-${index}`,
      date: '2026-05-10',
      name: `Spend ${index}`,
      amount,
      kind: 'expense',
      accountId: 'wallet',
      categoryId,
    }));

    for (const width of [1440, 375]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.addInitScript(
        ({ accounts, transactions }) => {
          localStorage.setItem('folio-accounts', JSON.stringify(accounts));
          localStorage.setItem('folio-transactions-v3', JSON.stringify(transactions));
        },
        { accounts, transactions }
      );
      await page.goto('/');
      await expect(page.locator('.spending-panel')).toBeVisible();
      await expect(page.locator('.category-legend button')).toHaveCount(spend.length);
      await expect(page.locator('.category-legend')).toContainText('Family Cost (Parents)');

      // The reported bug: a legend row drawn past the bottom edge of the card.
      await expect
        .poll(
          () =>
            page.evaluate(() => {
              const panel = document.querySelector('.spending-panel')!.getBoundingClientRect();
              const rows = [...document.querySelectorAll('.category-legend button')];
              const last = rows[rows.length - 1].getBoundingClientRect();
              return Math.round(last.bottom - panel.bottom);
            }),
          { message: `legend overflows the card at ${width}px` }
        )
        .toBeLessThanOrEqual(0);
    }
  });

  test('date presets and the account filter update every number', async ({ page }) => {
    await preset(page, 'Last month');
    await expect(kpi(page, 'Total income')).toHaveText('৳60,000.00');
    await expect(kpi(page, 'Total expenses')).toHaveText('৳20,000.00');
    await expect(page.locator('.donut-center strong')).toHaveText('৳20,000.00');
    await preset(page, 'This month');
    await selectAccount(page, 'bKash');
    await expect(kpi(page, 'Total balance')).toHaveText('৳2,849.50');
    await expect(kpi(page, 'Total expenses')).toHaveText('৳4,150.50');
    await expect(kpi(page, 'Total income')).toHaveText('৳0.00');
    await expect(kpi(page, 'Savings rate')).toHaveText('0.0%');
    await expect(page.locator('.count-label').first()).toHaveText('3');
    await preset(page, 'This year');
    await expect(page.getByRole('button', { name: 'Change cash flow grouping' })).toContainText(
      'Monthly'
    );
  });

  test('custom ranges are validated', async ({ page }) => {
    await page.locator('.date-filter').click();
    await page.getByLabel('From', { exact: true }).fill('2026-05-10');
    await page.getByLabel('To', { exact: true }).fill('2026-05-01');
    await expect(page.getByRole('button', { name: 'Apply date range' })).toBeDisabled();
    await page.getByLabel('To', { exact: true }).fill('2026-05-10');
    await page.getByRole('button', { name: 'Apply date range' }).click();
    await expect(page.locator('.date-filter')).toContainText('May 10 - 10, 2026');
    await expect(kpi(page, 'Total expenses')).toHaveText('৳2,400.00');
  });

  test('transactions can be edited and deleted', async ({ page }) => {
    await navigate(page, 'Transactions');
    await page.locator('tbody tr').filter({ hasText: 'Restaurant' }).click();
    await dialog(page).getByRole('button', { name: 'Edit', exact: true }).click();
    await expect(dialog(page).getByLabel('Amount (৳)')).toHaveValue('2400.00');
    await dialog(page).getByLabel('Amount (৳)').fill('2600');
    await dialog(page).getByRole('button', { name: 'Save changes' }).click();
    await expect(page.locator('.transaction-summary')).toContainText('Money out৳26,750.50');

    await page.locator('tbody tr').filter({ hasText: 'Pharmacy' }).click();
    await dialog(page).getByRole('button', { name: 'Delete' }).click();
    await confirmDeletion(page);
    await expect(dialog(page)).toHaveCount(0);
    await expect(page.locator('tbody tr').filter({ hasText: 'Pharmacy' })).toHaveCount(0);
    await expect(page.locator('.transaction-summary')).toContainText('Money out৳26,100.50');
    await page.reload();
    await navigate(page, 'Transactions');
    await expect(page.locator('.count-label')).toHaveText('8');
  });

  test('cancelling the confirmation keeps the transaction', async ({ page }) => {
    await navigate(page, 'Transactions');
    await page.locator('tbody tr').filter({ hasText: 'Pharmacy' }).click();
    await dialog(page).getByRole('button', { name: 'Delete' }).click();

    const panel = page.getByRole('alertdialog');
    await expect(panel).toBeVisible();
    await expect(panel).toContainText('Pharmacy');
    await panel.getByRole('button', { name: 'Cancel' }).click();
    await expect(panel).toHaveCount(0);

    // Still there, and still in the list behind the dialog.
    await expect(dialog(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('tbody tr').filter({ hasText: 'Pharmacy' })).toHaveCount(1);
    await expect(page.locator('.count-label')).toHaveText('9');
  });

  test('escape dismisses the confirmation without deleting', async ({ page }) => {
    await navigate(page, 'Transactions');
    await page.locator('tbody tr').filter({ hasText: 'Restaurant' }).click();
    await dialog(page).getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.locator('tbody tr').filter({ hasText: 'Restaurant' })).toHaveCount(1);
  });

  test('transfers move balances and are edited and deleted as one', async ({ page }) => {
    await navigate(page, 'Transactions');
    await page.locator('tbody tr').filter({ hasText: 'Card payment' }).first().click();
    await expect(dialog(page)).toContainText('From');
    await expect(dialog(page).locator('.detail-list')).toContainText('City Bank');
    await expect(dialog(page).locator('.detail-list')).toContainText('Visa Card');
    await dialog(page).getByRole('button', { name: 'Edit', exact: true }).click();
    // Paying 12,400 clears the card: -10,000 - 2,400 + 12,400.
    await dialog(page).getByLabel('Amount (৳)').fill('12400');
    await dialog(page).getByRole('button', { name: 'Save changes' }).click();
    await expect(page.locator('tbody tr').filter({ hasText: 'Card payment' })).toHaveCount(2);

    await navigate(page, 'Accounts');
    await expect(accountBalance(page, 'Visa Card')).toHaveText('৳0.00');
    await expect(accountBalance(page, 'City Bank')).toHaveText('৳1,12,600.00');

    await navigate(page, 'Transactions');
    await page.locator('tbody tr').filter({ hasText: 'Card payment' }).first().click();
    await dialog(page).getByRole('button', { name: 'Delete' }).click();
    await confirmDeletion(page);
    await expect(page.locator('tbody tr').filter({ hasText: 'Card payment' })).toHaveCount(0);
    await expect(page.locator('.transaction-summary')).toContainText('Money in৳60,000.00');
  });

  test('table search, filters and sorting work together', async ({ page }) => {
    await navigate(page, 'Transactions');
    await page.getByRole('columnheader', { name: 'Amount' }).getByRole('button').click();
    await expect(page.locator('tbody tr').first().locator('.amount-cell')).toHaveText(
      '+৳60,000.00'
    );
    await page.getByRole('columnheader', { name: 'Amount' }).getByRole('button').click();
    await expect(page.locator('tbody tr').first().locator('.amount-cell')).toHaveText(
      '-৳20,000.00'
    );
    await page.getByLabel('Filter by transaction type').selectOption('transfer');
    await expect(page.locator('tbody tr')).toHaveCount(4);
    await page.getByLabel('Filter by transaction type').selectOption('all');
    await page.getByLabel('Filter by category').selectOption({ label: 'Uncategorized' });
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await page.getByLabel('Search transactions in table').fill('nothing like this');
    await expect(page.getByText('No transactions found')).toBeVisible();
    await page.getByRole('button', { name: 'Clear table filters' }).click();
    await expect(page.locator('tbody tr')).toHaveCount(9);
  });

  test('clicking a spending category opens its transactions', async ({ page }) => {
    await page.locator('.category-legend button').filter({ hasText: 'Groceries' }).click();
    await expect(page.locator('h1')).toHaveText('Every move, made clear.');
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody')).toContainText('Shwapno groceries');
  });

  test('budgets scale to the selected days and categories can be managed', async ({ page }) => {
    await navigate(page, 'Budgets');
    await page.getByRole('button', { name: 'Edit Groceries budget' }).click();
    await page.locator('#budget-amount').fill('5000');
    await page.getByRole('button', { name: 'Save budget' }).click();
    // 5,000 a month x 20/31 days = 3,226; spent 3,500.50.
    const groceries = page.locator('.budget-item').filter({ hasText: 'Groceries' });
    await expect(groceries).toContainText('of ৳3,226');
    await expect(groceries).toContainText('৳275 over budget');

    await page.getByRole('button', { name: 'Manage categories' }).click();
    await dialog(page).getByRole('button', { name: 'Edit Groceries' }).click();
    await dialog(page).getByLabel('Name').fill('Bazar');
    await dialog(page).getByRole('button', { name: 'Save category' }).click();
    await expect(page.locator('.budget-item').filter({ hasText: 'Bazar' })).toContainText(
      'of ৳3,226'
    );

    await page.getByRole('button', { name: 'Manage categories' }).click();
    await dialog(page).getByRole('button', { name: 'Edit Bazar' }).click();
    await dialog(page).getByRole('button', { name: 'Delete category' }).click();
    await confirmDeletion(page);
    await navigate(page, 'Transactions');
    await expect(page.locator('tbody tr').filter({ hasText: 'Shwapno groceries' })).toContainText(
      'Uncategorized'
    );
  });

  test('deleting an account removes its transactions and both sides of its transfers', async ({
    page,
  }) => {
    await navigate(page, 'Accounts');
    await page.getByRole('button', { name: 'Edit Visa Card' }).click();
    await dialog(page).getByRole('button', { name: 'Delete account' }).click();
    await confirmDeletion(page);
    await expect(page.locator('.account-row')).toHaveCount(2);
    // The card payment leg is removed from City Bank too: 1,17,000 + 8,000.
    await expect(accountBalance(page, 'City Bank')).toHaveText('৳1,25,000.00');
  });

  test('the sidebar offers savings and the category pages, without goals or reports', async ({
    page,
  }) => {
    const nav = page.locator('.sidebar .nav-item');
    for (const name of ['Savings / DPS', 'Donation', 'Given Loan', 'Received Loan']) {
      await expect(nav.filter({ hasText: name })).toHaveCount(1);
    }
    await expect(nav.filter({ hasText: 'Savings goals' })).toHaveCount(0);
    await expect(nav.filter({ hasText: 'Reports' })).toHaveCount(0);
  });

  test('a savings deposit lowers the balance without counting as spending', async ({ page }) => {
    await expect(kpi(page, 'Total balance')).toHaveText('৳1,15,449.50');
    await expect(kpi(page, 'Total expenses')).toHaveText('৳26,550.50');
    await expect(kpi(page, 'Total income')).toHaveText('৳60,000.00');
    await expect(kpi(page, 'Savings rate')).toHaveText('55.7%');

    await navigate(page, 'Savings / DPS');
    await page.getByRole('button', { name: 'Add a deposit' }).click();
    await page.getByLabel('Scheme or purpose').fill('DPS 2026');
    await page.getByLabel('Amount (৳)').fill('10000');
    await dialog(page).getByRole('button', { name: 'Record deposit' }).click();
    await expect(dialog(page)).toHaveCount(0);

    // The deposit shows on the savings page...
    await expect(page.locator('.section-intro h2')).toHaveText('৳10,000.00');
    await expect(page.locator('tbody')).toContainText('DPS 2026');

    // ...lowers the total balance, but income, expenses and the savings rate are untouched.
    await navigate(page, 'Overview');
    await expect(kpi(page, 'Total balance')).toHaveText('৳1,05,449.50');
    await expect(kpi(page, 'Total expenses')).toHaveText('৳26,550.50');
    await expect(kpi(page, 'Total income')).toHaveText('৳60,000.00');
    await expect(kpi(page, 'Savings rate')).toHaveText('55.7%');
  });

  test('adding income never changes the expense total', async ({ page }) => {
    await expect(kpi(page, 'Total expenses')).toHaveText('৳26,550.50');
    await expect(kpi(page, 'Total income')).toHaveText('৳60,000.00');

    await navigate(page, 'Transactions');
    await page.locator('.panel-heading').getByRole('button', { name: 'Add transaction' }).click();
    await dialog(page).getByRole('button', { name: 'Income', exact: true }).click();
    await page.getByLabel('Description').fill('Freelance work');
    await page.getByLabel('Amount (৳)').fill('10000');
    await dialog(page).getByRole('button', { name: 'Add transaction' }).click();
    await expect(dialog(page)).toHaveCount(0);

    // Income rises, spending does not move.
    await navigate(page, 'Overview');
    await expect(kpi(page, 'Total income')).toHaveText('৳70,000.00');
    await expect(kpi(page, 'Total expenses')).toHaveText('৳26,550.50');

    // And a transfer between accounts must not count as spending either.
    await navigate(page, 'Transactions');
    await page.locator('.panel-heading').getByRole('button', { name: 'Add transaction' }).click();
    await dialog(page).getByRole('button', { name: 'Transfer', exact: true }).click();
    await page.getByLabel('Description').fill('Cash withdrawal');
    await page.getByLabel('Amount (৳)').fill('2000');
    await dialog(page).getByRole('button', { name: 'Add transaction' }).click();
    await expect(dialog(page)).toHaveCount(0);

    await navigate(page, 'Overview');
    await expect(kpi(page, 'Total expenses')).toHaveText('৳26,550.50');
    await expect(kpi(page, 'Total income')).toHaveText('৳70,000.00');
  });

  test('a received loan counts as income, not spending', async ({ page }) => {
    await navigate(page, 'Received Loan');
    await page.getByRole('button', { name: 'Add received loan' }).click();

    // The form must open as Income with the category already selected.
    await expect(
      dialog(page).locator('.form-segment button[aria-pressed="true"]').first()
    ).toHaveText('Income');
    await expect(
      dialog(page).getByLabel('Category', { exact: true }).locator('option:checked')
    ).toHaveText('Received Loan');

    await page.getByLabel('Description').fill('Borrowed from Rahim');
    await page.getByLabel('Amount (৳)').fill('5000');
    await dialog(page).getByRole('button', { name: 'Add transaction' }).click();
    await expect(dialog(page)).toHaveCount(0);

    await navigate(page, 'Overview');
    await expect(kpi(page, 'Total income')).toHaveText('৳65,000.00');
    await expect(kpi(page, 'Total expenses')).toHaveText('৳26,550.50');
  });

  test('a given loan counts as spending, not income', async ({ page }) => {
    await navigate(page, 'Given Loan');
    await page.getByRole('button', { name: 'Add given loan' }).click();
    await expect(
      dialog(page).locator('.form-segment button[aria-pressed="true"]').first()
    ).toHaveText('Expense');
    await expect(
      dialog(page).getByLabel('Category', { exact: true }).locator('option:checked')
    ).toHaveText('Given Loan');

    await page.getByLabel('Description').fill('Lent to Karim');
    await page.getByLabel('Amount (৳)').fill('3000');
    await dialog(page).getByRole('button', { name: 'Add transaction' }).click();
    await expect(dialog(page)).toHaveCount(0);

    await navigate(page, 'Overview');
    await expect(kpi(page, 'Total expenses')).toHaveText('৳29,550.50');
    await expect(kpi(page, 'Total income')).toHaveText('৳60,000.00');
  });

  test('a donation opens as an expense, not income', async ({ page }) => {
    await navigate(page, 'Donation');
    await page.getByRole('button', { name: 'Add donation' }).click();
    await expect(
      dialog(page).locator('.form-segment button[aria-pressed="true"]').first()
    ).toHaveText('Expense');

    await page.getByLabel('Description').fill('Flood relief');
    await page.getByLabel('Amount (৳)').fill('1500');
    await dialog(page).getByRole('button', { name: 'Add transaction' }).click();
    await expect(dialog(page)).toHaveCount(0);

    await navigate(page, 'Overview');
    await expect(kpi(page, 'Total expenses')).toHaveText('৳28,050.50');
    await expect(kpi(page, 'Total income')).toHaveText('৳60,000.00');
  });

  test('the donation and loan pages show only their own category', async ({ page }) => {
    await navigate(page, 'Donation');
    await expect(page.locator('h1')).toHaveText('Giving, made simple.');
    await expect(page.locator('.table-empty')).toBeVisible();

    await page.getByRole('button', { name: 'Add donation' }).click();
    await page.getByLabel('Description').fill('Flood relief');
    await page.getByLabel('Amount (৳)').fill('1500');
    await dialog(page).getByRole('button', { name: 'Add transaction' }).click();
    await expect(page.locator('.section-intro h2')).toHaveText('৳1,500.00');
    await expect(page.locator('tbody')).toContainText('Flood relief');
    await expect(page.locator('tbody tr')).toHaveCount(1);

    // A donation must not appear on the given-loan page.
    await navigate(page, 'Given Loan');
    await expect(page.locator('.table-empty')).toBeVisible();
  });

  test('the print report mirrors the current filters and is hidden on screen', async ({ page }) => {
    // It is not in the document at all until a print starts, so it never competes with the app.
    await expect(page.locator('.print-report')).toHaveCount(0);

    // Stub print, then capture the report exactly as it exists at print time.
    await page.evaluate(() => {
      const w = window as unknown as { __report?: string; __printed: number; __svgs: number };
      w.__printed = 0;
      w.__report = '';
      w.__svgs = 0;
      window.print = () => {
        w.__printed += 1;
        const el = document.querySelector('.print-report');
        w.__report = el ? (el as HTMLElement).innerText.replace(/\s+/g, ' ') : '';
        w.__svgs = el ? el.querySelectorAll('.print-chart svg').length : 0;
      };
    });

    await page.getByRole('button', { name: 'Print or save as PDF' }).click();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __printed: number }).__printed))
      .toBe(1);

    const report = await page.evaluate(() => (window as unknown as { __report: string }).__report);
    expect(report).toContain('Financial summary');
    expect(report).toContain('৳1,15,449.50');
    expect(report).toContain('৳26,550.50');
    expect(report).toContain('৳60,000.00');
    expect(report).toContain('Shwapno groceries');
    expect(report).toContain('All accounts');

    // Charts are drawn, not merely present: all three produce an <svg>.
    expect(
      await page.evaluate(() => (window as unknown as { __svgs: number }).__svgs)
    ).toBeGreaterThanOrEqual(3);
    expect(report).toContain('Balance over time');
    expect(report).toContain('Cash flow');
    expect(report).toContain('Where the money went');

    // Nothing is left behind once printing finishes.
    await expect(page.locator('.print-report')).toHaveCount(0);
    await expect(page.locator('.print-chart')).toHaveCount(0);
  });

  test('the PDF button asks the browser to print', async ({ page }) => {
    const button = page.getByRole('button', { name: 'Print or save as PDF' });
    await expect(button).toBeVisible();

    await page.evaluate(() => {
      (window as unknown as { __printed: number }).__printed = 0;
      window.print = () => {
        (window as unknown as { __printed: number }).__printed += 1;
      };
    });
    await button.click();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __printed: number }).__printed))
      .toBe(1);
  });

  test('the print report shows empty-state copy when there is nothing to chart', async ({
    page,
  }) => {
    // Clear the seeded data so no chart has anything to draw.
    await page.evaluate(() => {
      localStorage.setItem('folio-transactions-v3', '[]');
    });
    await page.reload();
    await expect(page.locator('.kpi-card').first()).toBeVisible();

    await page.evaluate(() => {
      const w = window as unknown as { __report?: string; __printed: number };
      w.__report = '';
      w.__printed = 0;
      window.print = () => {
        w.__printed += 1;
        const el = document.querySelector('.print-report');
        w.__report = el ? (el as HTMLElement).innerText.replace(/\s+/g, ' ') : '';
      };
    });
    await page.getByRole('button', { name: 'Print or save as PDF' }).click();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __printed: number }).__printed))
      .toBe(1);

    const report = await page.evaluate(() => (window as unknown as { __report: string }).__report);
    // Charts fall back to copy instead of drawing an empty axis.
    expect(report).toContain('No income or spending in this period.');
    expect(report).toContain('No spending in this period.');
    expect(report).toContain('No transactions in this period.');
  });

  test('system mode follows the operating system', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.getByRole('button', { name: 'Open settings' }).click();
    await dialog(page).getByRole('button', { name: 'System' }).click();
    await page.getByRole('button', { name: 'Save settings' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // An explicit Light choice must beat the dark operating system.
    await page.getByRole('button', { name: 'Open settings' }).click();
    await dialog(page).getByRole('button', { name: 'Light', exact: true }).click();
    await page.getByRole('button', { name: 'Save settings' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    // Returning to System picks the operating system's dark setting up again.
    await page.getByRole('button', { name: 'Open settings' }).click();
    await dialog(page).getByRole('button', { name: 'System' }).click();
    await page.getByRole('button', { name: 'Save settings' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('the header button cycles light, dark and system', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    const toggle = page.getByRole('button', { name: /^Appearance:/ });
    const html = page.locator('html');

    // Starts on Light.
    await expect(html).toHaveAttribute('data-theme', 'light');
    await toggle.click();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await toggle.click(); // system, resolving to light on this machine
    await expect(html).toHaveAttribute('data-theme', 'light');
    await toggle.click(); // back to light again
    await expect(html).toHaveAttribute('data-theme', 'light');
  });

  test('browser Back returns from a category drill-down', async ({ page }) => {
    await page.locator('.category-legend button').filter({ hasText: 'Groceries' }).click();
    await expect(page.locator('h1')).toHaveText('Every move, made clear.');
    await expect(page).toHaveURL(/category=cat-groceries/);

    await page.goBack();
    await expect(page.locator('h1')).toHaveText('Your money, at a glance.');
  });

  test('the in-app back button appears only after navigating', async ({ page }) => {
    const back = page.getByRole('button', { name: 'Go back' });
    // The landing screen has nothing to go back to.
    await expect(back).toHaveCount(0);

    await navigate(page, 'Transactions');
    await expect(back).toBeVisible();
    await back.click();
    await expect(page.locator('h1')).toHaveText('Your money, at a glance.');
    await expect(back).toHaveCount(0);
  });

  test('a reload restores the screen from the URL', async ({ page }) => {
    await navigate(page, 'Budgets');
    await page.reload();
    await expect(page.locator('h1')).toHaveText('A little plan. More possibility.');
  });

  test('opening Transactions from the sidebar clears a stale category filter', async ({ page }) => {
    await page.locator('.category-legend button').filter({ hasText: 'Groceries' }).click();
    await expect(page.locator('.count-label').first()).toHaveText('1');

    await navigate(page, 'Overview');
    await navigate(page, 'Transactions');
    await expect(page.locator('.count-label').first()).toHaveText('9');
    await expect(page).not.toHaveURL(/category=/);
  });

  test('the spending trend draws a line per category and the legend hides one', async ({
    page,
  }) => {
    const panel = page.locator('.spending-trend-panel');
    await expect(panel).toBeVisible();
    await expect(panel).toContainText('Spending by category');
    await expect(panel).toContainText('Groceries');
    await expect(panel).toContainText('Dining out');

    // At least the two categories above produce a drawn line.
    const lines = await panel.locator('.recharts-line').count();
    expect(lines).toBeGreaterThanOrEqual(2);

    // Toggling a legend entry hides its line, and toggling again brings it back.
    const toggle = panel.locator('.spending-trend-legend button').filter({ hasText: 'Groceries' });
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(await panel.locator('.recharts-line').count()).toBe(lines - 1);
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(await panel.locator('.recharts-line').count()).toBe(lines);
  });

  test('a short date range still draws the trend lines', async ({ page }) => {
    // The app opens on "This month"; on an early day that is a very short range, which used to
    // collapse into a single weekly bucket and render as an empty plot.
    const panel = page.locator('.spending-trend-panel');
    await expect(panel).toContainText('Spending by category');
    expect(await panel.locator('.recharts-line-curve').count()).toBeGreaterThan(0);

    // A one-day range that DOES contain spending explains itself rather than showing a blank chart.
    await page.locator('.date-filter').click();
    await page.getByLabel('From', { exact: true }).fill('2026-05-06');
    await page.getByLabel('To', { exact: true }).fill('2026-05-06');
    await page.getByRole('button', { name: 'Apply date range' }).click();
    await expect(panel).toContainText('single day');
    expect(await panel.locator('.recharts-line').count()).toBeGreaterThan(0);
  });

  test('the spending trend shows an empty state when nothing was spent', async ({ page }) => {
    // Move to a period with no transactions at all.
    await page.locator('.date-filter').click();
    await page.getByLabel('From', { exact: true }).fill('2020-01-01');
    await page.getByLabel('To', { exact: true }).fill('2020-01-31');
    await page.getByRole('button', { name: 'Apply date range' }).click();

    const panel = page.locator('.spending-trend-panel');
    await expect(panel).toContainText('No spending recorded in this period');
  });

  test('currency, theme and name are saved', async ({ page }) => {
    await page.getByRole('button', { name: 'Open settings' }).click();
    await page.getByLabel('Your name').fill('Karim Uddin');
    await dialog(page).getByRole('button', { name: /USD/ }).click();
    await dialog(page).getByRole('button', { name: 'Dark', exact: true }).click();
    await page.getByRole('button', { name: 'Save settings' }).click();
    await expect(kpis(page).first()).toHaveText('$115,449.50');
    await page.reload();
    await expect(kpis(page).first()).toHaveText('$115,449.50');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('.page-heading')).toContainText('Welcome back, Karim.');
  });

  test('a CSV export can be imported again without creating duplicates', async ({ page }) => {
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export transactions', exact: true }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('folio-2026-05-01-to-2026-05-20.csv');
    const csvPath = (await download.path())!;
    const csv = await readFile(csvPath, 'utf8');
    expect(csv.split('\r\n')).toHaveLength(10);
    expect(csv).toContain('Amount (BDT)');
    expect(csv).toContain('"Pharmacy","Expense","","bKash","-650.00"');

    await navigate(page, 'Transactions');
    await page.locator('tbody tr').filter({ hasText: 'Pharmacy' }).click();
    await dialog(page).getByRole('button', { name: 'Delete' }).click();
    await confirmDeletion(page);
    await page.getByLabel('Choose a CSV file to import').setInputFiles(csvPath);
    await expect(page.locator('.toast')).toContainText(
      'Imported 1 transactions. 8 already recorded'
    );
    await expect(page.locator('.count-label')).toHaveText('9');
    await page.getByLabel('Choose a CSV file to import').setInputFiles(csvPath);
    await expect(page.locator('.toast')).toContainText('9 already recorded and skipped.');
    await expect(page.locator('.count-label')).toHaveText('9');
  });

  test('CSV rows that cannot be read are reported', async ({ page }, testInfo) => {
    const file = testInfo.outputPath('bad.csv');
    await writeFile(file, 'Date,Name,Account,Amount\n2026-05-02,Tea,Unknown bank,50\n');
    await page.getByLabel('Choose a CSV file to import').setInputFiles(file);
    await expect(page.locator('.toast')).toContainText('no account named "Unknown bank"');
  });

  test('a backup file restores the workspace', async ({ page }) => {
    await page.getByRole('button', { name: 'Open settings' }).click();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Back up' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('folio-backup-2026-05-20.json');
    const backupPath = (await download.path())!;
    const backup = JSON.parse(await readFile(backupPath, 'utf8'));
    expect(backup).toMatchObject({ app: 'folio', schema: 3 });
    expect(backup.data.transactions).toHaveLength(TRANSACTIONS.length);
    expect(backup.data.accounts).toHaveLength(3);

    await page.getByRole('button', { name: 'Delete all' }).click();
    await confirmDeletion(page);
    await expect(
      page.getByRole('heading', { name: "Let's set up your money picture." })
    ).toBeVisible();

    await page.getByRole('button', { name: 'Open settings' }).click();
    await page.getByLabel('Restore from backup file').setInputFiles({
      name: 'not-a-backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from('nope'),
    });
    await expect(page.locator('.toast')).toContainText('not a valid backup');
    await page.getByLabel('Restore from backup file').setInputFiles(backupPath);
    await confirmDeletion(page);
    await expect(dialog(page)).toHaveCount(0);
    await expect(kpis(page).first()).toHaveText('৳1,15,449.50');
    await expect(page.locator('.toast')).toContainText('Backup restored');
  });

  test('keyboard search finds any transaction and keeps focus in the dialog', async ({ page }) => {
    await page.keyboard.press('Control+k');
    const search = page.getByLabel('Search all transactions');
    await expect(search).toBeFocused();
    await page.keyboard.type('april rent');
    await expect(page.locator('.search-result')).toHaveCount(1);
    await page.locator('.search-result').click();
    await expect(page.getByRole('dialog', { name: 'Transaction details' })).toBeVisible();
    await expect(page.locator('.detail-amount')).toContainText('-৳20,000.00');
    await expect(page.getByLabel('Note')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
  });

  test('responsive layouts avoid horizontal overflow and mobile navigation works', async ({
    page,
  }) => {
    for (const width of [320, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), {
          message: `horizontal overflow at ${width}px`,
        })
        .toBeLessThanOrEqual(0);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Open navigation' }).click();
    await navigate(page, 'Transactions');
    await expect(page.locator('.sidebar')).not.toHaveClass(/sidebar-open/);
    await page.locator('.date-filter').click();
    const popup = await page.locator('.date-popover').boundingBox();
    expect(popup!.x).toBeGreaterThanOrEqual(0);
    expect(popup!.x + popup!.width).toBeLessThanOrEqual(390);
  });
});

test('damaged saved data is recovered instead of crashing the app', async ({ page }) => {
  await seed(page, {
    'folio-goals-v3': '{}',
    'folio-categories': 'not json',
  });
  await page.evaluate(() => localStorage.setItem('folio-transactions-v3', '{broken'));
  await page.reload();
  await expect(kpis(page).first()).toHaveText('৳42,000.00');
  await expect(page.locator('.toast')).toContainText('A copy of the original was kept');
  expect(
    await page.evaluate(() => localStorage.getItem('folio-recovery:folio-transactions-v3'))
  ).toBe('{broken');
  await navigate(page, 'Budgets');
  await expect(page.locator('.budget-item').first()).toBeVisible();
});

test.describe('account sections and ordering', () => {
  // Two bank accounts and two cards, so each section has something to arrange. Deliberately
  // stored interleaved: the sections are built on read, not from the stored order.
  const SECTION_ACCOUNTS = [
    { id: 'city', name: 'City Bank', type: 'bank', openingBalance: 1_000_000, color: '#376fa1' },
    { id: 'visa', name: 'Visa Card', type: 'card', openingBalance: -400_000, color: '#527f69' },
    { id: 'bkash', name: 'bKash', type: 'mobile', openingBalance: 250_000, color: '#8370a0' },
    { id: 'dutch', name: 'Dutch-Bangla', type: 'bank', openingBalance: 500_000, color: '#c0793f' },
    { id: 'master', name: 'Mastercard', type: 'card', openingBalance: -100_000, color: '#4f9c9a' },
  ];

  async function seedAccounts(page: Page) {
    await page.addInitScript(accounts => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('folio-accounts', JSON.stringify(accounts));
      localStorage.setItem('folio-transactions-v3', JSON.stringify([]));
    }, SECTION_ACCOUNTS);
    await page.goto('/');
    await navigate(page, 'Accounts');
    await expect(page.locator('.account-row').first()).toBeVisible();
  }

  /** The account names on the page, in the order they are rendered. */
  const rowNames = (page: Page) =>
    page.locator('.account-row .account-row-title h3').allTextContents();
  const groupNames = (page: Page) => page.locator('.account-group-heading').allTextContents();
  const handle = (page: Page, name: string) =>
    page.getByRole('button', { name: new RegExp(`^Reorder ${name}\\.`) });

  test.beforeEach(async ({ page }) => {
    await seedAccounts(page);
  });

  test('groups accounts into sections in type order with the right counts', async ({ page }) => {
    expect(await groupNames(page)).toEqual(['Bank accounts2', 'Mobile banking1', 'Credit cards2']);
    // Banks keep their saved order (City Bank before Dutch-Bangla), and cash is left out
    // because there is no cash account.
    expect(await rowNames(page)).toEqual([
      'City Bank',
      'Dutch-Bangla',
      'bKash',
      'Visa Card',
      'Mastercard',
    ]);
    await expect(page.locator('.account-group-heading').first()).toBeVisible();
    await expect(page.locator('.table-empty')).toHaveCount(0);
  });

  test('the sidebar and the account filter follow the same order', async ({ page }) => {
    const order = ['City Bank', 'Dutch-Bangla', 'bKash', 'Visa Card', 'Mastercard'];
    const sidebarNames = await page
      .locator('.sidebar-accounts .sidebar-account')
      .filter({ hasNot: page.locator('.add-account-link') })
      .allTextContents();
    // Each entry reads "<name><type>"; compare which name comes first in each.
    const sidebarOrder = order
      .map(name => ({ name, at: sidebarNames.findIndex(text => text.includes(name)) }))
      .sort((a, b) => a.at - b.at)
      .map(entry => entry.name);
    expect(sidebarOrder).toEqual(order);

    await page.locator('.account-filter').click();
    const options = await page.locator('.account-popover button strong').allTextContents();
    expect(options).toEqual(['All accounts', ...order]);
  });

  test('a grip moves an account with the arrow keys, keeps focus and is remembered', async ({
    page,
  }) => {
    const first = handle(page, 'City Bank');
    await first.focus();
    await expect(first).toBeFocused();
    await page.keyboard.press('ArrowDown');

    // The two banks swap, and nothing else moves.
    await expect
      .poll(() => rowNames(page))
      .toEqual(['Dutch-Bangla', 'City Bank', 'bKash', 'Visa Card', 'Mastercard']);
    await expect(handle(page, 'City Bank')).toBeFocused();
    await expect(page.locator('[aria-live="polite"]').first()).toContainText(
      'City Bank moved to position 2 of 2 in Bank accounts.'
    );

    await page.reload();
    await navigate(page, 'Accounts');
    await expect
      .poll(() => rowNames(page))
      .toEqual(['Dutch-Bangla', 'City Bank', 'bKash', 'Visa Card', 'Mastercard']);
  });

  test('Home and End move an account to either end of its section', async ({ page }) => {
    await handle(page, 'Visa Card').focus();
    await page.keyboard.press('End');
    await expect
      .poll(() => rowNames(page))
      .toEqual(['City Bank', 'Dutch-Bangla', 'bKash', 'Mastercard', 'Visa Card']);
    await page.keyboard.press('Home');
    await expect
      .poll(() => rowNames(page))
      .toEqual(['City Bank', 'Dutch-Bangla', 'bKash', 'Visa Card', 'Mastercard']);
  });

  test('dragging a grip reorders the section and saves the new order', async ({ page }) => {
    const grip = handle(page, 'City Bank');
    const gripBox = (await grip.boundingBox())!;
    const targetBox = (await handle(page, 'Dutch-Bangla').boundingBox())!;

    await page.mouse.move(gripBox.x + gripBox.width / 2, gripBox.y + gripBox.height / 2);
    await page.mouse.down();
    // Past the middle of the second row, in several steps so the library sees a real drag.
    await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height / 2, {
      steps: 12,
    });
    await page.mouse.up();

    await expect
      .poll(() => rowNames(page))
      .toEqual(['Dutch-Bangla', 'City Bank', 'bKash', 'Visa Card', 'Mastercard']);
    // Only the two bank places in the array swap: the other sections never move.
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('folio-accounts')!));
    expect(stored.map((a: { id: string }) => a.id)).toEqual([
      'dutch',
      'visa',
      'bkash',
      'city',
      'master',
    ]);
  });

  test('reordering is unavailable while the list is filtered to one account', async ({ page }) => {
    await selectAccount(page, 'City Bank');
    await expect(page.locator('.account-row')).toHaveCount(1);
    await expect(handle(page, 'City Bank')).toBeDisabled();
    await expect(page.locator('.account-reorder-hint')).toContainText(
      'Show all accounts to arrange them'
    );
    // The section heading stays, so the filtered account still says where it belongs.
    expect(await groupNames(page)).toEqual(['Bank accounts1']);
  });

  test('an account that changes type moves to the end of its new section', async ({ page }) => {
    await page.getByRole('button', { name: 'Edit City Bank' }).click();
    await dialog(page).getByLabel('Type', { exact: true }).selectOption('cash');
    await dialog(page).getByRole('button', { name: 'Save account' }).click();
    await expect(dialog(page)).toHaveCount(0);

    // Cash sits after mobile banking in section order, so the new section appears between them.
    await expect
      .poll(() => groupNames(page))
      .toEqual(['Bank accounts1', 'Mobile banking1', 'Cash1', 'Credit cards2']);
    expect(await rowNames(page)).toEqual([
      'Dutch-Bangla',
      'bKash',
      'City Bank',
      'Visa Card',
      'Mastercard',
    ]);
  });

  test('a new account joins the end of its section', async ({ page }) => {
    await page.locator('main').getByRole('button', { name: 'Add account' }).click();
    await page.getByLabel('Account name').fill('bKash Savings');
    await dialog(page).getByLabel('Type', { exact: true }).selectOption('mobile');
    await dialog(page).getByRole('button', { name: 'Add account' }).click();
    await expect(dialog(page)).toHaveCount(0);

    await expect
      .poll(() => rowNames(page))
      .toEqual(['City Bank', 'Dutch-Bangla', 'bKash', 'bKash Savings', 'Visa Card', 'Mastercard']);
  });

  test('a backup round-trip keeps the arranged order', async ({ page }, testInfo) => {
    await handle(page, 'Dutch-Bangla').focus();
    await page.keyboard.press('ArrowUp');
    await expect
      .poll(() => rowNames(page))
      .toEqual(['Dutch-Bangla', 'City Bank', 'bKash', 'Visa Card', 'Mastercard']);

    const path = testInfo.outputPath('order-backup.json');
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Open settings' }).click();
    await dialog(page).getByRole('button', { name: 'Back up' }).click();
    await (await download).saveAs(path);
    const backup = JSON.parse(await readFile(path, 'utf8'));
    expect(backup.data.accounts.slice(0, 2).map((a: { id: string }) => a.id)).toEqual([
      'dutch',
      'city',
    ]);

    // Restore it into a workspace that was ordered differently.
    await page.getByRole('button', { name: 'Delete all' }).click();
    await confirmDeletion(page);
    await expect(page.locator('.toast')).toContainText('All data deleted');

    await page.getByRole('button', { name: 'Open settings' }).click();
    await dialog(page).getByLabel('Restore from backup file').setInputFiles(path);
    await confirmDeletion(page);
    await expect(dialog(page)).toHaveCount(0);
    await expect(page.locator('.toast')).toContainText('Backup restored');
    await navigate(page, 'Accounts');
    await expect
      .poll(() => rowNames(page))
      .toEqual(['Dutch-Bangla', 'City Bank', 'bKash', 'Visa Card', 'Mastercard']);
  });
});
