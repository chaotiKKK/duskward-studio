import { registerPlugin } from '@capacitor/core';
import { ico } from './constants.js';

const VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.0.0';
const RELEASES_API = 'https://api.github.com/repos/chaotiKKK/duskward-studio/releases/latest';

function parseVersion(v) {
  return String(v || '').replace(/^v/i, '').split(/[^0-9]+/).filter(Boolean).slice(0, 3).map((n) => parseInt(n, 10) || 0);
}

export function isNewerVersion(latest, current = VERSION) {
  const a = parseVersion(latest), b = parseVersion(current);
  for (let i = 0; i < 3; i++) {
    const d = (a[i] || 0) - (b[i] || 0);
    if (d !== 0) return d > 0;
  }
  return false;
}

// Picks the release APK asset from the GitHub release payload for the in-app Android updater.
export function findApkAsset(release) {
  if (!release || !release.tag_name) return null;
  const assets = Array.isArray(release.assets) ? release.assets : [];
  const apk = assets.find((a) => a && /\.apk$/i.test(a.name || '') && a.browser_download_url);
  if (!apk) return null;
  return {
    version: String(release.tag_name).replace(/^v/i, ''),
    url: apk.browser_download_url,
    size: Number(apk.size) || 0,
    name: apk.name || '',
  };
}

