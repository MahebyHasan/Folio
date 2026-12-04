# Contributing to Folio

Thanks for taking a look. Folio is a local-first personal finance app: everything is stored on the
device (browser local storage, or the app's WebView data on Windows), and nothing is sent to a
server. Please keep that property.

## Getting started

```bash
npm install
npm run dev      # web app at http://localhost:5173
```

The desktop (Tauri) build needs Rust and the Tauri prerequisites:

```bash
npm run tauri:dev
```

## Before you open a pull request

Run the same checks CI runs, and make sure they pass:

```bash
npm run verify   # typecheck + lint + unit tests + browser tests + production build
```

The browser tests build the app and serve the production bundle themselves; no server needs to be
running first. On a fresh machine, install the test browser once with
`npx playwright install chromium`.

## Guidelines

- Match the existing structure: logic in `src/*.ts`, UI in `src/pages/` and `src/components/`,
  state in `src/hooks/`.
- Money is stored as integer minor units (paisa/cents). Never store or sum floating-point amounts.
- Add or update tests for any behaviour change. Financial calculations belong in unit tests
  (`src/*.test.ts`); user flows belong in the Playwright suite (`tests/`).
- Keep pulls focused; unrelated refactors are easier to review as separate PRs.

By contributing, you agree that your contributions are licensed under the project's MIT License.
