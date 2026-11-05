# AUDIT_REPORT — Folio (Personal Finance Analytics Dashboard)

| | |
|---|---|
| **অডিট তারিখ** | 2026-11-05 |
| **অডিটের ধরন** | প্রোডাকশন-রেডিনেস + কোড কোয়ালিটি রিভিউ (স্ট্যাটিক রিভিউ + ডায়নামিক ভেরিফিকেশন রান) |
| **টার্গেট** | প্রোডাকশন রিলিজ (মালিকের সিদ্ধান্ত অনুযায়ী) |
| **স্কোপ** | সম্পূর্ণ কোডবেস: ৯টি সোর্স ফাইল (~৩,৮১৪ লাইন TS/TSX), `index.css` (৩,৮৪৬ লাইন), E2E টেস্ট (৪৫৭ লাইন), সব কনফিগ, `package-lock.json`-এর resolved ভার্সন, স্ক্রিপ্ট, README-র দাবি বনাম বাস্তবায়ন |
| **পদ্ধতি** | লাইন-বাই-লাইন ম্যানুয়াল রিভিউ + ফর্মুলা-স্তরের গাণিতিক যাচাই (৩৮৪ লেনদেন, KPI টোটাল) + `npm ci` / `tsc --noEmit` / `npm run build` / Playwright রান / `npm audit` / `npm outdated` |
| **সোর্স ফাইল পরিবর্তন** | কোনো সোর্স/কনফিগ ফাইল পরিবর্তিত হয়নি। ভেরিফিকেশনের ফলে সৃষ্ট আর্টিফ্যাক্ট (node_modules, dist, test-results) নিচে "Audit Artifacts" অংশে হিসাব করা আছে |

---

## ১. এক্সিকিউটিভ সামারি

ফাংশনাল কোয়ালিটি, নিরাপত্তা-সচেতনতা এবং টেস্ট ডিসিপ্লিন ব্যতিক্রমীভাবে উচ্চ — সাধারণ টেমপ্লেট-জেনারেটেড অ্যাপের স্ট্যান্ডার্ডের অনেক ওপরে। দুর্বলতার ভার পুরোপুরি **ইঞ্জিনিয়ারিং অবকাঠামো (git, CI, lint)**, **কোড স্ট্রাকচার (monolith ফাইল)**, **টাইপোগ্রাফি-সংক্রান্ত অ্যাক্সেসিবিলিটি**, এবং **বান্ডেল সাইজ** এ নিহিত।

| ক্ষেত্র | স্কোর | নোট |
|---|---:|---|
| ব্যবসায়িক লজিক (ফাইন্যান্স গণিত) | 9.0 | ট্রান্সফার ডাবল-কাউন্টিং সঠিকভাবে বাদ; গাণিতিক যাচাই মিলেছে |
| টাইপ সেফটি | 9.0 | `strict` + `noUnused*` + `noFallthrough`; `any` লিকেজ নেই |
| নিরাপত্তা | 8.5 | 0 CVE; CSV formula-injection গার্ড; `eval`/`innerHTML` নেই |
| টেস্টিং | 8.0 | ২০টি E2E টেস্ট সব পাস; unit test একদম নেই |
| ডিপেন্ডেন্সি হেলথ | 9.5 | লকফাইল সম্পূর্ণ; সব ভার্সন লেটেস্টের কাছাকাছি |
| অ্যাক্সেসিবিলিটি | 6.5 | কীবোর্ড/ফোকাস/aria চমৎকার; ৭–১০px টাইপোগ্রাফি সমস্যাযুক্ত |
| আর্কিটেকচার ও স্কেলেবিলিটি | 5.5 | ১,৩৮৭-লাইন god-component; ৩,৮৪৬-লাইন CSS monolith |
| টুলিং, ডেভ-এক্স, CI | 4.0 | git repo নেই, lint/format/CI/playwright-config নেই |
| **সামগ্রিক** | **7.2 / 10** | ডেমো হিসেবে: 8.5 · প্রোডাকশন গেট হিসেবে: ~5 |

---

## ২. ডায়নামিক ভেরিফিকেশন (সব ফলাফল এখন প্রমাণিত)

