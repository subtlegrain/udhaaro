// Smoke test: the daily loop at 390×844 on a real Chrome, then offline reload.
// Usage: npm run build && (npm run preview &) && npm run smoke
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import QRCode from 'qrcode';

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
  console.log('step 1');
  await clickText('नयाँ ग्राहक');
  await page.waitForSelector('[data-testid=name]');
  await page.type('[data-testid=name]', 'राम थापा');
  await page.type('input[type=tel]', '9841000001');
  await page.click('[data-testid=add-save]');
  await page.waitForSelector('.customer');

  // 2. रु ५०० credit
  console.log('step 2');
  await clickText('उधारो');
  await page.waitForSelector('.keypad');
  await tapKeys('500');
  const shown = await text('[data-testid=pad-amount]');
  if (shown !== 'रु ५००') fail('pad shows ' + shown);
  await page.type('.pad-note input', 'चामल ५ केजी');
  await page.click('[data-testid=save]');
  await page.waitForSelector('.customer');

  // 3. रु २०० payment
  console.log('step 3');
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
  console.log('step 4');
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
  console.log('step 5');
  await page.goBack();
  await page.waitForSelector('.home');
  await page.type('input[type=search]', 'ram');
  const hits = await page.$$eval('.crow-name', (l) => l.map((x) => x.textContent));
  if (hits.join() !== 'राम थापा') fail('search ram -> ' + hits.join());
  await page.$eval('input[type=search]', (i) => { i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await sleep(100);
  if (SHOTS) await page.screenshot({ path: 'docs/screenshot.png' });

  // 6. offline reload keeps the book
  console.log('step 6');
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

  // 7. her own QR photo goes into Settings (a sample, clearly labelled), then onto the statement picture
  console.log('step 7');
  const qrPath = '/tmp/udhaaro-sample-qr.png';
  await QRCode.toFile(qrPath, 'SAMPLE QR - not a real wallet', { width: 480, margin: 2 });
  await page.goBack();
  await page.waitForSelector('.home');
  await page.click('[aria-label="सेटिङ"]');
  await page.waitForSelector('[data-testid=qr-file]');
  const input = await page.$('[data-testid=qr-file]');
  await input.uploadFile(qrPath);
  await page.waitForSelector('.qr-preview');
  await page.type('.qr-section input:not([type=file])', 'नमुना QR (परीक्षण)');
  await page.keyboard.press('Tab');
  await sleep(150);
  await page.goBack();
  await page.waitForSelector('.home');
  await page.click('.crow');
  await page.waitForSelector('[data-testid=share]');
  await page.click('[data-testid=share]');
  await page.waitForSelector('[data-testid=stmt-img]', { timeout: 15000 });
  await sleep(300);
  const stmt = await page.$eval('[data-testid=stmt-text]', (t) => t.value);
  for (const want of ['राम थापाको हिसाब', '*बाँकी रु ३००*', 'चामल ५ केजी', '(काटिएको)', 'तिर्ने: नमुना QR (परीक्षण)'])
    if (!stmt.includes(want)) fail('statement text lacks ' + want + '\n' + stmt);
  if (SHOTS) {
    await page.screenshot({ path: 'docs/share.png' });
    const b64 = await page.$eval('[data-testid=stmt-img]', async (img) => {
      const r = await fetch(img.src);
      const buf = new Uint8Array(await r.arrayBuffer());
      let s = '';
      for (const x of buf) s += String.fromCharCode(x);
      return btoa(s);
    });
    writeFileSync('docs/statement.png', Buffer.from(b64, 'base64'));
  }
  // the share call itself is blocked in headless Chrome; the in-page text and Copy must still work
  await clickText('तस्बिर पठाउनुहोस्');
  await sleep(300);
  await page.keyboard.press('Escape');
  await sleep(150);

  // 8. language persists across reload
  console.log('step 8');
  await page.goBack();
  await page.waitForSelector('.home');
  await clickText('English');
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector('.home');
  const label = await text('.cover-label');
  if (label !== 'Owed to you in all') fail('English did not persist: ' + label);
  if (SHOTS) await page.screenshot({ path: 'docs/english.png' });
  await clickText('नेपाली');

  // 9. backup code round-trip through the restore path
  console.log('step 9');
  await page.click('[aria-label="सेटिङ"]');
  await page.waitForSelector('.code-box summary');
  await page.click('.code-box summary');
  await page.waitForSelector('[data-testid=code-out]');
  const code = await page.$eval('[data-testid=code-out]', (t) => t.value);
  if (!code.startsWith('UDHAARO1:')) fail('bad backup code');
  // the sample QR photo makes this book too big for a QR, and the screen must say so
  await page.waitForSelector('[data-testid=qr-too-big]');
  if (SHOTS) await page.screenshot({ path: 'docs/settings.png' });
  await page.$eval('[data-testid=code-paste]', (t, v) => { t.value = v; t.dispatchEvent(new Event('input', { bubbles: true })); }, code);
  await clickText('कोडबाट फर्काउनुहोस्');
  await page.waitForSelector('[data-testid=restore-yes]');
  await page.click('[data-testid=restore-yes]');
  await page.waitForSelector('.home');
  await page.click('.crow');
  bal = await text('[data-testid=balance]');
  if (bal !== 'रु ३००') fail('balance after restore ' + bal);

  if (errors.length) fail('console errors:\n' + errors.join('\n'));
  console.log('SMOKE OK: added customer, रु ५०० credit, रु २०० payment, balance रु ३००, undo struck, ram→राम, offline reload रु ३००, statement+QR, English persists, backup code restore');
} catch (err) {
  const pages = await browser.pages();
  await pages[pages.length - 1]?.screenshot({ path: '/tmp/udhaaro-smoke-fail.png' }).catch(() => {});
  console.error('screenshot of failure: /tmp/udhaaro-smoke-fail.png', errors, await pages[pages.length - 1]?.evaluate(() => document.body.innerHTML.slice(0, 300) + ' ready=' + document.readyState).catch((e) => String(e)));
  throw err;
} finally {
  await browser.close();
}
