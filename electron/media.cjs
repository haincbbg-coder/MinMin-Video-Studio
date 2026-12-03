'use strict';
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');

let busy = false;
const VIDEO_EXT = new Set(['.mp4', '.mov', '.mkv', '.webm', '.avi']);
function videoPath(p) {
  if (typeof p !== 'string' || !path.isAbsolute(p) || p.length > 2048 || !VIDEO_EXT.has(path.extname(p).toLowerCase())) {
    throw new Error('Đường dẫn video không hợp lệ');
  }
  return p;
}
function escapeConcatPath(p) {
  return p.replace(/\\/g, '/').replace(/'/g, "'\\''");
}
async function runFFmpeg(args) {
  return new Promise((resolve, reject) => {
    const child = spawn('ffmpeg', ['-hide_banner', '-nostdin', '-n', ...args], { shell: false, windowsHide: true });
    let log = '';
    const timer = setTimeout(() => child.kill(), 60 * 60 * 1000);
    child.stderr.on('data', chunk => { log = (log + chunk.toString()).slice(-12000); });
    child.on('error', err => { clearTimeout(timer); reject(new Error(err.code === 'ENOENT' ? 'Chưa tìm thấy FFmpeg trong PATH. Hãy cài FFmpeg rồi mở lại ứng dụng.' : err.message)); });
    child.on('close', code => {
      clearTimeout(timer);
      if (code === 0) resolve({ ok: true, details: log.slice(-1500) });
      else reject(new Error('FFmpeg không hoàn thành (mã ' + code + '): ' + log.slice(-2200)));
    });
  });
}
async function processMedia(spec) {
  if (busy) throw new Error('Đang xử lý một tác vụ khác');
  if (!spec || !['merge', 'cut'].includes(spec.mode) || !Array.isArray(spec.inputs)) throw new Error('Thông số tác vụ không hợp lệ');
  const inputs = spec.inputs.map(videoPath);
  const output = videoPath(spec.output);
  if (path.extname(output).toLowerCase() !== '.mp4') throw new Error('Bản đầu tiên chỉ xuất MP4');
  if (inputs.includes(output)) throw new Error('Không ghi đè lên video nguồn');
  if (spec.mode === 'merge' && (inputs.length < 2 || inputs.length > 30)) throw new Error('Chọn 2–30 video để ghép');
  if (spec.mode === 'cut' && inputs.length !== 1) throw new Error('Chọn một video để cắt');
  for (const p of inputs) await fs.access(p);
  try { await fs.access(output); throw new Error('File đầu ra đã tồn tại, hãy chọn tên khác'); }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
  busy = true;
  let tempDir;
  try {
    if (spec.mode === 'merge') {
      tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'minmin-merge-'));
      const listPath = path.join(tempDir, 'inputs.txt');
      await fs.writeFile(listPath, inputs.map(p => "file '" + escapeConcatPath(p) + "'").join('\n'), 'utf8');
      // Fast stream-copy merge: all sources must have matching codecs, resolution, fps and stream layouts.
      await runFFmpeg(['-f', 'concat', '-safe', '0', '-i', listPath, '-map', '0', '-c', 'copy', '-movflags', '+faststart', output]);
    } else {
      const start = Number(spec.start), duration = Number(spec.duration);
      if (!Number.isFinite(start) || start < 0 || !Number.isFinite(duration) || duration <= 0 || duration > 86400) {
        throw new Error('Thời gian cắt không hợp lệ');
      }
      await runFFmpeg(['-ss', String(start), '-i', inputs[0], '-t', String(duration), '-map', '0:v:0', '-map', '0:a?', '-c:v', 'libx264', '-preset', 'medium', '-crf', '22', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', output]);
    }
    return { ok: true, output };
  } finally {
    busy = false;
    if (tempDir) await fs.rm(tempDir, { recursive: true, force: true });
  }
}
module.exports = { processMedia };
