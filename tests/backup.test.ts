import { describe, expect, it } from 'vitest';
import { fitsInQr, fromCode, fromJson, makeBackup, toCode, toJson } from '../src/core/backup';
import { makeEntry, voidEntry, balanceOf } from '../src/core/ledger';
import { DEFAULT_SETTINGS, type Customer } from '../src/core/types';

const c: Customer = { id: 'c1', name: 'राम', phone: '98', createdAt: 1 };
const data = () => ({
  customers: [c],
  entries: [makeEntry('c1', 'credit', 50000, 'चामल', 10, 10), voidEntry(makeEntry('c1', 'credit', 999, '', 11, 11), 'undo', 12), makeEntry('c1', 'payment', 20000, '', 13, 13)],
  settings: { ...DEFAULT_SETTINGS, shopName: 'पसल' },
});

describe('backup', () => {
  it('JSON round-trips including struck rows', () => {
    const b = makeBackup(data(), 100);
    const back = fromJson(toJson(b));
    expect(back).toEqual(b);
    expect(balanceOf(back.entries)).toBe(30000);
  });
  it('text code round-trips and is shorter than JSON', () => {
    const b = makeBackup(data(), 100);
    const code = toCode(b);
    expect(code.startsWith('UDHAARO1:')).toBe(true);
    expect(code.length).toBeLessThan(toJson(b).length);
    expect(fromCode('  ' + code.slice(0, 20) + '\n' + code.slice(20) + ' ')).toEqual(b);
    expect(fitsInQr(code)).toBe(true);
  });
  it('a large book is honestly too big for a QR', () => {
    const d = data();
    for (let i = 0; i < 400; i++) d.entries.push(makeEntry('c1', 'credit', 100 + i, 'सामान ' + i, 20 + i, 20 + i));
    expect(fitsInQr(toCode(makeBackup(d)))).toBe(false);
  });
  it('rejects junk and tampered data', () => {
    expect(() => fromJson('{}')).toThrow();
    expect(() => fromCode('hello')).toThrow();
    expect(() => fromCode('UDHAARO1:@@@')).toThrow();
    const b = makeBackup(data());
    expect(() => fromJson(JSON.stringify({ ...b, entries: [{ ...b.entries[0], paisa: 1.5 }] }))).toThrow();
    expect(() => fromJson(JSON.stringify({ ...b, entries: [{ ...b.entries[0], customerId: 'ghost' }] }))).toThrow();
    expect(() => fromJson(JSON.stringify({ ...b, entries: [{ ...b.entries[0], kind: 'interest' }] }))).toThrow();
  });
});
