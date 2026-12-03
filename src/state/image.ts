import type { ImageSource } from './store';

/** טוען Blob לתמונה בדפדפן. */
export function loadImageSource(blob: Blob): Promise<ImageSource> {
  return new Promise((resolve, reject) => {
    const el = new Image();
    const url = URL.createObjectURL(blob);
    el.onload = () => {
      resolve({ el, w: el.naturalWidth, h: el.naturalHeight, blob });
    };
    el.onerror = () => {
      reject(new Error('לא ניתן לקרוא את התמונה'));
    };
    el.src = url;
  });
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      if (typeof r.result === 'string') resolve(r.result);
      else reject(new Error('הקובץ לא נקרא כמחרוזת'));
    };
    r.onerror = () => {
      reject(r.error ?? new Error('שגיאה בקריאת הקובץ'));
    };
    r.readAsDataURL(blob);
  });
}

export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
