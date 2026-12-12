import type { Customer, Entry, Kind } from './types';

export const DAY = 86_400_000;

export function uid(): string {
  const r = (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36));
  return r.replace(/-/g, '').slice(0, 16);
}

export const isLive = (e: Entry) => !e.voidedAt;

/** Running balance in paisa: what the customer owes the shop. Only live rows count. */
export function balanceOf(entries: Entry[]): number {
  let b = 0;
  for (const e of entries) {
    if (!isLive(e)) continue;
    if (!Number.isSafeInteger(e.paisa) || e.paisa <= 0) throw new Error('bad amount ' + e.paisa);
    b += e.kind === 'credit' ? e.paisa : -e.paisa;
  }
  return b;
}

export function entriesFor(all: Entry[], customerId: string): Entry[] {
  return all.filter((e) => e.customerId === customerId).sort(byTime);
}

export function byTime(a: Entry, b: Entry): number {
  return a.at - b.at || a.createdAt - b.createdAt;
}

export function balances(entries: Entry[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const e of entries) {
    if (!isLive(e)) continue;
    m.set(e.customerId, (m.get(e.customerId) ?? 0) + (e.kind === 'credit' ? e.paisa : -e.paisa));
  }
  return m;
}

/** Sum of everyone who owes the shop (advance payments don't cancel other people's debts). */
export function totalReceivable(entries: Entry[]): number {
  let t = 0;
  for (const v of balances(entries).values()) if (v > 0) t += v;
  return t;
}

/** Rows with a running balance after each live row; struck rows carry the balance unchanged. */
export function withRunning(entries: Entry[]): { entry: Entry; after: number }[] {
  let b = 0;
  return [...entries].sort(byTime).map((entry) => {
    if (isLive(entry)) b += entry.kind === 'credit' ? entry.paisa : -entry.paisa;
    return { entry, after: b };
  });
}

export function makeEntry(customerId: string, kind: Kind, paisa: number, note = '', now = Date.now(), at = now): Entry {
  if (!Number.isSafeInteger(paisa) || paisa <= 0) throw new Error('amount must be positive paisa');
  return { id: uid(), customerId, kind, paisa, note: note.trim(), at, createdAt: now };
}

/** The entry "undo" would strike out: the most recently written live row for this customer. */
export function lastUndoable(entries: Entry[], customerId: string): Entry | undefined {
  let best: Entry | undefined;
  for (const e of entries) {
    if (e.customerId !== customerId || !isLive(e)) continue;
    if (!best || e.createdAt > best.createdAt) best = e;
  }
  return best;
}

export function voidEntry(e: Entry, reason: 'undo' | 'edit', now = Date.now()): Entry {
  return { ...e, voidedAt: now, voidReason: reason };
}

/** Editing never overwrites: the old row is struck out and a new row points back at it. */
export function editEntry(old: Entry, patch: { paisa?: number; note?: string; kind?: Kind }, now = Date.now()): [Entry, Entry] {
  const next = makeEntry(old.customerId, patch.kind ?? old.kind, patch.paisa ?? old.paisa, patch.note ?? old.note, now, old.at);
  next.editOf = old.id;
  return [voidEntry(old, 'edit', now), next];
}

export function lastActivity(c: Customer, entries: Entry[]): number {
  let t = c.createdAt;
  for (const e of entries) if (e.customerId === c.id && e.createdAt > t) t = e.createdAt;
  return t;
}

export function sortByRecency(customers: Customer[], entries: Entry[]): Customer[] {
  const last = new Map<string, number>();
  for (const c of customers) last.set(c.id, c.createdAt);
  for (const e of entries) {
    const v = last.get(e.customerId);
    if (v !== undefined && e.createdAt > v) last.set(e.customerId, e.createdAt);
  }
  return [...customers].sort((a, b) => last.get(b.id)! - last.get(a.id)!);
}

export interface Overdue {
  customer: Customer;
  balance: number;
  /** days since the last payment, or since the oldest credit if never paid */
  days: number;
  lastPaidAt?: number;
}

/** "Not paid in N days": owes money and no payment for at least N days. */
export function notPaidIn(customers: Customer[], entries: Entry[], days: number, now = Date.now()): Overdue[] {
  const bal = balances(entries);
  const out: Overdue[] = [];
  for (const c of customers) {
    const b = bal.get(c.id) ?? 0;
    if (b <= 0) continue;
    const mine = entries.filter((e) => e.customerId === c.id && isLive(e));
    const pays = mine.filter((e) => e.kind === 'payment').map((e) => e.at);
    const lastPaidAt = pays.length ? Math.max(...pays) : undefined;
    const since = lastPaidAt ?? Math.min(...mine.filter((e) => e.kind === 'credit').map((e) => e.at));
    const d = Math.floor((now - since) / DAY);
    if (d >= days) out.push({ customer: c, balance: b, days: d, lastPaidAt });
  }
  return out.sort((a, b) => b.days - a.days || b.balance - a.balance);
}
