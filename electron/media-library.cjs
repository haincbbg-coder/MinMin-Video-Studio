'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const { spawn } = require('node:child_process');

const MAX_HISTORY = 80;
const HISTORY_MAX_BYTES = 12 * 1024 * 1024;
const supported = new Set(['.mp4', '.mov', '.mkv', '.webm', '.avi', '.m4v', '.ts']);

function validFile(file) {
  if (typeof file !== 'string' || file.length > 2048 || !path.isAbsolute(file) || !supported.has(path.extname(file).toLowerCase())) throw new Error('Đường dẫn video không hợp lệ');
  return file;
}
function historyFile(userData) { return path.join(userData, 'media-history.json'); }

// Extract one frame using FFmpeg. Only return bounded JPEG bytes, never a local file URL.
async function thumbnail(file) {
  validFile(file);
  return new Promise(resolve => {
    const args = ['-hide_banner', '-loglevel', 'error', '-nostdin', '-ss', '0.5', '-i', file,
      '-frames:v', '1', '-vf', 'scale=200:120:force_original_aspect_ratio=decrease,pad=200:120:(ow-iw)/2:(oh-ih)/2',
      '-q:v', '5', '-f', 'image2pipe', '-vcodec', 'mjpeg', 'pipe:1'];
    let child;
    try { child = spawn('ffmpeg', args, { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }); }
    catch { return resolve(null); }
    let bytes = 0, overflow = false;
    const chunks = [];
    const timer = setTimeout(() => child.kill(), 15000);
    child.stdout.on('data', chunk => {
      bytes += chunk.length;
      if (bytes > 250000) { overflow = true; child.kill(); }
      else chunks.push(chunk);
    });
    child.on('error', () => { clearTimeout(timer); resolve(null); });
    child.on('close', code => {
      clearTimeout(timer);
      resolve(code === 0 && !overflow && bytes > 128 ? 'data:image/jpeg;base64,' + Buffer.concat(chunks).toString('base64') : null);
    });
  });
}
async function details(file) {
  return new Promise(resolve => {
    let child;
    try { child = spawn('ffprobe', ['-v', 'error', '-select_streams', 'v:0',
      '-show_entries', 'stream=width,height,r_frame_rate:format=duration', '-of', 'json', file],
      { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }); }
    catch { return resolve({}); }
    let output = '';
    const timer = setTimeout(() => child.kill(), 12000);
    child.stdout.on('data', chunk => { output += chunk.toString(); if (output.length > 120000) child.kill(); });
    child.on('error', () => { clearTimeout(timer); resolve({}); });
    child.on('close', code => {
      clearTimeout(timer);
      if (code !== 0) return resolve({});
      try {
        const obj = JSON.parse(output);
        const v = obj.streams?.[0] || {};
        const parts = String(v.r_frame_rate || '').split('/').map(Number);
        const fps = parts[1] ? parts[0] / parts[1] : (parts[0] || 0);
        resolve({
          width: Number(v.width) || 0, height: Number(v.height) || 0,
          fps: Number.isFinite(fps) ? Math.round(fps * 100) / 100 : 0,
          duration: Math.max(0, Number(obj.format?.duration) || 0)
        });
      } catch { resolve({}); }
    });
  });
}
async function inspectMany(files) {
  if (!Array.isArray(files) || files.length > 30) throw new Error('Danh sách video không hợp lệ');
  const result = [];
  for (const file of files) {
    try {
      validFile(file);
      await fs.access(file);
      result.push({ file, thumbnail: await thumbnail(file), ...(await details(file)) });
    } catch {
      result.push({ file: typeof file === 'string' ? file : '', thumbnail: null });
    }
  }
  return result;
}
async function readHistory(userData) {
  try {
    const stat = await fs.stat(historyFile(userData));
    if (stat.size > HISTORY_MAX_BYTES) throw new Error('Lịch sử quá lớn');
    const entries = JSON.parse(await fs.readFile(historyFile(userData), 'utf8'));
    return Array.isArray(entries) ? entries.slice(0, MAX_HISTORY).filter(x => x && typeof x.output === 'string') : [];
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}
async function addHistory(userData, data) {
  validFile(data.output);
  const list = await readHistory(userData);
  const entry = {
    id: require('node:crypto').randomUUID(),
    output: data.output,
    mode: data.mode === 'cut' ? 'cut' : 'merge',
    createdAt: new Date().toISOString(),
    count: data.count,
    quality: data.quality || null,
    layout: data.layout || null,
    thumbnail: await thumbnail(data.output)
  };
  const next = [entry, ...list].slice(0, MAX_HISTORY);
  const serialized = JSON.stringify(next);
  if (Buffer.byteLength(serialized) > HISTORY_MAX_BYTES) {
    for (const row of next) row.thumbnail = null;
  }
  const target = historyFile(userData);
  const tmp = target + '.tmp';
  await fs.mkdir(userData, { recursive: true });
  await fs.writeFile(tmp, JSON.stringify(next), { mode: 0o600 });
  await fs.rename(tmp, target);
  return entry;
}
module.exports = { inspectMany, readHistory, addHistory, validFile, details };
