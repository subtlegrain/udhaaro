import { useEffect, useRef, useState } from 'preact/hooks';
import { buildStatement, statementText } from '../core/statement';
import { canvasToBlob, renderStatement } from '../statement-image';
import { copyText, download, shareFile, shareText } from '../share';
import { go, saveSettings, state, t } from '../state';
import { Sheet } from './common';
import { nepalMobile } from '../core/phone';
import { IconCopy, IconDownload, IconQr, IconShare, IconText } from './icons';

export function ShareButton({ customerId }: { customerId: string }) {
  const [open, setOpen] = useState(false);
  const has = state.entries.some((e) => e.customerId === customerId);
  if (!has) return null;
  return (
    <>
      <div class="share-row">
        <button class="btn btn-quiet btn-block share-btn" onClick={() => setOpen(true)} data-testid="share">
          <IconShare />
          <span>{t('cust.share')}</span>
        </button>
      </div>
      {open && <ShareSheet customerId={customerId} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Builds the statement text at once and the picture in the background. */
function useStatement(customerId: string) {
  const { settings } = state;
  const lang = settings.lang;
  const c = state.customers.find((x) => x.id === customerId)!;
  const stmt = buildStatement(c, state.entries, settings);
  const text = statementText(stmt, lang);
  const [img, setImg] = useState<{ url: string; blob: Blob } | null>(null);
  const filename = `hisab-${c.name.replace(/\s+/g, '-')}.png`;
  useEffect(() => {
    let url = '';
    (async () => {
      try {
        const cv = await renderStatement(stmt, lang, settings.qrImage);
        const blob = await canvasToBlob(cv);
        if (blob) { url = URL.createObjectURL(blob); setImg({ url, blob }); }
      } catch (err) { console.warn('statement image failed', err); }
    })();
    return () => { if (url) URL.revokeObjectURL(url); };
  }, []);
  return { c, stmt, text, img, filename, lang, settings };
}

function ShareSheet({ customerId, onClose }: { customerId: string; onClose: () => void }) {
  const { c, stmt, text, img, filename, settings } = useStatement(customerId);
  const [msg, setMsg] = useState('');
  const ta = useRef<HTMLTextAreaElement>(null);

  const copy = async () => setMsg((await copyText(text, ta.current)) ? t('common.copied') : t('share.blocked'));
  const sendImage = async () => {
    if (!img) return;
    const r = await shareFile(img.blob, filename, text);
    if (r === 'unsupported') {
      const r2 = await shareText(text);
      if (r2 === 'unsupported') await copy();
    }
  };
  const sendText = async () => {
    const r = await shareText(text);
    if (r === 'unsupported') await copy();
  };

  return (
    <Sheet onClose={onClose} title={t('share.title')} label={t('share.title')}>
      <div class="share-preview">
        {img ? <img src={img.url} alt={t('stmt.heading', { name: c.name })} data-testid="stmt-img" /> : <div class="share-img-wait" aria-busy="true" />}
      </div>
      {!settings.qrImage && stmt.balance > 0 && (
        <p class="note-qr">
          {t('share.noQr')}{' '}
          <button class="linkbtn" onClick={() => { onClose(); go({ name: 'settings' }); }}>
            <IconQr />
            {t('share.addQr')}
          </button>
        </p>
      )}
      <div class="stack">
        <button class="btn btn-primary btn-block" disabled={!img} onClick={sendImage}>
          <IconShare />
          <span>{t('share.image')}</span>
        </button>
        <div class="two">
          <button class="btn btn-quiet" onClick={sendText}>
            <IconText />
            <span>{t('share.text')}</span>
          </button>
          <button class="btn btn-quiet" disabled={!img} onClick={() => img && download(img.blob, filename)}>
            <IconDownload />
            <span>{t('share.download')}</span>
          </button>
        </div>
      </div>
      <label class="field share-text">
        <span class="sr">{t('share.text')}</span>
        <textarea ref={ta} readOnly value={text} rows={Math.min(14, text.split('\n').length + 1)} data-testid="stmt-text" />
      </label>
      <button class="btn btn-quiet btn-block" onClick={copy}>
        <IconCopy />
        <span>{t('common.copy')}</span>
      </button>
      {msg && <p class="hint center" role="status">{msg}</p>}
    </Sheet>
  );
}

/** "सम्झाउनुहोस्": send this customer's statement straight to them, with fallbacks that always work. */
export function RemindSheet({ customerId, onClose }: { customerId: string; onClose: () => void }) {
  const { c, text, img, filename } = useStatement(customerId);
  const [fallback, setFallback] = useState(false);
  const [msg, setMsg] = useState('');
  const ta = useRef<HTMLTextAreaElement>(null);
  const mobile = nepalMobile(c.phone);
  const mark = () => saveSettings({ remindedAt: { ...(state.settings.remindedAt ?? {}), [customerId]: Date.now() } });

  async function send() {
    mark();
    const r = img ? await shareFile(img.blob, filename, text) : 'unsupported';
    if (r === 'shared') { onClose(); return; }
    if (r === 'unsupported') {
      const r2 = await shareText(text);
      if (r2 === 'shared') { onClose(); return; }
      setFallback(true);
    }
  }
  const copy = async () => setMsg((await copyText(text, ta.current)) ? t('common.copied') : t('share.blocked'));

  return (
    <Sheet onClose={onClose} title={t('remind.title', { name: c.name })} label={t('remind.title', { name: c.name })}>
      <div class="share-preview small">
        {img ? <img src={img.url} alt={t('stmt.heading', { name: c.name })} data-testid="remind-img" /> : <div class="share-img-wait" aria-busy="true" />}
      </div>
      {!mobile && <p class="note-qr">{t('remind.noPhone')}</p>}
      <button class="btn btn-primary btn-block" disabled={!img} onClick={send} data-testid="remind-send">
        <IconShare />
        <span>{t('remind.send')}</span>
      </button>
      {fallback && <p class="hint center" role="status" data-testid="remind-fallback">{t('remind.fallback')}</p>}
      {mobile && (fallback || !navigator.share) && (
        <div class="two remind-links">
          <a class="btn btn-viber" href={'viber://chat?number=%2B977' + mobile} onClick={mark} data-testid="remind-viber">{t('remind.viber')}</a>
          <a class="btn btn-quiet" href={'https://wa.me/977' + mobile + '?text=' + encodeURIComponent(text)} target="_blank" rel="noopener" onClick={mark} data-testid="remind-wa">{t('remind.whatsapp')}</a>
        </div>
      )}
      <label class="field share-text">
        <span class="sr">{t('share.text')}</span>
        <textarea ref={ta} readOnly value={text} rows={Math.min(10, text.split('\n').length + 1)} />
      </label>
      <button class="btn btn-quiet btn-block" onClick={() => { mark(); copy(); }}>
        <IconCopy />
        <span>{t('common.copy')}</span>
      </button>
      {msg && <p class="hint center" role="status">{msg}</p>}
    </Sheet>
  );
}