| চেক | কমান্ড | ফলাফল |
|---|---|---|
| Reproducible install | `npm ci` | PASS — ১৪২ প্যাকেজ, ৪০s, 0 vulnerabilities |
| টাইপ-চেক | `npx tsc --noEmit` | PASS — ০ এরর (strict) |
| প্রোডাকশন বিল্ড | `npm run build` | PASS — ২,৮৭৭ মডিউল, ৩৬.৮ সেকেন্ড |
| Dev server | `npm run dev` | PASS — HTTP 200, ৫ সেকেন্ডে রেডি |
| E2E সুইট | `npx playwright test tests/dashboard.spec.ts --browser=chromium` | **২০/২০ PASSED** (২.৬ মিনিট; প্রতি টেস্টে `pageerror` লিসনার দিয়ে রানটাইম-এরর টলারেন্স জিরো) |
| CVE স্ক্যান | `npm audit` | PASS — 0 vulnerabilities |
| ডিপেন্ডেন্সি ফ্রেশনেস | `npm outdated` | মাত্র React (19.2.6 → 19.3.1) ও tailwind-merge (3.4 → 3.7) পিছিয়ে; বাকি সব কার্যত লেটেস্ট |

### বিল্ড আর্টিফ্যাক্ট বিশ্লেষণ (প্রোডাকশনের জন্য গুরুত্বপূর্ণ)

`vite-plugin-singlefile`-এর কারণে পুরো অ্যাপ একটি একক HTML ফাইলে ইনলাইন হয়েছে:

```
dist/index.html  →  1,298.36 kB  │  gzip:  564.29 kB
```

একটি dashboard অ্যাপের জন্য ৫৬৪ kB gzip ভারী। কারণ: হালকা কার্টোগ্রাফির বদলে ইনলাইন-হওয়া দুটি variable font (`Inter`, `Manrope`), Recharts (D3 ইনক্লুসিভ) এবং `motion`। দুর্বল নেটওয়ার্কে LCP ক্ষতিগ্রস্ত হবে। সুপারিশ নিচে P2-তে।

---

## ৩. শক্তিশালী দিক (যাচাইকৃত)

1. **অর্থনৈতিক গণিত সঠিক এবং নিরীক্ষাযোগ্য।** `data.ts`-এর ডেটা-জেনারেটর ফর্মুলা ভেরিফাই করেছি: ৪৮ লেনদেন/মাস × ৮ মাস = **৩৮৪** — README-র দাবি হুবহু সঠিক। মে মাসের KPI (ব্যালেন্স $48,562.00, ইনকাম $8,450.00, এক্সপেন্স $3,284.50, সেভিংস রেট 61.1%) হাতে-হিসাব এবং টেস্টের assertion — দুইভাবেই মিলেছে। Transfer ধরনের লেনদেন ইনকাম/এক্সপেন্স উভয় থেকে সঠিকভাবে বাদ (ডাবল-কাউন্টিং প্রতিরোধ)।
2. **নিরাপত্তা প্র্যাকটিস।**
   - `exportCSV()`-এ স্প্রেডশিট-ফর্মুলা-ইনজেকশন গার্ড (`data.ts:513–517`): `=`, `+`, `-`, `@` দিয়ে শুরু হওয়া ইউজার-ইনপুট neutralize হয় — এটি বিরল, পেশাদার-স্তরের সচেতনতা।
   - `dangerouslySetInnerHTML` / `eval` / `innerHTML` — শূন্য।
   - সব `localStorage` অ্যাক্সেস try/catch-এ মোড়া (`App.tsx:86–99`)।
   - React-এর ডিফল্ট escaping-এর বাইরে কোনো raw HTML রেন্ডার পথ নেই।
