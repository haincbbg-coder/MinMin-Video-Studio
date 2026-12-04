const labels = {
  text_to_video: 'Text to Video',
  frames_to_video: 'Frames to Video',
  ingredients_to_video: 'Ingredients to Video',
  nano_banana: 'AI Image Studio',
  text_to_audio: 'Text to Audio',
  merge: 'Ghép Video',
  cut: 'Cắt Video',
  system_check: 'Kiểm tra hệ thống'
};
let workflows = [];
let active = 'text_to_video';
let editing = null;
const $ = id => document.getElementById(id);
function notify(message, error = false) {
  $('message').textContent = message;
  $('message').style.color = error ? '#ff9f9f' : '#71e0b6';
}
function render() {
  $('heading').textContent = labels[active];
  const isMedia = active === 'merge' || active === 'cut';
  const isAiMedia = active === 'nano_banana' || active === 'text_to_audio';
  $('workflowView').hidden = isMedia || active === 'system_check';
  $('systemCheckView').hidden = active !== 'system_check';
  $('aiMediaView').hidden = !isAiMedia;
  if(isAiMedia) {
    $('aiMediaHeading').textContent=active === 'nano_banana'?'AI Image Studio · Imagen 4':'Text to Audio · Cloud TTS';
    $('aiImageFields').hidden=active !== 'nano_banana';
    $('aiAudioFields').hidden=active !== 'text_to_audio';
    $('aiMediaGenerate').textContent=active === 'nano_banana'?'Tạo ảnh AI':'Tạo giọng đọc';
    $('aiMediaConsent').checked=false;
  }
  $('veoView').hidden = !['text_to_video','frames_to_video','ingredients_to_video'].includes(active);
  $('veoHeading').textContent = ({
    text_to_video:'Veo 3.1 · Tạo video từ văn bản',
    frames_to_video:'Veo 3.1 · Tạo video từ ảnh',
    ingredients_to_video:'Veo 3.1 · Video từ ảnh tham chiếu'
  })[active] || 'Veo 3.1';
  $('veoImageArea').hidden = active !== 'frames_to_video';
  $('veoReferencesArea').hidden = active !== 'ingredients_to_video';
  if(active === 'ingredients_to_video') {
    $('veoDuration').value = '8';
    $('veoCount').value = '1';
  }
  $('veoDuration').disabled = active === 'ingredients_to_video';
  $('veoCount').disabled = active === 'ingredients_to_video';
  $('mediaView').hidden = !isMedia;
  if (isMedia) {
    $('mediaHeading').textContent = labels[active];
    $('cutFields').hidden = active !== 'cut';
    $('mergeOptions').hidden = active !== 'merge';
    $('mediaList').hidden = active !== 'merge';
    $('mediaHelp').textContent = active === 'merge' ? 'Chọn 2–30 video bất kỳ trong các định dạng hỗ trợ. MinMin tự chuẩn hóa codec, FPS, kích thước và âm thanh trước khi ghép.' : 'Chọn một video và thời gian bắt đầu, thời lượng cần cắt.';
  }
  const filter = $('search').value.toLowerCase().trim();
  const visible = workflows.filter(w => w.kind === active && w.name.toLowerCase().includes(filter));
  const rows = $('rows');
  rows.replaceChildren();
  for (const wf of visible) {
    const tr = document.createElement('tr');
    for (const value of [wf.name, wf.model || 'Chưa cấu hình', wf.ratio + ' · ' + wf.quality, new Date(wf.createdAt).toLocaleDateString('vi-VN')]) {
      const td = document.createElement('td'); td.textContent = value; tr.append(td);
    }
    const action = document.createElement('td');
    for (const [label, command] of [['Áp dụng', 'apply'], ['Sửa', 'edit'], ['Xóa', 'delete']]) {
      const btn = document.createElement('button'); btn.textContent = label; btn.dataset.action = command; btn.dataset.id = wf.id; action.append(btn);
    }
    tr.append(action); rows.append(tr);
  }
  $('empty').hidden = visible.length > 0;
  document.querySelectorAll('.nav-item').forEach(btn => btn.classList.toggle('active', btn.dataset.kind === active));
}
function openEditor(wf = null) {
  editing = wf?.id || null;
  $('form').reset();
  $('dialog-title').textContent = editing ? 'Sửa workflow' : 'Tạo workflow';
  for (const field of ['name', 'kind', 'model', 'quality', 'ratio', 'count', 'duration', 'folder']) {
    if (wf && wf[field] !== undefined) $('form').elements.namedItem(field).value = wf[field];
  }
  if (!wf) $('kind').value = active;
  $('editor').showModal();
}
// A saved workflow is a preset only. Applying it never submits a paid AI request.
function setSelectValue(element, value) {
  if (!value) return false;
  const option = [...element.options].find(opt => opt.value === String(value));
  if (!option) return false;
  element.value = option.value;
  return true;
}
function applyWorkflow(wf) {
  if (!wf || wf.kind !== active) {
    notify('Workflow không thuộc module đang mở.', true);
    return;
  }
  const supported = ['text_to_video','frames_to_video','ingredients_to_video','nano_banana','text_to_audio'];
  if (!supported.includes(active)) {
    notify('Module này chưa hỗ trợ áp dụng Workflow.', true);
    return;
  }
  const missing = [];
  if (['text_to_video','frames_to_video','ingredients_to_video'].includes(active)) {
    if (wf.model && !setSelectValue($('veoModel'), wf.model)) missing.push('model');
    if (!setSelectValue($('veoRatio'), wf.ratio)) missing.push('tỷ lệ khung hình');
    if (active === 'ingredients_to_video') {
      $('veoDuration').value = '8';
      $('veoCount').value = '1';
      if (wf.duration !== 8 || wf.count !== 1) missing.push('thời lượng/số video (chế độ ảnh tham chiếu chỉ hỗ trợ 8 giây, 1 video)');
    } else {
      if (!setSelectValue($('veoDuration'), wf.duration)) missing.push('thời lượng');
      if (!setSelectValue($('veoCount'), wf.count)) missing.push('số video');
    }
    $('veoConsent').checked = false;
  } else if (active === 'nano_banana') {
    if (wf.model && !setSelectValue($('aiImageModel'), wf.model)) missing.push('model');
    if (!setSelectValue($('aiImageRatio'), wf.ratio)) missing.push('tỷ lệ');
    if (!setSelectValue($('aiImageCount'), wf.count)) missing.push('số ảnh');
    $('aiMediaConsent').checked = false;
  } else {
    if (wf.model && !setSelectValue($('aiAudioVoice'), wf.model)) missing.push('giọng đọc (cần tải danh sách giọng từ Google trước)');
    $('aiMediaConsent').checked = false;
  }
  notify('Đã nạp preset “' + wf.name + '”. ' + (missing.length
    ? 'Một số lựa chọn không được hỗ trợ: ' + missing.join(', ') + '. Vui lòng kiểm tra lại trước khi tạo.'
    : 'Kiểm tra prompt, đầu vào và chi phí trước khi tạo.'), missing.length > 0);
}
async function persist(next) {
  await window.minmin.save(next);
  workflows = next;
  render();
}
document.querySelectorAll('.nav-item').forEach(btn => btn.addEventListener('click', () => {
  if (mediaBusy) return notify('Hãy hoàn tất hoặc hủy tác vụ đang xử lý trước khi chuyển trang', true);
  closePreview();
  active = btn.dataset.kind; $('search').value = ''; mediaInputs = []; mediaOutput = null;
  syncMedia(); render();
  if(active==='nano_banana'||active==='text_to_audio')refreshAiMediaHistory();
}));
$('search').addEventListener('input', render);
$('new').addEventListener('click', () => openEditor());
$('close').addEventListener('click', () => $('editor').close());
$('cancel').addEventListener('click', () => $('editor').close());
$('pick').addEventListener('click', async () => {
  try { const folder = await window.minmin.selectFolder(); if (folder) $('folder').value = folder; }
  catch (error) { notify('Không chọn được thư mục: ' + error.message, true); }
});
$('rows').addEventListener('click', async event => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const wf = workflows.find(x => x.id === button.dataset.id);
  if (!wf) return;
  if (button.dataset.action === 'edit') return openEditor(wf);
  if (button.dataset.action === 'apply') return applyWorkflow(wf);
  if (!confirm('Xóa workflow “' + wf.name + '”?')) return;
  try { await persist(workflows.filter(x => x.id !== wf.id)); notify('Đã xóa workflow'); }
  catch (error) { notify('Không thể xóa: ' + error.message, true); }
});
$('form').addEventListener('submit', async event => {
  event.preventDefault();
  const data = new FormData($('form'));
  const value = key => String(data.get(key) || '').trim();
  const old = workflows.find(x => x.id === editing);
  const record = {
    id: editing || crypto.randomUUID(), name: value('name'), kind: value('kind'), model: value('model'),
    ratio: value('ratio'), quality: value('quality'), folder: value('folder'),
    count: Number(value('count')), duration: Number(value('duration')),
    createdAt: old?.createdAt || new Date().toISOString()
  };
  try {
    const next = editing ? workflows.map(x => x.id === editing ? record : x) : [...workflows, record];
    await persist(next);
    $('editor').close();
    notify('Đã lưu workflow thành công');
  } catch (error) { notify('Lỗi lưu workflow: ' + error.message, true); }
});

