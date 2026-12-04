# Folio — Project Audit

| | |
|---|---|
| **Audit date** | 2026-12-04 |
| **Type** | Read-only production-readiness and code-quality review (static review + dynamic verification) |
| **Scope** | Full codebase: logic files + 6 pages + 10 components + 3 hooks (~5,000 lines TS/TSX), `index.css`, 3 unit suites (45 tests), 1 E2E suite (21 tests), all configs, the Tauri/Rust shell, and the CI workflow |
| **Method** | Line-by-line review, formula-level checks, and live runs of `npm run typecheck`, `npm run lint`, `npm run test:unit`, `npx playwright test`, `npm run build`, `npm audit`, `npm outdated` |
| **Source changes** | None. `dist/` and `test-results/` are gitignored build artifacts only |

---

## 1. Executive summary

Functional quality, data-integrity discipline, and test coverage are high for a project of this
size. The main remaining weaknesses are **build/bundle efficiency**, **the desktop (Tauri) security
posture**, and a small amount of **dead code and unused dependencies** left over from an earlier
demo. All automated gates pass.

| Area | Score | Notes |
|---|---:|---|
| Financial logic correctness | 9.5 | Integer minor units; transfers excluded from income/expense |
| Type safety | 9.5 | `strict`, `noUnused*`, no `any` leakage |
| Security | 8.5 | 0 CVEs, CSV formula-injection guard, no raw HTML; Tauri CSP disabled |
| Testing | 8.5 | 45 unit + 21 E2E, zero runtime-error tolerance |
| Architecture | 8.0 | Clean `pages` / `components` / `hooks` split |
| Tooling / CI | 7.5 | Typecheck + lint + tests + build in CI; desktop build not covered |
| Performance / bundle | 6.5 | Single 869 kB JS chunk (263 kB gzip) |
| **Overall** | **~8.3 / 10** | |

---

## 2. Verified runs

| Check | Command | Result |
|---|---|---|
| Type-check | `npm run typecheck` | PASS — 0 errors (strict) |
| Lint | `npm run lint` | PASS — clean |
| Unit tests | `npm run test:unit` | **45/45 pass** (3 files) |
| E2E | `npx playwright test` | **21/21 pass** (chromium) |
| Production build | `npm run build` | PASS — 2,893 modules, ~7s |
| CVE scan | `npm audit` | **0 vulnerabilities** (476 deps) |

Build output: `index.js` 869.6 kB (gzip 263 kB), `index.css` 67 kB (gzip 15.8 kB).

---

## 3. Strengths

1. **Deterministic money handling.** Amounts are stored as integer minor units (paisa/cents);
   `parseAmount` parses without floating point. Totals never drift.
2. **Robust persistence.** Every `localStorage` value is validated per key (`storage.ts`); damaged
   JSON is preserved under a recovery key instead of being overwritten; versioned backup/restore
   with schema checks; one-time legacy-demo-data migration.
3. **Security awareness.** CSV export neutralises spreadsheet formula injection; no
   `dangerouslySetInnerHTML` / `eval` / `innerHTML`; an `ErrorBoundary` offers an emergency raw-data
   export and a reset path.
4. **Serious test suite.** 21 Playwright tests, each asserting zero runtime errors; viewport
   overflow checks from 320–1920 px; fixed-clock date handling; unit tests for money, dates,
   cash-flow bucketing, CSV round-tripping, and backup parsing.
5. **Accessibility.** Focus trap in dialogs, `aria-sort` / `aria-current` / `aria-pressed`,
   `MotionConfig reducedMotion="user"` plus CSS `prefers-reduced-motion`.

---

## 4. Findings

### High
1. **Single-chunk bundle** — 869 kB JS in one chunk (Vite `>500 kB` warning). Recharts (D3) is the
   main contributor. Consider `manualChunks` / lazy-loading the charts.
2. **CI covers only the web build** — `npm run build` (vite) runs in CI; `tauri build` does not, and
   no Windows runner is present, so desktop installers are untested.

> Resolved before release: the desktop Content-Security-Policy was `null`; a strict CSP is now set in
> `src-tauri/tauri.conf.json` and was verified by serving the production bundle with that exact
> header (app rendered, fonts and styles applied, zero CSP violations).

### Medium
1. **Unused dependencies** — `react-is` (0 imports, version-mismatched) and `@vitest/ui` (unused).
2. **Duplicate config** — `.prettierrc` and `.prettierrc.json` were byte-identical (one removed).
3. **Font over-fetch** — all `@fontsource-variable` subsets (cyrillic, greek, vietnamese, latin-ext)
   ship; only latin is needed for this UI.
4. **10px typography** — 52 declarations at 10px across primary UI text.

### Low
5. **No LICENSE file** — added (MIT) to match `package.json` / `Cargo.toml`.
6. **No code signing** — Windows MSI/NSIS installers are unsigned (SmartScreen prompt).
7. **Tauri identifier** — now `com.mahebyhasan.folio` (was the generic `com.arena.folio`).
8. `allowImportingTsExtensions` enabled but unused; `rust-version = "1.90"` + edition 2024 require a
   recent Rust toolchain.
9. Minor dependency lag: React 19.2.6 → 19.3.1, recharts 3.10.1 → 3.11.3, motion, lucide-react.

---

## 5. Security posture

| Area | State |
|---|---|
| Known CVEs | 0 |
| XSS surface | None (no raw HTML path) |
| Spreadsheet / formula injection | Guarded on export |
| `localStorage` | Validated; recovery copies; try/catch everywhere |
| Secrets in repo | None found |
| Desktop CSP | Defined and verified (see §4) |

---

## 6. Release-gate checklist

| Gate | Status |
|---|:---:|
| Strict TypeScript | PASS |
| Lint | PASS |
| Unit tests | PASS (45) |
| E2E tests | PASS (21) |
| Production build | PASS |
| Security scan | PASS (0 CVE) |
| LICENSE | PASS (MIT) |
| Desktop CSP | PASS (verified under real headers) |
| Git remote backup | **PENDING** (local-only repo) |
| Bundle budget / code-splitting | FAIL |
| Desktop CI + code signing | FAIL |

---

## 7. Roadmap

- **P0** — Add a git remote and push (off-device backup).
- **P1** — Code-split the bundle; define a Tauri CSP; remove unused deps; subset fonts.
- **P2** — Desktop build in CI (windows-latest); code signing; 10px → 11px typography floor.

---

*Read-only audit. No source or config files were modified by the review itself.*
