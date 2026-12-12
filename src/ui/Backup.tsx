import { useEffect, useRef, useState } from 'preact/hooks';
import { fitsInQr, fromCode, fromJson, makeBackup, toCode, toJson, type Backup } from '../core/backup';
import { formatDate } from '../core/dates';
import { formatNumber } from '../core/format';
import { copyText, download, shareFile } from '../share';
import { replaceAll, saveSettings, state, t, toast } from '../state';
import { Sheet } from './common';
import { IconCopy, IconDownload, IconUpload } from './icons';

/** Send the backup as a .txt file (Viber accepts it; she sends it to herself), else save it as a download. */
export async function exportBackup() {
  const b = makeBackup(state);
  const day = new Date().toISOString().slice(0, 10);
  const name = `udhaaro-backup-${day}.txt`;
  const blob = new Blob([toJson(b)], { type: 'text/plain' });
  const r = await shareFile(blob, name, name);
  if (r === 'shared' || (r === 'unsupported' && download(blob, name))) {
    await saveSettings({ lastBackupAt: Date.now() });
    toast(t('backup.saved'));
  }
}

export function BackupSection() {
  const s = state.settings;
  const lang = s.lang;
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const [err, setErr] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [paste, setPaste] = useState('');


  async function importFile(e: Event) {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    try { setPending(fromJson(await f.text())); setErr(''); } catch { setErr(t('backup.bad')); }
  }

  function restoreCode() {
    try { setPending(fromCode(paste)); setErr(''); } catch { setErr(t('backup.bad')); }
  }

  return (
    <section class="section" aria-labelledby="bk-h">
      <h2 id="bk-h">{t('backup.title')}</h2>
      <p>{t('backup.why')}</p>
      <p class="strong">{s.lastBackupAt ? t('backup.last', { date: formatDate(s.lastBackupAt, lang) }) : t('backup.never')}</p>
      <button type="button" class="btn btn-primary btn-block" onClick={exportBackup} data-testid="backup-export">
        <IconDownload />
        <span>{t('backup.export')}</span>
      </button>
      <button type="button" class="btn btn-quiet btn-block" onClick={() => fileRef.current?.click()}>
        <IconUpload />
        <span>{t('backup.import')}</span>
      </button>
      <input ref={fileRef} type="file" accept="application/json,.json,text/plain,.txt" hidden onChange={importFile} data-testid="backup-file" />

      <details class="code-box" open={showCode} onToggle={(e) => setShowCode((e.target as HTMLDetailsElement).open)}>
        <summary>{t('backup.code')}</summary>
        {showCode && <CodeView />}
        <label class="field">
          <span>{t('backup.codePaste')}</span>
          <textarea value={paste} onInput={(e) => setPaste((e.target as HTMLTextAreaElement).value)} data-testid="code-paste" />
        </label>
        <button type="button" class="btn btn-quiet btn-block" disabled={!paste.trim()} onClick={restoreCode}>
          <IconUpload />
          <span>{t('backup.codeRestore')}</span>
        </button>
      </details>
      {err && <p class="error" role="alert">{err}</p>}

      {pending && (
        <Sheet onClose={() => setPending(null)} title={t('backup.title')}>
          <p class="sheet-text">
            {t('backup.confirm', {
              c: formatNumber(state.customers.length, lang),
              e: formatNumber(state.entries.length, lang),
              c2: formatNumber(pending.customers.length, lang),
              e2: formatNumber(pending.entries.length, lang),
            })}
          </p>
          <div class="stack">
            <button class="btn btn-danger btn-block" data-testid="restore-yes" onClick={async () => {
              const p = pending;
              setPending(null);
              await replaceAll({ customers: p.customers, entries: p.entries, settings: { ...p.settings, lang: state.settings.lang } });
              toast(t('backup.restored'));
            }}>
              <IconUpload />
              <span>{t('backup.restoreYes')}</span>
            </button>
            <button class="btn btn-quiet btn-block" onClick={() => setPending(null)}>{t('common.cancel')}</button>
          </div>
        </Sheet>
      )}
    </section>
  );
}

function CodeView() {
  const code = toCode(makeBackup(state));
  const fits = fitsInQr(code);
  const [qr, setQr] = useState('');
  const [msg, setMsg] = useState('');
  const ta = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!fits) return;
    // qrcode is loaded only when someone opens this box
    import('qrcode')
      .then((m) => m.default.toDataURL(code, { errorCorrectionLevel: 'L', margin: 2, width: 320 }))
      .then(setQr)
      .catch(() => setQr(''));
  }, [code]);
  return (
    <div class="stack">
      <p>{t('backup.codeHelp')}</p>
      <textarea ref={ta} class="codearea" readOnly value={code} data-testid="code-out" />
      <button type="button" class="btn btn-quiet btn-block" onClick={async () => setMsg((await copyText(code, ta.current)) ? t('common.copied') : t('share.blocked'))}>
        <IconCopy />
        <span>{t('common.copy')}</span>
      </button>
      {msg && <p class="hint" role="status">{msg}</p>}
      {fits ? (
        qr && (
          <>
            <img class="qr-preview" src={qr} alt={t('backup.code')} />
            <p class="hint">{t('backup.qrHelp')}</p>
          </>
        )
      ) : (
        <p class="hint" data-testid="qr-too-big">{t('backup.qrTooBig', { kb: formatNumber(Math.ceil(code.length / 1024), state.settings.lang) })}</p>
      )}
    </div>
  );
}
