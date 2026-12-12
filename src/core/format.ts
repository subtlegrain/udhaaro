// One place for numbers: Devanagari digits, lakh/crore grouping, integer paisa.
export type Lang = 'ne' | 'en';

const DEV = '०१२३४५६७८९';

export function toDevanagariDigits(s: string): string {
  return s.replace(/[0-9]/g, (d) => DEV[Number(d)]);
}

export function toAsciiDigits(s: string): string {
  return s.replace(/[०-९]/g, (d) => String(DEV.indexOf(d)));
}

/** Group an integer string the South-Asian way: 1,23,45,678 */
export function groupLakh(n: number | bigint): string {
  const neg = n < 0;
  const s = (neg ? -n : n).toString();
  if (s.length <= 3) return (neg ? '-' : '') + s;
  const last3 = s.slice(-3);
  let rest = s.slice(0, -3);
  const parts: string[] = [];
  while (rest.length > 2) {
    parts.unshift(rest.slice(-2));
    rest = rest.slice(0, -2);
  }
  if (rest) parts.unshift(rest);
  return (neg ? '-' : '') + parts.join(',') + ',' + last3;
}

export function formatNumber(n: number, lang: Lang): string {
  const s = groupLakh(Math.trunc(n));
  return lang === 'ne' ? toDevanagariDigits(s) : s;
}

/** Digits only (no grouping) in the language's script, e.g. for dates. */
export function digits(n: number | string, lang: Lang): string {
  const s = String(n);
  return lang === 'ne' ? toDevanagariDigits(s) : s;
}

/** 435000 paisa -> "रु ४,३५०" / "Rs 4,350"; non-zero paisa shown as .50 */
export function formatPaisa(paisa: number, lang: Lang, opts: { sign?: boolean; prefix?: boolean } = {}): string {
  if (!Number.isInteger(paisa)) throw new Error('paisa must be an integer');
  const neg = paisa < 0;
  const abs = Math.abs(paisa);
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  let s = groupLakh(rupees);
  if (rem) s += '.' + String(rem).padStart(2, '0');
  if (lang === 'ne') s = toDevanagariDigits(s);
  const prefix = opts.prefix === false ? '' : currencyPrefix(lang);
  const sign = neg ? '−' : opts.sign ? '+' : '';
  return sign + prefix + s;
}

/** Parse what the keypad (or a person) typed into integer paisa. Accepts Devanagari digits, commas, one decimal point. */
export function parseToPaisa(input: string): number | null {
  const s = toAsciiDigits(input).replace(/[,\s]/g, '').replace(/^(रु|rs\.?)/i, '');
  if (!/^\d{1,9}(\.\d{0,2})?$/.test(s)) return null;
  const [r, p = ''] = s.split('.');
  const paisa = Number(r) * 100 + Number((p + '00').slice(0, 2));
  return Number.isSafeInteger(paisa) ? paisa : null;
}

export function currencyPrefix(lang: Lang): string {
  return lang === 'ne' ? 'रु ' : 'Rs ';
}
