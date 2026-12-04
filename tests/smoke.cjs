'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'index.html'), 'utf8');
const renderer = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer.js'), 'utf8');
const preload = fs.readFileSync(path.join(__dirname, '..', 'electron', 'preload.cjs'), 'utf8');
const main = fs.readFileSync(path.join(__dirname, '..', 'electron', 'main.cjs'), 'utf8');
const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map(match => match[1]));
for (const [, id] of renderer.matchAll(/\$\('([^']+)'\)/g)) {
  assert.ok(ids.has(id), 'Missing HTML element #' + id);
}
for (const name of [
  'mediaPickInputs', 'mediaPickOutput', 'mediaInspect', 'mediaHistory', 'mediaPreviewHistory',
  'mediaRun', 'mediaCancel', 'mediaDropPath', 'onMediaProgress'
]) assert.ok(preload.includes(name), 'Missing preload function ' + name);
assert.ok(main.includes("protocol.handle('minminvideo'"), 'Missing preview scheme handler');
assert.ok(html.includes('media-src minminvideo:'), 'Preview scheme not allowed by CSP');
assert.ok(renderer.includes('function applyWorkflow(wf)'), 'Missing Workflow preset application');
assert.ok(renderer.includes("['Áp dụng', 'apply']"), 'Missing Workflow apply button');
assert.ok(renderer.includes("$('veoConsent').checked = false"), 'Workflow must reset Veo paid consent');
assert.ok(renderer.includes("$('aiMediaConsent').checked = false"), 'Workflow must reset image/audio paid consent');
assert.ok(renderer.includes("!setSelectValue($('veoModel'), wf.model)"), 'Veo model should use allowlisted selector');
console.log('PASS: DOM IDs, preload APIs and media protocol wiring');