let mediaInputs = [];
let mediaOutput = null;
let mediaBusy = false;
let thumbnails = new Map();
let mediaDetails = new Map();
let mediaPreviewURLs = new Map();
let historyCache = [];
let dragSource = -1;
let thumbnailRequest = 0;
function syncMedia() {
  $('mediaInputs').textContent = mediaInputs.length ? mediaInputs.length + ' video đã chọn' : 'Chưa chọn video';
  const list = $('mediaList');
  list.replaceChildren();
  mediaInputs.forEach((file, index) => {
    const li = document.createElement('li');
    li.draggable = !mediaBusy && active === 'merge';
    li.dataset.index = index;
    li.addEventListener('dragstart', event => {
      dragSource = index;
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', String(index));
    });
    li.addEventListener('dragover', event => {
      if (event.dataTransfer.types.includes('Files')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
    });
    li.addEventListener('drop', event => {
      if (event.dataTransfer.files.length) return;
      event.preventDefault();
      const from = dragSource;
      const to = Number(li.dataset.index);
      if (mediaBusy || from < 0 || from >= mediaInputs.length || to < 0 || to >= mediaInputs.length || from === to) return;
      const [moved] = mediaInputs.splice(from, 1);
      mediaInputs.splice(to, 0, moved);
      dragSource = -1;
      syncMedia();
    });
    const name = document.createElement('span');
    name.textContent = (index + 1) + '. ' + file.split(/[\\/]/).pop();
    name.title = file;
    const thumbnail = document.createElement('img');
    thumbnail.className = 'video-thumb';
    thumbnail.alt = 'Ảnh thu nhỏ video ' + (index + 1);
    if (thumbnails.get(file)) thumbnail.src = thumbnails.get(file);
    else thumbnail.classList.add('thumb-unavailable');
    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'thumb-button';
    play.title = 'Xem trước video';
    play.dataset.action = 'preview';
    play.dataset.index = index;
    play.append(thumbnail);
    li.append(play);
    const text = document.createElement('span');
    const info = mediaDetails.get(file);
    const duration = info?.duration ? formatDuration(info.duration) : '';
    const resolution = info?.width && info?.height ? info.width + '×' + info.height : '';
    const fps = info?.fps ? info.fps + ' FPS' : '';
    const meta = document.createElement('small');
    meta.textContent = [duration, resolution, fps].filter(Boolean).join(' · ') || 'Đang đọc thông số…';
    text.append(name, meta);
    li.append(text);
    for (const [label, action, disabled] of [['↑', 'up', index === 0], ['↓', 'down', index === mediaInputs.length - 1], ['×', 'remove', false]]) {
      const button = document.createElement('button');
      button.type = 'button'; button.textContent = label; button.dataset.action = action; button.dataset.index = index;
      button.disabled = disabled || mediaBusy;
      button.setAttribute('aria-label', action === 'remove' ? 'Bỏ video ' + (index + 1) : 'Đổi vị trí video ' + (index + 1));
      li.append(button);
    }
    list.append(li);
  });
  $('mediaOutputName').textContent = mediaOutput || 'Chưa chọn tệp đầu ra';
  $('mediaRun').disabled = mediaBusy;
  $('mediaPick').disabled = mediaBusy;
  $('mediaOutput').disabled = mediaBusy;
  $('mediaCancel').disabled = !mediaBusy;
  $('mediaRun').textContent = mediaBusy ? 'Đang xử lý…' : 'Bắt đầu xử lý';
}
$('mediaList').addEventListener('click', event => {
  if (mediaBusy) return;
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const i = Number(button.dataset.index);
  if (button.dataset.action === 'preview') {
    const url = mediaPreviewURLs.get(mediaInputs[i]);
    if (url) openPreview(url, mediaInputs[i].split(/[\\/]/).pop());
    else notify('Chưa có bản xem trước cho video này', true);
    return;
  }
  if (!Number.isInteger(i) || i < 0 || i >= mediaInputs.length) return;
  if (button.dataset.action === 'remove') mediaInputs.splice(i, 1);
  if (button.dataset.action === 'up' && i > 0) [mediaInputs[i - 1], mediaInputs[i]] = [mediaInputs[i], mediaInputs[i - 1]];
  if (button.dataset.action === 'down' && i < mediaInputs.length - 1) [mediaInputs[i + 1], mediaInputs[i]] = [mediaInputs[i], mediaInputs[i + 1]];
  syncMedia();
});
async function loadInputThumbnails() {
  const token = ++thumbnailRequest;
  const paths = [...mediaInputs];
  if (!paths.length) return;
  try {
    const result = await window.minmin.mediaInspect(paths);
    if (token !== thumbnailRequest) return;
    for (const item of result) if (item) {
      if (item.thumbnail) thumbnails.set(item.file, item.thumbnail);
      mediaDetails.set(item.file, item);
      if (item.preview) mediaPreviewURLs.set(item.file, item.preview);
    }
    syncMedia();
  } catch (error) { notify('Không lấy được ảnh thu nhỏ: ' + error.message, true); }
}
async function refreshHistory() {
  try {
    historyCache = await window.minmin.mediaHistory();
    renderHistory();
  } catch (error) { notify('Không đọc được lịch sử: ' + error.message, true); }
}
function renderHistory() {
    const search = $('historySearch').value.trim().toLowerCase();
    const kind = $('historyFilter').value;
    const items = historyCache.filter(item =>
      (kind === 'all' || item.mode === kind) &&
      item.output.split(/[\\/]/).pop().toLowerCase().includes(search));
    const list = $('historyList');
    list.replaceChildren();
    $('historyEmpty').hidden = items.length > 0;
    for (const item of items) {
      const card = document.createElement('article');
      card.className = 'history-card';
      const thumb = document.createElement('img');
      thumb.className = 'history-thumb';
      thumb.alt = 'Ảnh thu nhỏ video đã xuất';
      if (typeof item.thumbnail === 'string' && item.thumbnail.startsWith('data:image/jpeg;base64,')) thumb.src = item.thumbnail;
      const title = document.createElement('strong');
      title.textContent = item.output.split(/[\\/]/).pop();
      const meta = document.createElement('p');
      meta.textContent = (item.mode === 'cut' ? 'Cắt video' : 'Ghép ' + item.count + ' video') + ' · ' + new Date(item.createdAt).toLocaleString('vi-VN');
      meta.title = item.output;
      const actions = document.createElement('div');
      actions.className = 'history-actions';
      for (const [label, action] of [['▶ Xem trước', 'preview'], ['Mở video', 'open'], ['📁 Thư mục', 'reveal']]) {
        const btn = document.createElement('button');
        btn.textContent = label;
        btn.type = 'button';
        btn.dataset.id = item.id;
        btn.dataset.action = action;
        actions.append(btn);
      }
      card.append(thumb, title, meta, actions);
      list.append(card);
    }
}
$('historySearch').addEventListener('input', renderHistory);
$('historyFilter').addEventListener('change', renderHistory);
$('historyRefresh').addEventListener('click', refreshHistory);
$('historyList').addEventListener('click', async event => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  try {
    if (button.dataset.action === 'preview') {
      const url = await window.minmin.mediaPreviewHistory(button.dataset.id);
      const item = historyCache.find(x => x.id === button.dataset.id);
      openPreview(url, item ? item.output.split(/[\\/]/).pop() : 'Video');
    }
    if (button.dataset.action === 'open') await window.minmin.mediaOpenHistory(button.dataset.id);
    if (button.dataset.action === 'reveal') await window.minmin.mediaRevealHistory(button.dataset.id);
  } catch (error) { notify('Không mở được video: ' + error.message, true); }
});
function formatDuration(value) {
  const seconds = Math.max(0, Math.floor(value || 0));
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}
function openPreview(url, title) {
  const video = $('previewPlayer');
  video.pause();
  video.removeAttribute('src');
  video.load();
  $('previewName').textContent = title;
  $('previewArea').hidden = false;
  video.src = url;
  video.load();
}
function closePreview() {
  const video = $('previewPlayer');
  video.pause();
  video.removeAttribute('src');
  video.load();
  $('previewArea').hidden = true;
}
$('previewClose').addEventListener('click', closePreview);
const dropZone = $('dropZone');
for (const eventName of ['dragenter', 'dragover']) {
  dropZone.addEventListener(eventName, event => {
    event.preventDefault();
    dropZone.classList.add('over');
    event.dataTransfer.dropEffect = 'copy';
  });
}
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('over'));
dropZone.addEventListener('drop', async event => {
  event.preventDefault();
  dropZone.classList.remove('over');
  if (mediaBusy) return;
  const files = Array.from(event.dataTransfer.files || []).slice(0, 30);
  const paths = [];
  for (const file of files) {
    try {
      const p = window.minmin.mediaDropPath(file);
      if (p && /\.(mp4|mov|mkv|webm|avi|m4v|ts)$/i.test(p)) paths.push(p);
    } catch {}
  }
  if (!paths.length) return notify('Chưa nhận được video hợp lệ từ thao tác kéo thả', true);
  mediaInputs = active === 'cut' ? paths.slice(0, 1) : [...new Set([...mediaInputs, ...paths])].slice(0, 30);
  syncMedia();
  await loadInputThumbnails();
});
window.minmin.onMediaProgress(info => {
  if (!mediaBusy || !info || typeof info.detail !== 'string') return;
  $('mediaProgress').textContent = info.detail;
  if (Number.isFinite(info.percent)) {
    $('mediaProgressBar').value = info.percent;
    $('mediaProgressPercent').textContent = info.percent + '%';
  }
});
$('mediaCancel').addEventListener('click', async () => {
  if (!mediaBusy) return;
  $('mediaCancel').disabled = true;
  $('mediaProgress').textContent = 'Đang yêu cầu hủy tác vụ…';
  try { await window.minmin.mediaCancel(); }
  catch (error) { notify('Không thể yêu cầu hủy: ' + error.message, true); }
});
$('mediaPick').addEventListener('click', async () => {
  try {
    const files = await window.minmin.mediaPickInputs();
    if (files.length) { mediaInputs = active === 'cut' ? files.slice(0, 1) : files; syncMedia(); await loadInputThumbnails(); }
  } catch (error) { notify(error.message, true); }
});
$('mediaOutput').addEventListener('click', async () => {
  try { const file = await window.minmin.mediaPickOutput(); if (file) { mediaOutput = file; syncMedia(); } }
  catch (error) { notify(error.message, true); }
});
$('mediaRun').addEventListener('click', async () => {
  if (!mediaInputs.length || !mediaOutput) return notify('Hãy chọn video đầu vào và tệp đầu ra', true);
  const mode = active;
  mediaBusy = true; syncMedia(); $('mediaProgressBar').value = 0; $('mediaProgressPercent').textContent = '0%'; $('mediaProgress').textContent = 'Đang khởi động FFmpeg'; notify('Đang chạy FFmpeg, có thể hủy tác vụ nếu cần.');
  try {
    const result = await window.minmin.mediaRun({
      mode, inputs: [...mediaInputs], output: mediaOutput,
      quality: $('mediaQuality').value, layout: $('mediaLayout').value,
      start: $('mediaStart').value, duration: $('mediaDuration').value
    });
    $('mediaProgress').textContent = 'Hoàn thành';
    $('mediaProgressBar').value = 100;
    $('mediaProgressPercent').textContent = '100%';
    notify('Đã xuất video thành công: ' + result.output + (result.historyWarning ? ' · ' + result.historyWarning : ''));
    await refreshHistory();
  } catch (error) { $('mediaProgress').textContent = 'Đã dừng hoặc xảy ra lỗi'; notify('Xử lý thất bại: ' + error.message, true); }
  finally { mediaBusy = false; syncMedia(); }
});

