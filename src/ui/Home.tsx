import { useMemo, useState } from 'preact/hooks';
import { balances, notPaidIn, sortByRecency, totalReceivable } from '../core/ledger';
import { formatPaisa, formatNumber } from '../core/format';
import { formatShortDate } from '../core/dates';
import { searchCustomers } from '../core/translit';
import { go, state, t, saveSettings } from '../state';
import { Avatar, TopBar } from './common';
import { IconClock, IconGear, IconPlus, IconSearch } from './icons';
import type { Customer } from '../core/types';

export function Home() {
  const { customers, entries, settings } = state;
  const lang = settings.lang;
  const [q, setQ] = useState('');
  const bal = useMemo(() => balances(entries), [entries]);
  const sorted = useMemo(() => sortByRecency(customers, entries), [customers, entries]);
  const shown = useMemo(() => searchCustomers(sorted, q), [sorted, q]);
  const total = useMemo(() => totalReceivable(entries), [entries]);
  const overdue = useMemo(() => notPaidIn(customers, entries, settings.remindDays), [customers, entries, settings.remindDays]);
  const lastAt = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of entries) if ((m.get(e.customerId) ?? 0) < e.at) m.set(e.customerId, e.at);
    return m;
  }, [entries]);

  return (
    <div class="screen home">
      <header class="cover">
        <div class="cover-row">
          <div class="brand">
            <img class="brand-mark" src="./icon.svg" alt="" width="40" height="40" />
            <span class="brand-name">{settings.shopName || t('app.name')}</span>
          </div>
          <button class="chipbtn" onClick={() => saveSettings({ lang: lang === 'ne' ? 'en' : 'ne' })} lang={lang === 'ne' ? 'en' : 'ne'}>
            {t('lang.toggle')}
          </button>
          <button class="iconbtn on-cover" onClick={() => go({ name: 'settings' })} aria-label={t('home.settings')}>
            <IconGear />
          </button>
        </div>
        <div class="cover-total" data-testid="total">
          <span class="cover-label">{total > 0 ? t('home.total') : t('home.totalNone')}</span>
          {total > 0 && <strong class="cover-amt">{formatPaisa(total, lang)}</strong>}
        </div>
      </header>

      {!state.persistent && <p class="warn">{t('home.memoryOnly')}</p>}

      {customers.length > 0 && (
        <div class="searchbar">
          <label class="search">
            <IconSearch />
            <input
              type="search"
              value={q}
              onInput={(e) => setQ((e.target as HTMLInputElement).value)}
              placeholder={t('home.search')}
              aria-label={t('home.search')}
              autocomplete="off"
              enterkeyhint="search"
            />
          </label>
        </div>
      )}

      {overdue.length > 0 && !q && (
        <button class="overdue-strip" onClick={() => go({ name: 'overdue' })}>
          <IconClock />
          <span>{t('home.overdue', { n: formatNumber(overdue.length, lang), d: formatNumber(settings.remindDays, lang) })}</span>
          <span class="chev" aria-hidden="true">›</span>
        </button>
      )}

      {customers.length === 0 ? (
        <p class="empty">{t('home.empty')}</p>
      ) : (
        <ul class="ledger-list" aria-label={t('app.name')}>
          {shown.map((c) => (
            <CustomerRow key={c.id} c={c} balance={bal.get(c.id) ?? 0} last={lastAt.get(c.id)} />
          ))}
        </ul>
      )}

      {q && shown.length === 0 && (
        <div class="nomatch">
          <p>{t('home.noMatch', { q })}</p>
        </div>
      )}

      <div class="dock">
        <button class="btn btn-primary btn-block" onClick={() => go({ name: 'addCustomer', prefill: q && shown.length === 0 ? q : undefined })}>
          <IconPlus />
          <span>{q && shown.length === 0 ? t('home.addNamed', { q }) : t('home.newCustomer')}</span>
        </button>
      </div>
    </div>
  );
}

function CustomerRow({ c, balance, last }: { c: Customer; balance: number; last?: number }) {
  const lang = state.settings.lang;
  return (
    <li>
      <button class="crow" onClick={() => go({ name: 'customer', id: c.id })}>
        <Avatar c={c} />
        <span class="crow-main">
          <span class="crow-name">{c.name}</span>
          <span class="crow-sub">{last ? formatShortDate(last, lang) : t('row.new')}</span>
        </span>
        <span class={'crow-amt ' + (balance > 0 ? 'owes' : balance < 0 ? 'adv' : 'zero')}>
          {balance > 0 ? formatPaisa(balance, lang) : balance < 0 ? t('row.advance', { amt: formatPaisa(-balance, lang) }) : t('row.settled')}
        </span>
      </button>
    </li>
  );
}

export function Overdue() {
  const { customers, entries, settings } = state;
  const lang = settings.lang;
  const list = notPaidIn(customers, entries, settings.remindDays);
  return (
    <div class="screen">
      <TopBar title={t('home.overdueTitle', { d: formatNumber(settings.remindDays, lang) })} />
      {list.length === 0 ? (
        <p class="empty">{t('home.overdueNone', { d: formatNumber(settings.remindDays, lang) })}</p>
      ) : (
        <ul class="ledger-list">
          {list.map((o) => (
            <li key={o.customer.id}>
              <button class="crow" onClick={() => go({ name: 'customer', id: o.customer.id })}>
                <Avatar c={o.customer} />
                <span class="crow-main">
                  <span class="crow-name">{o.customer.name}</span>
                  <span class="crow-sub">
                    {t('home.overdueDays', { d: formatNumber(o.days, lang) })}
                    {o.lastPaidAt ? '' : ' · ' + t('home.overdueNever')}
                  </span>
                </span>
                <span class="crow-amt owes">{formatPaisa(o.balance, lang)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

