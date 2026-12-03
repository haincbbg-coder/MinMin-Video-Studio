const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('minmin', Object.freeze({
  load: () => ipcRenderer.invoke('workflows:load'),
  save: (items) => ipcRenderer.invoke('workflows:save', items),
  selectFolder: () => ipcRenderer.invoke('folder:pick')
}));
