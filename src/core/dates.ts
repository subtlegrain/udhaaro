// Bikram Sambat dates, the calendar the khata is kept in.
import NepaliDate from 'nepali-date-converter';
import { digits, type Lang } from './format';

const MONTHS: Record<Lang, string[]> = {
  ne: ['बैशाख', 'जेठ', 'असार', 'साउन', 'भदौ', 'असोज', 'कात्तिक', 'मंसिर', 'पुस', 'माघ', 'फागुन', 'चैत'],
  en: ['Baisakh', 'Jestha', 'Asar', 'Shrawan', 'Bhadra', 'Asoj', 'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chait'],
};

export interface BS { year: number; month: number; day: number } // month 1-12

/** AD calendar date (y, m 1-12, d) -> BS */
export function adToBs(y: number, m: number, d: number): BS {
  const b = NepaliDate.fromAD(new Date(y, m - 1, d)).getBS();
  return { year: b.year, month: b.month + 1, day: b.date };
}

/** BS (y, m 1-12, d) -> AD calendar date */
export function bsToAd(y: number, m: number, d: number): { year: number; month: number; day: number } {
  const a = new NepaliDate(y, m - 1, d).getAD();
  return { year: a.year, month: a.month + 1, day: a.date };
}

export function bsOf(ms: number): BS | null {
  try {
    const dt = new Date(ms);
    return adToBs(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
  } catch {
    return null; // outside the converter's table
  }
}

export function monthName(m: number, lang: Lang): string {
  return MONTHS[lang][m - 1];
}

/** "२०८१ मंसिर ५" / "5 Mangsir 2081" */
export function formatDate(ms: number, lang: Lang): string {
  const b = bsOf(ms);
  if (!b) return new Date(ms).toISOString().slice(0, 10);
  return lang === 'ne'
    ? `${digits(b.year, 'ne')} ${monthName(b.month, 'ne')} ${digits(b.day, 'ne')}`
    : `${b.day} ${monthName(b.month, 'en')} ${b.year}`;
}

/** "२०८१/०८/०५" — compact, for statement lines */
export function formatNumericDate(ms: number, lang: Lang): string {
  const b = bsOf(ms);
  if (!b) return new Date(ms).toISOString().slice(0, 10);
  const p = (n: number) => String(n).padStart(2, '0');
  return digits(`${b.year}/${p(b.month)}/${p(b.day)}`, lang);
}

const sameDay = (a: BS, b: BS) => a.year === b.year && a.month === b.month && a.day === b.day;

/** For lists: आज / हिजो / मंसिर ५ / २०८०/१२/३० */
export function formatShortDate(ms: number, lang: Lang, now = Date.now()): string {
  const b = bsOf(ms);
  const n = bsOf(now);
  const y = bsOf(now - 86_400_000);
  if (!b || !n || !y) return formatDate(ms, lang);
  if (sameDay(b, n)) return lang === 'ne' ? 'आज' : 'Today';
  if (sameDay(b, y)) return lang === 'ne' ? 'हिजो' : 'Yesterday';
  if (b.year === n.year) return lang === 'ne' ? `${monthName(b.month, 'ne')} ${digits(b.day, 'ne')}` : `${b.day} ${monthName(b.month, 'en')}`;
  return formatNumericDate(ms, lang);
}
