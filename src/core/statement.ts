// What the customer sees: the current stretch of the account, in words that read well in Viber.
import { byTime, isLive } from './ledger';
import { formatPaisa, type Lang } from './format';
import { formatDate, formatNumericDate } from './dates';
import { translate } from './i18n';
import type { Customer, Entry, Settings } from './types';

export const MAX_LINES = 20;

export interface StatementLine {
  entry: Entry;
  struck: boolean;
}

export interface Statement {
  customer: Customer;
  shopName: string;
  qrLabel: string;
  asOf: number;
  /** balance before the first shown line (0 unless the list was cut short) */
  broughtForward: number;
  lines: StatementLine[];
  balance: number;
}

/**
 * Lines since the account last stood at zero, so a long-settled history doesn't drown the current amount.
 * Struck-out lines inside that stretch stay in, crossed out, so corrections are visible to both sides.
 */
export function buildStatement(customer: Customer, all: Entry[], settings: Pick<Settings, 'shopName' | 'qrLabel'>, asOf = Date.now()): Statement {
  const mine = all.filter((e) => e.customerId === customer.id).sort(byTime);
  const live = mine.filter(isLive);
  let run = 0;
  const zeros: number[] = [];
  live.forEach((e, i) => {
    run += e.kind === 'credit' ? e.paisa : -e.paisa;
    if (run === 0) zeros.push(i);
  });
  const balance = run;
  let startIdx = 0;
  if (balance !== 0 && zeros.length) startIdx = zeros[zeros.length - 1] + 1;
  if (balance === 0 && zeros.length >= 2) startIdx = zeros[zeros.length - 2] + 1;
  const firstLive = live[startIdx];
  const fromAt = firstLive ? firstLive.at : -Infinity;
  let period = mine.filter((e) => e.at >= fromAt && (isLive(e) ? live.indexOf(e) >= startIdx : true));
  let broughtForward = 0;
  if (period.length > MAX_LINES) {
    const cut = period.slice(0, period.length - MAX_LINES);
    for (const e of cut) if (isLive(e)) broughtForward += e.kind === 'credit' ? e.paisa : -e.paisa;
    period = period.slice(-MAX_LINES);
  }
  return {
    customer,
    shopName: settings.shopName ?? '',
    qrLabel: settings.qrLabel ?? '',
    asOf,
    broughtForward,
    lines: period.map((entry) => ({ entry, struck: !isLive(entry) })),
    balance,
  };
}

export function balanceLine(s: Statement, lang: Lang): string {
  const t = (k: Parameters<typeof translate>[1], v?: Record<string, string>) => translate(lang, k, v);
  if (s.balance > 0) return t('stmt.balance', { amt: formatPaisa(s.balance, lang) });
  if (s.balance < 0) return t('stmt.advance', { amt: formatPaisa(-s.balance, lang) });
  return t('stmt.settled');
}

/** Plain text for Viber/WhatsApp: *bold* and ~strike~ render in both. */
export function statementText(s: Statement, lang: Lang): string {
  const t = (k: Parameters<typeof translate>[1], v?: Record<string, string>) => translate(lang, k, v);
  const out: string[] = [];
  if (s.shopName) out.push(`*${s.shopName}*`);
  out.push(t('stmt.heading', { name: s.customer.name }));
  out.push(t('stmt.on', { date: formatDate(s.asOf, lang) }));
  out.push('');
  if (s.broughtForward) out.push(`${t('stmt.broughtForward')} · ${formatPaisa(s.broughtForward, lang)}`);
  for (const { entry: e, struck } of s.lines) {
    const verb = e.kind === 'credit' ? translate(lang, 'verb.credit') : translate(lang, 'verb.payment');
    const amt = (e.kind === 'credit' ? '+' : '−') + formatPaisa(e.paisa, lang);
    let line = `${formatNumericDate(e.at, lang)} · ${verb} ${amt}${e.note ? ' · ' + e.note : ''}`;
    if (struck) line = `~${line}~ (${t('stmt.struck')})`;
    out.push(line);
  }
  out.push('');
  out.push(`*${balanceLine(s, lang)}*`);
  if (s.qrLabel && s.balance > 0) out.push(t('stmt.payLabel', { label: s.qrLabel }));
  out.push(t('stmt.thanks'));
  return out.join('\n');
}
