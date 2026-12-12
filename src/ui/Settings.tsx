import { formatNumber } from '../core/format';
import { saveSettings, state, t } from '../state';
import { TopBar, fileToDataUrl } from './common';
import { IconQr } from './icons';
import { useRef } from 'preact/hooks';
import { translate } from '../core/i18n';
import { BackupSection } from './Backup';

const DAY_CHOICES = [7, 15, 30, 60];

export function Settings() {
  const s = state.settings;
  return (
    <div class="screen form">
      <TopBar title={t('settings.title')} />
      <div class="formbody">
        <label class="field">
          <span>{t('settings.shop')}</span>
          <input
            value={s.shopName}
            placeholder={t('settings.shopPh')}
            onChange={(e) => saveSettings({ shopName: (e.target as HTMLInputElement).value.trim() })}
          />
        </label>
        <QrSection />
        <fieldset class="field">
          <legend>{t('settings.remindDays')}</legend>
          <div class="seg">
            {DAY_CHOICES.map((d) => (
              <button key={d} type="button" class={'segbtn' + (s.remindDays === d ? ' on' : '')} aria-pressed={s.remindDays === d} onClick={() => saveSettings({ remindDays: d })}>
                {t('settings.days', { d: formatNumber(d, s.lang) })}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset class="field">
          <legend>{t('settings.lang')}</legend>
          <div class="seg seg-2">
            {(['ne', 'en'] as const).map((l) => (
              <button key={l} type="button" lang={l} class={'segbtn' + (s.lang === l ? ' on' : '')} aria-pressed={s.lang === l} onClick={() => saveSettings({ lang: l })}>
                {translate(l, 'lang.name')}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset class="field">
          <legend>{t('settings.bigText')}</legend>
          <div class="seg seg-2">
            {[false, true].map((on) => (
              <button key={String(on)} type="button" class={'segbtn' + (s.bigText === on ? ' on' : '')} aria-pressed={s.bigText === on} onClick={() => saveSettings({ bigText: on })}>
                {on ? t('settings.on') : t('settings.off')}
              </button>
            ))}
          </div>
        </fieldset>
        <BackupSection />
      </div>
    </div>
  );
}

function QrSection() {
  const s = state.settings;
  const ref = useRef<HTMLInputElement>(null);
  async function pick(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    // Stored as a picture only. We never decode it: it is her QR, it goes out exactly as she gave it.
    try { await saveSettings({ qrImage: await fileToDataUrl(f, 900, 0.9, 'image/png') }); } catch { /* unreadable */ }
    (e.target as HTMLInputElement).value = '';
  }
  return (
    <section class="section qr-section" aria-labelledby="qr-h">
      <h2 id="qr-h">{t('settings.qr')}</h2>
      <p>{t('settings.qrHelp')}</p>
      {s.qrImage && <img class="qr-preview" src={s.qrImage} alt={t('settings.qr')} />}
      <button type="button" class="btn btn-quiet btn-block" onClick={() => ref.current?.click()} data-testid="qr-pick">
        <IconQr />
        <span>{s.qrImage ? t('settings.qrChange') : t('settings.qrPick')}</span>
      </button>
      <input ref={ref} type="file" accept="image/*" hidden onChange={pick} data-testid="qr-file" />
      {s.qrImage && (
        <>
          <label class="field">
            <span>{t('settings.qrLabel')}</span>
            <input value={s.qrLabel ?? ''} placeholder={t('settings.qrLabelPh')} onChange={(e) => saveSettings({ qrLabel: (e.target as HTMLInputElement).value.trim() })} />
          </label>
          <button type="button" class="linkbtn" onClick={() => saveSettings({ qrImage: undefined })}>{t('settings.qrRemove')}</button>
        </>
      )}
    </section>
  );
}