(async function init() {
  try { workflows = await window.minmin.load(); render(); await refreshHistory(); }
  catch (error) { notify('Không đọc được dữ liệu: ' + error.message, true); }
})();

let veoBusy = false;
let veoPolling = false;
for (const id of ['veoProject','veoBucket']) {
  try { $(id).value = localStorage.getItem('minmin-'+id) || ''; } catch {}
  $(id).addEventListener('change', () => {
    try { localStorage.setItem('minmin-'+id, $(id).value.trim()); } catch {}
  });
}
let veoImagePath = null;
let veoReferencePaths = [];
$('veoPickReferences').addEventListener('click', async () => {
  try {
    const files=await window.minmin.aiPickReferences();
    if(files.length) {
      veoReferencePaths=files;
      $('veoReferencesName').textContent=files.map(f=>f.split(/[\\/]/).pop()).join(' · ');
    }
  } catch(error) {veoMessage('Không chọn được ảnh: '+error.message,true);}
});
$('veoPickImage').addEventListener('click', async () => {
  try { const file=await window.minmin.aiPickImage(); if(file){veoImagePath=file;$('veoImageName').textContent=file.split(/[\\/]/).pop();} }
  catch(error) {veoMessage('Không chọn được ảnh: '+error.message,true);}
});
function veoMessage(message, error = false) {
  $('veoNotice').textContent = message;
  $('veoNotice').style.color = error ? '#ffa5aa' : '#9fe2bd';
}
function renderVeoJobs(items) {
  const list = $('veoJobs');
  list.replaceChildren();
  $('veoEmpty').hidden = items.length > 0;
  for (const job of items) {
    const card = document.createElement('article');
    card.className = 'veo-job';
    const heading = document.createElement('strong');
    heading.textContent = (job.kind==='image_to_video'?'Ảnh → Video · ':job.kind==='reference_to_video'?'Ảnh tham chiếu → Video · ':'Text → Video · ') + (job.model || 'Veo') + ' · ' + ({submitted:'Đã gửi',running:'Đang tạo',done:'Hoàn thành',error:'Lỗi'}[job.status] || job.status);
    const info = document.createElement('p');
    info.textContent = new Date(job.createdAt).toLocaleString('vi-VN') + ' · ' + job.count + ' video · ' + job.duration + ' giây';
    const prompt = document.createElement('p');
    prompt.className = 'veo-job-prompt';
    prompt.textContent = job.prompt;
    const status = document.createElement('p');
    status.textContent = job.error || (job.outputs?.length ? job.outputs.join(' | ') : 'Chờ Google Cloud hoàn tất tác vụ.');
    const actions = document.createElement('div');
    actions.className = 'history-actions';
    for (const [label, action] of [['Kiểm tra trạng thái','refresh'], ['Tải về máy','download']]) {
      if (action === 'download' && (!job.outputs?.length || job.status !== 'done')) continue;
      const btn = document.createElement('button');
      btn.type='button';btn.textContent=label;btn.dataset.id=job.id;btn.dataset.action=action;
      actions.append(btn);
    }
    card.append(heading, info, prompt, status, actions);
    list.append(card);
  }
}
async function loadVeoJobs() {
  try { renderVeoJobs(await window.minmin.aiJobs()); }
  catch (error) { veoMessage('Không tải được tác vụ: '+error.message,true); }
}
$('veoReload').addEventListener('click', loadVeoJobs);
$('veoSubmit').addEventListener('click', async () => {
  if (veoBusy) return;
  if (!$('veoConsent').checked) return veoMessage('Cần xác nhận chi phí trước khi gửi.',true);
  const spec = {
    project:$('veoProject').value.trim(),bucket:$('veoBucket').value.trim(),
    model:$('veoModel').value,prompt:$('veoPrompt').value.trim(),
    ratio:$('veoRatio').value,duration:Number($('veoDuration').value),
    count:Number($('veoCount').value),confirmPaid:true,
    kind:active === 'frames_to_video'?'image_to_video':active==='ingredients_to_video'?'reference_to_video':'text_to_video',
    imagePath:active==='frames_to_video'?veoImagePath:null,
    referencePaths:active==='ingredients_to_video'?veoReferencePaths:[]
  };
  if(spec.kind==='image_to_video'&&!spec.imagePath) return veoMessage('Cần chọn ảnh khung hình đầu tiên.',true);
  if(spec.kind==='reference_to_video'&&!spec.referencePaths.length) return veoMessage('Cần chọn 1–3 ảnh tham chiếu.',true);
  if(!confirm('Gửi '+spec.count+' video '+spec.duration+' giây tới Google Cloud '+spec.model+'? Tác vụ này CÓ THỂ PHÁT SINH CHI PHÍ.')) return;
  veoBusy=true;$('veoSubmit').disabled=true;
  veoMessage('Đang gửi tác vụ tới Google Cloud...');
  try {
    const job=await window.minmin.aiSubmit(spec);
    $('veoConsent').checked=false;
    veoMessage('Đã gửi tác vụ: '+job.id+'. Bấm Kiểm tra trạng thái sau khi Google xử lý.');
    await loadVeoJobs();
  } catch(error) {veoMessage('Không gửi được: '+error.message,true);}
  finally {veoBusy=false;$('veoSubmit').disabled=false;}
});
$('veoJobs').addEventListener('click', async event => {
  const button=event.target.closest('button[data-action]');
  if(!button)return;
  button.disabled=true;
  try {
    if(button.dataset.action==='refresh') {
      const updated=await window.minmin.aiRefresh(button.dataset.id);
      veoMessage(updated.status==='done'?'Google đã hoàn thành tác vụ.': 'Trạng thái: '+updated.status);
      await loadVeoJobs();
    } else if(button.dataset.action==='download') {
      const res=await window.minmin.aiDownload(button.dataset.id);
      veoMessage(res.cancelled?'Đã hủy chọn thư mục.':'Đã tải '+res.count+' video về '+res.directory);
    }
  } catch(error) {veoMessage('Thao tác thất bại: '+error.message,true);}
  finally {button.disabled=false;}
});
loadVeoJobs();
setInterval(async () => {
  if (veoPolling || veoBusy || document.visibilityState !== 'visible' ||
      !['text_to_video','frames_to_video','ingredients_to_video'].includes(active)) return;
  veoPolling = true;
  try {
    const jobs = await window.minmin.aiJobs();
    const pending = jobs.find(x => x.status === 'submitted' || x.status === 'running');
    if (pending) {
      await window.minmin.aiRefresh(pending.id);
      await loadVeoJobs();
    }
  } catch(error) {
    veoMessage('Không thể tự kiểm tra trạng thái: '+error.message,true);
  } finally { veoPolling = false; }
}, 45000);


