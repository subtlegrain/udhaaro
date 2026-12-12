// IndexedDB via idb, with an in-memory fallback (private mode, sandboxed iframes, old WebViews).
import { openDB, type IDBPDatabase } from 'idb';
import type { Customer, Entry, Settings } from './core/types';
import { DEFAULT_SETTINGS } from './core/types';

export interface Snapshot {
  customers: Customer[];
  entries: Entry[];
  settings: Settings;
}

interface Backend {
  loadAll(): Promise<Snapshot>;
  putCustomer(c: Customer): Promise<void>;
  putEntries(es: Entry[]): Promise<void>;
  putSettings(s: Settings): Promise<void>;
  replaceAll(s: Snapshot): Promise<void>;
}

function memoryBackend(): Backend {
  let snap: Snapshot = { customers: [], entries: [], settings: { ...DEFAULT_SETTINGS } };
  return {
    async loadAll() { return structuredClone(snap); },
    async putCustomer(c) { snap.customers = [...snap.customers.filter((x) => x.id !== c.id), c]; },
    async putEntries(es) {
      const ids = new Set(es.map((e) => e.id));
      snap.entries = [...snap.entries.filter((x) => !ids.has(x.id)), ...es];
    },
    async putSettings(s) { snap.settings = s; },
    async replaceAll(s) { snap = structuredClone(s); },
  };
}

function idbBackend(db: IDBPDatabase): Backend {
  return {
    async loadAll() {
      const [customers, entries, settings] = await Promise.all([
        db.getAll('customers') as Promise<Customer[]>,
        db.getAll('entries') as Promise<Entry[]>,
        db.get('kv', 'settings') as Promise<Settings | undefined>,
      ]);
      return { customers, entries, settings: { ...DEFAULT_SETTINGS, ...settings } };
    },
    async putCustomer(c) { await db.put('customers', c); },
    async putEntries(es) {
      const tx = db.transaction('entries', 'readwrite');
      await Promise.all([...es.map((e) => tx.store.put(e)), tx.done]);
    },
    async putSettings(s) { await db.put('kv', s, 'settings'); },
    async replaceAll(s) {
      const tx = db.transaction(['customers', 'entries', 'kv'], 'readwrite');
      const cs = tx.objectStore('customers');
      const es = tx.objectStore('entries');
      await cs.clear();
      await es.clear();
      for (const c of s.customers) await cs.put(c);
      for (const e of s.entries) await es.put(e);
      await tx.objectStore('kv').put(s.settings, 'settings');
      await tx.done;
    },
  };
}

export let persistent = false;

export async function openStore(): Promise<Backend> {
  try {
    if (!('indexedDB' in globalThis)) throw new Error('no indexedDB');
    const db = await openDB('udhaaro', 1, {
      // another tab wants to upgrade: let it, and reload into the new version
      blocking() { db.close(); location.reload(); },
      upgrade(db) {
        db.createObjectStore('customers', { keyPath: 'id' });
        const es = db.createObjectStore('entries', { keyPath: 'id' });
        es.createIndex('customerId', 'customerId');
        db.createObjectStore('kv');
      },
    });
    persistent = true;
    // Ask the browser not to evict the book. Never awaited: some browsers sit on this promise.
    try { navigator.storage?.persist?.().catch(() => {}); } catch { /* best effort */ }
    return idbBackend(db);
  } catch (err) {
    console.warn('IndexedDB unavailable, keeping data in memory only', err);
    persistent = false;
    return memoryBackend();
  }
}

export type Store = Backend;
