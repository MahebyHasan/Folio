import { createContext, useContext, useMemo } from 'react';
import { CURRENCIES, formatCompact, formatMoney, type CurrencyCode } from '../money';

export const CurrencyContext = createContext<CurrencyCode>('BDT');

/** Formatting helpers bound to the currency chosen in Settings. */
export function useMoney() {
  const currency = useContext(CurrencyContext);
  return useMemo(
    () => ({
      currency,
      symbol: CURRENCIES[currency].symbol,
      format: (minor: number, decimals: 0 | 2 = 2) => formatMoney(minor, currency, decimals),
      compact: (minor: number) => formatCompact(minor, currency),
    }),
    [currency]
  );
}
