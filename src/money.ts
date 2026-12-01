/**
 * Money is stored as integer minor units (paisa / cents) so that sums never drift the
 * way floating-point dollars do. Conversion happens only when reading input or
 * formatting output.
 */

export type CurrencyCode = 'BDT' | 'USD';

export const CURRENCIES: Record<CurrencyCode, { label: string; locale: string; symbol: string }> = {
  BDT: { label: 'Bangladeshi Taka', locale: 'en-IN', symbol: '৳' },
  USD: { label: 'US Dollar', locale: 'en-US', symbol: '$' },
};
export const CURRENCY_CODES = Object.keys(CURRENCIES) as CurrencyCode[];

/** Largest amount accepted from input: 10 billion in major units. */
export const MAX_AMOUNT_MINOR = 1_000_000_000_000;

export const isCurrency = (value: unknown): value is CurrencyCode =>
  typeof value === 'string' && value in CURRENCIES;

export const isMinorAmount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value);

/**
 * Parses user input such as "1,234.50", "৳ 950" or "-20" into minor units without
 * using floating-point arithmetic. Returns null for anything that is not a plain amount
 * with at most two decimals.
 */
export function parseAmount(input: string, { allowNegative = false } = {}): number | null {
  const cleaned = input.trim().replace(/[\s,৳$]/g, '');
  const match = /^(-)?(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;
  const [, sign, whole, fraction = ''] = match;
  if (sign && !allowNegative) return null;
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(minor) || minor > MAX_AMOUNT_MINOR) return null;
  return sign ? -minor : minor;
}

/** Formats minor units as plain decimal text for inputs and CSV files ("-1234.50"). */
export function toDecimalString(minor: number): string {
  const sign = minor < 0 ? '-' : '';
  const absolute = Math.abs(minor);
  return `${sign}${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, '0')}`;
}

const formatters = new Map<string, Intl.NumberFormat>();
function formatter(currency: CurrencyCode, options: Intl.NumberFormatOptions) {
  const key = `${currency}:${JSON.stringify(options)}`;
  let cached = formatters.get(key);
  if (!cached) {
    cached = new Intl.NumberFormat(CURRENCIES[currency].locale, {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      ...options,
    });
    formatters.set(key, cached);
  }
  return cached;
}

/** "৳1,23,456.00" / "$123,456.00"; `decimals` 0 rounds to whole units. */
export function formatMoney(minor: number, currency: CurrencyCode, decimals: 0 | 2 = 2): string {
  const major = minor / 100;
  const value = decimals === 0 ? Math.round(major) : major;
  return formatter(currency, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Object.is(value, -0) ? 0 : value);
}

/** Short axis labels: "৳12.5L", "$1.3M". */
export function formatCompact(minor: number, currency: CurrencyCode): string {
  return formatter(currency, { notation: 'compact', maximumFractionDigits: 1 }).format(minor / 100);
}