3. **টেস্ট সুইট কর্পোরেট স্ট্যান্ডার্ডের।** ২০টি Playwright টেস্ট কভার করে: আর্থিক টোটাল, ফিল্টার লিংকেজ, তিন ধরনের চার্ট tooltip, reload-এর পরেও persistence, CSV এক্সপোর্টের কনটেন্ট, modal focus-trap, 320px–1920px রেজোলিউশনে horizontal-overflow শূন্য, এবং প্রতিটি টেস্টে `pageerror` লিসনারে রানটাইম-এরর জিরো-টলারেন্স (`dashboard.spec.ts:10–18`)।
4. **অ্যাক্সেসিবিলিটি সচেতনতা আসল।** `aria-current`, `aria-sort`, `role="dialog"` + `aria-modal` + labeled ইনপুট, Tab ট্র্যাপিং (`UI.tsx:23–60`), `⌘K`/`Esc` কীবোর্ড পথ, `:focus-visible` আউটলাইন, `MotionConfig reducedMotion="user"` এবং `prefers-reduced-motion` CSS — দুই স্তরে motion নিয়ন্ত্রণ।
5. **কোড হিজিয়েন।** পুরো সোর্সে `console.log` / `TODO` / `FIXME` শূন্য; React `key` ব্যবহার সঠিক; derived data-তে ব্যাপক `useMemo`।
6. **ডকুমেন্টেশন নির্ভুল।** README-র প্রতিটি দাবি (features, লেনদেন সংখ্যা, ডেটা পিরিয়ড Oct 2025–May 2026, no bank connections) কোডে মিলেছে — docs↔code drift নেই।

---

## ৪. ফাইন্ডিংস

### Critical — প্রোডাকশন রিলিজ গেট (রিলিজ ব্লকার)

| ID | ফাইন্ডিং | প্রমাণ |
|---|---|---|
| C1 | **ভার্সন কন্ট্রোল নেই** — প্রজেক্ট git repo নয়; কোনো ইতিহাস, rollback বা রিমোট নেই | `.git` অনুপস্থিত |
| C2 | **CI/CD নেই** — প্রতিটি commit-এ tsc+build+test রান করার কোনো স্বয়ংক্রিয় গেট নেই | `.github/`, pipeline config অনুপস্থিত |
| C3 | **Lint/Format enforcement নেই** — ~৭,৬০০+ লাইন কোডে কোনো স্টাইল/ডেড-কোড/ইমপোর্ট-গ্রেড স্বয়ংক্রিয় চেক নেই (শুধু tsc আছে) | ESLint, Prettier, `.editorconfig` অনুপস্থিত |
| C4 | **package.json টেমপ্লেট-অবস্থায়** — `name: "react-vite-tailwind"`, `version: 0.0.0`; `description`, `license`, `repository` নেই; প্রকৃত নাম "Folio" কোথাও নেই | `package.json:2–4` |
| C5 | **ভেরিফিকেশন ওয়ার্কফ্লো ভঙ্গুর** — `typecheck`/`test` npm-script নেই (raw `npx`-নির্ভর); `playwright.config.ts` নেই; কনফিগ ছাড়া ডিফল্ট Playwright Chromium+Firefox+WebKit তিন ব্রাউজারে চালায়, অথচ README শুধু Chromium ইনস্টলের নির্দেশ দেয় | `package.json:6–10`; README "Verify" |
| C6 | **বান্ডেল ৫৬৪ kB gzip (single-file)** — মোবাইল LCP দুর্বল হবে; প্রোডাকশন হোস্টিংয়ে `viteSingleFile` অনুপযুক্ত | `vite.config.ts:13` |

### High (রিলিজের আগে সমাধান করা উচিত)

