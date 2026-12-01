import { describe, expect, it } from 'vitest';
import { formatCompact, formatMoney, parseAmount, toDecimalString } from './money';

describe('parseAmount', () => {
  it('reads plain and formatted amounts as integer minor units', () => {
    expect(parseAmount('1250')).toBe(125000);
    expect(parseAmount('1250.5')).toBe(125050);
    expect(parseAmount('1,00,000.75')).toBe(10000075);
    expect(parseAmount(' ৳ 950 ')).toBe(95000);
    expect(parseAmount('$12.30')).toBe(1230);
  });
  it('avoids floating-point drift', () => {
    expect(parseAmount('0.29')).toBe(29);
    expect(parseAmount('1.15')).toBe(115);
  });
  it('accepts negatives only when allowed', () => {
    expect(parseAmount('-20')).toBeNull();
    expect(parseAmount('-20', { allowNegative: true })).toBe(-2000);
  });
  it('rejects anything that is not an amount', () => {
    for (const input of ['', 'abc', '1.234', '1e5', '12..5', '--3', 'NaN']) {
      expect(parseAmount(input)).toBeNull();
    }
    expect(parseAmount('99999999999')).toBeNull();
  });
});

describe('toDecimalString', () => {
  it('formats minor units as plain decimals', () => {
    expect(toDecimalString(125050)).toBe('1250.50');
    expect(toDecimalString(-5)).toBe('-0.05');
    expect(toDecimalString(0)).toBe('0.00');
  });
});

describe('formatMoney', () => {
  it('uses lakh grouping and the taka sign for BDT', () => {
    expect(formatMoney(1234567850, 'BDT')).toBe('৳1,23,45,678.50');
    expect(formatMoney(-95000, 'BDT')).toBe('-৳950.00');
  });
  it('uses US grouping for USD', () => {
    expect(formatMoney(1234567850, 'USD')).toBe('$12,345,678.50');
  });
  it('can round to whole units without showing -0', () => {
    expect(formatMoney(125049, 'USD', 0)).toBe('$1,250');
    expect(formatMoney(-1, 'BDT', 0)).toBe('৳0');
  });
  it('shortens large values for chart axes', () => {
    expect(formatCompact(125000000, 'BDT')).toBe('৳12.5L');
    expect(formatCompact(130000000, 'USD')).toBe('$1.3M');
  });
});
