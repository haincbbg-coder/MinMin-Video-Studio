const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('minmin', Object.freeze({
  appVersion: () => ipcRenderer.invoke('app:version'),
  diagnostics: () => ipcRenderer.invoke('app:diagnostics'),
  aiMediaHistory: () => ipcRenderer.invoke('aiMedia:history'),
  aiMediaVoices: (project,language) => ipcRenderer.invoke('aiMedia:voices',project,language),
  aiMediaGenerateImage: spec => ipcRenderer.invoke('aiMedia:generateImage',spec),
  aiMediaSynthesize: spec => ipcRenderer.invoke('aiMedia:synthesize',spec),
  aiMediaOpen: (id,index) => ipcRenderer.invoke('aiMedia:open',id,index),
  aiMediaReveal: (id,index) => ipcRenderer.invoke('aiMedia:reveal',id,index),
  aiMediaPreview: (id,index) => ipcRenderer.invoke('aiMedia:preview',id,index),
  aiPickReferences: () => ipcRenderer.invoke('ai:pickReferences'),
  aiPickImage: () => ipcRenderer.invoke('ai:pickImage'),
  aiJobs: () => ipcRenderer.invoke('ai:jobs'),
  aiSubmit: spec => ipcRenderer.invoke('ai:submit', spec),
  aiRefresh: id => ipcRenderer.invoke('ai:refresh', id),
  aiDownload: id => ipcRenderer.invoke('ai:download', id),
  load: () => ipcRenderer.invoke('workflows:load'),
  save: (items) => ipcRenderer.invoke('workflows:save', items),
  selectFolder: () => ipcRenderer.invoke('folder:pick'),
  mediaPickInputs: () => ipcRenderer.invoke('media:pickInputs'),
  mediaPickOutput: () => ipcRenderer.invoke('media:pickOutput'),
  mediaRun: (spec) => ipcRenderer.invoke('media:run', spec),
  mediaCancel: () => ipcRenderer.invoke('media:cancel'),
  mediaInspect: files => ipcRenderer.invoke('media:inspect', files),
  mediaDropPath: file => webUtils.getPathForFile(file),
  mediaPreviewHistory: id => ipcRenderer.invoke('media:previewHistory', id),
  mediaHistory: () => ipcRenderer.invoke('media:history'),
  mediaOpenHistory: id => ipcRenderer.invoke('media:openHistory', id),
  mediaRevealHistory: id => ipcRenderer.invoke('media:revealHistory', id),
  onMediaProgress: callback => {
    if (typeof callback !== 'function') throw new Error('Expected callback');
    const handler = (event, payload) => callback(payload);
    ipcRenderer.on('media:progress', handler);
    return () => ipcRenderer.removeListener('media:progress', handler);
  }
}));
