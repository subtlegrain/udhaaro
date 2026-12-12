import { describe, expect, it } from 'vitest';
import { balanceOf, DAY, editEntry, lastUndoable, makeEntry, notPaidIn, sortByRecency, totalReceivable, voidEntry, withRunning } from '../src/core/ledger';
import { parseToPaisa } from '../src/core/format';
import type { Customer } from '../src/core/types';

const T0 = Date.UTC(2025, 0, 1);
const cust = (id: string, name: string, createdAt = T0): Customer => ({ id, name, phone: '', createdAt });

describe('balance arithmetic in paisa', () => {
  it('500 credit, 200 payment leaves 300', () => {
    const es = [makeEntry('a', 'credit', 50000, '', T0), makeEntry('a', 'payment', 20000, '', T0 + 1)];
    expect(balanceOf(es)).toBe(30000);
  });
  it('has no float drift: 0.10 + 0.20 three hundred times', () => {
    const es = [];
    for (let i = 0; i < 300; i++) {
      es.push(makeEntry('a', 'credit', parseToPaisa('0.10')!, '', T0 + i));
      es.push(makeEntry('a', 'credit', parseToPaisa('0.20')!, '', T0 + i));
    }
    expect(balanceOf(es)).toBe(9000);
  });
  it('struck-out rows do not count', () => {
    const a = makeEntry('a', 'credit', 50000, '', T0);
    const b = makeEntry('a', 'credit', 99900, '', T0 + 1);
    expect(balanceOf([a, voidEntry(b, 'undo', T0 + 2)])).toBe(50000);
  });
  it('rejects zero, negative and fractional paisa', () => {
    expect(() => makeEntry('a', 'credit', 0)).toThrow();
    expect(() => makeEntry('a', 'credit', -5)).toThrow();
    expect(() => makeEntry('a', 'credit', 1.5)).toThrow();
  });
  it('total receivable ignores advance payments', () => {
    const es = [makeEntry('a', 'credit', 435000, '', T0), makeEntry('b', 'payment', 10000, '', T0), makeEntry('c', 'credit', 5, '', T0)];
    expect(totalReceivable(es)).toBe(435005);
  });
  it('running balance carries through struck rows', () => {
    const a = makeEntry('a', 'credit', 50000, '', T0);
    const b = voidEntry(makeEntry('a', 'credit', 70000, '', T0 + 1), 'undo');
    const c = makeEntry('a', 'payment', 20000, '', T0 + 2);
    expect(withRunning([c, b, a]).map((r) => r.after)).toEqual([50000, 50000, 30000]);
  });
});

describe('undo and edit keep history', () => {
  it('undo strikes the most recently written live row', () => {
    const a = makeEntry('a', 'credit', 100, '', T0, T0);
    const b = makeEntry('a', 'payment', 50, '', T0 + 10, T0 - DAY); // back-dated, but written last
    expect(lastUndoable([a, b], 'a')!.id).toBe(b.id);
    expect(lastUndoable([a, voidEntry(b, 'undo')], 'a')!.id).toBe(a.id);
    expect(lastUndoable([], 'a')).toBeUndefined();
  });
  it('edit strikes the old row and links the new one', () => {
    const a = makeEntry('a', 'credit', 50000, 'चामल', T0);
    const [old, next] = editEntry(a, { paisa: 45000 }, T0 + 5);
    expect(old.voidedAt).toBe(T0 + 5);
    expect(old.voidReason).toBe('edit');
    expect(next.editOf).toBe(a.id);
    expect(next.at).toBe(a.at);
    expect(next.note).toBe('चामल');
    expect(balanceOf([old, next])).toBe(45000);
  });
});

describe('lists', () => {
  it('sorts by most recent activity', () => {
    const cs = [cust('a', 'A', T0), cust('b', 'B', T0 + 1), cust('c', 'C', T0 + 2)];
    const es = [makeEntry('a', 'credit', 100, '', T0 + 100)];
    expect(sortByRecency(cs, es).map((c) => c.id)).toEqual(['a', 'c', 'b']);
  });
  it('not paid in N days', () => {
    const now = T0 + 40 * DAY;
    const cs = [cust('a', 'A'), cust('b', 'B'), cust('c', 'C'), cust('d', 'D')];
    const es = [
      makeEntry('a', 'credit', 100, '', T0), // never paid, 40 days
      makeEntry('b', 'credit', 100, '', T0),
      makeEntry('b', 'payment', 50, '', T0 + 35 * DAY), // paid 5 days ago
      makeEntry('c', 'credit', 100, '', T0),
      makeEntry('c', 'payment', 100, '', T0 + DAY), // settled
      makeEntry('d', 'credit', 900, '', T0 + 5 * DAY), // 35 days
    ];
    const r = notPaidIn(cs, es, 30, now);
    expect(r.map((o) => [o.customer.id, o.days])).toEqual([['a', 40], ['d', 35]]);
  });
});

describe('overpayment', () => {
  it('goes negative, is not counted as receivable, and is never overdue', () => {
    const es = [makeEntry('a', 'credit', 30000, '', T0), makeEntry('a', 'payment', 50000, '', T0 + 1)];
    expect(balanceOf(es)).toBe(-20000);
    expect(totalReceivable(es)).toBe(0);
    expect(notPaidIn([cust('a', 'A')], es, 1, T0 + 90 * DAY)).toEqual([]);
    es.push(makeEntry('a', 'credit', 70000, '', T0 + 2));
    expect(balanceOf(es)).toBe(50000);
  });
});
