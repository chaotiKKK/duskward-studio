import {
  segmentForeground, findComponents, maskFromComponents, paintMask, maskBounds,
  buildPhotoMesh, sideSilhouetteRatio,
} from './photoModel.js';
import { putPhotoRecord, getPhotoRecord, deletePhotoRecord, listPhotoRecords } from './photoStore.js';
import { bufferToDataUrl } from '../creatures/custom/GlbCreature.js';

const MAX_DIM = 512;
const MAX_FILE = 20 * 1024 * 1024;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

function decodeFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) { reject(new Error('No file selected.')); return; }
    if (!/^image\//i.test(file.type || '')) { reject(new Error('Please choose an image file.')); return; }
    if (file.size > MAX_FILE) { reject(new Error('This image is larger than 20 MB. Choose a smaller photo.')); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read this image file.')); };
    img.src = url;
  });
}

function decodeDataUrl(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not reopen the saved image.'));
    img.src = url;
  });
}

function toCanvas(img) {
  const m = Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const k = Math.min(1, MAX_DIM / Math.max(1, m));
  const w = Math.max(8, Math.round((img.naturalWidth || img.width) * k));
  const h = Math.max(8, Math.round((img.naturalHeight || img.height) * k));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').drawImage(img, 0, 0, w, h);
  return c;
}

function maskToPng(mask, w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const im = ctx.createImageData(w, h);
  for (let i = 0; i < mask.length; i++) {
    const v = mask[i] ? 255 : 0;
    im.data[i * 4] = v; im.data[i * 4 + 1] = v; im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(im, 0, 0);
  return c.toDataURL('image/png');
}

async function pngToMask(dataUrl, w, h) {
  const img = await decodeDataUrl(dataUrl);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < mask.length; i++) if (d[i * 4] > 127) mask[i] = 1;
  return mask;
}

function cutoutTexture(sourceCanvas, mask, bounds, w, h) {
  // Crop to the mask, keep only mask pixels as opaque texture.
  const pad = 2;
  const x0 = Math.max(0, bounds.minX - pad), y0 = Math.max(0, bounds.minY - pad);
  const x1 = Math.min(w - 1, bounds.maxX + pad), y1 = Math.min(h - 1, bounds.maxY + pad);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
  const srcCtx = sourceCanvas.getContext('2d');
  const src = srcCtx.getImageData(x0, y0, cw, ch);
  const c = document.createElement('canvas');
  c.width = cw; c.height = ch;
  const ctx = c.getContext('2d');
  const out = ctx.createImageData(cw, ch);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const m = mask[(y + y0) * w + (x + x0)];
      const si = (y * cw + x) * 4, di = si;
      out.data[di] = src.data[si]; out.data[di + 1] = src.data[si + 1]; out.data[di + 2] = src.data[si + 2];
      out.data[di + 3] = m ? 255 : 0;
    }
  }
  ctx.putImageData(out, 0, 0);
  return c.toDataURL('image/png');
}

export function photoStudioHTML() {
  return `
    <div class="photo-studio">
      <p class="photo-privacy">Photos stay on this device. Nothing is uploaded, shared or sent to a model provider. No identity recognition is used. Hidden backs and sides are estimated and marked as estimated.</p>
      <div class="photo-row">
        <label class="cta-btn secondary photo-file">Choose photo<input id="photo-file" type="file" accept="image/*" hidden></label>
        <label class="cta-btn secondary photo-file">Side view <small>(optional)</small><input id="photo-side" type="file" accept="image/*" hidden></label>
        <label class="cta-btn secondary photo-file">Import GLB<input id="photo-glb" type="file" accept=".glb,model/gltf-binary" hidden></label>
      </div>
      <div id="photo-error" class="photo-error" role="alert" hidden></div>
      <div id="photo-side-info" class="photo-note" hidden></div>
      <div id="photo-editor" hidden>
        <div class="photo-stage"><canvas id="photo-canvas" aria-label="Photo mask editor"></canvas></div>
        <div class="photo-controls">
          <label>Background tolerance <input id="photo-tol" type="range" min="8" max="80" value="32"><output id="photo-tol-out">32</output></label>
          <label>Smallest region <input id="photo-min" type="range" min="0.2" max="15" step="0.2" value="1"><output id="photo-min-out">1%</output></label>
          <button class="chip" type="button" id="photo-redetect">Detect regions</button>
        </div>
        <div id="photo-persons" class="photo-persons" aria-live="polite"></div>
        <div class="photo-controls photo-mask-tools">
          <label>Mask brush
            <select id="photo-brush"><option value="add">Add to mask</option><option value="remove">Remove from mask</option></select>
          </label>
          <label>Brush size <input id="photo-size" type="range" min="4" max="64" value="18"><output id="photo-size-out">18</output></label>
          <button class="chip" type="button" id="photo-reset-mask">Reset edits</button>
        </div>
        <p class="photo-note">Tick one or more people. Drag on the photo to correct the mask. Each ticked person becomes its own model.</p>
      </div>
      <div class="photo-build-row">
        <label>Name <input id="photo-name" type="text" maxlength="40" value="Photo creature"></label>
        <button class="cta-btn" type="button" id="photo-build" disabled>Build 3D model</button>
        <button class="cta-btn secondary" type="button" id="photo-cancel" hidden>Cancel</button>
      </div>
      <div class="photo-progress" id="photo-progress" hidden>
        <div class="photo-bar"><i id="photo-bar"></i></div>
        <span id="photo-progress-text" role="status" aria-live="polite">Ready</span>
      </div>
      <div class="section-title"><span>Local model library</span><small>on this device</small></div>
      <div id="photo-saved" class="saved-list"></div>
    </div>`;
}

