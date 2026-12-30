import { PART_SLOTS, partItemLabel, normalizeAssembly } from './creatures/parts.js';

const BLUEPRINT_SLOTS = ['body', 'head', 'eyes', 'ears', 'horns', 'legsType', 'legs', 'armsType', 'arms', 'wings', 'tail', 'back', 'surface', 'pattern'];

export function partsStudioHTML({ cfg: rawCfg, saved = [], esc = (s) => String(s) }) {
  const cfg = normalizeAssembly(rawCfg);
  const library = PART_SLOTS.map((slot) => {
    const tiles = slot.items.map((it) => {
      const value = String(it.value);
      const active = String(cfg[slot.id]) === value;
      return `<button type="button" class="part-tile${active ? ' active' : ''}" data-part-slot="${esc(slot.id)}" data-part-value="${esc(value)}" title="${esc(slot.label)}: ${esc(it.label)}">${esc(it.label)}</button>`;
    }).join('');
    return `<div class="parts-cat"><div class="parts-cat-title">${esc(slot.label)}</div><div class="parts-tiles">${tiles}</div></div>`;
  }).join('');

  const drops = BLUEPRINT_SLOTS.map((id) => {
    const slot = PART_SLOTS.find((s) => s.id === id);
    const label = id === 'legsType' ? 'Legs' : id === 'armsType' ? 'Arms' : id === 'legs' ? 'Leg count' : id === 'arms' ? 'Arm count' : slot.label;
    const val = (id === 'legs' || id === 'arms') ? String(cfg[id]) : partItemLabel(id, cfg[id]);
    return `<div class="part-drop" data-drop-slot="${esc(id)}"><span>${esc(label)}</span><b>${esc(val)}</b></div>`;
  }).join('');

  const savedHtml = saved.length
    ? saved.map((c, i) => `<div class="saved-item"><span>${esc(c.name || 'Creature')}</span><button class="chip" type="button" data-action="creator-load" data-idx="${i}">Load</button><button class="chip" type="button" data-action="creator-delete" data-idx="${i}">Delete</button></div>`).join('')
    : '<p class="summary">No saved creatures yet.</p>';

  return `
    <div class="creator-grid parts-top">
      <label>Mode
        <select id="cr-mode">
          <option value="prompt">Prompt (species)</option>
          <option value="parts" selected>Parts — assemble (drag &amp; drop)</option>
        </select>
      </label>
      <label>Name <input id="cr-name" type="text" value="${esc(cfg.name || 'My creature')}" maxlength="40"></label>
      <label>Size <span id="cr-size-val">${cfg.bodySize.toFixed(2)}</span>
        <input id="cr-size" type="range" min="0.4" max="2.2" step="0.05" value="${cfg.bodySize}">
      </label>
      <label class="parts-colors">Color <input id="cr-color" type="color" value="${esc(cfg.color || '#8a6a4a')}"> Accent <input id="cr-accent" type="color" value="${esc(cfg.accent || '#efe0bd')}"></label>
    </div>
    <div class="parts-studio">
      <div class="parts-library" id="parts-library" aria-label="Part library">${library}</div>
      <div class="parts-blueprint" id="parts-blueprint" data-drop-zone="1">
        <div class="parts-blueprint-title">Your creature</div>
        <div class="parts-own">${drops}</div>
        <p class="summary">Click a part to add it, or drag a part here. The active part is highlighted. Press Assemble creature to forge it in the 3D stage.</p>
      </div>
    </div>
    <div class="creator-actions">
      <button class="cta-btn" type="button" data-action="creator-forge">Assemble creature</button>
      <button class="cta-btn secondary" type="button" data-action="creator-surprise">Surprise me</button>
      <button class="cta-btn secondary" type="button" data-action="creator-save">Save recipe</button>
    </div>
    <div class="section-title"><span>Saved creatures</span><small>${saved.length}</small></div>
    <div class="saved-list">${savedHtml}</div>`;
}

