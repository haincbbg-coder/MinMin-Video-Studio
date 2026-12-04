const { app, BrowserWindow, ipcMain, dialog, shell, protocol, net } = require('electron');
const { pathToFileURL } = require('node:url');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { processMedia, abortMedia } = require('./media.cjs');
const { inspectMany, readHistory, addHistory } = require('./media-library.cjs');
const veo = require('./ai-veo.cjs');
const aiMedia = require('./ai-media.cjs');
const {inspectEnvironment} = require('./diagnostics.cjs');

protocol.registerSchemesAsPrivileged([{
  scheme: 'minminvideo', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true }
}]);
const previewTokens = new Map();
function registerPreview(file) {
  const token = randomUUID();
  previewTokens.set(token, file);
  if (previewTokens.size > 150) previewTokens.delete(previewTokens.keys().next().value);
  return 'minminvideo://local/' + token;
}
const MAX_WORKFLOWS = 1000;
const MAX_FILE_BYTES = 2_000_000;
function storePath() { return path.join(app.getPath('userData'), 'workflows.json'); }
function validateWorkflow(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error('Invalid workflow');
  const fields = ['id', 'name', 'kind', 'model', 'ratio', 'quality', 'folder', 'createdAt'];
  for (const key of fields) {
    if (typeof item[key] !== 'string' || item[key].length > 500) throw new Error('Invalid workflow field: ' + key);
  }
  if (!item.name.trim() || !item.id || !Number.isInteger(item.count) || item.count < 1 || item.count > 100) throw new Error('Invalid workflow details');
  if (!Number.isInteger(item.duration) || item.duration < 1 || item.duration > 3600) throw new Error('Invalid duration');
  return Object.fromEntries([...fields.map(k => [k, item[k]]), ['count', item.count], ['duration', item.duration]]);
}
async function loadWorkflows() {
  try {
    const buf = await fs.readFile(storePath());
    if (buf.length > MAX_FILE_BYTES) throw new Error('Workflow file too large');
    const parsed = JSON.parse(buf.toString('utf8'));
    if (!Array.isArray(parsed)) throw new Error('Invalid workflow file');
    return parsed.map(validateWorkflow);
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}
async function saveWorkflows(event, items) {
  if (!Array.isArray(items) || items.length > MAX_WORKFLOWS) throw new Error('Too many workflows');
  const validated = items.map(validateWorkflow);
  const ids = validated.map(x => x.id);
  if (new Set(ids).size !== ids.length) throw new Error('Duplicate workflow IDs');
  const data = JSON.stringify(validated, null, 2);
  if (Buffer.byteLength(data, 'utf8') > MAX_FILE_BYTES) throw new Error('Workflow data too large');
  const dest = storePath();
  await fs.mkdir(path.dirname(dest), { recursive: true });
  const tmp = dest + '.tmp';
  await fs.writeFile(tmp, data, { mode: 0o600 });
  await fs.rename(tmp, dest);
  return true;
}
function createWindow() {
  const win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1000, minHeight: 650,
    backgroundColor: '#0b1734',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), nodeIntegration: false, contextIsolation: true, sandbox: true }
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, '..', 'src', 'index.html'));
}
app.whenReady().then(() => {
  ipcMain.handle('app:version', () => app.getVersion());
  ipcMain.handle('app:diagnostics', () => inspectEnvironment());
  protocol.handle('minminvideo', async request => {
    try {
      const url = new URL(request.url);
      if (url.hostname !== 'local') return new Response('Not found', { status: 404 });
      const token = url.pathname.slice(1);
      const file = previewTokens.get(token);
      if (!file) return new Response('Not found', { status: 404 });
      await fs.access(file);
      const range = request.headers.get('range');
      return net.fetch(pathToFileURL(file).toString(), { headers: range ? { range } : {} });
    } catch { return new Response('Not found', { status: 404 }); }
  });
  ipcMain.handle('aiMedia:history', () => aiMedia.readHistory(app.getPath('userData')));
  ipcMain.handle('aiMedia:voices', (_event, project, language) => aiMedia.listVoices(project,language));
  ipcMain.handle('aiMedia:generateImage', async (event, spec) => {
    const folder=await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender), {properties:['openDirectory']});
    if(folder.canceled||!folder.filePaths[0])return {cancelled:true};
    return aiMedia.generateImages(app.getPath('userData'),spec,folder.filePaths[0]);
  });
  ipcMain.handle('aiMedia:synthesize', async (event, spec) => {
    const folder=await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender), {properties:['openDirectory']});
    if(folder.canceled||!folder.filePaths[0])return {cancelled:true};
    return aiMedia.synthesize(app.getPath('userData'),spec,folder.filePaths[0]);
  });
  ipcMain.handle('aiMedia:open', async (_event, id, index=0) => {
    const entry=(await aiMedia.readHistory(app.getPath('userData'))).find(x=>x.id===id);
    if(!entry||!Number.isInteger(index)||index<0||index>=entry.files.length)throw new Error('Không tìm thấy kết quả AI');
    const file=entry.files[index];
    await fs.access(file);
    const error=await shell.openPath(file);
    if(error)throw new Error(error);
    return true;
  });
  ipcMain.handle('aiMedia:reveal', async (_event, id, index=0) => {
    const entry=(await aiMedia.readHistory(app.getPath('userData'))).find(x=>x.id===id);
    if(!entry||!Number.isInteger(index)||index<0||index>=entry.files.length)throw new Error('Không tìm thấy kết quả AI');
    await fs.access(entry.files[index]);
    shell.showItemInFolder(entry.files[index]);
    return true;
  });
  ipcMain.handle('aiMedia:preview', async (_event,id,index=0) => {
    const entry=(await aiMedia.readHistory(app.getPath('userData'))).find(x=>x.id===id);
    if(!entry||!Number.isInteger(index)||index<0||index>=entry.files.length)throw new Error('Không tìm thấy kết quả AI');
    await fs.access(entry.files[index]);
    return {url:registerPreview(entry.files[index]),kind:entry.kind};
  });
  ipcMain.handle('ai:pickReferences', async event => {
    const result=await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender),{
      properties:['openFile','multiSelections'],filters:[{name:'JPEG / PNG',extensions:['jpg','jpeg','png']}]
    });
    if(result.canceled)return [];
    return result.filePaths.slice(0,3);
  });
  ipcMain.handle('ai:pickImage', async event => {
    const result=await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender),{
      properties:['openFile'],filters:[{name:'JPEG / PNG',extensions:['jpg','jpeg','png']}]
    });
    return result.canceled?null:(result.filePaths[0]||null);
  });
  ipcMain.handle('ai:jobs', () => veo.readJobs(app.getPath('userData')));
  ipcMain.handle('ai:submit', (_event, spec) => veo.submit(app.getPath('userData'), spec));
  ipcMain.handle('ai:refresh', (_event, id) => veo.refresh(app.getPath('userData'), id));
  ipcMain.handle('ai:download', async (event, id) => {
    const folder = await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender), {properties:['openDirectory']});
    if(folder.canceled || !folder.filePaths[0]) return {cancelled:true};
    return veo.download(app.getPath('userData'), id, folder.filePaths[0]);
  });
  ipcMain.handle('workflows:load', loadWorkflows);
  ipcMain.handle('workflows:save', saveWorkflows);
  ipcMain.handle('folder:pick', async (event) => {
    const result = await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender), { properties: ['openDirectory'] });
    return result.canceled ? null : (result.filePaths[0] || null);
  });
  ipcMain.handle('media:pickInputs', async event => {
    const result = await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender), { properties: ['openFile', 'multiSelections'], filters: [{ name: 'Videos', extensions: ['mp4', 'mov', 'mkv', 'webm', 'avi', 'm4v', 'ts'] }] });
    return result.canceled ? [] : result.filePaths;
  });
  ipcMain.handle('media:pickOutput', async event => {
    const result = await dialog.showSaveDialog(BrowserWindow.fromWebContents(event.sender), { defaultPath: 'minmin-output.mp4', filters: [{ name: 'MP4', extensions: ['mp4'] }] });
    return result.canceled ? null : result.filePath;
  });
  ipcMain.handle('media:inspect', async (_event, files) => {
    const items = await inspectMany(files);
    return items.map(item => ({ ...item, preview: item.width && item.height ? registerPreview(item.file) : null }));
  });
  ipcMain.handle('media:previewHistory', async (_event, id) => {
    const entry = (await readHistory(app.getPath('userData'))).find(x => x.id === id);
    if (!entry) throw new Error('Không tìm thấy video');
    await fs.access(entry.output);
    return registerPreview(entry.output);
  });
  ipcMain.handle('media:history', async () => readHistory(app.getPath('userData')));
  ipcMain.handle('media:openHistory', async (_event, id) => {
    if (typeof id !== 'string') throw new Error('Mã mục không hợp lệ');
    const entry = (await readHistory(app.getPath('userData'))).find(x => x.id === id);
    if (!entry) throw new Error('Không tìm thấy mục lịch sử');
    await fs.access(entry.output);
    const error = await shell.openPath(entry.output);
    if (error) throw new Error(error);
    return true;
  });
  ipcMain.handle('media:revealHistory', async (_event, id) => {
    if (typeof id !== 'string') throw new Error('Mã mục không hợp lệ');
    const entry = (await readHistory(app.getPath('userData'))).find(x => x.id === id);
    if (!entry) throw new Error('Không tìm thấy mục lịch sử');
    await fs.access(entry.output);
    shell.showItemInFolder(entry.output);
    return true;
  });
  ipcMain.handle('media:run', async (event, spec) => {
    const result = await processMedia(spec, progress => {
      if (!event.sender.isDestroyed()) event.sender.send('media:progress', progress);
    });
    try {
      await addHistory(app.getPath('userData'), {
        output: result.output, mode: spec.mode, count: spec.inputs.length,
        quality: spec.quality, layout: spec.layout
      });
    } catch (error) {
      result.historyWarning = 'Video đã xuất, nhưng không lưu được lịch sử: ' + error.message;
    }
    return result;
  });
  ipcMain.handle('media:cancel', () => abortMedia());
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
