const labels = {
  text_to_video: 'Text to Video',
  frames_to_video: 'Frames to Video',
  ingredients_to_video: 'Ingredients to Video',
  nano_banana: 'AI Image Studio',
  text_to_audio: 'Text to Audio'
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
  active = btn.dataset.kind; $('search').value = ''; render();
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
(async function init() {
  try { workflows = await window.minmin.load(); render(); }
  catch (error) { notify('Không đọc được dữ liệu: ' + error.message, true); }
})();
