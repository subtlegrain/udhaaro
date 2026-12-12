import { useEffect, useState } from 'preact/hooks';
import { balanceOf, entriesFor } from '../core/ledger';
import { currencyPrefix, digits, formatPaisa, parseToPaisa } from '../core/format';
import type { Kind } from '../core/types';
import { addEntry, back, correctEntry, state, t, toast } from '../state';
import { IconBackspace, IconCheck } from './icons';
import { TopBar } from './common';
import { NOTE_CHIPS } from '../core/i18n';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'del'] as const;
const DAY = 86_400_000;

export function Pad({ id, kind, editId }: { id: string; kind: Kind; editId?: string }) {
  const lang = state.settings.lang;
  const c = state.customers.find((x) => x.id === id);
  const editing = editId ? state.entries.find((e) => e.id === editId) : undefined;
  const [raw, setRaw] = useState(editing ? String(editing.paisa / 100) : '');
  const [note, setNote] = useState(editing?.note ?? '');
  const [busy, setBusy] = useState(false);
  const [yesterday, setYesterday] = useState(false);
  const paisa = parseToPaisa(raw);
  const valid = paisa !== null && paisa > 0;

  const press = (k: string) => {
    setRaw((r) => {
      if (k === 'del') return r.slice(0, -1);
      if (k === '.') return r.includes('.') ? r : (r || '0') + '.';
      if (k === '00') return r && r !== '0' && !r.includes('.') && r.length + 2 <= 9 ? r + '00' : r;
      const next = r === '0' ? k : r + k;
      if (/\.\d{3}$/.test(next) || next.replace('.', '').length > 9) return r;
      return next;
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      const k = e.key.replace(/[०-९]/, (d) => String('०१२३४५६७८९'.indexOf(d)));
      if (/^[0-9.]$/.test(k)) { press(k); e.preventDefault(); }
      else if (k === 'Backspace') { press('del'); e.preventDefault(); }
      else if (k === 'Enter' && valid) { save(); e.preventDefault(); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  if (!c) return null;
  const base = balanceOf(entriesFor(state.entries, id).filter((e) => e.id !== editId));
  const after = valid ? base + (kind === 'credit' ? paisa! : -paisa!) : null;
  const verb = kind === 'credit' ? t('verb.credit') : t('verb.payment');

  async function save() {
    if (!valid || busy) return;
    setBusy(true);
    if (editing) {
      await correctEntry(editing.id, { paisa: paisa!, note });
      back();
      toast(t('toast.corrected'));
    } else {
      const e = await addEntry(id, kind, paisa!, note, yesterday ? Date.now() - DAY : undefined);
      back();
      toast(t('toast.saved', { verb, amt: formatPaisa(paisa!, lang) }), e.id);
    }
  }

  const shown = raw ? (paisa !== null ? formatPaisa(paisa, lang) : currencyPrefix(lang) + digits(raw, lang)) + (raw.endsWith('.') ? '.' : '') : '';

  return (
    <div class={'screen pad pad-' + kind}>
      <TopBar title={(editing ? t('pad.correctTitle') + ' · ' : '') + verb} sub={c.name} />
      <div class="pad-display" aria-live="polite">
        <output class={'pad-amt' + (raw ? '' : ' placeholder')} data-testid="pad-amount">
          {shown || t('pad.enterAmount')}
        </output>
        <div class="pad-now">{base > 0 ? t('pad.nowOwes', { amt: formatPaisa(base, lang) }) : base < 0 ? t('pad.nowAdvance', { amt: formatPaisa(-base, lang) }) : t('pad.nowSettled')}</div>
        <div class="pad-after">
          {after === null ? ' ' : after > 0 ? t('pad.newBalance', { amt: formatPaisa(after, lang) }) : after < 0 ? t('pad.newAdvance', { amt: formatPaisa(-after, lang) }) : t('pad.newSettled')}
        </div>
      </div>
      {!editing && (
        <div class="day-toggle seg seg-2" role="group" aria-label={t('pad.dayLabel')}>
          {[false, true].map((y) => (
            <button key={String(y)} type="button" class={'segbtn' + (yesterday === y ? ' on' : '')} aria-pressed={yesterday === y} onClick={() => setYesterday(y)} data-testid={y ? 'day-yesterday' : 'day-today'}>
              {y ? t('pad.dayBefore') : t('pad.dayToday')}
            </button>
          ))}
        </div>
      )}
      <label class="pad-note">
        <span class="sr">{t('pad.noteAdd')}</span>
        <input
          type="text"
          value={note}
          maxLength={80}
          placeholder={kind === 'credit' ? t('pad.note') : t('pad.notePay')}
          onInput={(e) => setNote((e.target as HTMLInputElement).value)}
          enterkeyhint="done"
        />
      </label>
      <div class="chips" role="group" aria-label={t('pad.chips')}>
        {NOTE_CHIPS[lang][kind].map((w) => (
          <button key={w} type="button" class="chip" onClick={() => setNote((n) => (n ? n + ', ' + w : w))}>{w}</button>
        ))}
      </div>
      <div class="keypad" role="group" aria-label={t('pad.enterAmount')}>
        {KEYS.map((k) => (
          <button
            key={k}
            class={'key' + (k === 'del' ? ' key-del' : '')}
            onClick={() => press(k)}
            aria-label={k === 'del' ? t('pad.clear') : k}
            data-key={k}
          >
            {k === 'del' ? <IconBackspace /> : digits(k, lang)}
          </button>
        ))}
      </div>
      <div class="pad-save">
        <button class={'btn btn-block btn-' + kind} disabled={!valid || busy} onClick={save} data-testid="save">
          <IconCheck />
          <span>{t('pad.save')}</span>
        </button>
      </div>
    </div>
  );
}
