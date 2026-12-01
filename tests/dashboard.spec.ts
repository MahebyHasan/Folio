import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.use({
  viewport: { width: 1440, height: 1000 },
});

let runtimeErrors: string[] = [];
test.beforeEach(async ({ page }) => {
  runtimeErrors = [];
  page.on('pageerror', error => runtimeErrors.push(error.message));
  await page.goto('/');
  await expect(page.locator('.kpi-value').first()).toHaveText('$48,562.00');
});
test.afterEach(() => {
  expect(runtimeErrors).toEqual([]);
});

async function navigate(page: Page, name: string) {
  await page.locator('.sidebar .nav-item').filter({ hasText: name }).first().click();
}
async function preset(page: Page, name: string) {
  await page.locator('.date-filter').click();
  await page.locator('.date-presets').getByRole('button', { name, exact: true }).click();
}
async function selectAccount(page: Page, name: string) {
  await page.locator('.header-actions .filter-button').nth(1).click();
  await page
    .locator('.account-popover')
    .getByRole('button', { name: new RegExp(name) })
    .click();
}

test('renders accurate KPIs and all three chart types with live tooltips', async ({ page }) => {
  await expect(page.locator('.kpi-value')).toHaveText([
    '$48,562.00',
    '$8,450.00',
    '$3,284.50',
    '61.1%',
  ]);
  await expect(page.locator('.subtle-positive')).toContainText('+$5,166 this period');
  await expect(page.locator('.donut-center strong')).toHaveText('$3,284.50');
  await expect(page.locator('.cashflow-footer strong')).toHaveText('+$5,165.50');
  await page.waitForTimeout(1100);
  const line = await page.locator('.balance-chart').boundingBox();
  await page.mouse.move(line!.x + line!.width * 0.6, line!.y + line!.height * 0.5);
  await expect(page.locator('.balance-panel .chart-tooltip')).toBeVisible();
  const donut = await page.locator('.donut-chart').boundingBox();
  await page.mouse.move(donut!.x + donut!.width / 2 + 73, donut!.y + donut!.height / 2);
  await expect(page.locator('.spending-panel .chart-tooltip')).toBeVisible();
  await page.locator('.cashflow-chart .recharts-bar-rectangle path').first().hover();
  await expect(page.locator('.cashflow-panel .chart-tooltip')).toBeVisible();
});

test('date presets update KPIs, donut, cash flow, and table together', async ({ page }) => {
  await preset(page, 'Last month');
  await expect(page.locator('.kpi-value').nth(0)).toHaveText('$43,396.50');
  await expect(page.locator('.kpi-value').nth(1)).toHaveText('$7,520.50');
  const expenses = await page.locator('.kpi-value').nth(2).textContent();
  await expect(page.locator('.donut-center strong')).toHaveText(expenses!);
  await expect(page.locator('tbody .date-cell').first()).toContainText('Apr');
  await expect(page.locator('.cashflow-chart')).toContainText('Apr');
  await preset(page, 'Last 3 months');
  await expect(page.locator('.count-label').first()).toHaveText('144');
  await expect(page.getByRole('button', { name: 'Change cash flow grouping' })).toContainText(
    'Monthly'
  );
  await preset(page, 'Year to date');
  await expect(page.locator('.trend').first()).toHaveText('N/A');
  await expect(page.locator('.count-label').first()).toHaveText('240');
});

test('account segment filters every view and handles zero expenses', async ({ page }) => {
  await selectAccount(page, 'High-yield savings');
  await expect(page.locator('.kpi-value')).toHaveText(['$38,492.10', '$50.00', '$0.00', '100.0%']);
  await expect(page.locator('.donut-center strong')).toHaveText('$0.00');
  await expect(page.locator('tbody tr')).toHaveCount(2);
  await expect(page.locator('.table-footer')).toContainText('1-2 of 2 transactions');
  await expect(page.locator('.cashflow-footer strong')).toHaveText('+$50.00');
  await selectAccount(page, 'Everyday credit');
  await expect(page.locator('.kpi-value').first()).toHaveText('-$2,365.50');
  await expect(page.locator('.kpi-value').nth(1)).toHaveText('$0.00');
  await selectAccount(page, 'All accounts');
  await expect(page.locator('.kpi-value').first()).toHaveText('$48,562.00');
});

