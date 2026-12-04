import type { Page } from './pages/types';

/**
 * A screen the user can be on. Page plus the two filters that survive navigation: a drill-down into
 * a category or account is fully described by these three values, so one history entry captures it.
 * `depth` is how many in-app navigations deep the entry is, used to decide whether a Back control
 * makes sense (history.length is unreliable for this).
 */
export type NavState = {
  page: Page;
  categoryFilter: string;
  account: string;
  depth: number;
};

export const DEFAULT_NAV: NavState = {
  page: 'Overview',
  categoryFilter: 'all',
  account: 'all',
  depth: 0,
};

/** URLs stay readable so a reload or a shared link lands on the same screen. */
const PATHS: Record<Page, string> = {
  Overview: '/',
  Transactions: '/transactions',
  Accounts: '/accounts',
  Budgets: '/budgets',
  'Savings / DPS': '/savings',
  Donation: '/donation',
  'Given Loan': '/given-loan',
  'Received Loan': '/received-loan',
};

const PAGE_BY_PATH = Object.fromEntries(
  Object.entries(PATHS).map(([page, path]) => [path, page as Page])
) as Record<string, Page>;

/** The query string a screen deserves; only Transactions carries filters. */
export function buildUrl(state: Pick<NavState, 'page' | 'categoryFilter' | 'account'>): string {
  const path = PATHS[state.page] ?? '/';
  if (state.page !== 'Transactions') return path;
  const params = new URLSearchParams();
  if (state.categoryFilter !== 'all') params.set('category', state.categoryFilter);
  if (state.account !== 'all') params.set('account', state.account);
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

/**
 * Reads a NavState out of a URL plus the depth carried in the history entry's state.
 * Unknown paths fall back to the overview rather than rendering nothing.
 */
export function readLocation(
  href: string = typeof window === 'undefined' ? '/' : window.location.href,
  entry: unknown = typeof window === 'undefined' ? null : window.history.state
): NavState {
  let url: URL;
  try {
    url = new URL(href, 'http://local');
  } catch {
    return DEFAULT_NAV;
  }
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const page = PAGE_BY_PATH[path] ?? 'Overview';
  const depth =
    entry && typeof entry === 'object' && typeof (entry as { depth?: unknown }).depth === 'number'
      ? (entry as { depth: number }).depth
      : 0;
  return {
    page,
    categoryFilter: url.searchParams.get('category') ?? 'all',
    account: url.searchParams.get('account') ?? 'all',
    depth,
  };
}
