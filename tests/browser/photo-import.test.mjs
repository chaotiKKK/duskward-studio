import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/opt/google/chrome/chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const chromePath = chromeCandidates.find((p) => fs.existsSync(p));
assert.ok(chromePath, `No Chrome found. Set CHROME_PATH. Tried: ${chromeCandidates.join(', ')}`);
const outDir = path.join(os.tmpdir(), 'duskward-photo-check');
fs.mkdirSync(outDir, { recursive: true });

const check = (name, ok, extra = '') => assert.ok(ok, `${name}${extra ? ' :: ' + extra : ''}`);

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => resolve(port)); });
  });
}

test('photo import: local segmentation, editable mask, 3D model, library, GLB roundtrip and mobile', { timeout: 600000 }, async () => {
const port = await freePort();
const server = await createServer({
  root, logLevel: 'error',
  server: { host: '127.0.0.1', port, strictPort: true },
  optimizeDeps: { include: ['three/addons/loaders/GLTFLoader.js', 'three/addons/exporters/GLTFExporter.js'] },
});
const sockets = new Set();
server.httpServer?.on('connection', (s) => { sockets.add(s); s.on('close', () => sockets.delete(s)); });
server.httpServer?.on('upgrade', (req, s) => { sockets.add(s); s.on('close', () => sockets.delete(s)); });
await server.listen();
let browser;
let page;
const errors = [];
try {
  browser = await chromium.launch({ executablePath: chromePath, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => !!window.__duskward, null, { timeout: 60000 });
  await page.waitForFunction(() => { const a = window.__duskward; return a?.state && !a.state.building && !!a.state.adapter; }, null, { timeout: 240000 });

  // Create a test PNG in the browser and write it to a temp file for setInputFiles.
  const pngB64 = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 200; c.height = 240;
    const x = c.getContext('2d');
    x.fillStyle = '#3a4256'; x.fillRect(0, 0, 200, 240);
    // Person 1: orange coat
    x.fillStyle = '#d99a6c'; x.beginPath(); x.arc(58, 68, 18, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#c2673f'; x.beginPath(); x.ellipse(58, 130, 24, 48, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#c2673f'; x.lineWidth = 10; x.lineCap = 'round';
    x.beginPath(); x.moveTo(40, 100); x.lineTo(22, 150); x.stroke();
    x.beginPath(); x.moveTo(76, 100); x.lineTo(94, 150); x.stroke();
    x.fillStyle = '#4b4f63'; x.fillRect(42, 168, 13, 62); x.fillRect(61, 168, 13, 62);
    // Person 2: green coat
    x.fillStyle = '#e0b48a'; x.beginPath(); x.arc(148, 69, 17, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#4f9e6b'; x.beginPath(); x.ellipse(148, 128, 22, 44, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#4f9e6b'; x.lineWidth = 9;
    x.beginPath(); x.moveTo(132, 104); x.lineTo(116, 146); x.stroke();
    x.beginPath(); x.moveTo(164, 104); x.lineTo(182, 146); x.stroke();
    x.fillStyle = '#3f475c'; x.fillRect(133, 164, 12, 60); x.fillRect(151, 164, 12, 60);
    return c.toDataURL('image/png').split(',')[1];
  });
  const pngPath = path.join(outDir, 'people.png');
  const badPath = path.join(outDir, 'not-image.txt');
  fs.writeFileSync(pngPath, Buffer.from(pngB64, 'base64'));
  fs.writeFileSync(badPath, 'not an image');

  // Open photo studio from the creator panel.
  await page.evaluate(() => document.querySelector('[data-action="creator"]').click());
  await page.waitForFunction(() => window.__duskward.state.creatorOpen && !!document.querySelector('.creator-actions [data-action="photo"]'), null, { timeout: 20000 });
  await page.evaluate(() => document.querySelector('.creator-actions [data-action="photo"]').click());
  await page.waitForFunction(() => window.__duskward.state.photoOpen && !!document.querySelector('#photo-file'), null, { timeout: 15000 });
  const opened = await page.evaluate(() => ({ modal: document.querySelector('#photo-modal').getAttribute('aria-modal'), focusInside: document.querySelector('#photo-modal').contains(document.activeElement), privacy: document.querySelector('.photo-privacy')?.textContent.includes('stay on this device') }));
  check('photo modal opens with aria-modal, focus and privacy note', opened.modal === 'true' && opened.focusInside && opened.privacy, JSON.stringify(opened));

  // Error path: a text file must show a clear error.
  await page.setInputFiles('#photo-file', badPath);
  await page.waitForTimeout(300);
  const badErr = await page.evaluate(() => document.querySelector('#photo-error').textContent);
  check('invalid photo shows an error', /image file/i.test(badErr), badErr);

  // Load a real image: two people detected as separate regions.
  await page.setInputFiles('#photo-file', pngPath);
  await page.waitForFunction(() => document.querySelectorAll('[data-person]').length === 2, null, { timeout: 15000 });
  const detected = await page.evaluate(() => ({
    persons: [...document.querySelectorAll('.photo-person')].map((l) => l.textContent.trim()),
    checked: [...document.querySelectorAll('[data-person]')].filter((c) => c.checked).length,
    buildEnabled: !document.querySelector('#photo-build').disabled,
    canvas: [document.querySelector('#photo-canvas').width, document.querySelector('#photo-canvas').height],
  }));
  check('two people detected locally, largest preselected', detected.persons.length === 2 && detected.checked === 1 && detected.buildEnabled && detected.canvas[0] === 200, JSON.stringify(detected));
  await page.screenshot({ path: path.join(outDir, '1-photo-editor.png') });

  // Brush edit: add pixels and verify mask changes via re-render pixel sampling.
  const cbox = await page.locator('#photo-canvas').boundingBox();
  const before = await page.evaluate(() => { const c = document.querySelector('#photo-canvas'); const d = c.getContext('2d').getImageData(0, 0, 1, 1).data; return [...d]; });
  await page.locator('#photo-brush').selectOption('add');
  await page.mouse.move(cbox.x + 8, cbox.y + 8);
  await page.mouse.down();
  await page.mouse.move(cbox.x + 20, cbox.y + 12, { steps: 4 });
  await page.mouse.up();
  await page.waitForTimeout(100);
  const after = await page.evaluate(() => { const c = document.querySelector('#photo-canvas'); const d = c.getContext('2d').getImageData(0, 0, 1, 1).data; return [...d]; });
  check('mask brush edits the mask', before.join(',') !== after.join(','), `${before} -> ${after}`);

  // Tick both people, then build: expect two local models, first opens in Studio.
  await page.locator('[data-person]').nth(1).check();
  await page.fill('#photo-name', 'Test people');
  await page.waitForFunction(() => !document.querySelector('#photo-build').disabled, null, { timeout: 10000 });
  await page.evaluate(() => document.querySelector('#photo-build').click());
  // Progress bar must become visible during the build.
  const progressSeen = await page.waitForFunction(() => {
    const p = document.querySelector('#photo-progress');
    return p && !p.hidden && document.querySelector('#photo-bar').style.width !== '';
  }, null, { timeout: 15000 }).then(() => true).catch(() => false);
  check('progress is shown while building', progressSeen);
  await page.waitForFunction(() => {
    const a = window.__duskward;
    return !!a && !a.state.photoOpen && a.state.recipe?.custom === 'photo' && !a.state.building && !!a.state.adapter && a.state.adapter.creature?.constructor?.name === 'PhotoCreature';
  }, null, { timeout: 120000 });
  // Software-rendered CI runners can drop below 2 fps, which slows the build replay.
  await page.waitForFunction(() => { const a = window.__duskward; return !a.state.building && !a.state.replay.active && a.state.adapter?.stage === 'final'; }, null, { timeout: 240000 });
  const built = await page.evaluate(() => {
    const a = window.__duskward, c = a.state.adapter.creature;
    const recs = a.state.savedCreatures.filter((x) => x.photoId);
    const meshes = []; c.root.traverse((o) => { if (o.isMesh && /^photo-/.test(o.name || '')) meshes.push({ name: o.name, textured: !!o.material?.map, tris: o.geometry.index ? o.geometry.index.count / 3 : 0 }); });
    return { savedPhoto: recs.length, name: a.state.recipe.name, clips: a.state.adapter.clips.map((cl) => cl.id), meshes, joints: a.state.adapter.stats.joints, planRows: a.state.plan.rows.length, planSummary: a.state.plan.summary, prompt: a.state.recipe.prompt };
  });
  check('two selected people are saved (one model opened in Studio)', built.savedPhoto === 2 && built.name === 'Test people 1', JSON.stringify({ saved: built.savedPhoto, name: built.name }));
  check('photo model has textured 3D parts, rig and clips', built.meshes.length >= 4 && built.meshes.every((m) => m.textured && m.tris > 0) && built.joints >= 8 && ['idle', 'walk', 'run', 'attack'].every((k) => built.clips.includes(k)), JSON.stringify({ meshes: built.meshes, joints: built.joints, clips: built.clips }));
  check('plan describes photo model and marks hidden areas estimated', built.planRows >= 5 && /estimated/i.test(built.planSummary), built.planSummary);
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(outDir, '2-photo-studio.png') });

  // Reopen photo modal: saved list has both models with estimated tag; edit mask and delete work.
  await page.evaluate(() => document.querySelector('[data-action="creator"]').click());
  await page.waitForFunction(() => window.__duskward.state.creatorOpen && !!document.querySelector('.creator-actions [data-action="photo"]'), null, { timeout: 20000 });
  await page.evaluate(() => document.querySelector('.creator-actions [data-action="photo"]').click());
  await page.waitForFunction(() => document.querySelectorAll('[data-photo-load]').length >= 2, null, { timeout: 15000 });
  const savedList = await page.evaluate(() => [...document.querySelectorAll('.photo-saved-item')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
  check('local library lists both photo models with estimated tag', savedList.length === 2 && savedList.every((t) => /estimated/i.test(t)), JSON.stringify(savedList));
  // Edit mask reopens the editor with the saved mask.
  await page.evaluate(() => document.querySelector('[data-photo-edit]').click());
  await page.waitForFunction(() => !document.querySelector('#photo-editor').hidden && !document.querySelector('#photo-build').disabled, null, { timeout: 15000 });
  const editState = await page.evaluate(() => ({ name: document.querySelector('#photo-name').value, note: document.querySelector('#photo-persons').textContent }));
  check('edit mask reopens the saved mask', /saved mask/i.test(editState.note) && editState.name.startsWith('Test people'), JSON.stringify(editState));
  // Delete one saved model.
  const delBefore = await page.evaluate(() => document.querySelectorAll('[data-photo-delete]').length);
  await page.evaluate(() => { const b = [...document.querySelectorAll('[data-photo-delete]')]; b[b.length - 1].click(); });
  await page.waitForFunction((n) => document.querySelectorAll('[data-photo-delete]').length === n - 1, delBefore, { timeout: 10000 });
  const delAfter = await page.evaluate(() => ({ list: document.querySelectorAll('[data-photo-delete]').length, saved: window.__duskward.state.savedCreatures.filter((x) => x.photoId).length }));
  check('deleting a photo model removes it from the local library', delAfter.list === delBefore - 1 && delAfter.saved === delBefore - 1, JSON.stringify(delAfter));
  await page.screenshot({ path: path.join(outDir, '3-photo-library.png') });

  // Cancel path: start build and cancel immediately, nothing new is saved.
  await page.setInputFiles('#photo-file', pngPath);
  await page.waitForFunction(() => document.querySelectorAll('[data-person]').length === 2, null, { timeout: 15000 });
  const savedCount = await page.evaluate(() => window.__duskward.state.savedCreatures.filter((x) => x.photoId).length);
  await page.waitForFunction(() => !document.querySelector('#photo-build').disabled, null, { timeout: 10000 });
  await page.evaluate(() => document.querySelector('#photo-build').click());
  await page.waitForFunction(() => !document.querySelector('#photo-progress').hidden, null, { timeout: 10000 });
  await page.evaluate(() => document.querySelector('#photo-cancel').click());
  await page.waitForFunction(() => /cancel/i.test(document.querySelector('#photo-error').textContent), null, { timeout: 15000 });
  const afterCancel = await page.evaluate(() => ({ err: document.querySelector('#photo-error').textContent, saved: window.__duskward.state.savedCreatures.filter((x) => x.photoId).length, progressHidden: document.querySelector('#photo-progress').hidden }));
  check('cancel stops the build and saves nothing', /cancel/i.test(afterCancel.err) && afterCancel.saved === savedCount && afterCancel.progressHidden, JSON.stringify(afterCancel));

  // Export the current photo model as GLB and check it is a real textured GLB.
  const glb = await page.evaluate(async () => {
    const a = window.__duskward;
    const { exportCreatureGLB } = await import('/src/glb.js');
    const buf = await exportCreatureGLB(a.state.adapter, a.state.recipe);
    return { bytes: buf.byteLength, magic: new TextDecoder().decode(new Uint8Array(buf, 0, 4)) };
  });
  check('photo model exports as a binary GLB', glb.magic === 'glTF' && glb.bytes > 5000, JSON.stringify(glb));

  // GLB import: round-trip the exported GLB through the local import UI.
  const glbPath = path.join(outDir, 'roundtrip.glb');
  const glbB64 = await page.evaluate(async () => {
    const a = window.__duskward;
    const { exportCreatureGLB } = await import('/src/glb.js');
    const buf = await exportCreatureGLB(a.state.adapter, a.state.recipe);
    const bytes = new Uint8Array(buf); let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  });
  fs.writeFileSync(glbPath, Buffer.from(glbB64, 'base64'));
  await page.setInputFiles('#photo-glb', glbPath);
  await page.waitForFunction(() => {
    const a = window.__duskward;
    return !!a && !a.state.photoOpen && a.state.recipe?.custom === 'glb' && !a.state.building && !!a.state.adapter;
  }, null, { timeout: 90000 });
  const imported = await page.evaluate(() => ({ name: window.__duskward.state.recipe.name, clips: window.__duskward.state.adapter.clips.length, meshes: (() => { let n = 0; window.__duskward.state.adapter.creature.root.traverse((o) => { if (o.isMesh) n++; }); return n; })() }));
  check('in-app GLB import creates an animatable studio model', imported.clips >= 2 && imported.meshes >= 1, JSON.stringify(imported));
  await page.waitForFunction(() => { const a = window.__duskward; return !a.state.building; }, null, { timeout: 30000 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(outDir, '4-glb-import.png') });

  // Mobile check: More sheet has Photo creature and opens the studio at 390x844.
  const mob = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const mobErrors = [];
  mob.on('pageerror', (e) => mobErrors.push(String(e)));
  await mob.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load', timeout: 60000 });
  await mob.waitForFunction(() => !!window.__duskward, null, { timeout: 60000 });
  await mob.waitForFunction(() => { const a = window.__duskward; return a?.state && !a.state.building && !!a.state.adapter; }, null, { timeout: 240000 });
  await mob.evaluate(() => document.querySelector('.more-btn').click());
  await mob.waitForFunction(() => window.__duskward.state.moreOpen, null, { timeout: 8000 });
  await mob.waitForFunction(() => !!document.querySelector('.more-item[data-action="photo"]'), null, { timeout: 8000 });
  await mob.evaluate(() => document.querySelector('.more-item[data-action="photo"]').click());
  await mob.waitForFunction(() => window.__duskward.state.photoOpen && !!document.querySelector('#photo-file'), null, { timeout: 15000 });
  const mobState = await mob.evaluate(() => {
    const card = document.querySelector('.photo-card').getBoundingClientRect();
    const btn = document.querySelector('#photo-file').closest('label').getBoundingClientRect();
    return { w: Math.round(card.width), viewport: window.innerWidth, overflowX: document.documentElement.scrollWidth > window.innerWidth + 2, btnH: Math.round(btn.height) };
  });
  check('mobile more menu opens photo studio and fits 390px', mobState.w <= 390 && mobState.btnH >= 36, JSON.stringify(mobState));
  await mob.screenshot({ path: path.join(outDir, '5-mobile-photo.png') });
  await mob.close();
  check('no mobile page errors', mobErrors.length === 0, mobErrors.join(' | '));

  check('no page errors', errors.length === 0, errors.join(' | '));
} finally {
  // Never let a stuck browser or socket keep the test runner alive.
  const limit = (p, ms) => Promise.race([Promise.resolve(p).catch(() => {}), new Promise((r) => setTimeout(r, ms))]);
  await limit(browser?.close(), 8000);
  for (const s of sockets) { try { s.destroy(); } catch (_) { /* ignore */ } }
  try { server.httpServer?.closeAllConnections?.(); } catch (_) { /* ignore */ }
  await limit(server.close(), 5000);
}
});
