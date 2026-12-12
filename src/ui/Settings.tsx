import { formatNumber } from '../core/format';
import { saveSettings, state, t } from '../state';
import { TopBar } from './common';
import { SettingsExtras } from './settings-extras';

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
        <SettingsExtras />
      </div>
    </div>
  );
}