| ID | ফাইন্ডিং | অবস্থান |
|---|---|---|
| H1 | **God-component:** `App.tsx` ১,৩৮৭ লাইন — ৫টি পেজ inline + ১৮+ `useState`; `index.css` ৩,৮৪৬-লাইন monolith। রিভিউয়েবিলিটি ও merge-safety দুর্বল | `App.tsx`, `index.css` |
| H2 | **Tailwind ডেড-ওয়েট:** প্লাগইন + CSS import বান্ডলে আছে, কিন্তু পুরো কোডবেসে Tailwind utility ক্লাসের ব্যবহার শূন্য (২৪২টি `className` সব কাস্টম সেমান্টিক); Tailwind preflight + ম্যানুয়াল reset দ্বিগুণ | `index.css:3`, `vite.config.ts:13` |
| H3 | **ডেড কোড + অপ্রয়োজনীয় ডিপেন্ডেন্সি:** `src/utils/cn.ts` কোথাও ইম্পোর্ট হয় না; এর জন্য `clsx` ও `tailwind-merge` টানা | `cn.ts`, `package.json:14,20` |
| H4 | **স্ট্রিং-কাপল NoSuchDOM হ্যাক:** পপওভার পজিশনিং CSS ক্লাস-নাম দিয়ে `document.querySelector` — ক্লাস রিনেম করলেই চুপচাপ ভেঙে যাবে | `App.tsx:257–277` |
| H5 | **ম্যাজিক বাউন্ড ডুপ্লিকেশন:** ডেমো-বাউন্ড `"2025-10-01"`, `max="10000000"` ইত্যাদি ৪+ জায়গায় কপি — অসমসুযুক্ত আপডেটের ঝুঁকি | `App.tsx:233,710`; `Dialogs.tsx:147,490` |
| H6 | **ErrorBoundary নেই** — যেকোনো রেন্ডার-এক্সেপশনে ফাঁকা সাদা স্ক্রিন (টেস্ট রানটাইম-এরর ধরে, কিন্তু অ্যাপ নিজে graceful recovery করে না) | `main.tsx` |

### Medium

| ID | ফাইন্ডিং |
|---|---|
| M1 | **টাইপোগ্রাফি a11y (WCAG 1.4.4 / পঠনযোগ্যতা):** মূল UI টেক্সটে ব্যাপক 7–10px (যেমন `.welcome-line` 8px, `.page-footer` 8px, `.search-dialog-footer` 7px, `.table-footer` 8px)। দৃষ্টি-চ্যালেঞ্জ ও মোবাইল ইউজারের জন্য সমস্যাযুক্ত; প্রস্তাবিত ফ্লোর ~11px |
| M2 | **Unit test শূন্য:** `data.ts`-এর pure ফাংশন (`accountBalance`, `previousRange`, `getCashFlow`, `exportCSV`) untested; E2E টেস্ট হার্ড-কোডেড ডলার-মানের সাথে কাপলড — স্যাম্পল ডেটা রিজেনারেট করলে সব ভেঙে যাবে |
| M3 | **টাইপ-চেক `tests/` কভার করে না:** `tsconfig.json`-এর `include: ["src", "vite.config.ts"]` (`tsconfig.json:30`) — E2E ফাইলের টাইপ-বাগ ধরা পড়বে না |
| M4 | `useStoredState`-এ **স্কিমা-ভ্যালিডেশন/মাইগ্রেশন নেই** (JSON-parse নীরব fallback); `folio-transactions-v2` কী versioned (ভালো), কিন্তু `folio-budgets`/`folio-goals`-এর ফরম্যাট বদলালে পুরোনো ডেটা silent করাপ্ট হতে পারে (`App.tsx:85–102`) |
| M5 | বাজেট ডেটা **ক্যাটেগরি-নাম-keyed** — ক্যাটেগরি রিনেম/রিওর্ডার দিলে ডেটা ভাঙবে; id-keyed + মাইগ্রেশন পথ উচিত (`App.tsx:168–171`) |
| M6 | `OPENING_BALANCES` মডিউল-লোডে `SAMPLE_TRANSACTIONS` থেকে derive হয় (`data.ts:328–337`) — persisted "v2" ডেটা যদি পুরো সেট থেকে আলাদা হয়, ওপেনিং-ভিত্তি আর মেলবে না (ডেমো-স্কোপে গ্রহণযোগ্য, প্রোডাকশনে ডিজাইন-শক্তিশালীকরণ দরকার) |
| M7 | `.gitignore` অসম্পূর্ণ — `.env`, `.DS_Store`, `.vscode/`, coverage, `*.tsbuildinfo` অনুপস্থিত |
| M8 | KPI ট্রেন্ডে পূর্ব-পিরিয়ডের মান 0 হলে `0%` দেখায় (গাণিতিকভাবে অসংজ্ঞায়িত; বিভ্রান্তিকর) → "N/A" দেওয়া উচিত (`App.tsx:875–879`) |

### Low / Informational