function isNativeApp() {
  try {
    const cap = window.Capacitor;
    return !!(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
  } catch (_) { return false; }
}

function pillFor(app) {
  return app && app.root ? app.root.querySelector('#update-pill') : null;
}

function setPill(app, { text = '', icon = false, show = true } = {}) {
  const pill = pillFor(app);
  if (!pill) return;
  pill.classList.toggle('icon-only', show && icon);
  if (!show) pill.innerHTML = '';
  else if (icon) pill.innerHTML = ico('repeat');
  else pill.innerHTML = text ? `<span class="upd-dot"></span>${text}` : '';
  pill.style.display = show ? '' : 'none';
}

function applyState(app, state) {
  const s = state || { status: 'idle' };
  app.state.update = s;
  const mode = app.updateMode;
  if (mode === 'native') {
    if (s.status === 'checking') setPill(app, app._updateManual ? { text: 'Checking for updates…' } : { icon: true });
    else if (s.status === 'available') setPill(app, { text: `Update v${s.version || ''}` });
    else if (s.status === 'downloading') setPill(app, { text: s.percent >= 0 ? `Loading update ${s.percent}%` : 'Loading update…' });
    else if (s.status === 'downloaded') setPill(app, { text: `Install update${s.version ? ` v${s.version}` : ''}` });
    else if (s.status === 'permission') setPill(app, { text: 'Allow app installs' });
    else if (s.status === 'confirming') setPill(app, { text: 'Confirm install' });
    else if (s.status === 'installing') setPill(app, { text: 'Installing update…' });
    else if (s.status === 'installed') setPill(app, { icon: true });
    else setPill(app, { icon: true });
    if (app._updateManual && ['current', 'error'].includes(s.status)) {
      app._updateManual = false;
      if (s.status === 'current') app.showToast(`You are on the latest version (<b>v${VERSION}</b>).`, 3000);
      else app.showToast('Update check failed — check your connection and try again.', 4200);
    }
    return;
  }
  if (mode !== 'electron') { setPill(app, { show: false }); return; }

  if (s.status === 'downloading') setPill(app, { text: `Downloading update ${s.percent || 0}%` });
  else if (s.status === 'available') setPill(app, { text: 'Update found — downloading…' });
  else if (s.status === 'ready') setPill(app, { text: `Restart to update${s.version ? ` v${s.version}` : ''}` });
  else if (s.status === 'checking') setPill(app, app._updateManual ? { text: 'Checking for updates…' } : { icon: true });
  else setPill(app, { icon: true });

  if (app._updateManual && ['current', 'error', 'dev'].includes(s.status)) {
    app._updateManual = false;
    if (s.status === 'current') app.showToast(`You are on the latest version (<b>v${VERSION}</b>).`, 3000);
    else if (s.status === 'dev') app.showToast('Updates are off in development builds.', 3000);
    else app.showToast('Update check failed — check your connection and try again.', 4200);
  }
}

async function checkNativeUpdate(app, manual = false) {
  try {
    const res = await fetch(RELEASES_API, { headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const newer = data && data.tag_name && isNewerVersion(data.tag_name, VERSION);
    if (!newer) {
      if (manual) {
        app._updateManual = false;
        app.showToast(`You are on the latest version (<b>v${VERSION}</b>).`, 3000);
      }
      applyState(app, { status: 'current', version: VERSION });
      return;
    }
    const apk = findApkAsset(data);
    if (!apk) throw new Error('No APK asset in the latest release.');
    app._updateManual = false;
    applyState(app, { status: 'available', version: apk.version, url: apk.url, size: apk.size });
  } catch (_) {
    if (manual) {
      app._updateManual = false;
      app.showToast('Update check failed — check your connection and try again.', 4200);
      applyState(app, { status: 'current', version: VERSION });
    } else {
      applyState(app, { status: 'idle', version: VERSION });
    }
  }
}

function nativeUpdater(app) {
  if (!app._nativeUpdater) app._nativeUpdater = registerPlugin('AppUpdater');
  return app._nativeUpdater;
}

function bindNativeListeners(app) {
  if (app._nativeListenersBound) return;
  app._nativeListenersBound = true;
  const updater = nativeUpdater(app);
  updater.addListener('downloadProgress', (d) => {
    const u = app.state.update || {};
    if (u.status !== 'downloading') return;
    const percent = typeof d.percent === 'number' && d.percent >= 0 ? Math.min(99, Math.round(d.percent)) : -1;
    applyState(app, { ...u, status: 'downloading', percent, downloaded: d.downloaded || 0, total: d.total || 0 });
  });
  updater.addListener('permissionGranted', () => {
    const u = app.state.update || {};
    if (u.status === 'permission') startNativeInstall(app);
  });
  updater.addListener('installState', (s) => {
    const u = app.state.update || {};
    const status = s && s.status;
    if (status === 'confirming') {
      applyState(app, { ...u, status: 'confirming' });
      app.showToast('Confirm the update in the installer window.', 3200);
    } else if (status === 'installed') {
      applyState(app, { ...u, status: 'installed' });
    } else if (status === 'cancelled') {
      applyState(app, { ...u, status: 'downloaded' });
      app.showToast('Update install cancelled. Tap the update button to try again.', 3600);
    } else if (status === 'error') {
      applyState(app, { ...u, status: 'error', message: s.message || 'Install failed' });
      app.showToast('Update install failed: ' + String(s.message || 'unknown error'), 4600);
    }
  });
}

async function openNativeInstallSettings(app) {
  try {
    await nativeUpdater(app).openInstallSettings();
    app.showToast('Allow Duskward Studio to install apps, then return to the app.', 4400);
  } catch (err) {
    applyState(app, { status: 'error', message: String((err && err.message) || err) });
    app.showToast('Could not open the install permission settings.', 4000);
  }
}

async function startNativeDownload(app, asset) {
  const u = app.state.update || {};
  const version = asset.version || u.version || '';
  const url = asset.url || u.url;
  if (!url) return;
  applyState(app, { status: 'downloading', version, url, size: asset.size || u.size || 0, percent: 0 });
  app.showToast(`Loading update v${version}…`, 2400);
  try {
    const res = await nativeUpdater(app).download({ url });
    if (res && res.needsPermission) {
      applyState(app, { status: 'permission', version, url, size: asset.size || u.size || 0, percent: 100 });
      await openNativeInstallSettings(app);
      return;
    }
    await startNativeInstall(app);
  } catch (err) {
    const msg = String((err && err.message) || err || '');
    if (/cancel/i.test(msg)) {
      applyState(app, { status: 'available', version, url, size: asset.size || u.size || 0 });
      return;
    }
    applyState(app, { status: 'error', version, url, size: asset.size || u.size || 0, message: msg });
    app.showToast('Update download failed. Check your connection and try again.', 4400);
  }
}

async function startNativeInstall(app) {
  const u = app.state.update || {};
  applyState(app, { ...u, status: 'installing' });
  try {
    const res = await nativeUpdater(app).install();
    if (res && res.needsPermission) {
      applyState(app, { ...u, status: 'permission' });
      await openNativeInstallSettings(app);
      return;
    }
    applyState(app, { ...u, status: 'installing' });
  } catch (err) {
    const msg = String((err && err.message) || err);
    applyState(app, { ...u, status: 'error', message: msg });
    app.showToast('Update install failed: ' + msg, 4600);
  }
}

async function openExternal(url) {
  try {
    const mod = await import('@capacitor/browser');
    if (mod && mod.Browser && typeof mod.Browser.open === 'function') {
      await mod.Browser.open({ url });
      return;
    }
  } catch (_) { /* fall back to a normal tab */ }
  try { window.open(url, '_blank', 'noopener'); } catch (_) { /* ignore */ }
}

export function setupUpdater(app) {
  app.getVersion = () => VERSION;
  if (window.duskwardDesktop) {
    app.updateMode = 'electron';
    setPill(app, { icon: true });
    const desktop = window.duskwardDesktop;
    desktop.onUpdateState((state) => applyState(app, state));
    desktop.getUpdateState().then((state) => applyState(app, state)).catch(() => {});
    return;
  }
  if (isNativeApp()) {
    app.updateMode = 'native';
    setPill(app, { icon: true });
    try { bindNativeListeners(app); } catch (err) { console.warn('[update] native updater unavailable', err); }
    checkNativeUpdate(app);
    return;
  }
  app.updateMode = 'web';
  setPill(app, { show: false });
}

export async function handleUpdateClick(app) {
  const u = app.state.update || {};
  const mode = app.updateMode;
  if (mode === 'native') {
    if (['checking', 'downloading', 'installing', 'confirming'].includes(u.status)) return;
    if (u.status === 'available' && u.url) { await startNativeDownload(app, u); return; }
    if (u.status === 'downloaded') { await startNativeInstall(app); return; }
    if (u.status === 'permission') {
      const check = await nativeUpdater(app).canInstall().catch(() => null);
      if (check && check.granted) await startNativeInstall(app);
      else await openNativeInstallSettings(app);
      return;
    }
    if (u.status === 'error' && u.url) { await startNativeDownload(app, u); return; }
    app._updateManual = true;
    applyState(app, { status: 'checking' });
    await checkNativeUpdate(app, true);
    return;
  }
  if (mode !== 'electron' || !window.duskwardDesktop) return;
  if (u.status === 'ready') {
    await window.duskwardDesktop.installUpdate();
    return;
  }
  if (u.status === 'downloading' || u.status === 'available' || u.status === 'checking') return;
  app._updateManual = true;
  applyState(app, { status: 'checking' });
  try {
    await window.duskwardDesktop.checkForUpdates();
  } catch (_) {
    app._updateManual = false;
    applyState(app, { status: 'error' });
    app.showToast('Update check failed — check your connection and try again.', 4200);
  }
}
