import { describe, expect, it } from 'vitest';
import { adToBs, bsToAd, formatDate, formatNumericDate, formatShortDate } from '../src/core/dates';

// Fixed anchor pairs (Nepali new year days, the 2072 earthquake, Constitution Day).
const PAIRS: [string, string][] = [
  ['2080-01-01', '2023-04-14'],
  ['2081-01-01', '2024-04-13'],
  ['2082-01-01', '2025-04-14'],
  ['2072-01-12', '2015-04-25'],
  ['2072-06-03', '2015-09-20'],
];
const split = (s: string) => s.split('-').map(Number) as [number, number, number];
const fmt = (o: { year: number; month: number; day: number }) =>
  `${o.year}-${String(o.month).padStart(2, '0')}-${String(o.day).padStart(2, '0')}`;

describe('BS ⇄ AD with nepali-date-converter@3.4.2', () => {
  it.each(PAIRS)('BS %s → AD %s', (bs, ad) => {
    expect(fmt(bsToAd(...split(bs)))).toBe(ad);
  });
  it.each(PAIRS)('AD of BS %s ← %s', (bs, ad) => {
    expect(fmt(adToBs(...split(ad)))).toBe(bs);
  });
});

describe('date display', () => {
  const at = new Date(2024, 3, 13, 10).getTime(); // 2081-01-01
  it('formats long dates in both languages', () => {
    expect(formatDate(at, 'ne')).toBe('२०८१ बैशाख १');
    expect(formatDate(at, 'en')).toBe('1 Baisakh 2081');
    expect(formatNumericDate(at, 'ne')).toBe('२०८१/०१/०१');
    expect(formatNumericDate(at, 'en')).toBe('2081/01/01');
  });
  it('short dates say today/yesterday', () => {
    expect(formatShortDate(at, 'ne', at + 3600_000)).toBe('आज');
    expect(formatShortDate(at, 'en', at + 86_400_000)).toBe('Yesterday');
    expect(formatShortDate(at, 'ne', at + 5 * 86_400_000)).toBe('बैशाख १');
    expect(formatShortDate(at, 'en', at + 400 * 86_400_000)).toBe('2081/01/01');
  });
});
