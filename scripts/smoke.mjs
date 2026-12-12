// Smoke test: the daily loop at 390×844 on a real Chrome, then offline reload.
// Usage: npm run build && (npm run preview &) && npm run smoke
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

const URL = process.env.URL ?? 'http://localhost:4181/';
const SHOTS = process.env.SHOTS !== '0';
mkdirSync('docs', { recursive: true });

const errors = [];
const fail = (m) => { throw new Error(m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--headless=new', '--lang=ne-NP'],
});
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));

  const text = (sel) => page.$eval(sel, (el) => el.textContent.trim());
  const clickText = async (txt) => {
    const ok = await page.evaluate((txt) => {
      const el = [...document.querySelectorAll('button, a')].find((b) => b.textContent.includes(txt) && !b.disabled);
      if (!el) return false;
      el.click();
      return true;
    }, txt);
    if (!ok) fail('no button with text ' + txt);
    await sleep(150);
  };
  const tapKeys = async (s) => {
    for (const k of s) { await page.click(`[data-key="${k}"]`); }
  };

  await page.goto(URL, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.home');
  const empty = await text('.empty');
  if (!empty.includes('नयाँ ग्राहक')) fail('empty state missing: ' + empty);
  if (SHOTS) await page.screenshot({ path: 'docs/empty.png' });

  // 1. add a customer
  await clickText('नयाँ ग्राहक');
  await page.waitForSelector('[data-testid=name]');
  await page.type('[data-testid=name]', 'राम थापा');
  await page.type('input[type=tel]', '9841000001');
  await page.click('[data-testid=add-save]');
  await page.waitForSelector('.customer');

  // 2. रु ५०० credit
  await clickText('उधारो');
  await page.waitForSelector('.keypad');
  await tapKeys('500');
  const shown = await text('[data-testid=pad-amount]');
  if (shown !== 'रु ५००') fail('pad shows ' + shown);
  await page.type('.pad-note input', 'चामल ५ केजी');
  await page.click('[data-testid=save]');
  await page.waitForSelector('.customer');

  // 3. रु २०० payment
  await clickText('भुक्तानी');
  await page.waitForSelector('.keypad');
  await tapKeys('200');
  if (SHOTS) await page.screenshot({ path: 'docs/keypad.png' });
  await page.click('[data-testid=save]');
  await page.waitForSelector('.customer');
  let bal = await text('[data-testid=balance]');
  if (bal !== 'रु ३००') fail('balance after loop is ' + bal);
  await sleep(300);
  if (SHOTS) await page.screenshot({ path: 'docs/customer.png' });

  // 4. undo via toast strikes, does not erase
  await clickText('उधारो');
  await tapKeys('999');
  await page.click('[data-testid=save]');
  await page.waitForSelector('.toast-btn');
  bal = await text('[data-testid=balance]');
  if (bal !== 'रु १,२९९') fail('balance before undo ' + bal);
  await page.click('.toast-btn');
  await sleep(200);
  bal = await text('[data-testid=balance]');
  if (bal !== 'रु ३००') fail('balance after undo ' + bal);
  const struck = await page.$$eval('.line.struck', (l) => l.length);
  if (struck !== 1) fail('expected 1 struck line, got ' + struck);

  // 5. search Roman finds Devanagari
  await page.goBack();
  await page.waitForSelector('.home');
  await page.type('input[type=search]', 'ram');
  const hits = await page.$$eval('.crow-name', (l) => l.map((x) => x.textContent));
  if (hits.join() !== 'राम थापा') fail('search ram -> ' + hits.join());
  await page.$eval('input[type=search]', (i) => { i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await sleep(100);
  if (SHOTS) await page.screenshot({ path: 'docs/screenshot.png' });

  // 6. offline reload keeps the book
  await page.waitForFunction(() => navigator.serviceWorker?.controller != null, { timeout: 15000 }).catch(async () => {
    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForFunction(() => navigator.serviceWorker?.controller != null, { timeout: 15000 });
  });
  await page.setOfflineMode(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.crow');
  await page.click('.crow');
  await page.waitForSelector('[data-testid=balance]');
  bal = await text('[data-testid=balance]');
  if (bal !== 'रु ३००') fail('offline balance ' + bal);
  await page.setOfflineMode(false);

  globalThis.__extra && (await globalThis.__extra(page, { clickText, text, sleep, fail }));

  if (errors.length) fail('console errors:\n' + errors.join('\n'));
  console.log('SMOKE OK: added customer, रु ५०० credit, रु २०० payment, balance रु ३००, undo struck, ram→राम, offline reload रु ३००');
} finally {
  await browser.close();
}
