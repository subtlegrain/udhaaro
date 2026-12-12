import { useEffect, useState } from 'preact/hooks';
import type { Customer, Entry, Kind, Settings } from './core/types';
import { DEFAULT_SETTINGS } from './core/types';
import { editEntry, lastUndoable, makeEntry, uid, voidEntry } from './core/ledger';
import { translate, type Key } from './core/i18n';
import { openStore, persistent, type Snapshot, type Store } from './store';

export type Screen =
  | { name: 'home' }
  | { name: 'overdue' }
  | { name: 'customer'; id: string }
  | { name: 'addCustomer'; prefill?: string; editId?: string }
  | { name: 'pad'; id: string; kind: Kind; editId?: string }
  | { name: 'settings' };

export interface Toast { text: string; undoEntryId?: string; at: number }

interface AppState {
  ready: boolean;
  persistent: boolean;
  customers: Customer[];
  entries: Entry[];
  settings: Settings;
  stack: Screen[];
  toast?: Toast;
}

export const state: AppState = {
  ready: false,
  persistent: true,
  customers: [],
  entries: [],
  settings: { ...DEFAULT_SETTINGS },
  stack: [{ name: 'home' }],
};

let store: Store;
const listeners = new Set<() => void>();
let version = 0;
function emit() {
  version++;
  for (const l of listeners) l();
}

export function useApp(): AppState {
  const [, set] = useState(0);
  const seen = version;
  useEffect(() => {
    const l = () => set((n) => n + 1);
    listeners.add(l);
    // Effects run after paint; if boot (or anything) emitted in between, catch up now.
    if (version !== seen) l();
    return () => { listeners.delete(l); };
  }, []);
  return state;
}

export function t(key: Key, vars?: Record<string, string | number>) {
  return translate(state.settings.lang, key, vars);
}

async function safe(p: Promise<void>) {
  try { await p; } catch (err) { console.warn('save failed', err); }
}

export async function boot() {
  store = await openStore();
  const snap = await store.loadAll();
  state.customers = snap.customers;
  state.entries = snap.entries;
  state.settings = snap.settings;
  state.persistent = persistent;
  state.ready = true;
  applySettingsToDocument();
  // Back button on Android closes the top screen instead of leaving the app.
  addEventListener('popstate', () => {
    if (state.stack.length > 1) { state.stack.pop(); emit(); }
  });
  emit();
}

export function applySettingsToDocument() {
  document.documentElement.lang = state.settings.lang;
  document.documentElement.classList.toggle('big', state.settings.bigText);
}

// ---------- navigation ----------
export const current = () => state.stack[state.stack.length - 1];
export function go(s: Screen) {
  state.toast = undefined; // never let a toast cover the next screen's keypad
  state.stack.push(s);
  try { history.pushState({ d: state.stack.length }, ''); } catch { /* sandboxed */ }
  emit();
  scrollTo(0, 0);
}
export function back() {
  if (state.stack.length <= 1) return;
  try { history.back(); } catch { state.stack.pop(); emit(); }
}
export function replace(s: Screen) {
  state.stack[state.stack.length - 1] = s;
  emit();
}

// ---------- toast ----------
let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function toast(text: string, undoEntryId?: string) {
  state.toast = { text, undoEntryId, at: Date.now() };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { state.toast = undefined; emit(); }, undoEntryId ? 7000 : 3500);
  emit();
}
export function dismissToast() { state.toast = undefined; emit(); }

// ---------- data ----------
export async function addCustomer(name: string, phone: string, photo?: string): Promise<Customer> {
  const c: Customer = { id: uid(), name: name.trim(), phone: phone.trim(), photo, createdAt: Date.now() };
  state.customers = [...state.customers, c];
  emit();
  await safe(store.putCustomer(c));
  return c;
}

export async function updateCustomer(c: Customer) {
  state.customers = state.customers.map((x) => (x.id === c.id ? c : x));
  emit();
  await safe(store.putCustomer(c));
}

export async function addEntry(customerId: string, kind: Kind, paisa: number, note: string, at?: number): Promise<Entry> {
  const now = Date.now();
  const e = makeEntry(customerId, kind, paisa, note, now, at ?? now);
  state.entries = [...state.entries, e];
  emit();
  await safe(store.putEntries([e]));
  return e;
}

export async function strikeEntry(id: string) {
  const e = state.entries.find((x) => x.id === id);
  if (!e || e.voidedAt) return;
  const v = voidEntry(e, 'undo');
  state.entries = state.entries.map((x) => (x.id === id ? v : x));
  emit();
  await safe(store.putEntries([v]));
}

export async function strikeLast(customerId: string) {
  const e = lastUndoable(state.entries, customerId);
  if (e) await strikeEntry(e.id);
}

export async function correctEntry(id: string, patch: { paisa?: number; note?: string }) {
  const e = state.entries.find((x) => x.id === id);
  if (!e || e.voidedAt) return;
  const [old, next] = editEntry(e, patch);
  state.entries = [...state.entries.map((x) => (x.id === id ? old : x)), next];
  emit();
  await safe(store.putEntries([old, next]));
}

export async function saveSettings(patch: Partial<Settings>) {
  state.settings = { ...state.settings, ...patch };
  applySettingsToDocument();
  emit();
  await safe(store.putSettings(state.settings));
}

export async function replaceAll(snap: Snapshot) {
  state.customers = snap.customers;
  state.entries = snap.entries;
  state.settings = { ...DEFAULT_SETTINGS, ...snap.settings };
  applySettingsToDocument();
  state.stack = [{ name: 'home' }];
  emit();
  await safe(store.replaceAll({ customers: state.customers, entries: state.entries, settings: state.settings }));
}
