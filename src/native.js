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

let displayPlugin = null;
/** Native bridge that reports the real system bar state on Android. */
function nativeDisplay() {
  if (!displayPlugin) displayPlugin = registerPlugin('DuskwardDisplay');
  return displayPlugin;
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
async function saveBlobNative(blob, filename, mime) {
  const base64 = await blobToBase64(blob);
  return nativeFiles().saveFile({
    filename,
    mime: mime || blob.type || 'application/octet-stream',
    base64,
  });
}

/** Folder note for toasts after a native Android save. */
function savedLocationNote(res) {
  return res && res.location && res.location !== 'shared' ? ` · ${res.location}` : '';
}

function escText(s) {
  return String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

/**
 * Shared save helper for all downloads in the Android app: saves the Blob through the
 * native plugin, shows the toast (with the folder note) and reports failures.
 * Returns null outside the Android app so callers can run their web save path.
 * Inside the Android app it returns true on success and false on failure.
 *
 * savedMsg: HTML text without the folder note, or (res, note) => HTML where note is the
 * escaped folder suffix. afterSave runs after a successful native save and before the toast.
 */
export async function saveBlobOnAndroid(app, blob, filename, {
  savedMsg = '',
  failedMsg = 'Could not save the file',
  afterSave = null,
  duration = 3800,
} = {}) {
  if (!isNativeAndroid()) return null;
  try {
    const res = await saveBlobNative(blob, filename, blob.type);
    if (afterSave) await afterSave(res);
    const note = escText(savedLocationNote(res));
    const msg = typeof savedMsg === 'function' ? savedMsg(res, note) : `${savedMsg}${note}`;
    if (msg && app && typeof app.showToast === 'function') app.showToast(msg, duration);
    return true;
  } catch (err) {
    if (app && typeof app.showToast === 'function') {
      app.showToast(`${failedMsg}: ${escText(err && err.message || String(err))}`, 4400);
    }
    return false;
  }
}

/**
 * Reads whether the Android system bars are hidden right now.
 * Returns true/false, or null when the state cannot be read.
 */
export async function getNativeFullscreen() {
  if (!isNativeAndroid()) return null;
  try {
    const res = await nativeDisplay().isFullscreen();
    return !!(res && res.hidden);
  } catch (_) { return null; }
}