- **ট্রেডমার্ক-রেপ্লিকা:** Chase/Amex/Netflix প্রতীক CSS/SVG-তে রিক্রিয়েট — ডেমোতে OK, প্রোডাকশনে IP ঝুঁকি (`Transactions.tsx:48–92`, `index.css:366–395`)।
- `id: custom-${Date.now()}` — একই মিলিসেকেন্ডে কলিশনের সামান্য সম্ভাবনা; কাস্টম ট্রানজেকশন insert-কালে same-date সর্টে id tie-break নেই (স্যাম্পল সর্টে `b.id.localeCompare` আছে, `Dialogs.tsx:167–169`-এ নেই)।
- `allowImportingTsExtensions` enable কিন্তু কোথাও ব্যবহার নেই (`tsconfig.json:12`)।
- `meta theme-color` ডার্ক-মোডে আপডেট হয় না (সবসময় `#287957`) (`index.html:6`)।
- কনফিগহীন Playwright রানে `using 1 worker` — parallelism কনফিগে ঠিক করা উচিত।
- README-র `npx playwright install --with-deps chromium` — Windows-এ `--with-deps` দরকার নেই (doc nit)।

---

## ৫. নিরাপত্তা অবস্থান

| ক্ষেত্র | অবস্থা |
|---|---|
| Known CVEs (ইনস্টল-পরবর্তী audit) | 0 vulnerabilities |
| XSS surface | শূন্য (raw HTML রেন্ডার পথ নেই) |
| Spreadsheet/formula injection | Export গার্ডেড |
| localStorage ব্যবহার | try/catch আছে; স্কিমা-ভ্যালিডেশন নেই |
| Secrets/config | `.env` নেই; hardcoded secret/key নেই |
| মূল্যায়ন | ডেমো-স্কোপে প্রোডাকশন-গ্রেড অনুশীলন। বাস্তব PII/ব্যাংক-ডেটা হলে পুরো স্টোরেজ মডেল পুনর্বিবেচনা অপরিহার্য। |

---

## ৬. প্রোডাকশন রিলিজ গেট-চেকলিস্ট

| গেট আইটেম | অবস্থা |
|---|:---:|
| TypeScript strict কম্পাইল | PASS |
| প্রোডাকশন বিল্ড | PASS (⚠️ সাইজ 564 kB gzip) |
| E2E টেস্ট সুইট | ২০/২০ PASSED |
| নিরাপত্তা স্ক্যান | 0 CVE |
| ডিপেন্ডেন্সি লক + ফ্রেশনেস | PASS |
| README নির্ভুলতা (docs↔code) | PASS |
| ভার্সন কন্ট্রোল | **FAIL** |
| CI (per-commit types+tests) | **FAIL** |
| Lint/Format enforcement | **FAIL** |
| প্যাকেজ মেটাডেটা (name/license) | **FAIL** |
| ErrorBoundary (graceful failure) | **FAIL** |
| Playwright কনফিগ (সঠিক পরিসর+retries) | **FAIL** |
| Unit test (কোর লজিক) | **FAIL** |
| a11y টাইপোগ্রাফি ফ্লোর | **FAIL** (7–10px) |
| বান্ডেল-বাজেট / কোড-স্প্লিটিং | **FAIL** |

---

## ৭. রোডম্যাপ (প্রোডাকশন রিলিজের জন্য অগ্রাধিকার-ভিত্তিক)

**P0 — রিলিজ ব্লকার (~১ দিন)**
1. `git init` + প্রথম commit + রিমোট push।
2. `package.json` identity ঠিক করা: `name: "folio"`, description, `license`, repository URL; `version` নীতি স্থির।
3. npm-scripts: `typecheck`, `test`, `verify`; `engines` ফিল্ড।
4. ESLint (typescript-eslint + react-hooks + react-refresh) + Prettier + `.editorconfig`।

**P1 — CI গেট (~০.৫ দিন)**
5. GitHub Actions: install → typecheck → lint → E2E (Chromium) → build artifact।
6. `playwright.config.ts`: testDir, Chromium-only project, retries=2, HTML reporter, `fullyParallel`।
7. React ErrorBoundary + fallback UI (`main.tsx`)।

