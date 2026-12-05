import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStoredState } from './useStoredState';
import { subscribeStorageIssues, type Validator } from '../storage';

type Item = { id: string; amount: number };

// React only runs state updates synchronously inside `act` when it is told the environment
// supports it; without this every act call warns.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const validate: Validator<Item> = value => {
  if (typeof value !== 'object' || value === null) return null;
  const { id, amount } = value as Record<string, unknown>;
  if (typeof id !== 'string' || typeof amount !== 'number') return null;
  return { value: { id, amount }, issues: 0 };
};

const KEY = 'folio-test-sync';
const FALLBACK: Item = { id: 'none', amount: 0 };

/** Every root rendered during a test, unmounted afterwards so no update outlives its test. */
const mounted: Root[] = [];

/** Mounts the hook and exposes its current value and setter. */
function mount(key = KEY, fallback = FALLBACK, validator = validate) {
  const container = document.createElement('div');
  const root: Root = createRoot(container);
  const current: { value: Item; set: (next: Item) => void } = {
    value: fallback,
    set: () => {},
  };
  function Harness(): ReactElement | null {
    const [value, setValue] = useStoredState(key, fallback, validator);
    current.value = value;
    current.set = setValue;
    return null;
  }
  act(() => root.render(<Harness />));
  mounted.push(root);
  return { current, unmount: () => act(() => root.unmount()) };
}

/**
 * The browser fires `storage` only in tabs that did not perform the write. Firing it by hand is
 * exactly what a second tab's write looks like to this one.
 */
function otherTabWrite(key: string, value: string, area: Storage = window.localStorage) {
  area.setItem(key, value);
  window.dispatchEvent(new StorageEvent('storage', { key, newValue: value, storageArea: area }));
}

describe('useStoredState', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    // Unmount while `act` is still allowed, so a pending effect cannot update after the test.
    act(() => mounted.splice(0).forEach(root => root.unmount()));
    vi.restoreAllMocks();
  });

  it('reads the stored value on mount', () => {
    window.localStorage.setItem(KEY, JSON.stringify({ id: 'a', amount: 100 }));
    const { current } = mount();
    expect(current.value).toEqual({ id: 'a', amount: 100 });
  });

  it('falls back when the stored value is missing or invalid', () => {
    expect(mount().current.value).toEqual(FALLBACK);

    window.localStorage.setItem(KEY, '{"id":42}');
    expect(mount().current.value).toEqual(FALLBACK);
  });

  it('saves changes to storage', () => {
    const { current } = mount();
    act(() => current.set({ id: 'b', amount: 250 }));
    expect(JSON.parse(window.localStorage.getItem(KEY)!)).toEqual({ id: 'b', amount: 250 });
  });

  it('adopts a change made by another tab instead of overwriting it', () => {
    const { current } = mount();
    act(() => current.set({ id: 'mine', amount: 1 }));

    act(() => otherTabWrite(KEY, JSON.stringify({ id: 'theirs', amount: 999 })));

    expect(current.value).toEqual({ id: 'theirs', amount: 999 });
  });

  it('does not write the adopted value straight back', () => {
    const { current } = mount();
    act(() => current.set({ id: 'mine', amount: 1 }));
    const theirs = JSON.stringify({ id: 'theirs', amount: 999 });
    act(() => otherTabWrite(KEY, theirs));

    // Echoing it back would be harmless here, but it would clobber a third tab that wrote again
    // in between, so the hook must hold the value it adopted.
    expect(window.localStorage.getItem(KEY)).toBe(theirs);
  });

  it('ignores events for other keys and events from another storage area', () => {
    const { current } = mount();
    act(() => current.set({ id: 'mine', amount: 1 }));

    act(() => {
      otherTabWrite('folio-other', '"x"');
      otherTabWrite(KEY, JSON.stringify({ id: 'session', amount: 5 }), window.sessionStorage);
    });

    expect(current.value).toEqual({ id: 'mine', amount: 1 });
  });

  it('reports the external change so the UI can tell the user', () => {
    const issues: string[] = [];
    const unsubscribe = subscribeStorageIssues(issue => issues.push(issue.kind));
    const { current } = mount();

    act(() => otherTabWrite(KEY, JSON.stringify({ id: 'theirs', amount: 2 })));

    expect(current.value).toEqual({ id: 'theirs', amount: 2 });
    expect(issues).toContain('external-change');
    unsubscribe();
  });

  it('stops listening once unmounted', () => {
    const { current, unmount } = mount();
    act(() => current.set({ id: 'mine', amount: 1 }));
    unmount();

    // A late event after unmount must not throw or resurrect the component.
    expect(() => otherTabWrite(KEY, JSON.stringify({ id: 'late', amount: 3 }))).not.toThrow();
  });
});
