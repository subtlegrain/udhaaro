import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { back, t } from '../state';
import { IconBack } from './icons';
import type { Customer } from '../core/types';

export function TopBar(props: { title: ComponentChildren; right?: ComponentChildren; sub?: ComponentChildren }) {
  return (
    <header class="topbar">
      <button class="iconbtn" onClick={back} aria-label={t('common.back')}>
        <IconBack />
      </button>
      <div class="topbar-title">
        <h1>{props.title}</h1>
        {props.sub && <div class="topbar-sub">{props.sub}</div>}
      </div>
      {props.right}
    </header>
  );
}

export function Avatar({ c, size = 48 }: { c: Customer; size?: number }) {
  if (c.photo) return <img class="avatar" src={c.photo} alt="" width={size} height={size} style={{ width: size + 'px', height: size + 'px' }} />;
  const first = [...c.name.trim()][0] ?? '?';
  // Keep a Devanagari letter whole with its vowel sign (e.g. "सी").
  const m = c.name.trim().match(/^[ऀ-ॿ][ऺ-ॏ॑-ॗॢॣऀ-ः]*/);
  return (
    <span class="avatar avatar-letter" style={{ width: size + 'px', height: size + 'px', fontSize: Math.round(size * 0.42) + 'px' }} aria-hidden="true">
      {m ? m[0].replace(/्$/, '') : first.toUpperCase()}
    </span>
  );
}

/** Bottom sheet; focus moves in, Escape closes. */
export function Sheet(props: { title?: ComponentChildren; onClose: () => void; children: ComponentChildren; label?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') props.onClose(); };
    addEventListener('keydown', onKey);
    return () => { removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, []);
  return (
    <div class="scrim" onClick={(e) => { if (e.target === e.currentTarget) props.onClose(); }}>
      <div class="sheet" role="dialog" aria-modal="true" aria-label={props.label} tabIndex={-1} ref={ref}>
        <div class="sheet-grip" aria-hidden="true" />
        {props.title && <h2 class="sheet-title">{props.title}</h2>}
        {props.children}
      </div>
    </div>
  );
}

/** Shrink a camera photo to a small JPEG data URL so it fits comfortably in IndexedDB and backups. */
export function fileToDataUrl(file: File, max: number, quality = 0.8, type = 'image/jpeg'): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const ctx = cv.getContext('2d')!;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(cv.toDataURL(type, quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')); };
    img.src = url;
  });
}