let aiMediaBusy=false;
let aiMediaHistoryCache=[];
let aiMediaPreviewSrc=null;
function aiMediaNotice(message,error=false) {
  $('aiMediaStatus').textContent=message;
  $('aiMediaStatus').style.color=error?'#ffa1a9':'#a6eccb';
}
for(const id of ['aiMediaProject']){
  try {$(id).value=localStorage.getItem('minmin-'+id)||localStorage.getItem('minmin-veoProject')||'';} catch {}
  $(id).addEventListener('change',()=>{
    try {localStorage.setItem('minmin-'+id,$(id).value.trim());}catch {}
  });
}
function closeAiMediaPreview() {
  $('aiMediaPreviewAudio').pause();
  $('aiMediaPreviewAudio').removeAttribute('src');
  $('aiMediaPreviewAudio').load();
  $('aiMediaPreviewImage').removeAttribute('src');
  $('aiMediaPreviewBox').hidden=true;
}
$('aiMediaPreviewClose').addEventListener('click',closeAiMediaPreview);
$('aiAudioLanguage').addEventListener('change',()=>{
  $('aiAudioVoice').replaceChildren();
  const opt=document.createElement('option');opt.value='';opt.textContent='Bấm Tải giọng đọc';
  $('aiAudioVoice').append(opt);
});
$('aiAudioLoadVoices').addEventListener('click',async()=>{
  const project=$('aiMediaProject').value.trim();
  if(!project)return aiMediaNotice('Nhập Google Cloud Project ID trước khi tải giọng đọc',true);
  $('aiAudioLoadVoices').disabled=true;
  try{
    aiMediaNotice('Đang đọc danh sách giọng nói từ Google Cloud...');
    const voices=await window.minmin.aiMediaVoices(project,$('aiAudioLanguage').value);
    const select=$('aiAudioVoice');select.replaceChildren();
    if(!voices.length)throw new Error('Google chưa trả về giọng đọc cho ngôn ngữ này');
    for(const voice of voices){
      const option=document.createElement('option');option.value=voice.name;
      option.textContent=voice.name+' · '+voice.gender;
      select.append(option);
    }
    aiMediaNotice('Đã tìm thấy '+voices.length+' giọng đọc. Việc tải danh sách không tạo audio.');
  }catch(e){aiMediaNotice('Không tải được giọng đọc: '+e.message,true);}
  finally{$('aiAudioLoadVoices').disabled=false;}
});
async function refreshAiMediaHistory() {
  try{
    aiMediaHistoryCache=await window.minmin.aiMediaHistory();
    const container=$('aiMediaHistory');container.replaceChildren();
    const kind=active==='nano_banana'?'image':'audio';
    const items=aiMediaHistoryCache.filter(x=>x.kind===kind);
    $('aiMediaEmpty').hidden=items.length>0;
    for(const entry of items){
      for(let i=0;i<entry.files.length;i++){
        const card=document.createElement('article');card.className='history-card';
        const title=document.createElement('strong');title.textContent=entry.files[i].split(/[\\/]/).pop();
        const meta=document.createElement('p');
        meta.textContent=entry.model+' · '+new Date(entry.createdAt).toLocaleString('vi-VN');
        const prompt=document.createElement('p');prompt.className='veo-job-prompt';
        prompt.textContent=entry.prompt || '';
        const actions=document.createElement('div');actions.className='history-actions';
        for(const [label,action] of [['Xem trước','preview'],['Mở file','open'],['Thư mục','reveal']]){
          const btn=document.createElement('button');btn.type='button';btn.textContent=label;
          btn.dataset.action=action;btn.dataset.id=entry.id;btn.dataset.index=i;actions.append(btn);
        }
        card.append(title,meta,prompt,actions);container.append(card);
      }
    }
  }catch(e){aiMediaNotice('Không đọc được lịch sử AI: '+e.message,true);}
}
$('aiMediaReload').addEventListener('click',refreshAiMediaHistory);
$('aiMediaHistory').addEventListener('click',async event=>{
  const btn=event.target.closest('button[data-action]');
  if(!btn)return;
  btn.disabled=true;
  const index=Number(btn.dataset.index);
  try{
    const {id,action}=btn.dataset;
    if(action==='open')await window.minmin.aiMediaOpen(id,index);
    if(action==='reveal')await window.minmin.aiMediaReveal(id,index);
    if(action==='preview'){
      const obj=await window.minmin.aiMediaPreview(id,index);
      closeAiMediaPreview();
      $('aiMediaPreviewBox').hidden=false;
      if(obj.kind==='image'){
        $('aiMediaPreviewAudio').hidden=true;
        $('aiMediaPreviewImage').hidden=false;
        $('aiMediaPreviewImage').src=obj.url;
      }else{
        $('aiMediaPreviewImage').hidden=true;
        $('aiMediaPreviewAudio').hidden=false;
        $('aiMediaPreviewAudio').src=obj.url;
        $('aiMediaPreviewAudio').load();
      }
      $('aiMediaPreviewBox').scrollIntoView({block:'nearest',behavior:'smooth'});
    }
  }catch(e){aiMediaNotice('Không mở được kết quả: '+e.message,true);}
  finally{btn.disabled=false;}
});
$('aiMediaGenerate').addEventListener('click',async()=>{
  if(aiMediaBusy)return;
  if(!$('aiMediaConsent').checked)return aiMediaNotice('Cần xác nhận dịch vụ có thể tính phí',true);
  const project=$('aiMediaProject').value.trim();
  const image=active==='nano_banana';
  const spec=image?{
    project,model:$('aiImageModel').value,ratio:$('aiImageRatio').value,
    count:Number($('aiImageCount').value),prompt:$('aiImagePrompt').value.trim(),confirmPaid:true
  }:{
    project,language:$('aiAudioLanguage').value,voice:$('aiAudioVoice').value,
    rate:Number($('aiAudioRate').value),encoding:$('aiAudioEncoding').value,
    text:$('aiAudioText').value.trim(),confirmPaid:true
  };
  const description=image?spec.count+' ảnh với '+spec.model:'giọng '+spec.voice+' ('+spec.encoding+')';
  if(!confirm('Gửi yêu cầu tạo '+description+' đến Google Cloud? DỊCH VỤ CÓ THỂ TÍNH PHÍ.'))return;
  aiMediaBusy=true;$('aiMediaGenerate').disabled=true;
  try{
    aiMediaNotice('Chọn thư mục để lưu kết quả. Sau đó MinMin mới gửi yêu cầu tới Google...');
    const result=image?await window.minmin.aiMediaGenerateImage(spec):await window.minmin.aiMediaSynthesize(spec);
    if(result.cancelled)return aiMediaNotice('Đã hủy, không gửi yêu cầu AI.');
    aiMediaNotice('Đã tạo và lưu '+result.count+' file vào '+result.files[0]);
    $('aiMediaConsent').checked=false;
    await refreshAiMediaHistory();
  }catch(e){aiMediaNotice('Không hoàn thành: '+e.message,true);}
  finally{aiMediaBusy=false;$('aiMediaGenerate').disabled=false;}
});
refreshAiMediaHistory();

