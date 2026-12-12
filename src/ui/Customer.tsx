import { useMemo, useState } from 'preact/hooks';
import { balanceOf, entriesFor, lastUndoable, withRunning } from '../core/ledger';
import { formatPaisa } from '../core/format';
import { formatDate, formatShortDate } from '../core/dates';
import type { Entry } from '../core/types';
import { go, state, strikeEntry, t, toast } from '../state';
import { Avatar, Sheet, TopBar } from './common';
import { IconMinus, IconPen, IconPhone, IconPlus, IconStrike, IconUndo } from './icons';
import { ShareButton } from './share-slot';

export function CustomerScreen({ id }: { id: string }) {
  const lang = state.settings.lang;
  const c = state.customers.find((x) => x.id === id);
  const mine = useMemo(() => entriesFor(state.entries, id), [state.entries, id]);
  const rows = useMemo(() => withRunning(mine).reverse(), [mine]);
  const [sheet, setSheet] = useState<{ type: 'entry'; e: Entry } | { type: 'undo'; e: Entry } | null>(null);
  if (!c) return null;
  const bal = balanceOf(mine);
  const undoable = lastUndoable(state.entries, id);
  const byId = new Map(mine.map((e) => [e.id, e]));

  return (
    <div class="screen customer">
      <TopBar
        title={c.name}
        sub={c.phone ? <a class="phone-link" href={'tel:' + c.phone}><IconPhone />{c.phone}</a> : undefined}
        right={
          <button class="iconbtn" onClick={() => go({ name: 'addCustomer', editId: c.id })} aria-label={t('cust.edit')}>
            <Avatar c={c} size={40} />
          </button>
        }
      />

      <section class={'balance-card ' + (bal > 0 ? 'owes' : bal < 0 ? 'adv' : 'zero')} aria-live="polite">
        <span class="balance-label">{bal > 0 ? t('cust.balance') : bal < 0 ? t('cust.advance') : t('cust.settled')}</span>
        {bal !== 0 && <strong class="balance-amt" data-testid="balance">{formatPaisa(Math.abs(bal), lang)}</strong>}
        {bal === 0 && <strong class="balance-amt" data-testid="balance">{formatPaisa(0, lang)}</strong>}
      </section>

      <div class="verbs">
        <button class="btn btn-credit" onClick={() => go({ name: 'pad', id, kind: 'credit' })}>
          <IconPlus />
          <span class="verb-word">{t('verb.credit')}</span>
          <span class="verb-hint">{t('verb.creditHint')}</span>
        </button>
        <button class="btn btn-payment" onClick={() => go({ name: 'pad', id, kind: 'payment' })}>
          <IconMinus />
          <span class="verb-word">{t('verb.payment')}</span>
          <span class="verb-hint">{t('verb.paymentHint')}</span>
        </button>
      </div>

      <ShareButton customerId={id} />

      <div class="book-head">
        <h2>{t('cust.history')}</h2>
        {undoable && (
          <button class="linkbtn" onClick={() => setSheet({ type: 'undo', e: undoable })}>
            <IconUndo />
            {t('cust.undo')}
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <p class="empty">{t('cust.noEntries')}</p>
      ) : (
        <ol class="book" reversed>
          {rows.map(({ entry: e, after }) => {
            const struck = !!e.voidedAt;
            const was = e.editOf ? byId.get(e.editOf) : undefined;
            return (
              <li key={e.id} class={'line ' + e.kind + (struck ? ' struck' : '')}>
                <button class="line-btn" onClick={() => setSheet({ type: 'entry', e })}>
                  <span class="line-date">{formatShortDate(e.at, lang)}</span>
                  <span class="line-main">
                    <span class="line-verb">{e.kind === 'credit' ? t('verb.credit') : t('verb.payment')}</span>
                    {e.note && <span class="line-note">{e.note}</span>}
                    {struck && <span class="tag">{e.voidReason === 'edit' ? t('entry.struckEdit') : t('entry.struckUndo')}</span>}
                    {was && <span class="tag tag-soft">{t('entry.editOf')}</span>}
                  </span>
                  <span class="line-amt">
                    <span class="amt">{(e.kind === 'credit' ? '+' : '−') + formatPaisa(e.paisa, lang)}</span>
                    {!struck && <span class="line-after">{t('entry.after', { amt: formatPaisa(after, lang) })}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {sheet?.type === 'entry' && (
        <Sheet
          onClose={() => setSheet(null)}
          title={t('sheet.entry', { date: formatDate(sheet.e.at, lang), verb: sheet.e.kind === 'credit' ? t('verb.credit') : t('verb.payment') })}
        >
          <p class="sheet-amt">{formatPaisa(sheet.e.paisa, lang)}{sheet.e.note ? ' · ' + sheet.e.note : ''}</p>
          {sheet.e.voidedAt ? (
            <p class="sheet-text">{t('sheet.struckInfo', { date: formatDate(sheet.e.voidedAt, lang) })}</p>
          ) : (
            <div class="stack">
              <button class="btn btn-quiet btn-block" onClick={() => { const e = sheet.e; setSheet(null); go({ name: 'pad', id, kind: e.kind, editId: e.id }); }}>
                <IconPen />
                <span>{t('sheet.correct')}</span>
              </button>
              <StrikeConfirm entry={sheet.e} onDone={() => setSheet(null)} />
            </div>
          )}
        </Sheet>
      )}
      {sheet?.type === 'undo' && (
        <Sheet onClose={() => setSheet(null)} title={t('cust.undo')}>
          <p class="sheet-text">
            {t('sheet.undoAsk', { verb: sheet.e.kind === 'credit' ? t('verb.credit') : t('verb.payment'), amt: formatPaisa(sheet.e.paisa, lang) })}
          </p>
          <div class="stack">
            <button class="btn btn-danger btn-block" onClick={async () => { await strikeEntry(sheet.e.id); setSheet(null); toastStruck(); }}>
              <IconStrike />
              <span>{t('sheet.yesStrike')}</span>
            </button>
            <button class="btn btn-quiet btn-block" onClick={() => setSheet(null)}>{t('common.cancel')}</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

function toastStruck() { toast(t('toast.struck')); }

function StrikeConfirm({ entry, onDone }: { entry: Entry; onDone: () => void }) {
  const [ask, setAsk] = useState(false);
  if (!ask)
    return (
      <button class="btn btn-quiet btn-block danger-text" onClick={() => setAsk(true)}>
        <IconStrike />
        <span>{t('sheet.strike')}</span>
      </button>
    );
  return (
    <div class="confirm">
      <p class="sheet-text">{t('sheet.strikeAsk')}</p>
      <button class="btn btn-danger btn-block" onClick={async () => { await strikeEntry(entry.id); onDone(); toastStruck(); }}>
        <IconStrike />
        <span>{t('sheet.yesStrike')}</span>
      </button>
    </div>
  );
}
