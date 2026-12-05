# Folio

A private personal finance tracker for Windows (and the browser), built with React, TypeScript, Vite, Recharts, Motion, and Tauri.

## What it does

- **Accounts:** add as many as you need: bank accounts, mobile banking (bKash, Nagad), cash, savings, and credit cards, each with a starting balance. Accounts are listed in sections by type, and you set the order inside each section by dragging a grip or with the arrow keys; that order is used everywhere accounts appear, including the sidebar and the account filter.
- **Transactions:** record income, expenses, and transfers between your own accounts. Edit or delete any entry and add notes.
- **Overview:** balance, income, spending, and savings rate for any date range or account, with charts and comparison to the previous period. A "Spending by category" line chart shows how each category moved through the period, with a legend you can click to hide a line.
- **Budgets:** monthly limits per category, scaled to the selected dates. Categories can be added, renamed, recoloured, or deleted — and a new category can be created right from the transaction form. Defaults include Productivity, Family Cost (Parents), Family Cost (Self), Myself, Donation and Given Loan as spending, plus Salary, Gifts received and Received Loan as income.
- **Savings / DPS:** record deposits into a savings or DPS scheme with a weekly, monthly, quarterly, yearly or one-off frequency. The money leaves the chosen account, but is never counted as income or spending.
- **Category pages:** dedicated views for Donation, Given Loan and Received Loan with their own totals, monthly trend and transaction list. Adding an entry there opens the form with that category's type already selected, so a category always counts towards the right total: donations and loans you give are spending, loans you receive are income.
- **Currency:** Bangladeshi Taka (৳, lakh grouping) or US Dollar, chosen in Settings. Changing it changes the display only; amounts are not converted.
- **Appearance:** Light, Dark, or System. System follows your device's light or dark setting and switches with it automatically.
- **Navigation:** every screen has its own address, so a reload keeps you where you were, and both the in-app back arrow and your browser's Back button return you to the previous screen.
- **Files:** export transactions as CSV, print or save the current summary as a PDF (with the balance, cash-flow and spending charts), and import CSV files (re-importing the same file skips rows that are already recorded). Back up everything to a JSON file and restore it from Settings.

Everything is stored on the device only (browser local storage, or the app's WebView data on Windows). Nothing is sent to a server. Back up regularly.

Amounts are stored as whole paisa/cents, so totals never drift.

## Run

- `npm install`
- `npm run dev` starts the web version at http://localhost:5173.
- `npm run build` creates a production build in `dist/`.

## Windows app

Requires Rust and the Tauri prerequisites.

- `npm run tauri:dev` runs the desktop app.
- `npm run tauri:build` creates the installers in `src-tauri/target/release/bundle/` (`msi/` and `nsis/`).

## Code layout

- `src/data.ts`: data types, date helpers, calculations, and CSV import/export.
- `src/money.ts`: amount parsing and currency formatting.
- `src/storage.ts`: validated local storage, backups, and removal of the old demo data.
- `src/hooks/useWorkspace.ts`: all saved data and the operations that change it.
- `src/pages/`: one component per page. `src/components/`: charts, tables, dialogs, and forms.

## Verify

- `npx playwright install chromium` (first-time browser setup)
- `npm run verify` runs type checks, lint, unit tests, browser tests, and the production build.

The browser tests build the app and serve the production bundle themselves; no server needs to be running.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Run `npm run verify` before opening a pull request.

## Security

Folio is local-first: it has no server and sends no financial data anywhere. To report a
vulnerability, please use GitHub's private security advisories rather than a public issue. See
[SECURITY.md](SECURITY.md).

## About

Folio is built and maintained by **Maheby Hasan** at
[The Exceptional Technology](https://theexceptional.xyz).

- **Developer:** Maheby Hasan
- **Company:** The Exceptional Technology — [info@theexceptional.xyz](mailto:info@theexceptional.xyz)
- **Website:** [theexceptional.xyz](https://theexceptional.xyz)
- **Issues & feature requests:** [GitHub Issues](https://github.com/MahebyHasan/Folio/issues)

## License

[MIT](LICENSE) © 2026 Maheby Hasan (The Exceptional Technology)
