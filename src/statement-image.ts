// Draws the statement as a clean PNG: khata-red header, ruled lines, the balance, and her own QR photo.
import { balanceLine, broughtLabel, periodLine, totalsLine, type Statement } from './core/statement';
import { digits, formatPaisa, type Lang } from './core/format';
import { formatDate, formatNumericDate } from './core/dates';
import { translate } from './core/i18n';

const W = 1080;
const PAD = 64;
const C = {
  paper: '#fffaf1', rule: '#e2d3ba', ink: '#23150e', ink2: '#5e4a3c', cover: '#7a2318', coverInk: '#fff6e8',
  sindoor: '#9b2a1c', sindoorBg: '#f8e3dc', leaf: '#1d6435', haldi: '#e0a526', struck: '#9a8778',
};
const FONT = '"Noto Sans Devanagari", system-ui, sans-serif';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = src;
  });
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(s + '…').width > max) s = s.slice(0, -1);
  return s + '…';
}

export async function renderStatement(s: Statement, lang: Lang, qrImage?: string): Promise<HTMLCanvasElement> {
  try {
    await Promise.all([document.fonts.load(`400 32px ${FONT}`, 'रु'), document.fonts.load(`700 32px ${FONT}`, 'रु')]);
  } catch { /* fall back to system font */ }
  const t = (k: Parameters<typeof translate>[1], v?: Record<string, string>) => translate(lang, k, v);
  const qr = qrImage && s.balance > 0 ? await loadImage(qrImage) : null;

  const ROW = 96;
  const headerH = s.shopName ? 200 : 150;
  const period = periodLine(s, lang);
  const nameH = 150 + (period ? 64 : 0);
  const totalsH = 70;
  const linesH = (s.lines.length + (s.broughtForward ? 1 : 0)) * ROW;
  const balH = 190;
  const qrBox = Math.min(720, W - PAD * 2);
  const qrScale = qr ? Math.min(qrBox / qr.width, qrBox / qr.height) : 0;
  const qrH = qr ? qr.height * qrScale + 150 + (s.qrLabel ? 60 : 0) : 0;
  const H = headerH + nameH + linesH + totalsH + balH + qrH + 80;

  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  // Nepali glyph forms for digits (५, ८, ९ differ from Hindi) when the font supports locl
  if (lang === 'ne') (cv as HTMLCanvasElement & { lang: string }).lang = 'ne';
  const ctx = cv.getContext('2d')!;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, W, H);

  // header: red cover with the turmeric spine
  ctx.fillStyle = C.cover;
  ctx.fillRect(0, 0, W, headerH);
  ctx.fillStyle = C.haldi;
  ctx.fillRect(0, 0, 18, headerH);
  ctx.fillStyle = C.coverInk;
  if (s.shopName) {
    ctx.font = `700 54px ${FONT}`;
    ctx.fillText(fit(ctx, s.shopName, W - PAD * 2), PAD, 100);
    ctx.font = `400 34px ${FONT}`;
    ctx.fillText(t('stmt.on', { date: formatDate(s.asOf, lang) }), PAD, 156);
  } else {
    ctx.font = `400 36px ${FONT}`;
    ctx.fillText(t('stmt.on', { date: formatDate(s.asOf, lang) }), PAD, 92);
  }

  // customer
  let y = headerH + 80;
  ctx.fillStyle = C.ink;
  ctx.font = `700 52px ${FONT}`;
  ctx.fillText(fit(ctx, t('stmt.heading', { name: s.customer.name }), W - PAD * 2), PAD, y);
  ctx.fillStyle = C.ink2;
  ctx.font = `400 32px ${FONT}`;
  let sub = y + 48;
  if (s.customer.phone) {
    ctx.fillText(digits(s.customer.phone, lang), PAD, sub);
    sub += 48;
  }
  if (period) ctx.fillText(fit(ctx, period, W - PAD * 2), PAD, sub);
  y = headerH + nameH;

  // ruled lines
  const rule = (yy: number) => { ctx.fillStyle = C.rule; ctx.fillRect(PAD, yy, W - PAD * 2, 2); };
  rule(y);
  const dateW = 250;
  const drawRow = (date: string, label: string, note: string, amt: string, color: string, struck: boolean) => {
    const base = y + 60;
    ctx.fillStyle = struck ? C.struck : C.ink2;
    ctx.font = `400 30px ${FONT}`;
    ctx.fillText(date, PAD, base);
    ctx.fillStyle = '#e6b3a8';
    ctx.fillRect(PAD + dateW - 24, y + 16, 3, ROW - 32);
    ctx.font = `700 36px ${FONT}`;
    const amtW = ctx.measureText(amt).width;
    ctx.fillStyle = struck ? C.struck : color;
    ctx.fillText(amt, W - PAD - amtW, base);
    const mid = fit(ctx, label + (note ? '  ' : ''), W - PAD * 2 - dateW - amtW - 24);
    ctx.fillText(mid, PAD + dateW, base);
    if (note) {
      const lw = ctx.measureText(mid).width;
      ctx.font = `400 30px ${FONT}`;
      ctx.fillStyle = struck ? C.struck : C.ink2;
      ctx.fillText(fit(ctx, note, W - PAD * 2 - dateW - amtW - lw - 32), PAD + dateW + lw, base);
    }
    if (struck) {
      ctx.fillStyle = C.struck;
      ctx.fillRect(PAD, base - 12, W - PAD * 2, 3);
    }
    y += ROW;
    rule(y);
  };
  if (s.broughtForward)
    drawRow('', broughtLabel(s, lang), '', formatPaisa(Math.abs(s.broughtForward), lang), s.broughtForward < 0 ? C.leaf : C.ink, false);
  for (const { entry: e, struck } of s.lines) {
    drawRow(
      formatNumericDate(e.at, lang),
      (e.kind === 'credit' ? translate(lang, 'verb.credit') : translate(lang, 'verb.payment')) + (struck ? ` (${t('stmt.struck')})` : ''),
      e.note,
      (e.kind === 'credit' ? '+' : '−') + formatPaisa(e.paisa, lang),
      e.kind === 'credit' ? C.sindoor : C.leaf,
      struck,
    );
  }

  // totals, so the customer can add it up without a calculator
  ctx.fillStyle = C.ink2;
  ctx.font = `400 32px ${FONT}`;
  const tl = totalsLine(s, lang);
  ctx.fillText(fit(ctx, tl, W - PAD * 2), W - PAD - Math.min(ctx.measureText(tl).width, W - PAD * 2), y + 52);
  y += totalsH;

  // balance
  y += 36;
  ctx.fillStyle = s.balance > 0 ? C.sindoorBg : '#dff0e2';
  if (ctx.roundRect) {
    ctx.beginPath();
    ctx.roundRect(PAD, y, W - PAD * 2, 120, 20);
    ctx.fill();
  } else ctx.fillRect(PAD, y, W - PAD * 2, 120); // older WebViews
  ctx.fillStyle = s.balance > 0 ? C.sindoor : C.leaf;
  ctx.font = `700 60px ${FONT}`;
  const bl = balanceLine(s, lang);
  ctx.fillText(fit(ctx, bl, W - PAD * 2 - 60), PAD + 32, y + 82);
  y += balH - 36;

  // her own QR photo, untouched apart from scaling
  if (qr) {
    ctx.fillStyle = C.ink;
    ctx.font = `700 38px ${FONT}`;
    const head = fit(ctx, t('stmt.payWith', { amt: formatPaisa(s.balance, lang) }), W - PAD * 2);
    ctx.fillText(head, (W - ctx.measureText(head).width) / 2, y + 40);
    const w = qr.width * qrScale;
    const h = qr.height * qrScale;
    const x = (W - w) / 2;
    const top = y + 80;
    ctx.fillStyle = '#fff';
    ctx.fillRect(x - 16, top - 16, w + 32, h + 32);
    ctx.strokeStyle = C.rule;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 16, top - 16, w + 32, h + 32);
    ctx.drawImage(qr, x, top, w, h);
    if (s.qrLabel) {
      ctx.fillStyle = C.ink2;
      ctx.font = `400 34px ${FONT}`;
      const lbl = fit(ctx, s.qrLabel, W - PAD * 2);
      ctx.fillText(lbl, (W - ctx.measureText(lbl).width) / 2, top + h + 76);
    }
  }
  return cv;
}

export function canvasToBlob(cv: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((res) => {
    try { cv.toBlob((b) => res(b), 'image/png'); } catch { res(null); }
  });
}
