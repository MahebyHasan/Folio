import { useEffect, useState } from 'react';
import { readStored, writeStored, type Validator } from '../storage';

/** useState that is validated on load and saved to localStorage on every change. */
export function useStoredState<T>(key: string, fallback: T, validate: Validator<T>) {
  const [state, setState] = useState<T>(() => readStored(key, fallback, validate));
  useEffect(() => {
    writeStored(key, state);
  }, [key, state]);
  return [state, setState] as const;
}
