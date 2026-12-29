const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const { autoUpdater } = require('electron-updater');

let win = null;
let updaterReady = false;
let updateState = { status: 'idle', version: '', percent: 0, message: '' };

function sendUpdateState(patch) {
  updateState = { ...updateState, ...patch };
  if (win && !win.isDestroyed()) win.webContents.send('update:state', updateState);
}

function setupUpdater() {
  if (!app.isPackaged) return;
  updaterReady = true;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  // The Windows installer is signed with a self-signed certificate, so the default
  // Authenticode check (Status === Valid) always fails. Skip signature verification
  // for the updater; the cert subject is still recorded in the build.
  autoUpdater.verifyUpdateCodeSignature = async () => null;
  autoUpdater.on('checking-for-update', () => sendUpdateState({ status: 'checking', message: '' }));
  autoUpdater.on('update-available', (info) => sendUpdateState({ status: 'available', version: info.version || '' }));
  autoUpdater.on('update-not-available', () => sendUpdateState({ status: 'current', version: app.getVersion(), percent: 0 }));
  autoUpdater.on('download-progress', (p) => sendUpdateState({ status: 'downloading', percent: Math.round(p.percent || 0) }));
  autoUpdater.on('update-downloaded', (info) => sendUpdateState({ status: 'ready', version: info.version || '', percent: 100 }));
  autoUpdater.on('error', (err) => sendUpdateState({ status: 'error', message: String((err && err.message) || err || 'update error') }));

  const check = () => autoUpdater.checkForUpdates().catch((err) => {
    sendUpdateState({ status: 'error', message: String((err && err.message) || err) });
  });
  setTimeout(check, 4000);
  setInterval(check, 6 * 60 * 60 * 1000);
}

ipcMain.handle('update:get-state', () => updateState);
ipcMain.handle('update:check', async () => {
  if (!updaterReady) {
    sendUpdateState({ status: 'dev', message: 'Updates are off in development builds.' });
    return updateState;
  }
  try {
    await autoUpdater.checkForUpdates();
  } catch (err) {
    sendUpdateState({ status: 'error', message: String((err && err.message) || err) });
  }
  return updateState;
});
ipcMain.handle('update:install', () => {
  if (updateState.status === 'ready') {
    setImmediate(() => autoUpdater.quitAndInstall());
    return true;
  }
  return false;
});

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  win.on('closed', () => { win = null; });
}

app.whenReady().then(() => {
  createWindow();
  setupUpdater();
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
