# Folio

A responsive personal finance workspace built with React, TypeScript, Vite, Tailwind CSS, Recharts, and Motion.

## Run

- `npm install`
- `npm run dev`
- `npm run build` for a self-contained production build in `dist/`.

## Explore

The entry point is `src/App.tsx`. Shared financial calculations and 384 realistic sample transactions are in `src/data.ts`.

Date and account filters update all dashboard KPIs, charts, and transactions. Charts have hover details, grouping controls, and previous-period comparisons. The transaction explorer supports search, sorting, filtering, pagination, notes, manual entries, and CSV export. Budgets, savings goals, profile preferences, and dark mode are editable.

Sample data covers October 2025 through May 2026. All amounts are USD. Preferences and edits stay in browser local storage. This is a demo, with no live bank connections; recording a savings contribution does not move money.

## Verify

- `npx playwright install chromium` (first-time browser setup)
- `npm run verify` runs type checks, lint, unit tests, browser tests, and the production build.

The browser tests build the app and serve the production bundle themselves; no server needs to be running.

The browser suite checks financial totals, linked filters, all chart tooltips, table interactions, persisted edits, exports, navigation, keyboard focus, dark mode, empty states, and responsive layouts from 320px to 1920px.
