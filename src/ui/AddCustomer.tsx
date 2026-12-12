import { useRef, useState } from 'preact/hooks';
import { addCustomer, replace, state, t, toast, updateCustomer, back } from '../state';
import { Avatar, TopBar, fileToDataUrl } from './common';
import { IconCamera, IconCheck } from './icons';
import { matches } from '../core/translit';

export function AddCustomer({ prefill, editId }: { prefill?: string; editId?: string }) {
  const existing = editId ? state.customers.find((c) => c.id === editId) : undefined;
  const [name, setName] = useState(existing?.name ?? prefill ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [photo, setPhoto] = useState<string | undefined>(existing?.photo);
  const [err, setErr] = useState('');
  const [dupeOk, setDupeOk] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function onPhoto(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    try { setPhoto(await fileToDataUrl(f, 160, 0.75)); } catch { /* unreadable image: ignore */ }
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
    const dupe = state.customers.find((c) => c.name.trim().toLowerCase() === n.toLowerCase() || (matches(c.name, n) && matches(n, c.name)));
    if (dupe && !dupeOk) { setErr(t('add.dupe', { name: dupe.name })); setDupeOk(true); return; }
    const c = await addCustomer(n, phone, photo);
    replace({ name: 'customer', id: c.id });
    toast(t('toast.customerAdded', { name: c.name }));
  }

  return (
    <div class="screen form">
      <TopBar title={existing ? t('add.editTitle') : t('add.title')} />
      <form onSubmit={save} class="formbody">
        <label class="field">
          <span>{t('add.name')}</span>
          <input
            value={name}
            onInput={(e) => { setName((e.target as HTMLInputElement).value); setErr(''); setDupeOk(false); }}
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
            value={phone}
            onInput={(e) => setPhone((e.target as HTMLInputElement).value)}
            autocomplete="off"
            enterkeyhint="done"
          />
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
