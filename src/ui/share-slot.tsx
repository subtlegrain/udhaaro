import { useEffect, useRef, useState } from 'preact/hooks';
import { buildStatement, statementText } from '../core/statement';
import { canvasToBlob, renderStatement } from '../statement-image';
import { copyText, download, shareFile, shareText } from '../share';
import { go, state, t } from '../state';
import { Sheet } from './common';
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

function ShareSheet({ customerId, onClose }: { customerId: string; onClose: () => void }) {
  const { settings } = state;
  const lang = settings.lang;
  const c = state.customers.find((x) => x.id === customerId)!;
  const stmt = buildStatement(c, state.entries, settings);
  const text = statementText(stmt, lang);
  const [img, setImg] = useState<{ url: string; blob: Blob } | null>(null);
  const [msg, setMsg] = useState('');
  const ta = useRef<HTMLTextAreaElement>(null);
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
