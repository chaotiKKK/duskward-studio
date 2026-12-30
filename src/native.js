import { registerPlugin } from '@capacitor/core';

/** True inside the Android app (Capacitor native WebView). */
export function isNativeAndroid() {
  try {
    const cap = window.Capacitor;
    return !!(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform()
      && typeof cap.getPlatform === 'function' && cap.getPlatform() === 'android');
  } catch (_) { return false; }
}

let filesPlugin = null;
/** Native bridge for saving files to Downloads and copying text on Android. */
export function nativeFiles() {
  if (!filesPlugin) filesPlugin = registerPlugin('DuskwardFiles');
  return filesPlugin;
}

export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const s = String(reader.result || '');
      const comma = s.indexOf(',');
      resolve(comma >= 0 ? s.slice(comma + 1) : s);
    };
    reader.onerror = () => reject(reader.error || new Error('Could not read the file.'));
    reader.readAsDataURL(blob);
  });
}

/** Save a Blob into the phone's Downloads/Duskward Studio folder through the Android app. */
export async function saveBlobNative(blob, filename, mime) {
  const base64 = await blobToBase64(blob);
  return nativeFiles().saveFile({
    filename,
    mime: mime || blob.type || 'application/octet-stream',
    base64,
  });
}

/** Folder note for toasts after a native Android save. */
export function savedLocationNote(res) {
  return res && res.location && res.location !== 'shared' ? ` · ${res.location}` : '';
}
