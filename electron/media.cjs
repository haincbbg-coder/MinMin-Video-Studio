'use strict';
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const { constants: fsConstants } = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const VIDEO_EXT = new Set(['.mp4', '.mov', '.mkv', '.webm', '.avi', '.m4v', '.ts']);
let busy = false;

function videoPath(p) {
  if (typeof p !== 'string' || !path.isAbsolute(p) || p.length > 2048 || !VIDEO_EXT.has(path.extname(p).toLowerCase())) {
    throw new Error('Đường dẫn video không hợp lệ');
  }
  return p;
}
function numeric(value, min, max, label) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(label + ' không hợp lệ');
  return n;
}
function command(program, args, timeoutMs = 2 * 60 * 60 * 1000) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, { shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '', settled = false;
    const timer = setTimeout(() => { child.kill(); }, timeoutMs);
    const finalize = (error, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      error ? reject(error) : resolve(value);
    };
    child.stdout.on('data', chunk => { stdout = (stdout + chunk.toString()).slice(-1_500_000); });
    child.stderr.on('data', chunk => { stderr = (stderr + chunk.toString()).slice(-16000); });
    child.on('error', error => finalize(new Error(error.code === 'ENOENT'
      ? 'Không tìm thấy ' + program + '. Hãy cài FFmpeg (gồm ffmpeg và ffprobe) và mở lại ứng dụng.'
      : program + ': ' + error.message)));
    child.on('close', (code, signal) => finalize(code === 0 ? null : new Error(
      (signal ? program + ' bị dừng hoặc quá thời gian xử lý' : program + ' thất bại (mã ' + code + ')') + ': ' + stderr.slice(-2400)),
      { stdout, stderr }));
  });
}
async function probe(file) {
  const { stdout } = await command('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], 120000);
  let metadata;
  try { metadata = JSON.parse(stdout); } catch { throw new Error('Không đọc được thông tin video: ' + path.basename(file)); }
  const video = metadata.streams?.find(s => s.codec_type === 'video' && Number(s.width) > 0 && Number(s.height) > 0);
  if (!video) throw new Error('Không có hình ảnh video hợp lệ: ' + path.basename(file));
  const hasAudio = metadata.streams.some(s => s.codec_type === 'audio');
  return { video, hasAudio };
}
function outputSize(video) {
  const w = Number(video.width), h = Number(video.height);
  // Display-aspect decision honors rotation metadata from mobile recordings.
  let rotation = Number(video.tags?.rotate || 0);
  const sideData = video.side_data_list?.find(x => Number.isFinite(Number(x.rotation)) && x.rotation !== undefined);
  if (sideData) rotation = Number(sideData.rotation);
  const rotated = Math.abs(rotation) % 180 === 90;
  const displayW = rotated ? h : w;
  const displayH = rotated ? w : h;
  const ratio = displayW / displayH;
  return ratio > 1.12 ? [1920, 1080] : ratio < 0.89 ? [1080, 1920] : [1080, 1080];
}
async function normalize(file, output, size, hasAudio) {
  const [w, h] = size;
  const args = ['-hide_banner', '-nostdin', '-y', '-i', file];
  if (!hasAudio) args.push('-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000');
  args.push(
    '-map', '0:v:0', '-map', hasAudio ? '0:a:0' : '1:a:0',
    '-vf', `fps=30,scale=${w}:${h}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-r', '30',
    '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2',
    '-shortest', '-movflags', '+faststart', output
  );
  await command('ffmpeg', args);
}
async function processMedia(spec) {
  if (busy) throw new Error('Một tác vụ media khác đang chạy');
  if (!spec || !['merge', 'cut'].includes(spec.mode) || !Array.isArray(spec.inputs)) throw new Error('Thông số tác vụ không hợp lệ');
  const inputs = spec.inputs.map(videoPath);
  const output = videoPath(spec.output);
  if (path.extname(output).toLowerCase() !== '.mp4') throw new Error('Đầu ra phải là MP4');
  if (inputs.includes(output)) throw new Error('Không thể ghi đè video nguồn');
  if (spec.mode === 'merge' && (inputs.length < 2 || inputs.length > 30)) throw new Error('Chọn 2–30 video để ghép');
  if (spec.mode === 'cut' && inputs.length !== 1) throw new Error('Chọn đúng một video để cắt');
  for (const file of inputs) await fs.access(file);
  try { await fs.access(output); throw new Error('Tệp đầu ra đã tồn tại, vui lòng chọn tên khác'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  busy = true;
  let tempDir;
  try {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'minmin-media-'));
    const tempOutput = path.join(tempDir, 'result.mp4');
    if (spec.mode === 'merge') {
      const first = await probe(inputs[0]);
      const size = outputSize(first.video);
      const list = [];
      for (let i = 0; i < inputs.length; i++) {
        const info = i === 0 ? first : await probe(inputs[i]);
        const tempFile = path.join(tempDir, String(i).padStart(3, '0') + '.mp4');
        await normalize(inputs[i], tempFile, size, info.hasAudio);
        // Generated file names contain no quote or escaping edge cases.
        list.push("file '" + path.basename(tempFile) + "'");
      }
      const listPath = path.join(tempDir, 'concat.txt');
      await fs.writeFile(listPath, list.join('\n') + '\n');
      await command('ffmpeg', ['-hide_banner', '-nostdin', '-y', '-f', 'concat', '-safe', '1', '-i', listPath,
        '-map', '0:v:0', '-map', '0:a:0', '-c', 'copy', '-movflags', '+faststart', tempOutput]);
    } else {
      await probe(inputs[0]);
      const start = numeric(spec.start, 0, 86400, 'Điểm bắt đầu');
      const duration = numeric(spec.duration, 0.001, 86400, 'Thời lượng');
      await command('ffmpeg', ['-hide_banner', '-nostdin', '-y', '-ss', String(start), '-i', inputs[0], '-t', String(duration),
        '-map', '0:v:0', '-map', '0:a:0?', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21',
        '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', tempOutput]);
    }
    const stat = await fs.stat(tempOutput);
    if (stat.size < 1024) throw new Error('FFmpeg tạo ra tệp đầu ra không hợp lệ');
    await fs.copyFile(tempOutput, output, fsConstants.COPYFILE_EXCL);
    return { ok: true, output };
  } finally {
    busy = false;
    if (tempDir) await fs.rm(tempDir, { recursive: true, force: true });
  }
}
module.exports = { processMedia };