window.minmin.appVersion()
  .then(version => {
    if (typeof version === 'string' && /^\d+\.\d+\.\d+([-.][\w.-]+)?$/.test(version)) {
      $('appVersion').textContent = 'v' + version;
    }
  })
  .catch(() => { /* Keep the fallback version if IPC is temporarily unavailable. */ });

let checkingSystem=false;
$('runSystemCheck').addEventListener('click',async()=>{
  if(checkingSystem)return;
  checkingSystem=true;
  $('runSystemCheck').disabled=true;
  const result=$('systemCheckResults');
  result.textContent='Đang kiểm tra chương trình cục bộ...';
  try {
    const data=await window.minmin.diagnostics();
    result.replaceChildren();
    const summary=document.createElement('p');
    summary.textContent='Hệ điều hành: '+data.os;
    result.append(summary);
    for(const [label,key] of [['FFmpeg','ffmpeg'],['FFprobe','ffprobe'],['Google Cloud CLI','gcloud'],['Đăng nhập Google Cloud','login']]){
      const row=document.createElement('div');
      row.className='diagnostic-row '+(data[key]?.ok?'ready':'not-ready');
      const name=document.createElement('strong');
      name.textContent=(data[key]?.ok?'✓ ':'✕ ')+label;
      const detail=document.createElement('span');
      detail.textContent=data[key]?.message||'Chưa kiểm tra';
      row.append(name,detail);
      result.append(row);
    }
  } catch(error){result.textContent='Không thể kiểm tra: '+error.message;}
  finally{checkingSystem=false;$('runSystemCheck').disabled=false;}
});
