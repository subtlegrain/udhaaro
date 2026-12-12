import { formatNumber } from '../core/format';
import { saveSettings, state, t } from '../state';
import { TopBar } from './common';
import { translate } from '../core/i18n';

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
      </div>
    </div>
  );
}
