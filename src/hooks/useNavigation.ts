import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_NAV, buildUrl, readLocation, type NavState } from '../navigation';

type GoOptions = { replace?: boolean };

/**
 * Page state mirrored into browser history, so the OS or browser Back button returns to the
 * previous screen and every screen has a URL that survives a reload.
 *
 * Dialogs intentionally stay out of history: only page-level navigation pushes an entry, otherwise
 * Back would close dialogs in ways the user cannot predict.
 */
export function useNavigation() {
  const [state, setState] = useState<NavState>(() => readLocation());
  // The last committed state. `go` needs it to compute the next entry, and a ref keeps the history
  // calls out of the state updater — React may run an updater twice, which would push duplicates.
  const latest = useRef(state);
  latest.current = state;

  const go = useCallback((patch: Partial<NavState>, options: GoOptions = {}) => {
    const current = latest.current;
    const next: NavState = {
      ...current,
      ...patch,
      depth: options.replace ? current.depth : current.depth + 1,
    };
    // Entering a page from the sidebar must not inherit a drill-down filter it does not set.
    if (patch.page !== undefined && patch.page !== 'Transactions') next.categoryFilter = 'all';
    if (patch.page === 'Transactions' && patch.categoryFilter === undefined) {
      next.categoryFilter = 'all';
    }
    const url = buildUrl(next);
    if (options.replace) window.history.replaceState(next, '', url);
    else window.history.pushState(next, '', url);
    latest.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    // Follow the browser and OS Back/Forward buttons.
    const onPop = () => {
      const next = readLocation();
      latest.current = next;
      setState(next);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    // Seed an entry on a fresh landing so the first Back press does not close the window.
    if (!window.history.state) {
      window.history.replaceState(DEFAULT_NAV, '', buildUrl(DEFAULT_NAV));
    }
  }, []);

  const back = useCallback(() => {
    // history.back() keeps the forward stack intact; calling go() here would discard it.
    if (latest.current.depth > 0) window.history.back();
  }, []);

  return {
    page: state.page,
    categoryFilter: state.categoryFilter,
    account: state.account,
    depth: state.depth,
    canGoBack: state.depth > 0,
    go,
    back,
  };
}