// Mounts the photo editor into #photo-body. Returns a cleanup function.
export function mountPhotoStudio(app) {
  const body = app.$('#photo-body');
  if (!body) return () => {};
  body.innerHTML = photoStudioHTML();
  const $ = (sel) => body.querySelector(sel);
  const els = {
    file: $('#photo-file'), side: $('#photo-side'), glb: $('#photo-glb'), error: $('#photo-error'),
    sideInfo: $('#photo-side-info'), editor: $('#photo-editor'), canvas: $('#photo-canvas'),
    tol: $('#photo-tol'), tolOut: $('#photo-tol-out'), min: $('#photo-min'), minOut: $('#photo-min-out'),
    redetect: $('#photo-redetect'), persons: $('#photo-persons'), brush: $('#photo-brush'), size: $('#photo-size'),
    sizeOut: $('#photo-size-out'), reset: $('#photo-reset-mask'), name: $('#photo-name'), build: $('#photo-build'),
    cancel: $('#photo-cancel'), progress: $('#photo-progress'), bar: $('#photo-bar'), progressText: $('#photo-progress-text'),
    saved: $('#photo-saved'),
  };
  let sourceCanvas = null, imgW = 0, imgH = 0, imageData = null;
  let label = null, comps = [], selected = new Set(), mask = null, baseMask = null;
  let editingId = null, editingKind = 'photo';
  let sideCanvas = null, sideRatio = 1;
  let busy = false, aborted = false, disposed = false;
  const timers = [];
  const later = (fn, ms) => { const id = setTimeout(() => { if (!disposed) fn(); }, ms); timers.push(id); return id; };

  const setError = (msg) => { els.error.textContent = msg || ''; els.error.hidden = !msg; };
  const setProgress = (show, pct = 0, text = '') => {
    els.progress.hidden = !show;
    els.bar.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    els.progressText.textContent = text;
  };
  const checkAbort = () => {
    if (aborted) { const err = new Error('Build cancelled.'); err.name = 'AbortError'; throw err; }
  };

  const redraw = () => {
    if (!sourceCanvas || !mask) return;
    els.canvas.width = imgW; els.canvas.height = imgH;
    const ctx = els.canvas.getContext('2d');
    const im = ctx.createImageData(imgW, imgH);
    const src = imageData.data;
    for (let i = 0, p = 0; i < im.data.length; i += 4, p++) {
      if (mask[p]) {
        // selected person: warm highlight, original colors stay readable
        im.data[i] = src[i] * 0.82 + 255 * 0.18;
        im.data[i + 1] = src[i + 1] * 0.82 + 122 * 0.18;
        im.data[i + 2] = src[i + 2] * 0.82 + 47 * 0.18;
        im.data[i + 3] = 255;
      } else {
        im.data[i] = src[i] * 0.35 + 4;
        im.data[i + 1] = src[i + 1] * 0.35 + 5;
        im.data[i + 2] = src[i + 2] * 0.35 + 8;
        im.data[i + 3] = 255;
      }
    }
    ctx.putImageData(im, 0, 0);
  };

  const renderPersons = () => {
    if (!label) {
      els.persons.innerHTML = comps.length ? '' : '<span class="photo-note">No separate people found. Adjust tolerance or paint the mask by hand.</span>';
      return;
    }
    if (!comps.length) { els.persons.innerHTML = '<span class="photo-note">No foreground region found. Lower the background tolerance or paint the mask by hand.</span>'; return; }
    els.persons.innerHTML = comps.map((c, i) => {
      const pct = ((c.area / (imgW * imgH)) * 100).toFixed(1);
      const box = c.maxX - c.minX + 1, boxH = c.maxY - c.minY + 1;
      return `<label class="photo-person"><input type="checkbox" data-person="${c.id}" ${selected.has(c.id) ? 'checked' : ''}><span>Person ${i + 1} · ${pct}% of photo · ${box}×${boxH}px</span></label>`;
    }).join('');
  };

  const applySelection = () => {
    if (label) mask = maskFromComponents(label, imgW, imgH, comps, [...selected]);
    redraw();
    els.build.disabled = !mask || !maskBounds(mask, imgW, imgH);
  };
  const detect = () => {
    if (!imageData) return;
    const tol = Number(els.tol.value) || 32;
    const minRatio = (Number(els.min.value) || 1) / 100;
    const fg = segmentForeground(imageData, { tolerance: tol });
    const res = findComponents(fg, imgW, imgH, Math.max(0.002, minRatio));
    label = res.label; comps = res.components;
    // Default: pick the largest region (usually the main person).
    selected = new Set(comps.length ? [comps[0].id] : []);
    baseMask = maskFromComponents(label, imgW, imgH, comps, [...selected]);
    mask = new Uint8Array(baseMask);
    renderPersons();
    applySelection();
  };

  const loadImage = async (file) => {
    setError('');
    try {
      const img = await decodeFile(file);
      sourceCanvas = toCanvas(img);
      imgW = sourceCanvas.width; imgH = sourceCanvas.height;
      imageData = sourceCanvas.getContext('2d').getImageData(0, 0, imgW, imgH);
      editingId = null; editingKind = 'photo';
      els.editor.hidden = false;
      els.name.value = (file.name || 'Photo creature').replace(/\.[^.]+$/, '').slice(0, 40) || 'Photo creature';
      detect();
    } catch (err) { setError(err.message || String(err)); }
  };

  const paintAt = (e, add) => {
    if (!mask) return;
    const r = els.canvas.getBoundingClientRect();
    if (!r.width) return;
    const x = (e.clientX - r.left) * (imgW / r.width);
    const y = (e.clientY - r.top) * (imgH / r.height);
    const radius = (Number(els.size.value) || 18) * (imgW / Math.max(1, r.width));
    paintMask(mask, imgW, imgH, x, y, radius, add);
    redraw();
  };
  let painting = null;
  els.canvas.addEventListener('pointerdown', (e) => {
    if (!mask) return;
    e.preventDefault();
    painting = { id: e.pointerId, add: els.brush.value !== 'remove' };
    try { els.canvas.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    paintAt(e, painting.add);
  });
  els.canvas.addEventListener('pointermove', (e) => {
    if (painting && e.pointerId === painting.id) paintAt(e, painting.add);
  });
  const stopPaint = () => { painting = null; els.build.disabled = !mask || !maskBounds(mask, imgW, imgH); };
  els.canvas.addEventListener('pointerup', stopPaint);
  els.canvas.addEventListener('pointercancel', stopPaint);

  els.file.addEventListener('change', () => { const f = els.file.files?.[0]; if (f) loadImage(f); });
  els.side.addEventListener('change', async () => {
    const f = els.side.files?.[0];
    if (!f) return;
    setError('');
    try {
      const img = await decodeFile(f);
      sideCanvas = toCanvas(img);
      const d = sideCanvas.getContext('2d').getImageData(0, 0, sideCanvas.width, sideCanvas.height);
      sideRatio = sideSilhouetteRatio(d);
      els.sideInfo.hidden = false;
      els.sideInfo.textContent = `Side view loaded — depth scale ${sideRatio.toFixed(2)}× (used for thickness).`;
    } catch (err) { sideCanvas = null; setError(err.message || String(err)); }
  });
  els.tol.addEventListener('input', () => { els.tolOut.textContent = els.tol.value; });
  els.tol.addEventListener('change', detect);
  els.min.addEventListener('input', () => { els.minOut.textContent = `${els.min.value}%`; });
  els.min.addEventListener('change', detect);
  els.redetect.addEventListener('click', () => { editingId = null; detect(); });
  els.persons.addEventListener('change', (e) => {
    const cb = e.target.closest('[data-person]');
    if (!cb) return;
    const id = Number(cb.dataset.person);
    if (cb.checked) selected.add(id); else selected.delete(id);
    applySelection();
  });
  els.size.addEventListener('input', () => { els.sizeOut.textContent = els.size.value; });
  els.reset.addEventListener('click', () => {
    if (label) { mask = maskFromComponents(label, imgW, imgH, comps, [...selected]); }
    else if (baseMask) mask = new Uint8Array(baseMask);
    redraw();
    els.build.disabled = !mask || !maskBounds(mask, imgW, imgH);
  });

  const buildOne = async (singleMask, name, recordId) => {
    const bounds = maskBounds(singleMask, imgW, imgH);
    if (!bounds) throw new Error('The mask is empty. Select a person or paint the mask first.');
    checkAbort();
    setProgress(true, 25, `Analysing silhouette for “${name}”…`);
    await tick(30); checkAbort();
    const mesh = buildPhotoMesh({ mask: singleMask, width: imgW, height: imgH, sideRatio, grid: 64 });
    checkAbort();
    setProgress(true, 55, 'Building 3D relief and texture…');
    await tick(30); checkAbort();
    const texture = cutoutTexture(sourceCanvas, singleMask, bounds, imgW, imgH);
    const options = {
      name, parts: mesh.parts, width: mesh.width, height: mesh.height, halfDepth: mesh.halfDepth,
      texture, estimated: true, sideUsed: !!sideCanvas,
    };
    const id = recordId || `photo-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    const record = {
      id, kind: 'photo', name, createdAt: Date.now(), estimated: true, sideUsed: !!sideCanvas,
      image: sourceCanvas.toDataURL('image/jpeg', 0.9), maskPng: maskToPng(singleMask, imgW, imgH),
      side: sideCanvas ? sideCanvas.toDataURL('image/jpeg', 0.8) : null, options,
    };
    setProgress(true, 78, 'Saving to local library…');
    await tick(20); checkAbort();
    await putPhotoRecord(record);
    checkAbort();
    app.registerLocalModel?.({ id, name, kind: 'photo' });
    setProgress(true, 92, 'Adding to studio…');
    await tick(20); checkAbort();
    return record;
  };

  const finishBuild = async (records) => {
    setProgress(true, 100, records.length > 1 ? `${records.length} models saved. Opening the first in Studio…` : 'Model saved. Opening in Studio…');
    await tick(60);
    app.closePhotoStudio?.();
    const rec = records[0];
    if (rec) await app.loadLocalModel?.(rec.id, 'photo');
  };

  els.build.addEventListener('click', async () => {
    if (busy) return;
    setError('');
    if (!sourceCanvas || !mask) { setError('Choose a photo first.'); return; }
    const bounds = maskBounds(mask, imgW, imgH);
    if (!bounds) { setError('The mask is empty. Select a person or paint the mask first.'); return; }
    const nameBase = (els.name.value || 'Photo creature').trim().slice(0, 40) || 'Photo creature';
    busy = true; aborted = false;
    els.build.disabled = true; els.cancel.hidden = false;
    try {
      const records = [];
      if (editingId && editingKind === 'photo') {
        setProgress(true, 8, `Rebuilding “${nameBase}”…`);
        await tick(20);
        records.push(await buildOne(mask, nameBase, editingId));
      } else {
        const ids = [...selected];
        if (!ids.length) throw new Error('Tick at least one person first, or paint the mask by hand.');
        for (let i = 0; i < ids.length; i++) {
          checkAbort();
          const name = ids.length > 1 ? `${nameBase} ${i + 1}` : nameBase;
          setProgress(true, 8 + i * (70 / ids.length), `Building person ${i + 1} of ${ids.length}…`);
          await tick(25);
          const single = maskFromComponents(label, imgW, imgH, comps, [ids[i]]);
          records.push(await buildOne(single, name, null));
        }
      }
      await finishBuild(records);
    } catch (err) {
      if (err && err.name === 'AbortError') {
        setProgress(false); setError('Build cancelled. Nothing was saved.');
      } else {
        setProgress(false); setError(err && err.message ? err.message : String(err));
      }
    } finally {
      busy = false; els.cancel.hidden = true; els.build.disabled = !mask || !maskBounds(mask, imgW, imgH);
    }
  });
  els.cancel.addEventListener('click', () => { if (busy) aborted = true; });

  const resetEditor = () => {
    sourceCanvas = null; imageData = null; mask = null; label = null; comps = []; selected = new Set();
    sideCanvas = null; sideRatio = 1; editingId = null; editingKind = 'photo';
    els.editor.hidden = true; els.sideInfo.hidden = true; els.file.value = ''; els.side.value = '';
    els.persons.innerHTML = ''; els.build.disabled = true; setError(''); setProgress(false);
  };

  const openRecordForEdit = async (id) => {
    setError('');
    try {
      const rec = await getPhotoRecord(id);
      if (!rec) throw new Error('This saved model could not be found.');
      if (rec.kind !== 'photo') { await app.loadLocalModel?.(id, rec.kind || 'glb'); app.closePhotoStudio?.(); return; }
      const img = await decodeDataUrl(rec.image);
      sourceCanvas = toCanvas(img);
      imgW = sourceCanvas.width; imgH = sourceCanvas.height;
      imageData = sourceCanvas.getContext('2d').getImageData(0, 0, imgW, imgH);
      mask = await pngToMask(rec.maskPng, imgW, imgH);
      baseMask = new Uint8Array(mask);
      label = null; comps = []; selected = new Set();
      editingId = rec.id; editingKind = 'photo';
      els.name.value = rec.name || 'Photo creature';
      els.editor.hidden = false;
      els.persons.innerHTML = '<span class="photo-note">Editing a saved mask. Brush edits are kept; “Detect regions” starts a new selection.</span>';
      redraw();
      els.build.disabled = !maskBounds(mask, imgW, imgH);
      els.editor.scrollIntoView?.({ block: 'nearest' });
    } catch (err) { setError(err.message || String(err)); }
  };

  const refreshSaved = async () => {
    try {
      const list = await listPhotoRecords();
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      if (!list.length) {
        els.saved.innerHTML = '<p class="summary">No photo or GLB models saved on this device yet.</p>';
        return;
      }
      els.saved.innerHTML = list.map((r) => {
        const tags = [];
        if (r.kind === 'glb') tags.push('GLB import');
        else { if (r.estimated) tags.push('hidden areas estimated'); if (r.sideUsed) tags.push('side view used'); }
        return `<div class="saved-item photo-saved-item"><span>${esc(r.name || 'Model')} <small>${esc(tags.join(' · '))}</small></span>
          <button class="chip" type="button" data-photo-load="${esc(r.id)}" data-kind="${esc(r.kind || 'photo')}">Open</button>
          ${r.kind === 'photo' ? `<button class="chip" type="button" data-photo-edit="${esc(r.id)}">Edit mask</button>` : ''}
          <button class="chip" type="button" data-photo-delete="${esc(r.id)}">Delete</button></div>`;
      }).join('');
    } catch (err) { els.saved.innerHTML = `<p class="summary">Local library unavailable: ${esc(err.message || String(err))}</p>`; }
  };

  els.saved.addEventListener('click', async (e) => {
    const load = e.target.closest('[data-photo-load]');
    const edit = e.target.closest('[data-photo-edit]');
    const del = e.target.closest('[data-photo-delete]');
    if (load) {
      const id = load.dataset.photoLoad;
      app.closePhotoStudio?.();
      await app.loadLocalModel?.(id, load.dataset.kind || 'photo');
      return;
    }
    if (edit) { await openRecordForEdit(edit.dataset.photoEdit); return; }
    if (del) {
      const id = del.dataset.photoDelete;
      try {
        await deletePhotoRecord(id);
        app.removeLocalModel?.(id);
        if (editingId === id) resetEditor();
        await refreshSaved();
        app.showToast?.('Local model deleted.', 2200);
      } catch (err) { setError(err.message || String(err)); }
    }
  });

  els.glb.addEventListener('change', async () => {
    const file = els.glb.files?.[0];
    if (!file) return;
    setError('');
    try {
      if (file.size > 40 * 1024 * 1024) throw new Error('This GLB is larger than 40 MB.');
      const name = (file.name || 'Imported model').replace(/\.glb$/i, '').slice(0, 40) || 'Imported model';
      setProgress(true, 20, 'Reading GLB file…');
      await tick(30);
      const buffer = await file.arrayBuffer();
      const id = `glb-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
      const record = { id, kind: 'glb', name, createdAt: Date.now(), options: { name, dataUrl: bufferToDataUrl(buffer) } };
      setProgress(true, 70, 'Saving to local library…');
      await tick(20);
      await putPhotoRecord(record);
      app.registerLocalModel?.({ id, name, kind: 'glb' });
      setProgress(true, 100, 'GLB imported.');
      await refreshSaved();
      app.closePhotoStudio?.();
      await app.loadLocalModel?.(id, 'glb');
    } catch (err) { setProgress(false); setError(err.message || String(err)); }
    finally { els.glb.value = ''; }
  });

  refreshSaved();
  return () => {
    disposed = true; aborted = true;
    for (const t of timers) clearTimeout(t);
  };
}
