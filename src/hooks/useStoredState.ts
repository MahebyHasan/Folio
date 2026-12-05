import { useEffect, useRef, useState } from 'react';
import { readStored, reportExternalChange, writeStored, type Validator } from '../storage';

/**
 * useState that is validated on load and saved to localStorage on every change.
 *
 * Each tab keeps its own copy in memory, so without the listener below the last tab to write
 * would silently overwrite what another tab had just saved. Following the `storage` event keeps
 * every tab on the value that is actually stored. The last value this tab handled is remembered,
 * so adopting a change from another tab is not immediately written back.
 */
export function useStoredState<T>(key: string, fallback: T, validate: Validator<T>) {
  const [state, setState] = useState<T>(() => readStored(key, fallback, validate));
  // Held in refs so the listener is registered once per key rather than on every render.
  const fallbackRef = useRef(fallback);
  fallbackRef.current = fallback;
  const validateRef = useRef(validate);
  validateRef.current = validate;
  /** The most recent value this tab wrote or adopted; null until the first save. */
  const handled = useRef<string | null>(null);

  useEffect(() => {
    const serialized = JSON.stringify(state);
    if (serialized === handled.current) return;
    handled.current = serialized;
    writeStored(key, state);
  }, [key, state]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== key) return;
      if (event.storageArea && event.storageArea !== window.localStorage) return;
      const next = readStored(key, fallbackRef.current, validateRef.current);
      const serialized = JSON.stringify(next);
      if (serialized === handled.current) return;
      handled.current = serialized;
      setState(next);
      reportExternalChange(key);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key]);

  return [state, setState] as const;
}
