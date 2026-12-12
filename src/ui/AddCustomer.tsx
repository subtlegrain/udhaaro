import { useRef, useState } from 'preact/hooks';
import { addCustomer, replace, state, t, toast, updateCustomer, back } from '../state';
import { Avatar, TopBar, fileToDataUrl } from './common';
import { IconCamera, IconCheck } from './icons';
import { matches } from '../core/translit';
import { digits } from '../core/format';
import type { Customer } from '../core/types';

export function AddCustomer({ prefill, editId }: { prefill?: string; editId?: string }) {
  const existing = editId ? state.customers.find((c) => c.id === editId) : undefined;
  const [name, setName] = useState(existing?.name ?? prefill ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [photo, setPhoto] = useState<string | undefined>(existing?.photo);
  const [err, setErr] = useState('');
  const [dupe, setDupe] = useState<Customer | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function onPhoto(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    try { setPhoto(await fileToDataUrl(f, 160, 0.75)); } catch { /* unreadable image: ignore */ }
  }

  async function create() {
    const c = await addCustomer(name.trim(), phone, photo);
    replace({ name: 'customer', id: c.id });
    toast(t('toast.customerAdded', { name: c.name }));
  }

  async function save(e: Event) {
    e.preventDefault();
    const n = name.trim();
    if (!n) { setErr(t('add.nameNeeded')); return; }
    if (existing) {
      await updateCustomer({ ...existing, name: n, phone: phone.trim(), photo });
      back();
      return;
    }
    const same = state.customers.find((c) => c.name.trim().toLowerCase() === n.toLowerCase() || (matches(c.name, n) && matches(n, c.name)));
    if (same && !dupe) { setDupe(same); return; }
    await create();
  }

  return (
    <div class="screen form">
      <TopBar title={existing ? t('add.editTitle') : t('add.title')} />
      <form onSubmit={save} class="formbody">
        <label class="field">
          <span>{t('add.name')}</span>
          <input
            value={name}
            onInput={(e) => { setName((e.target as HTMLInputElement).value); setErr(''); setDupe(null); }}
            autoFocus={!existing}
            autocomplete="off"
            enterkeyhint="next"
            data-testid="name"
          />
        </label>
        <label class="field">
          <span>{t('add.phone')}</span>
          <input
            type="tel"
            inputMode="tel"
            maxLength={10}
            value={phone}
            onInput={(e) => setPhone((e.target as HTMLInputElement).value)}
            autocomplete="off"
            enterkeyhint="done"
          />
          <small class="hint">{t('add.phoneHint')}</small>
        </label>
        <div class="photo-row">
          {photo ? <Avatar c={{ id: '', name, phone, photo, createdAt: 0 }} size={72} /> : null}
          <button type="button" class="btn btn-quiet" onClick={() => fileRef.current?.click()}>
            <IconCamera />
            <span>{photo ? t('add.photoChange') : t('add.photo')}</span>
          </button>
          {photo && (
            <button type="button" class="linkbtn" onClick={() => setPhoto(undefined)}>{t('add.photoRemove')}</button>
          )}
          <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={onPhoto} />
        </div>
        {!photo && <p class="hint">{t('add.photoNote')}</p>}
        {err && <p class="error" role="alert">{err}</p>}
        {dupe && (
          <div class="dupe" role="alert" data-testid="dupe">
            <p>{t('add.dupe', { name: dupe.name, phone: dupe.phone ? digits(dupe.phone, state.settings.lang) : t('add.noPhone') })}</p>
            <button type="button" class="btn btn-primary btn-block" onClick={() => replace({ name: 'customer', id: dupe.id })}>
              <span>{t('add.openExisting')}</span>
            </button>
            <button type="button" class="btn btn-quiet btn-block" onClick={create}>
              <span>{t('add.addAnyway')}</span>
            </button>
          </div>
        )}
        <div class="dock">
          <button class="btn btn-primary btn-block" type="submit" data-testid="add-save">
            <IconCheck />
            <span>{existing ? t('common.save') : t('add.save')}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
