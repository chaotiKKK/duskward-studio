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
    if (s.status === 'available') setPill(app, { text: `Update v${s.version || ''} available` });
    else if (s.status === 'checking') setPill(app, { text: 'Checking for updates…' });
    else setPill(app, { icon: true });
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
    const version = String(data.tag_name).replace(/^v/i, '');
    const assets = Array.isArray(data.assets) ? data.assets : [];
    const apk = assets.find((a) => /\.apk$/i.test(a.name || ''));
    const url = apk ? apk.browser_download_url : data.html_url;
    app._updateManual = false;
    applyState(app, { status: 'available', version, url });
  } catch (_) {
    if (manual) {
      app._updateManual = false;
      app.showToast('Update check failed — check your connection and try again.', 4200);
    }
    applyState(app, { status: 'current', version: VERSION });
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
    if (u.status === 'available' && u.url) { openExternal(u.url); return; }
    if (u.status === 'checking') return;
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
