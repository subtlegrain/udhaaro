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
  it('shows only the stretch since the account was last at zero, without same-day slips', () => {
    expect(s.lines).toHaveLength(3);
    expect(s.balance).toBe(435000);
    expect(s.sinceSettled).toBe(true);
    expect(s.totalCredit).toBe(455000);
    expect(s.totalPayment).toBe(20000);
  });
  it('keeps an old strike-out but hides corrections and slips undone within a day', () => {
    const late = voidEntry(makeEntry('r', 'credit', 7000, 'पुरानो गल्ती', at(2025, 1, 1), at(2025, 1, 1)), 'undo', at(2025, 1, 4));
    const edited = voidEntry(makeEntry('r', 'credit', 8000, '', at(2025, 1, 2), at(2025, 1, 2)), 'edit', at(2025, 1, 9));
    const st = buildStatement(ram, [...book(), late, edited], settings, at(2025, 1, 11));
    expect(st.lines.map((l) => l.entry.note)).toEqual(['चामल ५ केजी', 'नगद', 'पुरानो गल्ती', 'तेल, चिनी']);
    expect(st.lines[2].struck).toBe(true);
  });
  it('Nepali snapshot', () => {
    expect(statementText(s, 'ne')).toMatchInlineSnapshot(`
      "*श्रेष्ठ किराना पसल, बनेपा*
      राम थापाको हिसाब
      २०८१ मंसिर ५ मा चुक्ता भएपछिको हिसाब
      २०८१ पुस २७ सम्मको

      २०८१/०८/१७ · उधारो +रु ५०० · चामल ५ केजी
      २०८१/०८/२५ · भुक्तानी −रु २०० · नगद
      २०८१/०९/२१ · उधारो +रु ४,०५० · तेल, चिनी

      जम्मा उधारो रु ४,५५० · तिरेको रु २००
      *बाँकी रु ४,३५०*
      तिर्ने: eSewa 9841XXXXXX
      धन्यवाद, फेरि आउनुहोला।"
    `);
  });
  it('English snapshot', () => {
    expect(statementText(s, 'en')).toMatchInlineSnapshot(`
      "*श्रेष्ठ किराना पसल, बनेपा*
      Statement for राम थापा
      Since the account was settled on 5 Mangsir 2081
      as of 27 Poush 2081

      2081/08/17 · Credit +Rs 500 · चामल ५ केजी
      2081/08/25 · Payment −Rs 200 · नगद
      2081/09/21 · Credit +Rs 4,050 · तेल, चिनी

      Credit Rs 4,550 · Paid Rs 200
      *Balance due Rs 4,350*
      Pay to: eSewa 9841XXXXXX
      Thank you, please come again."
    `);
  });
  it('settled account says so and skips the pay line', () => {
    const es = [makeEntry('r', 'credit', 500, '', at(2025, 1, 1)), makeEntry('r', 'payment', 500, '', at(2025, 1, 2))];
    const txt = statementText(buildStatement(ram, es, settings, at(2025, 1, 3)), 'ne');
    expect(txt).toContain('*हिसाब चुक्ता*');
    expect(txt).not.toContain('तिर्ने');
    expect(txt).toContain('उधारो +रु ५');
  });
  it('an advance carried into a new stretch opens the statement', () => {
    const es = [
      makeEntry('r', 'credit', 30000, '', at(2025, 1, 1), at(2025, 1, 1)),
      makeEntry('r', 'payment', 50000, '', at(2025, 1, 2), at(2025, 1, 2)), // paid 200 extra
      makeEntry('r', 'credit', 70000, 'चामल', at(2025, 1, 5), at(2025, 1, 5)), // now owes 500
    ];
    const st = buildStatement(ram, es, settings, at(2025, 1, 6));
    expect(st.lines.map((l) => l.entry.paisa)).toEqual([70000]);
    expect(st.broughtForward).toBe(-20000);
    expect(st.broughtForward + st.totalCredit - st.totalPayment).toBe(st.balance);
    expect(st.sinceSettled).toBe(false);
    const txt = statementText(st, 'ne');
    expect(txt).toContain('अघिल्लो बढी जम्मा · रु २००');
    expect(txt).toContain('*बाँकी रु ५००*');
  });
  it('an advance balance is worded as money held for the customer', () => {
    const es = [makeEntry('r', 'payment', 50000, '', at(2025, 1, 2), at(2025, 1, 2))];
    expect(statementText(buildStatement(ram, es, settings, at(2025, 1, 3)), 'ne')).toContain('*तपाईंको रु ५०० बढी जम्मा छ*');
  });
  it('long accounts are cut with a brought-forward line that still adds up', () => {
    const es: Entry[] = [];
    for (let i = 0; i < 30; i++) es.push(makeEntry('r', 'credit', 1000, '', at(2025, 1, 1) + i, at(2025, 1, 1) + i));
    const st = buildStatement(ram, es, settings, at(2025, 2, 1));
    expect(st.lines).toHaveLength(MAX_LINES);
    expect(st.broughtForward).toBe(18 * 1000);
    expect(st.broughtForward + st.lines.reduce((a, l) => a + l.entry.paisa, 0)).toBe(st.balance);
    expect(statementText(st, 'en')).toContain('Brought forward · Rs 180');
  });
});