export function refreshPartsStudio(app) {
  const cfg = normalizeAssembly(app.state.partsCfg || {});
  const body = app.$('#creator-body');
  if (!body) return;
  body.querySelectorAll('[data-part-slot]').forEach((tile) => {
    const id = tile.dataset.partSlot;
    const active = String(cfg[id]) === String(tile.dataset.partValue);
    tile.classList.toggle('active', active);
    tile.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  body.querySelectorAll('[data-drop-slot]').forEach((zone) => {
    const id = zone.dataset.dropSlot;
    const b = zone.querySelector('b');
    if (b) b.textContent = (id === 'legs' || id === 'arms') ? String(cfg[id]) : partItemLabel(id, cfg[id]);
  });
  const sizeOut = app.$('#cr-size-val');
  if (sizeOut) sizeOut.textContent = cfg.bodySize.toFixed(2);
}

export function wirePartsStudio(app) {
  const body = app.$('#creator-body');
  if (!body) return;
  const cfg = normalizeAssembly(app.state.partsCfg || {});
  app.state.partsCfg = cfg;

  const modeSel = app.$('#cr-mode');
  if (modeSel) modeSel.addEventListener('change', () => app.setCreatorMode(modeSel.value));

  const nameEl = app.$('#cr-name');
  if (nameEl) nameEl.addEventListener('input', () => { cfg.name = nameEl.value; app.state.partsCfg = cfg; });

  const sizeEl = app.$('#cr-size');
  if (sizeEl) {
    sizeEl.addEventListener('input', () => {
      cfg.bodySize = Number(sizeEl.value) || 1;
      app.state.partsCfg = cfg;
      const out = app.$('#cr-size-val');
      if (out) out.textContent = cfg.bodySize.toFixed(2);
    });
  }
  for (const [id, key] of [['cr-color', 'color'], ['cr-accent', 'accent']]) {
    const el = app.$('#' + id);
    if (el) el.addEventListener('change', () => { cfg[key] = el.value; app.state.partsCfg = cfg; });
  }

  // Pointer drag: works with a real mouse and pen in every browser. Touch uses tap.
  let drag = null;
  const clearDrag = () => {
    if (!drag) return;
    if (drag.ghost) drag.ghost.remove();
    body.querySelectorAll('.drop-hot').forEach((z) => z.classList.remove('drop-hot'));
    window.removeEventListener('pointermove', drag.onMove);
    window.removeEventListener('pointerup', drag.onUp);
    window.removeEventListener('pointercancel', drag.onUp);
    drag = null;
  };
  body.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || (e.button !== undefined && e.button !== 0)) return;
    const tile = e.target.closest('[data-part-slot]');
    if (!tile) return;
    clearDrag();
    const state = {
      slot: tile.dataset.partSlot, value: tile.dataset.partValue, label: tile.textContent,
      x: e.clientX, y: e.clientY, active: false, ghost: null,
    };
    state.onMove = (ev) => {
      const dx = ev.clientX - state.x, dy = ev.clientY - state.y;
      if (!state.active && Math.hypot(dx, dy) < 6) return;
      if (!state.active) {
        state.active = true;
        state.ghost = document.createElement('div');
        state.ghost.className = 'part-drag-ghost';
        state.ghost.textContent = state.label;
        document.body.appendChild(state.ghost);
        body.classList.add('part-dragging');
      }
      ev.preventDefault();
      state.ghost.style.left = ev.clientX + 'px';
      state.ghost.style.top = ev.clientY + 'px';
      body.querySelectorAll('.drop-hot').forEach((z) => z.classList.remove('drop-hot'));
      const el = document.elementFromPoint(ev.clientX, ev.clientY);
      const zone = el && el.closest ? el.closest('[data-drop-zone],[data-drop-slot]') : null;
      if (zone) {
        const blueprint = body.querySelector('#parts-blueprint');
        if (blueprint) blueprint.classList.add('drop-hot');
        const own = body.querySelector(`[data-drop-slot="${state.slot}"]`);
        if (own) own.classList.add('drop-hot');
      }
    };
    state.onUp = (ev) => {
      const wasActive = state.active;
      const el = wasActive ? document.elementFromPoint(ev.clientX, ev.clientY) : null;
      const zone = el && el.closest ? el.closest('[data-drop-zone],[data-drop-slot]') : null;
      const slot = state.slot, value = state.value;
      clearDrag();
      body.classList.remove('part-dragging');
      if (wasActive) {
        app._partDragDone = true;
        if (zone) app.applyPartChoice(slot, value);
      }
    };
    drag = state;
    window.addEventListener('pointermove', state.onMove);
    window.addEventListener('pointerup', state.onUp);
    window.addEventListener('pointercancel', state.onUp);
  });

  body.addEventListener('click', (e) => {
    const tile = e.target.closest('[data-part-slot]');
    if (!tile) return;
    if (app._partDragDone) { app._partDragDone = false; return; }
    e.preventDefault();
    app.applyPartChoice(tile.dataset.partSlot, tile.dataset.partValue);
  });
}
