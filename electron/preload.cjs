const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('duskwardDesktop', {
  getUpdateState: () => ipcRenderer.invoke('update:get-state'),
  checkForUpdates: () => ipcRenderer.invoke('update:check'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  onUpdateState: (callback) => {
    const listener = (_event, state) => {
      try { callback(state); } catch (_) { /* ignore renderer errors */ }
    };
    ipcRenderer.on('update:state', listener);
    return () => ipcRenderer.removeListener('update:state', listener);
  },
});
