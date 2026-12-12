import { useEffect, useRef, useState } from 'preact/hooks';
import { cropRect } from '../qr-crop';
import { t } from '../state';
import { Sheet } from './common';
import { IconCheck } from './icons';

/** Manual fallback: drag a square over the QR. Positions are fractions of the shown image. */
export function CropSheet({ file, onDone, onClose }: { file: Blob; onDone: (b: Blob) => void; onClose: () => void }) {
  const [url] = useState(() => URL.createObjectURL(file));
  const img = useRef<HTMLImageElement>(null);
  const [dim, setDim] = useState<{ w: number; h: number } | null>(null);
  const [box, setBox] = useState({ x: 0, y: 0, s: 1 }); // s = side as a fraction of the shorter edge
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  useEffect(() => () => URL.revokeObjectURL(url), []);

  const short = dim ? Math.min(dim.w, dim.h) : 1;
  const sideW = dim ? (box.s * short) / dim.w : 0; // as a fraction of width
  const sideH = dim ? (box.s * short) / dim.h : 0;
  const clamp = (b: typeof box) => ({ ...b, x: Math.min(Math.max(0, b.x), 1 - (b.s * short) / (dim?.w ?? 1)), y: Math.min(Math.max(0, b.y), 1 - (b.s * short) / (dim?.h ?? 1)) });

  function onDown(e: PointerEvent) {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, x: box.x, y: box.y };
  }
  function onMove(e: PointerEvent) {
    const d = drag.current;
    const r = img.current?.getBoundingClientRect();
    if (!d || !r) return;
    setBox((b) => clamp({ ...b, x: d.x + (e.clientX - d.px) / r.width, y: d.y + (e.clientY - d.py) / r.height }));
  }
  function onKey(e: KeyboardEvent) {
    const step = 0.02;
    const m: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (m[e.key]) { e.preventDefault(); setBox((b) => clamp({ ...b, x: b.x + m[e.key][0], y: b.y + m[e.key][1] })); }
  }
  async function use() {
    const el = img.current;
    if (!el || !dim) return;
    const side = box.s * short;
    const m = side * 0.08; // white quiet zone around what she picked
    const blob = await cropRect(el, box.x * dim.w - m, box.y * dim.h - m, side + 2 * m, side + 2 * m);
    if (blob) onDone(blob);
  }

  return (
    <Sheet onClose={onClose} title={t('crop.title')} label={t('crop.title')}>
      <p class="sheet-text">{t('crop.help')}</p>
      <div class="crop-wrap">
        <img ref={img} src={url} alt="" onLoad={(e) => {
          const i = e.currentTarget as HTMLImageElement;
          const w = i.naturalWidth, h = i.naturalHeight, sh = Math.min(w, h);
          setDim({ w, h });
          // start with the largest centred square: a square QR photo is kept whole, quiet zone included
          setBox({ s: 1, x: (1 - sh / w) / 2, y: (1 - sh / h) / 2 });
        }} />
        {dim && (
          <div
            class="crop-box"
            role="slider"
            tabIndex={0}
            aria-label={t('crop.title')}
            aria-valuetext={`${Math.round(box.x * 100)}%, ${Math.round(box.y * 100)}%`}
            style={{ left: box.x * 100 + '%', top: box.y * 100 + '%', width: sideW * 100 + '%', height: sideH * 100 + '%' }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={() => (drag.current = null)}
            onKeyDown={onKey}
            data-testid="crop-box"
          />
        )}
      </div>
      <label class="field">
        <span>{t('crop.size')}</span>
        <input type="range" min={15} max={100} value={Math.round(box.s * 100)} onInput={(e) => setBox((b) => clamp({ ...b, s: Number((e.target as HTMLInputElement).value) / 100 }))} />
      </label>
      <button class="btn btn-primary btn-block" onClick={use} disabled={!dim} data-testid="crop-use">
        <IconCheck />
        <span>{t('crop.use')}</span>
      </button>
    </Sheet>
  );
}
