// Backups: a JSON file, or the same thing squeezed into a text code with lz-string.
import LZString from 'lz-string';
import type { Customer, Entry, Settings } from './types';
import { DEFAULT_SETTINGS } from './types';

export interface Backup {
  app: 'udhaaro';
  v: 1;
  exportedAt: number;
  customers: Customer[];
  entries: Entry[];
  settings: Settings;
}

export const CODE_PREFIX = 'UDHAARO1:';
/** Roughly what a phone camera still reads reliably from a screen. */
export const QR_MAX_CHARS = 2048;

export function makeBackup(data: { customers: Customer[]; entries: Entry[]; settings: Settings }, now = Date.now()): Backup {
  return { app: 'udhaaro', v: 1, exportedAt: now, customers: data.customers, entries: data.entries, settings: data.settings };
}

const isStr = (x: unknown): x is string => typeof x === 'string';
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

export function validate(raw: unknown): Backup {
  const b = raw as Partial<Backup>;
  if (!b || b.app !== 'udhaaro' || b.v !== 1) throw new Error('not an udhaaro backup');
  if (!Array.isArray(b.customers) || !Array.isArray(b.entries)) throw new Error('missing lists');
  const ids = new Set<string>();
  for (const c of b.customers) {
    if (!c || !isStr(c.id) || !isStr(c.name) || !isNum(c.createdAt)) throw new Error('bad customer');
    if (c.phone !== undefined && !isStr(c.phone)) throw new Error('bad phone');
    if (c.photo !== undefined && !(isStr(c.photo) && c.photo.startsWith('data:image/'))) throw new Error('bad photo');
    ids.add(c.id);
  }
  for (const e of b.entries) {
    if (!e || !isStr(e.id) || !isStr(e.customerId) || !ids.has(e.customerId)) throw new Error('bad entry');
    if (e.kind !== 'credit' && e.kind !== 'payment') throw new Error('bad kind');
    if (!Number.isSafeInteger(e.paisa) || e.paisa <= 0) throw new Error('bad amount');
    if (!isNum(e.at) || !isNum(e.createdAt)) throw new Error('bad time');
  }
  const s = { ...DEFAULT_SETTINGS, ...(b.settings ?? {}) } as Settings;
  if (s.qrImage !== undefined && !(isStr(s.qrImage) && s.qrImage.startsWith('data:image/'))) delete s.qrImage;
  if (s.lang !== 'ne' && s.lang !== 'en') s.lang = 'ne';
  return {
    app: 'udhaaro',
    v: 1,
    exportedAt: isNum(b.exportedAt) ? b.exportedAt : 0,
    customers: b.customers.map((c) => ({ ...c, phone: c.phone ?? '' })),
    entries: b.entries,
    settings: s,
  };
}

export function toJson(b: Backup): string {
  return JSON.stringify(b);
}

export function fromJson(text: string): Backup {
  return validate(JSON.parse(text));
}

export function toCode(b: Backup): string {
  return CODE_PREFIX + LZString.compressToEncodedURIComponent(toJson(b));
}

export function fromCode(code: string): Backup {
  const c = code.trim().replace(/\s+/g, '');
  if (!c.startsWith(CODE_PREFIX)) throw new Error('not a backup code');
  const json = LZString.decompressFromEncodedURIComponent(c.slice(CODE_PREFIX.length));
  if (!json) throw new Error('code damaged');
  return fromJson(json);
}

export function fitsInQr(code: string): boolean {
  return code.length <= QR_MAX_CHARS;
}
