// Find her QR inside a photo of a standee or a full-screen wallet screenshot, and keep only that square.
// The QR is located on the phone (BarcodeDetector) purely to crop it; we use only its bounding box, never its value, and send nothing.

export type CropResult = { blob: Blob; status: 'cropped' | 'not-found' | 'no-detector' };

export async function cropToQr(f: Blob): Promise<CropResult> {
  try {
    const BD = (globalThis as any).BarcodeDetector;
    if (!BD) return { blob: f, status: 'no-detector' };
    const bmp = await createImageBitmap(f);
    const [hit] = await new BD({ formats: ['qr_code'] }).detect(bmp);
    if (!hit) return { blob: f, status: 'not-found' };
    const { x, y, width: w, height: h } = hit.boundingBox;
    const m = Math.round(w * 0.12);
    const blob = await cropRect(bmp, x - m, y - m, w + 2 * m, h + 2 * m);
    return { blob: blob ?? f, status: blob ? 'cropped' : 'not-found' };
  } catch {
    return { blob: f, status: 'no-detector' };
  }
}

/** Copy a rectangle of an image onto white (so a margin outside the photo stays white, as a QR needs). */
export function cropRect(src: CanvasImageSource, x: number, y: number, w: number, h: number): Promise<Blob | null> {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w));
  cv.height = Math.max(1, Math.round(h));
  const c = cv.getContext('2d')!;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, cv.width, cv.height);
  c.imageSmoothingEnabled = false; // keep module edges sharp
  c.drawImage(src, x, y, w, h, 0, 0, cv.width, cv.height);
  return new Promise((r) => cv.toBlob((b) => r(b), 'image/png'));
}
