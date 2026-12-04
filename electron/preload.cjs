const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('minmin', Object.freeze({
  load: () => ipcRenderer.invoke('workflows:load'),
  save: (items) => ipcRenderer.invoke('workflows:save', items),
  selectFolder: () => ipcRenderer.invoke('folder:pick'),
  mediaPickInputs: () => ipcRenderer.invoke('media:pickInputs'),
  mediaPickOutput: () => ipcRenderer.invoke('media:pickOutput'),
  mediaRun: (spec) => ipcRenderer.invoke('media:run', spec),
  mediaCancel: () => ipcRenderer.invoke('media:cancel'),
  onMediaProgress: callback => {
    if (typeof callback !== 'function') throw new Error('Expected callback');
    const handler = (event, payload) => callback(payload);
    ipcRenderer.on('media:progress', handler);
    return () => ipcRenderer.removeListener('media:progress', handler);
  }
}));