test('custom ranges validate dates and render a single-day view', async ({ page }) => {
  await page.locator('.date-filter').click();
  await page.getByLabel('From', { exact: true }).fill('2026-05-03');
  await page.getByLabel('To', { exact: true }).fill('2026-05-02');
  await expect(page.getByRole('button', { name: 'Apply date range' })).toBeDisabled();
  await page.getByLabel('From', { exact: true }).fill('2026-05-02');
  await page.getByRole('button', { name: 'Apply date range' }).click();
  await expect(page.locator('.date-filter')).toContainText('May 2 - 2, 2026');
  await expect(page.locator('tbody tr')).toHaveCount(2);
  await expect(page.locator('.kpi-value').nth(1)).toHaveText('$0.00');
  await expect(page.locator('.balance-chart .recharts-area-dot').last()).toBeVisible();
});

test('sorting, type filters, category filters, and search compose correctly', async ({ page }) => {
  await navigate(page, 'Transactions');
  await page.getByRole('columnheader', { name: 'Amount' }).getByRole('button').click();
  await expect(page.locator('tbody tr').first().locator('.amount-cell')).toHaveText('+$3,400.00');
  await page.getByRole('columnheader', { name: 'Amount' }).getByRole('button').click();
  await expect(page.locator('tbody tr').first().locator('.amount-cell')).toHaveText('-$3,000.00');
  await page.getByLabel('Filter by transaction type').selectOption('income');
  await expect(page.locator('tbody tr')).toHaveCount(6);
  await page.getByLabel('Filter by category').selectOption('Salary');
  await expect(page.locator('tbody tr')).toHaveCount(2);
  await page.getByLabel('Search transactions in table').fill('not a merchant');
  await expect(page.getByText('No transactions found')).toBeVisible();
  await page.getByRole('button', { name: 'Clear table filters' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(10);
});

test('clicking a spending category opens the matching transactions', async ({ page }) => {
  await page.locator('.category-legend button').filter({ hasText: 'Housing' }).click();
  await expect(page.locator('h1')).toHaveText('Every move, made clear.');
  await expect(page.getByLabel('Filter by category')).toHaveValue('Housing');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.locator('tbody')).toContainText('Rent payment');
});

test('pagination resets when the filtered dataset changes', async ({ page }) => {
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.locator('.table-footer')).toContainText('6-10 of 48 transactions');
  await selectAccount(page, 'High-yield savings');
  await expect(page.locator('.table-footer')).toContainText('1-2 of 2 transactions');
  await expect(page.getByRole('button', { name: 'Next page' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Previous page' })).toBeDisabled();
});

test('transaction notes persist after a reload', async ({ page }) => {
  await page.locator('tbody tr').first().click();
  await page
    .getByLabel('A note for future you')
    .fill('Monthly interest, added to my emergency fund.');
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByRole('button', { name: 'Note saved' })).toBeVisible();
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await page.reload();
  await page.locator('tbody tr').first().click();
  await expect(page.getByLabel('A note for future you')).toHaveValue(
    'Monthly interest, added to my emergency fund.'
  );
});

test('adding a transaction updates the complete financial picture', async ({ page }) => {
  await navigate(page, 'Transactions');
  await page.getByRole('button', { name: 'Add transaction' }).click();
  await page.getByLabel('Transaction name', { exact: true }).fill('Saturday test coffee');
  await page.getByLabel('Amount (USD)', { exact: true }).fill('12.50');
  await page.getByLabel('Category', { exact: true }).selectOption('Food & dining');
  await page.getByRole('dialog').getByRole('button', { name: 'Add transaction' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByLabel('Search transactions in table').fill('Saturday test coffee');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await navigate(page, 'Overview');
  await expect(page.locator('.kpi-value').first()).toHaveText('$48,549.50');
  await expect(page.locator('.kpi-value').nth(2)).toHaveText('$3,297.00');
  await expect(page.locator('.donut-center strong')).toHaveText('$3,297.00');
});

test('budget limits can be edited without changing recorded spending', async ({ page }) => {
  await navigate(page, 'Budgets');
  await page.getByRole('button', { name: 'Edit Housing budget' }).click();
  await page.getByLabel('Monthly budget (USD)').fill('1750');
  await page.getByRole('button', { name: 'Save budget' }).click();
  await expect(page.locator('.budget-item').first()).toContainText('of $1,750');
  await expect(page.locator('.budget-item').first()).toContainText('$300 left to spend');
  await navigate(page, 'Overview');
  await expect(page.locator('.kpi-value').nth(2)).toHaveText('$3,284.50');
});

test('savings goals support creation and contributions', async ({ page }) => {
  await navigate(page, 'Savings goals');
  await page.getByRole('button', { name: 'New goal' }).click();
  await page.getByLabel('Give your goal a name').fill('A weekend away');
  await page.getByLabel('Target amount (USD)').fill('1000');
  await page.getByRole('button', { name: 'Plant a little possibility' }).click();
  const goal = page.locator('.goal-item').filter({ hasText: 'A weekend away' });
  await goal.getByRole('button', { name: 'Add a contribution' }).click();
  await page.getByLabel('Your contribution (USD)').fill('250');
  await page.getByRole('button', { name: 'Add to your goal' }).click();
  await expect(goal.locator('.goal-percent')).toHaveText('25% of the way there');
  await expect(goal.locator('.goal-amount strong')).toHaveText('$250');
});

test('keyboard search finds a transaction and opens its details', async ({ page }) => {
  await page.keyboard.press('Control+k');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByLabel('Search all transactions').fill('Spotify');
  await expect(page.locator('.search-result')).toHaveCount(1);
  await page.locator('.search-result').click();
  await expect(page.getByRole('dialog')).toContainText('Premium subscription');
  await expect(page.locator('.detail-amount')).toContainText('-$11.99');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('theme and profile preferences persist', async ({ page }) => {
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Open profile settings' }).click();
  await page.getByLabel('Your name').fill('Jamie Taylor');
  await page.getByRole('button', { name: 'Save preferences' }).click();
  await expect(page.locator('.page-heading')).toContainText('Welcome back, Jamie.');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('.page-heading')).toContainText('Welcome back, Jamie.');
});

test('CSV export contains only the active date and account segment', async ({ page }) => {
  await selectAccount(page, 'High-yield savings');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export transactions', exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('folio-2026-05-01-to-2026-05-31.csv');
  const csv = await readFile((await download.path())!, 'utf8');
  expect(csv.split('\r\n')).toHaveLength(3);
  expect(csv).toContain('Interest earned');
  expect(csv).toContain('Transfer from checking');
  expect(csv).not.toContain('Rent payment');
});

test('accounts, reports, and notifications have working actions', async ({ page }) => {
  await navigate(page, 'Accounts');
  await expect(page.locator('.account-row')).toHaveCount(3);
  await page
    .locator('.account-row')
    .filter({ hasText: 'High-yield savings' })
    .getByRole('button', { name: 'Transactions' })
    .click();
  await expect(page.locator('tbody tr')).toHaveCount(2);
  await page.getByRole('button', { name: 'Notifications', exact: true }).click();
  await page.getByRole('button', { name: 'Mark all notifications as read' }).click();
  await expect(page.locator('.notification-button > i')).toHaveCount(0);
  await page.locator('.notification-item').first().click();
  await expect(page.locator('h1')).toHaveText('Find the story in your numbers.');
  await expect(page.locator('.report-summary')).toContainText('You saved $50.00 this period.');
});

test('chart controls change grouping, growth view, and comparison visibility', async ({ page }) => {
  await page.getByRole('button', { name: 'Growth', exact: true }).click();
  await expect(page.locator('.chart-total')).toContainText('$5,165.50');
  await page.getByTitle('Toggle previous period comparison', { exact: true }).click();
  await expect(page.locator('.balance-chart .recharts-area')).toHaveCount(1);
  await page.getByRole('button', { name: 'Change cash flow grouping' }).click();
  await expect(page.getByRole('button', { name: 'Change cash flow grouping' })).toContainText(
    'Monthly'
  );
  await expect(page.locator('.cashflow-chart .recharts-bar-rectangle path')).toHaveCount(2);
});

test('responsive layouts avoid horizontal overflow and mobile navigation works', async ({
  page,
}) => {
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(150);
    const dimensions = await page.evaluate(() => ({
      content: document.documentElement.scrollWidth,
      viewport: innerWidth,
    }));
    expect(dimensions.content, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(
      dimensions.viewport
    );
    const clippedMetrics = await page
      .locator('.kpi-value')
      .evaluateAll(elements => elements.filter(el => el.scrollWidth > el.clientWidth + 2).length);
    expect(clippedMetrics, `clipped KPI values at ${width}px`).toBe(0);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.locator('.sidebar')).toBeVisible();
  await navigate(page, 'Transactions');
  await expect(page.locator('h1')).toHaveText('Every move, made clear.');
  await expect(page.locator('.sidebar')).not.toHaveClass(/sidebar-open/);
  await page.locator('.date-filter').click();
  const popup = await page.locator('.date-popover').boundingBox();
  expect(popup!.x).toBeGreaterThanOrEqual(0);
  expect(popup!.x + popup!.width).toBeLessThanOrEqual(390);
});

test('keyboard focus starts in search and stays inside the active dialog', async ({ page }) => {
  await page.keyboard.press('Control+k');
  const search = page.getByLabel('Search all transactions');
  await expect(search).toBeFocused();
  await page.keyboard.type('Spotify');
  await expect(page.locator('.search-result')).toHaveCount(1);
  await page.locator('.search-result').click();
  await expect(page.getByRole('dialog', { name: 'Transaction details' })).toBeVisible();
  await expect(page.getByLabel('A note for future you')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('empty transaction ranges remain useful and explain the empty state', async ({ page }) => {
  await selectAccount(page, 'High-yield savings');
  await page.locator('.date-filter').click();
  await page.getByLabel('From', { exact: true }).fill('2026-05-02');
  await page.getByLabel('To', { exact: true }).fill('2026-05-02');
  await page.getByRole('button', { name: 'Apply date range' }).click();
  await expect(page.locator('.kpi-value').nth(1)).toHaveText('$0.00');
  await expect(page.locator('.kpi-value').nth(2)).toHaveText('$0.00');
  await expect(page.getByText('No transactions found')).toBeVisible();
  await expect(page.locator('.donut-center strong')).toHaveText('$0.00');
  await expect(page.locator('.cashflow-footer strong')).toHaveText('+$0.00');
});

test('damaged saved data is recovered instead of crashing the app', async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem('folio-goals', '{}');
    localStorage.setItem('folio-budgets', JSON.stringify({ Housing: 'lots' }));
    localStorage.setItem('folio-transactions-v2', '{broken');
  });
  await page.reload();
  await expect(page.locator('.kpi-value').first()).toHaveText('$48,562.00');
  await expect(page.locator('.toast')).toContainText('A copy of the original was kept');
  expect(
    await page.evaluate(() => localStorage.getItem('folio-recovery:folio-transactions-v2'))
  ).toBe('{broken');
  await navigate(page, 'Savings goals');
  await expect(page.locator('.goal-item')).toHaveCount(3);
  await navigate(page, 'Budgets');
  await expect(page.locator('.budget-grid')).not.toContainText('NaN');
});

test('a backup file restores the workspace', async ({ page }) => {
  await page.getByRole('button', { name: 'Open profile settings' }).click();
  await page.getByLabel('Your name').fill('Jamie Taylor');
  await page.getByRole('button', { name: 'Save preferences' }).click();

  await page.getByRole('button', { name: 'Open profile settings' }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Back up' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^folio-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const backupPath = (await download.path())!;
  const backup = JSON.parse(await readFile(backupPath, 'utf8'));
  expect(backup).toMatchObject({ app: 'folio', schema: 1, data: { name: 'Jamie Taylor' } });
  expect(backup.data.transactions).toHaveLength(384);

  await page.getByLabel('Your name').fill('Someone Else');
  await page.getByRole('button', { name: 'Save preferences' }).click();
  await expect(page.locator('.page-heading')).toContainText('Welcome back, Someone.');

  await page.getByRole('button', { name: 'Open profile settings' }).click();
  await page.getByLabel('Restore from backup file').setInputFiles({
    name: 'not-a-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from('nope'),
  });
  await expect(page.locator('.toast')).toContainText('not a valid backup');

  page.once('dialog', dialog => dialog.accept());
  await page.getByLabel('Restore from backup file').setInputFiles(backupPath);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.page-heading')).toContainText('Welcome back, Jamie.');
  await expect(page.locator('.toast')).toContainText('Backup restored');
});

test('charts stay stable during theme changes and category hover', async ({ page }) => {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);
  const sectors = page.locator('.donut-chart .recharts-pie-sector path');
  const original = await sectors.evaluateAll(paths => paths.map(path => path.getAttribute('d')));
  expect(original).toHaveLength(6);
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  expect(await sectors.evaluateAll(paths => paths.map(path => path.getAttribute('d')))).toEqual(
    original
  );
  await page.locator('.category-legend button').first().hover();
  await page.waitForTimeout(100);
  expect(await sectors.evaluateAll(paths => paths.map(path => path.getAttribute('d')))).toEqual(
    original
  );
  await expect(page.locator('.donut-center strong')).toHaveText('$1,450.00');
});
