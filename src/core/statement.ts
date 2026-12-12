// What the customer sees: the current stretch of the account, in words that read well in Viber.
import { byTime, isLive } from './ledger';
import { formatPaisa, type Lang } from './format';
import { formatDate, formatNumericDate } from './dates';
import { translate } from './i18n';
import type { Customer, Entry, Settings } from './types';

export const MAX_LINES = 12;
const DAY = 86_400_000;

export interface StatementLine {
  entry: Entry;
  struck: boolean;
}

export interface Statement {
  customer: Customer;
  shopName: string;
  qrLabel: string;
  asOf: number;
  /** when the shown stretch starts, and whether that's because the account was settled then */
  sinceAt?: number;
  sinceSettled: boolean;
  /** balance before the first shown line: an advance carried in (negative) and/or lines cut for length */
  broughtForward: number;
  lines: StatementLine[];
  /** credit and payment of the shown live lines */
  totalCredit: number;
  totalPayment: number;
  balance: number;
}

/** Corrections and slips caught within a day are her own business; the customer sees the final book. */
export function shownToCustomer(e: Entry): boolean {
  if (isLive(e)) return true;
  if (e.voidReason === 'edit') return false;
  if (e.voidReason === 'undo' && e.voidedAt! - e.createdAt < DAY) return false;
  return true;
}

/**
 * Lines since the balance last went from nothing (or an advance) into owing, so a long-settled history
 * doesn't drown the current amount. An advance at that moment is carried in as the opening line.
 */
export function buildStatement(customer: Customer, all: Entry[], settings: Pick<Settings, 'shopName' | 'qrLabel'>, asOf = Date.now()): Statement {
  const mine = all.filter((e) => e.customerId === customer.id).sort(byTime);
  const live = mine.filter(isLive);
  let run = 0;
  let startIdx = 0;
  let carried = 0;
  live.forEach((e, i) => {
    const prev = run;
    run += e.kind === 'credit' ? e.paisa : -e.paisa;
    if (prev <= 0 && run > 0) { startIdx = i; carried = prev; }
  });
  const balance = run;
  const first = live[startIdx];
  const fromAt = first ? first.at : -Infinity;
  const startSet = new Set(live.slice(startIdx).map((e) => e.id));
  let period = mine.filter((e) => (isLive(e) ? startSet.has(e.id) : e.at >= fromAt && shownToCustomer(e)));
  let broughtForward = carried;
  if (period.length > MAX_LINES) {
    const cut = period.slice(0, period.length - MAX_LINES);
    for (const e of cut) if (isLive(e)) broughtForward += e.kind === 'credit' ? e.paisa : -e.paisa;
    period = period.slice(-MAX_LINES);
  }
  let totalCredit = 0;
  let totalPayment = 0;
  for (const e of period) if (isLive(e)) e.kind === 'credit' ? (totalCredit += e.paisa) : (totalPayment += e.paisa);
  const settledEntry = startIdx > 0 ? live[startIdx - 1] : undefined;
  return {
    customer,
    shopName: settings.shopName ?? '',
    qrLabel: settings.qrLabel ?? '',
    asOf,
    sinceAt: settledEntry?.at ?? first?.at,
    sinceSettled: !!settledEntry && carried === 0,
    broughtForward,
    lines: period.map((entry) => ({ entry, struck: !isLive(entry) })),
    totalCredit,
    totalPayment,
    balance,
  };
}

type T = (k: Parameters<typeof translate>[1], v?: Record<string, string>) => string;
const tr = (lang: Lang): T => (k, v) => translate(lang, k, v);

export function balanceLine(s: Statement, lang: Lang): string {
  const t = tr(lang);
  if (s.balance > 0) return t('stmt.balance', { amt: formatPaisa(s.balance, lang) });
  if (s.balance < 0) return t('stmt.advance', { amt: formatPaisa(-s.balance, lang) });
  return t('stmt.settled');
}

export function periodLine(s: Statement, lang: Lang): string {
  if (s.sinceAt === undefined) return '';
  return tr(lang)(s.sinceSettled ? 'stmt.since' : 'stmt.sinceFirst', { date: formatDate(s.sinceAt, lang) });
}

export function broughtLabel(s: Statement, lang: Lang): string {
  return translate(lang, s.broughtForward < 0 ? 'stmt.broughtAdvance' : 'stmt.broughtForward');
}

export function totalsLine(s: Statement, lang: Lang): string {
  return tr(lang)('stmt.totals', { c: formatPaisa(s.totalCredit, lang), p: formatPaisa(s.totalPayment, lang) });
}

/** Plain text for Viber/WhatsApp: *bold* and ~strike~ render in both. */
export function statementText(s: Statement, lang: Lang): string {
  const t = tr(lang);
  const out: string[] = [];
  if (s.shopName) out.push(`*${s.shopName}*`);
  out.push(t('stmt.heading', { name: s.customer.name }));
  const period = periodLine(s, lang);
  if (period) out.push(period);
  out.push(t('stmt.on', { date: formatDate(s.asOf, lang) }));
  out.push('');
  if (s.broughtForward) out.push(`${broughtLabel(s, lang)} · ${formatPaisa(Math.abs(s.broughtForward), lang)}`);
  for (const { entry: e, struck } of s.lines) {
    const verb = e.kind === 'credit' ? translate(lang, 'verb.credit') : translate(lang, 'verb.payment');
    const amt = (e.kind === 'credit' ? '+' : '−') + formatPaisa(e.paisa, lang);
    let line = `${formatNumericDate(e.at, lang)} · ${verb} ${amt}${e.note ? ' · ' + e.note : ''}`;
    if (struck) line = `~${line}~ (${t('stmt.struck')})`;
    out.push(line);
  }
  out.push('');
  out.push(totalsLine(s, lang));
  out.push(`*${balanceLine(s, lang)}*`);
  if (s.qrLabel && s.balance > 0) out.push(t('stmt.payLabel', { label: s.qrLabel }));
  out.push(t('stmt.thanks'));
  return out.join('\n');
}
