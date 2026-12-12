import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { en, ne, translate } from '../src/core/i18n';

const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('i18n', () => {
  it('every key exists in both languages and neither is empty', () => {
    const a = Object.keys(ne).sort();
    const b = Object.keys(en).sort();
    expect(b.filter((k) => !a.includes(k))).toEqual([]);
    expect(a.filter((k) => !b.includes(k))).toEqual([]);
    for (const k of a) {
      expect((ne as Record<string, string>)[k].trim(), 'ne ' + k).not.toBe('');
      expect((en as Record<string, string>)[k].trim(), 'en ' + k).not.toBe('');
    }
  });
  it('placeholders match between languages', () => {
    for (const k of Object.keys(ne) as (keyof typeof ne)[]) {
      expect(vars(en[k]), k).toEqual(vars(ne[k]));
    }
  });
  it('fills placeholders', () => {
    expect(translate('ne', 'toast.saved', { verb: 'उधारो', amt: 'रु ५००' })).toBe('उधारो रु ५०० खातामा चढ्यो');
  });
  it('every t("key") used in the UI exists', () => {
    const files: string[] = [];
    const walk = (d: string) => {
      for (const f of readdirSync(d)) {
        const p = join(d, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.tsx?$/.test(f)) files.push(p);
      }
    };
    walk(join(__dirname, '../src'));
    const used = new Set<string>();
    for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/\bt\(\s*'([a-zA-Z.]+)'/g)) used.add(m[1]);
    expect(used.size).toBeGreaterThan(40);
    expect([...used].filter((k) => !(k in ne))).toEqual([]);
  });
  it('no Devanagari text is hardcoded in UI components', () => {
    const dir = join(__dirname, '../src/ui');
    const bad: string[] = [];
    for (const f of readdirSync(dir)) {
      const src = readFileSync(join(dir, f), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
      // allow the regex used to keep a Devanagari letter whole in the avatar and digit maps
      const lines = src.split('\n').filter((l) => /[ऀ-ॿ]/.test(l) && !/\\u0900|०१२३४५६७८९/.test(l));
      if (lines.length) bad.push(f + ': ' + lines.join(' | '));
    }
    expect(bad).toEqual([]);
  });
});
