// Share helpers. Every call can be blocked (sandboxed iframe, desktop browser, old WebView), so each
// returns whether it worked and the UI always keeps the text on screen with a Copy button.

export type ShareResult = 'shared' | 'cancelled' | 'unsupported';

export async function shareFile(blob: Blob, filename: string, text: string): Promise<ShareResult> {
  try {
    const file = new File([blob], filename, { type: blob.type || 'image/png' });
    if (!navigator.canShare?.({ files: [file] })) return 'unsupported';
    await navigator.share({ files: [file], text });
    return 'shared';
  } catch (err) {
    return (err as Error)?.name === 'AbortError' ? 'cancelled' : 'unsupported';
  }
}

export async function shareText(text: string): Promise<ShareResult> {
  try {
    if (!navigator.share) return 'unsupported';
    await navigator.share({ text });
    return 'shared';
  } catch (err) {
    return (err as Error)?.name === 'AbortError' ? 'cancelled' : 'unsupported';
  }
}

export async function copyText(text: string, fallbackEl?: HTMLTextAreaElement | null): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      if (!fallbackEl) return false;
      fallbackEl.focus();
      fallbackEl.select();
      return document.execCommand('copy');
    } catch {
      return false;
    }
  }
}

export function download(blob: Blob, filename: string): boolean {
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return true;
  } catch {
    return false;
  }
}
