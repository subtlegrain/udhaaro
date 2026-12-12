import { describe, expect, it } from 'vitest';
import { buildStatement, statementText, MAX_LINES } from '../src/core/statement';
import { makeEntry, voidEntry } from '../src/core/ledger';
import type { Customer, Entry } from '../src/core/types';

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 10).getTime();
const ram: Customer = { id: 'r', name: 'राम थापा', phone: '9841000001', createdAt: at(2024, 11, 1) };
const settings = { shopName: 'श्रेष्ठ किराना पसल, बनेपा', qrLabel: 'eSewa 9841XXXXXX' };

function book(): Entry[] {
  return [
    makeEntry('r', 'credit', 100000, 'पुरानो', at(2024, 11, 1), at(2024, 11, 1)),
    makeEntry('r', 'payment', 100000, '', at(2024, 11, 20), at(2024, 11, 20)), // settled: older lines drop off
    makeEntry('r', 'credit', 50000, 'चामल ५ केजी', at(2024, 12, 2), at(2024, 12, 2)),
    voidEntry(makeEntry('r', 'credit', 99900, 'गल्ती', at(2024, 12, 3), at(2024, 12, 3)), 'undo', at(2024, 12, 3)),
    makeEntry('r', 'payment', 20000, 'नगद', at(2024, 12, 10), at(2024, 12, 10)),
    makeEntry('r', 'credit', 405000, 'तेल, चिनी', at(2025, 1, 5), at(2025, 1, 5)),
  ];
}

describe('statement text', () => {
  const s = buildStatement(ram, book(), settings, at(2025, 1, 11));
  it('shows only the stretch since the account was last at zero', () => {
    expect(s.lines).toHaveLength(4);
    expect(s.balance).toBe(435000);
  });
  it('Nepali snapshot', () => {
    expect(statementText(s, 'ne')).toMatchInlineSnapshot(`
      "*श्रेष्ठ किराना पसल, बनेपा*
      राम थापाको हिसाब
      २०८१ पुस २७ सम्मको

      २०८१/०८/१७ · उधारो +रु ५०० · चामल ५ केजी
      ~२०८१/०८/१८ · उधारो +रु ९९९ · गल्ती~ (काटिएको)
      २०८१/०८/२५ · भुक्तानी −रु २०० · नगद
      २०८१/०९/२१ · उधारो +रु ४,०५० · तेल, चिनी

      *बाँकी रु ४,३५०*
      तिर्ने: eSewa 9841XXXXXX
      धन्यवाद।"
    `);
  });
  it('English snapshot', () => {
    expect(statementText(s, 'en')).toMatchInlineSnapshot(`
      "*श्रेष्ठ किराना पसल, बनेपा*
      Statement for राम थापा
      as of 27 Poush 2081

      2081/08/17 · Credit +Rs 500 · चामल ५ केजी
      ~2081/08/18 · Credit +Rs 999 · गल्ती~ (struck out)
      2081/08/25 · Payment −Rs 200 · नगद
      2081/09/21 · Credit +Rs 4,050 · तेल, चिनी

      *Balance due Rs 4,350*
      Pay to: eSewa 9841XXXXXX
      Thank you."
    `);
  });
  it('settled account says so and skips the pay line', () => {
    const es = [makeEntry('r', 'credit', 500, '', at(2025, 1, 1)), makeEntry('r', 'payment', 500, '', at(2025, 1, 2))];
    const txt = statementText(buildStatement(ram, es, settings, at(2025, 1, 3)), 'ne');
    expect(txt).toContain('*हिसाब चुक्ता*');
    expect(txt).not.toContain('तिर्ने');
    expect(txt).toContain('उधारो +रु ५');
  });
  it('long accounts are cut with a brought-forward line that still adds up', () => {
    const es: Entry[] = [];
    for (let i = 0; i < 30; i++) es.push(makeEntry('r', 'credit', 1000, '', at(2025, 1, 1) + i, at(2025, 1, 1) + i));
    const st = buildStatement(ram, es, settings, at(2025, 2, 1));
    expect(st.lines).toHaveLength(MAX_LINES);
    expect(st.broughtForward).toBe(10 * 1000);
    expect(st.broughtForward + st.lines.reduce((a, l) => a + l.entry.paisa, 0)).toBe(st.balance);
    expect(statementText(st, 'en')).toContain('Brought forward · Rs 100');
  });
});
