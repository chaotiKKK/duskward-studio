import { traits, dimensions, PART_SLOTS, partItemLabel, normalizeAssembly, resolveHornColor, resolveEyeColor } from './creatures/parts.js';

const BLUEPRINT_SLOTS = ['body', 'head', 'eyes', 'ears', 'horns', 'legsType', 'legs', 'armsType', 'arms', 'wings', 'tail', 'back', 'extras', 'surface', 'pattern'];

export function partsStudioHTML({ cfg: rawCfg, saved = [], esc = (s) => String(s) }) {
  const cfg = normalizeAssembly(rawCfg);
  const options = (values, selected) => values.map(v => '<option value="' + v + '"' +
    (v === selected ? ' selected' : '') + '>' + (v ? v[0].toUpperCase()+v.slice(1) : 'Use main style') + '</option>').join('');
  const traitsHTML = Object.entries(traits).map(([k,values]) =>
    '<label>' + ({element:'Element', substance:'Body material', metabolism:'Metabolism'})[k] +
    '<select data-trait="' + k + '">' + options(values,cfg[k]) + '</select></label>').join('');
  const sliders = Object.entries(dimensions).map(([k,[label,min,max]]) =>
    '<label>' + label + ' <output>' + cfg[k].toFixed(2) + '×</output><input type="range" min="' + min +
    '" max="' + max + '" step=".05" data-scale="' + k + '" value="' + cfg[k] + '"></label>').join('');
  const pairs = ['leg','arm'].map(k => cfg[k+'Pairs'].map((value,i) =>
    '<label data-pair-row="' + k + '" data-index="' + i + '">' + (k === 'leg' ? 'Legs ' : 'Arms ') +
    (i+1) + '<select data-pair="' + k + 'Pairs">' + options(['',...PART_SLOTS.find(s => s.id === k+'sType').items.map(it=>it.value)], value) + '</select></label>').join('')).join('');
  const library = PART_SLOTS.map((slot) => {
    const tiles = slot.items.map((it) => {
      const value = String(it.value);
      const active = String(cfg[slot.id]) === value;
      const thumb = ['head','body'].includes(slot.id) ? '<canvas data-thumb width="120" height="86" aria-hidden="true"></canvas>' : '';
      return `<button type="button" class="part-tile${active ? ' active' : ''}" data-part-slot="${esc(slot.id)}" data-part-value="${esc(value)}" title="${esc(slot.label)}: ${esc(it.label)}">${thumb}${esc(it.label)}</button>`;
    }).join('');
    return `<div class="parts-cat" data-category="${slot.id}"><div class="parts-cat-title">${esc(slot.label)}</div><div class="parts-tiles">${tiles}</div></div>`;
  }).join('');

  const drops = BLUEPRINT_SLOTS.map((id) => {
    const slot = PART_SLOTS.find((s) => s.id === id);
    const label = id === 'legsType' ? 'Legs' : id === 'armsType' ? 'Arms' : id === 'legs' ? 'Leg count' : id === 'arms' ? 'Arm count' : slot.label;
    const val = (id === 'legs' || id === 'arms') ? String(cfg[id]) : partItemLabel(id, cfg[id]);
    return `<div class="part-drop" data-drop-slot="${esc(id)}"><span>${esc(label)}</span><b>${esc(val)}</b></div>`;
  }).join('');

  const hornShown = resolveHornColor(cfg);
  const eyeShown = resolveEyeColor(cfg);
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
      <label class="parts-colors">Coat <input id="cr-color" type="color" value="${esc(cfg.color || '#8a6a4a')}"> Accent <input id="cr-accent" type="color" value="${esc(cfg.accent || '#efe0bd')}"> Horns &amp; claws <input id="cr-horn-color" type="color" value="${esc(hornShown)}"> Eyes <input id="cr-eye-color" type="color" value="${esc(eyeShown)}"></label>
    </div>
    <div class="creator-grid parts-top">
      <label style="flex-direction:row;align-items:center"><input type="checkbox" role="switch" id="cr-elemental" ${cfg.elemental ? 'checked' : ''}> Elemental being</label>
      ${traitsHTML}
    </div>
    <details class="parts-top" style="display:block">
      <summary style="cursor:pointer">Proportions &amp; individual pairs</summary>
      <div class="creator-grid">${sliders}${pairs}</div>
    </details>
    <style>
      .parts-colors{flex-wrap:wrap;gap:8px 12px}
      .parts-colors input[type=color]{width:34px;height:30px;padding:0;border-radius:6px;border:1px solid #444853;background:#151823}
      .studio-picker{display:flex;align-items:center;gap:8px;margin:12px 0;color:#d9dce6;font-size:12px}
      .studio-picker select{background:#151823;border:1px solid #444853;border-radius:8px;color:white;padding:8px;min-width:0}
      .studio-picker span{margin-left:auto;color:#ffbe8e}
      .parts-cat[hidden]{display:none}
      .parts-library .part-tile{min-height:44px;touch-action:none;border-radius:10px}
      .part-tile canvas{display:block;width:60px;height:43px;pointer-events:none}
      #parts-library{min-width:0;max-height:42vh;padding-right:15px;overscroll-behavior:contain}
      #parts-blueprint{min-width:0;padding:8px}
      #parts-blueprint.drop-hot{border-color:#ff984d;background:#291c16}
      .assembly-view{border-radius:10px;background:radial-gradient(ellipse at 50% 45%,#353b4b,#13151e 78%);overflow:hidden}
      .assembly-view canvas{width:100%;display:block;touch-action:none;cursor:ew-resize}
      .assembly-controls{display:flex;align-items:center;justify-content:space-between;font-size:11px;color:#cad2df}
      .assembly-controls button{width:44px;height:44px;color:#ffc496;background:transparent;border:none;font-size:21px}
      #parts-blueprint .parts-own{max-height:16vh;overflow:auto;margin-top:6px;grid-template-columns:repeat(2,minmax(0,1fr))}
      #parts-blueprint .part-drop{overflow-wrap:anywhere}
      #creator-body .parts-studio{grid-template-columns:minmax(0,1fr) minmax(0,1.12fr);gap:8px}
      @media(max-width:640px){#parts-library .part-tile{width:100%} .part-tile canvas{margin:auto} .studio-picker span{display:none} #parts-blueprint .parts-own{grid-template-columns:1fr}}
    </style>
    <label class="studio-picker">Parts
      <select id="part-filter">${PART_SLOTS.map(slot=>'<option value="'+slot.id+'">'+slot.label+'</option>').join('')}<option value="all">All parts</option></select>
      <span>Drag onto the model or tap a part</span>
    </label>
    <div class="parts-studio">
      <div class="parts-library" id="parts-library" aria-label="Part library">${library}</div>
      <div class="parts-blueprint" id="parts-blueprint" data-drop-zone="1">
        <div class="parts-blueprint-title">Your creature</div>
        <div class="assembly-view">
          <canvas data-assembly width="480" height="400" aria-label="3D creature preview"></canvas>
          <div class="assembly-controls"><button type="button" data-turn="-.6" aria-label="Rotate left">↶</button><span>Drop here</span><button type="button" data-turn=".6" aria-label="Rotate right">↷</button></div>
        </div>
        <div class="parts-own" aria-live="polite">${drops}</div>
        <p class="summary">Tap or drag parts onto the model. Drag the model to rotate.</p>
      </div>
    </div>
    <div class="creator-actions">
      <button class="cta-btn" type="button" data-action="creator-forge">Assemble creature</button>
      <button class="cta-btn secondary" type="button" data-action="creator-surprise">Surprise me</button>
      <button class="cta-btn secondary" type="button" data-action="creator-save">Save recipe</button>
      <button class="cta-btn secondary" type="button" id="parts-undo" title="Undo the last part change">Undo</button>
      <button class="cta-btn secondary" type="button" data-action="photo">Photo import</button>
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
  body.querySelectorAll('[data-pair-row]').forEach(row => {
    row.style.display = Number(row.dataset.index)*2 < cfg[row.dataset.pairRow+'s'] ? '' : 'none';
  });
  for (const el of body.querySelectorAll('[data-trait="element"],[data-scale="intensity"]')) el.disabled = !cfg.elemental;
  const target=body.querySelector('[data-assembly]');
  if (target) import('./assemblyPreview.js').then(({renderAssembly})=>{
    if(target.isConnected) renderAssembly(body,cfg);
  });
  for (const [id, key] of [['cr-color', 'color'], ['cr-accent', 'accent'], ['cr-horn-color', 'hornColor'], ['cr-eye-color', 'eyeColor']]) {
    const el = app.$('#' + id);
    if (!el) continue;
    el.value = key === 'hornColor' ? resolveHornColor(cfg) : key === 'eyeColor' ? resolveEyeColor(cfg) : (cfg[key] || el.value);
  }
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

  const history = app._partsUndo || (app._partsUndo = []);
  const update = patch => {
    const prev = normalizeAssembly(app.state.partsCfg || {});
    const next = normalizeAssembly({...prev, ...patch});
    if (JSON.stringify(prev) !== JSON.stringify(next)) {
      history.push(prev);
      if (history.length > 40) history.shift();
    }
    app.state.partsCfg = next;
    refreshPartsStudio(app);
    const undoBtn = body.querySelector('#parts-undo');
    if (undoBtn) undoBtn.disabled = history.length === 0;
  };
  const undoBtn = body.querySelector('#parts-undo');
  if (undoBtn) {
    undoBtn.disabled = history.length === 0;
    undoBtn.addEventListener('click', () => {
      const prev = history.pop();
      if (!prev) return;
      app.state.partsCfg = normalizeAssembly(prev);
      app.renderCreator();
    });
  }
  body.querySelector('#cr-elemental').addEventListener('change', e => update({elemental:e.target.checked}));
  body.querySelectorAll('[data-trait]').forEach(el => el.onchange = () => update({[el.dataset.trait]:el.value}));
  body.querySelectorAll('[data-scale]').forEach(el => el.oninput = () => {
    el.previousElementSibling.textContent = Number(el.value).toFixed(2)+'×';
    update({[el.dataset.scale]:Number(el.value)});
  });
  body.querySelectorAll('[data-pair]').forEach(el => el.onchange = () => {
    const key = el.dataset.pair, values = [...app.state.partsCfg[key]];
    values[Number(el.parentElement.dataset.index)] = el.value;
    update({[key]:values});
  });
  refreshPartsStudio(app);
  const nameEl = app.$('#cr-name');
  if (nameEl) nameEl.addEventListener('input', () => { update({name:nameEl.value}); });

  const sizeEl = app.$('#cr-size');
  if (sizeEl) {
    sizeEl.addEventListener('input', () => {
      update({bodySize:Number(sizeEl.value)});
    });
  }
  for (const [id, key] of [['cr-color', 'color'], ['cr-accent', 'accent'], ['cr-horn-color', 'hornColor'], ['cr-eye-color', 'eyeColor']]) {
    const el = app.$('#' + id);
    if (el) el.addEventListener('change', () => { update({[key]:el.value}); });
  }

  const filter=body.querySelector('#part-filter');
  filter.onchange=()=>{
    body.querySelectorAll('[data-category]').forEach(el=>el.hidden=filter.value!=='all' && el.dataset.category!==filter.value);
    body.querySelector('#parts-library').scrollTop=0;
  };
  filter.onchange();
  // One delegated handler per dialog. Reopening must not duplicate drops.
  body._stopParts?.();
  const controller = new AbortController();
  const {signal}=controller;
  let drag = null;
  const clearDrag = () => {
    if (!drag) return;
    body.classList.remove('part-dragging');
    if (drag.ghost) drag.ghost.remove();
    body.querySelectorAll('.drop-hot').forEach((z) => z.classList.remove('drop-hot'));
    window.removeEventListener('pointermove', drag.onMove);
    window.removeEventListener('pointerup', drag.onUp);
    window.removeEventListener('pointercancel', drag.onUp);
    drag = null;
  };
  body._stopParts=()=>{clearDrag();controller.abort();body._disposePreview?.()};
  let suppressClick=false;
  window.addEventListener('blur',clearDrag,{signal});
  window.addEventListener('keydown',e=>{if(e.key==='Escape') clearDrag()},{signal});
  body.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || (e.button !== undefined && e.button !== 0)) return;
    const tile = e.target.closest('[data-part-slot]');
    if (!tile) return;
    clearDrag();
    suppressClick=false;
    const scroll=body.querySelector('#parts-library');
    const startScroll=scroll.scrollTop;
    const state = {
      slot: tile.dataset.partSlot, value: tile.dataset.partValue, label: tile.textContent,
      x: e.clientX, y: e.clientY, active: false, ghost: null,
    };
    state.onMove = (ev) => {
      if (ev.pointerId!==e.pointerId) return;
      const dx = ev.clientX - state.x, dy = ev.clientY - state.y;
      if (!state.active && Math.hypot(dx, dy) < 6) return;
      if (e.pointerType==='touch' && !state.active && (state.scrolling || Math.abs(dy)>Math.abs(dx)*1.3)) {
        state.scrolling=true;
        scroll.scrollTop=startScroll-dy;
        return;
      }
      if (!state.active) {
        state.active = true;
        state.ghost = document.createElement('div');
        state.ghost.className = 'part-drag-ghost';
        state.ghost.style.zIndex='2147483647';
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
      if(ev.pointerId!==e.pointerId) return;
      if(ev.type==='pointercancel'){clearDrag();return}
      const wasActive = state.active;
      const el = document.elementFromPoint(ev.clientX, ev.clientY);
      const zone = el && el.closest ? el.closest('[data-drop-zone],[data-drop-slot]') : null;
      const slot = state.slot, value = state.value;
      clearDrag();
      body.classList.remove('part-dragging');
      suppressClick=!!state.scrolling;
      if (!wasActive && !state.scrolling && e.pointerType==='touch' && el?.closest('[data-part-slot]')===tile) {
        suppressClick=true;
        app.applyPartChoice(slot,value);
      }
      if (wasActive) {
        suppressClick=true;
        if (zone) app.applyPartChoice(slot, value);
      }
    };
    drag = state;
    window.addEventListener('pointermove', state.onMove);
    window.addEventListener('pointerup', state.onUp);
    window.addEventListener('pointercancel', state.onUp);
  },{signal});

  body.addEventListener('click', (e) => {
    const tile = e.target.closest('[data-part-slot]');
    if (!tile) return;
    if (suppressClick && e.detail) {suppressClick=false;return;}
    e.preventDefault();
    app.applyPartChoice(tile.dataset.partSlot, tile.dataset.partValue);
  },{signal});
}