**P2 — স্ট্রাকচার ও বান্ডেল (২–৪ দিন)**
8. `App.tsx` ভাগ করা: `pages/{Overview,Transactions,Accounts,Budgets,Goals,Reports}.tsx` + `hooks/` (persisted-state hook আলাদা); CSS পেজভিত্তিক ফাইলে ভাগ।
9. Tailwind সিদ্ধান্ত: সম্পূর্ণ সরান (`@tailwindcss/vite`, `tailwindcss`, preflight, `cn.ts`, `clsx`, `tailwind-merge` সহ) — নয়ত ইউটিলিটি-ফার্স্ট এ যান; মাঝামাঝি অবস্থা সবচেয়ে খারাপ।
10. Production bundle: `viteSingleFile` বাদ; `React.lazy` দিয়ে চার্ট/মডাল split; ফন্ট subset/unicodeRange; বাজেট ~200 kB gzip।
11. ম্যাজিক-বাউন্ড একত্র: `DEMO_BOUNDS = { open: "2025-10-01", today: TODAY }` এক কেন্দ্রীয় export; পপওভার DOM-ক্লাস হ্যাক → ref-based।

**P3 — কোয়ালিটি-ইনফ্রা (২–৩ দিন)**
12. Vitest + `data.ts`-এর unit test (money ফরম্যাট, `previousRange` edge case, cashflow bucket, CSV injection চেক)।
13. `tsconfig` `include`-এ `tests` যোগ।
14. `useStoredState`-এ per-key schema + migration; বাজেট id-keyed।
15. `.gitignore` সম্পূর্ণ (`.env`, `.DS_Store`, `.vscode/`, `coverage/`, `*.tsbuildinfo`, `.vite/`)।

**P4 — পলিশ**
16. 7–9px টাইপোগ্রাফির ফ্লোর 11px+ এ, contrast চেকসহ (axe/Lighthouse CI)।
17. KPI trend ∞-কেস "N/A"; কলিশন-নিরাপদ id (`crypto.randomUUID()`); থিম-সচেতন `theme-color`।

---

## ৮. Audit Artifacts — এই অডিটে কী পরিবর্তিত হয়েছে (পূর্ণ স্বচ্ছতা)

| পরিবর্তন | কারণ | অনুমোদন |
|---|---|---|
| `node_modules/` তৈরি (১৪২ প্যাকেজ) | ভেরিফিকেশন রান | ব্যবহারকারীপ্রাপ্ত |
| `dist/` তৈরি (বিল্ড আউটপুট, gitignored) | প্রোডাকশন বিল্ড যাচাই | ব্যবহারকারীপ্রাপ্ত |
| `test-results/.last-run.json` আপডেট (gitignored) | Playwright রান | ব্যবহারকারীপ্রাপ্ত |
| Playwright ব্রাউজার → `%LOCALAPPDATA%\ms-playwright` | টেস্ট প্রয়োজন (প্রজেক্টের বাইরে) | ব্যবহারকারীপ্রাপ্ত |
| **কোনো সোর্স/কনফিগ ফাইল পরিবর্তিত হয়নি** | — | নিশ্চিত |
| Dev server টেস্ট-শেষে বন্ধ | ক্লিনআপ | — |

---

## ৯. সীমাবদ্ধতা (যা এই অডিট কভার করেনি)

- **Chromium-এর বাইরের browser matrix** (Firefox/WebKit) রান করা হয়নি — সেই দুই ইঞ্জিনের CSS grid/rendering আচরণ যাচাই হয়নি।
- **Automated a11y contrast scan** (axe/Lighthouse) চালানো হয়নি — টাইপোগ্রাফি ফাইন্ডিংটি ম্যানুয়াল রিভিউভিত্তিক।
- **Lighthouse / কোর ওয়েব ভাইটাল পরিমাপ** রান হয়নি।
- **Penetration testing** মঞ্জুর নয়।
- **Visual regression** টেস্টিং নেই — CSS পরিবর্তনের cross-view প্রভাব ধরা হয়নি।

---

*রিপোর্ট তৈরি: ম্যানুয়াল কোড রিভিউ + টুলিং ভেরিফিকেশনের সমন্বয়ে। প্রতিটি ফাইন্ডিং-এর কাছাকাছি প্রত্যক্ষ প্রমাণ ফাইল:লাইন রেফারেন্স-এ দেওয়া।*
