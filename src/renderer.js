const labels = {
  text_to_video: 'Text to Video',
  frames_to_video: 'Frames to Video',
  ingredients_to_video: 'Ingredients to Video',
  nano_banana: 'AI Image Studio',
  text_to_audio: 'Text to Audio',
  merge: 'Ghép Video',
  cut: 'Cắt Video'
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
  $('workflowView').hidden = isMedia;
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
    for (const [label, command] of [['Sửa', 'edit'], ['Xóa', 'delete']]) {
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
async function persist(next) {
  await window.minmin.save(next);
  workflows = next;
  render();
}
document.querySelectorAll('.nav-item').forEach(btn => btn.addEventListener('click', () => {
  if (mediaBusy) return notify('Hãy hoàn tất hoặc hủy tác vụ đang xử lý trước khi chuyển trang', true);
  active = btn.dataset.kind; $('search').value = ''; mediaInputs = []; mediaOutput = null; syncMedia(); render();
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
let thumbnailRequest = 0;
function syncMedia() {
  $('mediaInputs').textContent = mediaInputs.length ? mediaInputs.length + ' video đã chọn' : 'Chưa chọn video';
  const list = $('mediaList');
  list.replaceChildren();
  mediaInputs.forEach((file, index) => {
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = (index + 1) + '. ' + file.split(/[\\/]/).pop();
    name.title = file;
    const thumbnail = document.createElement('img');
    thumbnail.className = 'video-thumb';
    thumbnail.alt = 'Ảnh thu nhỏ video ' + (index + 1);
    if (thumbnails.get(file)) thumbnail.src = thumbnails.get(file);
    else thumbnail.classList.add('thumb-unavailable');
    li.append(thumbnail);
    li.append(name);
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
    for (const item of result) if (item && item.thumbnail) thumbnails.set(item.file, item.thumbnail);
    syncMedia();
  } catch (error) { notify('Không lấy được ảnh thu nhỏ: ' + error.message, true); }
}
async function refreshHistory() {
  try {
    const items = await window.minmin.mediaHistory();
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
      for (const [label, action] of [['▶ Mở video', 'open'], ['📁 Mở thư mục', 'reveal']]) {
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
  } catch (error) { notify('Không đọc được lịch sử: ' + error.message, true); }
}
$('historyRefresh').addEventListener('click', refreshHistory);
$('historyList').addEventListener('click', async event => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  try {
    if (button.dataset.action === 'open') await window.minmin.mediaOpenHistory(button.dataset.id);
    if (button.dataset.action === 'reveal') await window.minmin.mediaRevealHistory(button.dataset.id);
  } catch (error) { notify('Không mở được video: ' + error.message, true); }
});
window.minmin.onMediaProgress(info => {
  if (!mediaBusy || !info || typeof info.detail !== 'string') return;
  $('mediaProgress').textContent = info.detail + (info.stage === 'normalize' ? ' (' + info.completed + '/' + info.total + ')' : '');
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
  mediaBusy = true; syncMedia(); $('mediaProgress').textContent = 'Đang khởi động FFmpeg'; notify('Đang chạy FFmpeg, có thể hủy tác vụ nếu cần.');
  try {
    const result = await window.minmin.mediaRun({
      mode, inputs: [...mediaInputs], output: mediaOutput,
      quality: $('mediaQuality').value, layout: $('mediaLayout').value,
      start: $('mediaStart').value, duration: $('mediaDuration').value
    });
    $('mediaProgress').textContent = 'Hoàn thành';
    notify('Đã xuất video thành công: ' + result.output + (result.historyWarning ? ' · ' + result.historyWarning : ''));
    await refreshHistory();
  } catch (error) { $('mediaProgress').textContent = 'Đã dừng hoặc xảy ra lỗi'; notify('Xử lý thất bại: ' + error.message, true); }
  finally { mediaBusy = false; syncMedia(); }
});

(async function init() {
  try { workflows = await window.minmin.load(); render(); await refreshHistory(); }
  catch (error) { notify('Không đọc được dữ liệu: ' + error.message, true); }
})();
