import { LEVEL_PRESETS } from './level/LevelWorld.js';
import { parsePrompt, HERO_PROMPT, SUGGESTIONS, levelFromPreset } from './creatures/recipe.js';
import { clipLabel, fmt } from './creatures/Adapter.js';
import * as C from './constants.js';
import { QUALITY_LEVELS } from './quality.js';
import { getDailyChallenge, getDailyResult, getBest, formatDailyDate } from './challenge.js';
import { pickPlayAction } from './creatures/moods.js';
import { idleClipId } from './creatures/clips.js';
import { isMuted } from './sound.js';
const { esc, ico, TOOL_DEFS, LEVEL_ROW_DEFS, DEFAULT_LOADING_TEXT } = C;

export class RenderMixin {
  renderAll() {
    this.renderLeft();
    this.renderStageChrome();
    this.applyChecklistState();
    this.applyLevelChecklistState();
  }

  renderHeader() {
    const s = this.state;
    const section = s.tab === 'levels' ? 'Levels' : s.tab === 'play' ? 'Play' : 'Characters';
    let name;
    if (s.tab === 'levels') name = (s.levelRecipe || { name: 'Sunset ruins' }).name;
    else if (s.tab === 'play') name = (s.creatureRecipe || { name: 'Snow leopard' }).name + ' · ' + (s.levelRecipe || { name: 'Sunset ruins' }).name;
    else if (s.empty) name = 'New build';
    else name = s.recipe ? s.recipe.name : (s.building ? (s.buildLabel || 'Forging…') : 'Studio');
    const cs = this.$('#crumb-section'), cn = this.$('#crumb-name');
    if (cs) cs.textContent = section;
    if (cn) cn.textContent = name;
    document.title = `${name} · Duskward Studio`;
  }

  renderTabs() {
    const s = this.state;
    const studio = s.tab === 'model' || s.tab === 'animate' || s.tab === 'effects';
    this.root.querySelectorAll('.tab-btn').forEach((b) => {
      const on = b.dataset.tab === s.tab;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    this.root.querySelectorAll('.rail-btn[data-rail]').forEach((b) => {
      const r = b.dataset.rail;
      const on = (r === 'character' && studio) || (r === 'levels' && s.tab === 'levels') || (r === 'play' && s.tab === 'play');
      b.classList.toggle('active', on);
    });
  }

  renderPromptDock() {
    const s = this.state;
    const dock = this.$('#prompt-dock');
    const studio = s.tab === 'model' || s.tab === 'animate' || s.tab === 'effects';
    if (s.tab === 'play' || (s.empty && studio)) { dock.style.display = 'none'; dock.innerHTML = ''; return; }
    dock.style.display = 'block';
    const isLevel = s.tab === 'levels';
    const pool = SUGGESTIONS.filter((p) => parsePrompt(p).kind === (isLevel ? 'level' : 'creature'));
    const cur = isLevel ? (s.levelRecipe ? s.levelRecipe.prompt : '') : (s.recipe ? s.recipe.prompt : '');
    const chips = [];
    for (let i = 0; i < pool.length && chips.length < 2; i++) {
      if (pool[i] !== cur) chips.push(pool[i]);
    }
    const placeholder = isLevel ? 'Describe a level — e.g. a snowy forest path at dawn…' : 'Describe a creature — e.g. a wolf with a silver coat…';
    dock.innerHTML = `
      <div class="suggest-row">
        ${chips.map((p) => `<button class="suggest-mini" type="button" data-prompt="${esc(p)}" title="${esc(p)}">${esc(p)}</button>`).join('')}
        <button class="suggest-mini suggest-shuffle" type="button" data-action="surprise" title="Surprise me — random idea" aria-label="Surprise me">${ico('spark')}</button>
      </div>
      <form class="prompt-form" data-form="prompt" autocomplete="off">
        <textarea id="prompt-input" data-draft="main" rows="2" placeholder="${esc(placeholder)}" aria-label="Prompt">${esc(s.draft)}</textarea>
        <button class="send-btn" type="submit" aria-label="Forge" title="Forge (Enter)">${ico('arrowUp')}</button>
      </form>
      <div class="prompt-hint"><span><kbd>Enter</kbd> to forge</span><span>${isLevel ? 'Level prompts rebuild the scene' : 'No models · no textures · pure three.js'}</span></div>`;
  }

  renderLeft() {
    const s = this.state;
    this.renderHeader();
    this.renderTabs();
    this.renderPromptDock();
    const ls = this.$('#left-scroll');
    if (!ls) return;
    const keep = ls.dataset.tab === s.tab ? ls.scrollTop : 0;
    if (s.tab === 'levels') ls.innerHTML = this.levelsLeft();
    else if (s.tab === 'play') ls.innerHTML = this.playLeft();
    else if (s.empty) ls.innerHTML = this.emptyLeft();
    else if (!s.adapter || !s.plan || s.building) ls.innerHTML = this.loadingLeft(s.tab);
    else if (s.tab === 'animate') ls.innerHTML = this.animateLeft();
    else if (s.tab === 'effects') ls.innerHTML = this.effectsLeft();
    else ls.innerHTML = this.modelLeft();
    ls.dataset.tab = s.tab;
    ls.scrollTop = keep;
    this.applyChecklistState();
    this.applyLevelChecklistState();
  }

  renderStageChrome() {
    const s = this.state;
    const studio = s.tab === 'model' || s.tab === 'animate' || s.tab === 'effects';
    const empty = studio && s.empty;
    const stage = this.$('#stage');
    stage.classList.toggle('cinema-on', !!(this.world.cinema && studio && !empty));

    this.$('#empty').classList.toggle('show', empty);

    const forgingOn = s.building || s.playLoading;
    const forging = this.$('#forging');
    forging.classList.toggle('show', forgingOn);
    if (forgingOn) {
      this.$('#forge-title').textContent = s.playLoading ? `Preparing play — ${s.buildLabel}…` : `Forging ${s.buildLabel}…`;
      this.$('#forge-sub').textContent = s.forgeSub || DEFAULT_LOADING_TEXT;
      const lsub = this.$('#loading-sub');
      if (lsub) lsub.textContent = s.forgeSub || DEFAULT_LOADING_TEXT;
      this.updateForgeBar();
    }

    const showToolbar = studio && !empty && s.adapter && !s.building;
    const toolbar = this.$('#toolbar');
    toolbar.style.display = showToolbar ? 'flex' : 'none';
    if (showToolbar) this.renderToolbar();

    const showDock = studio && !empty && s.adapter && s.plan && !s.building && !s.replay.active;
    const dock = this.$('#dock');
    dock.classList.toggle('hidden', !showDock);
    if (showDock) this.renderDock(); else dock.innerHTML = '';

    const pills = this.$('#stage-pills');
    pills.classList.toggle('show', !!(s.replay.active && studio && s.plan && !s.building));
    if (s.replay.active && studio && s.plan && !s.building) this.renderStagePills(); else pills.innerHTML = '';

    this.$('#gizmo').style.display = studio && !empty ? 'block' : 'none';

    const showLevels = s.tab === 'levels' || (s.tab === 'play' && s.view !== 'play');
    const lo = this.$('#levels-overlay');
    lo.style.display = showLevels ? 'block' : 'none';
    if (showLevels) this.renderLevelsOverlay();

    const showPlay = s.tab === 'play' && s.view === 'play' && s.playAdapter && !s.playLoading;
    stage.classList.toggle('in-play', !!showPlay);
    const ph = this.$('#play-hud');
    ph.style.display = showPlay ? 'block' : 'none';
    if (showPlay) this.renderPlayHud(); else ph.innerHTML = '';

    this.renderStats();
  }

  updateForgeBar() {
    const s = this.state;
    const pct = Math.round((s.forgeProgress || 0) * 100);
    this.root.querySelectorAll('.forge-progress-bar').forEach((bar) => { bar.style.width = `${pct}%`; });
    this.root.querySelectorAll('.forge-progress').forEach((wrap) => { wrap.setAttribute('aria-valuenow', String(pct)); });
    const cur = s.forgeStep || 0;
    this.root.querySelectorAll('.forge-step-list').forEach((list) => {
      list.querySelectorAll('.forge-step').forEach((el) => {
        const i = Number(el.dataset.step);
        el.classList.toggle('done', i < cur);
        el.classList.toggle('active', i === cur);
      });
    });
  }

  renderStats() {
    const s = this.state;
    const el = this.$('#stats');
    if (!el) return;
    if (s.tab === 'levels' || s.tab === 'play' || !s.adapter || !s.plan || s.empty || s.building) { el.innerHTML = ''; return; }
    const rows = s.replay.active ? s.replay.rows : s.plan.rows.length;
    const showJ = rows >= 3;
    const showT = rows >= 5;
    if (!showJ && !showT) { el.innerHTML = ''; return; }
    el.innerHTML = `<span class="tag">${esc(s.recipe.name)}</span><span class="nums">${showT ? `<b>${fmt(s.adapter.stats.triangles)}</b> tris` : ''}${showT && showJ ? '<i>·</i>' : ''}${showJ ? `<b>${s.adapter.stats.joints}</b> joints` : ''}</span>`;
  }

  renderToolbar() {
    const s = this.state, w = this.world;
    const active = {
      lit: w.litOn, cinema: w.cinema, light: w.lightOn, grid: w.gridOn, follow: w.follow,
      skeleton: s.toolbar.skeleton, weights: s.toolbar.weights, perspective: false,
    };
    const tb = this.$('#toolbar');
    tb.innerHTML = TOOL_DEFS.map((t) => `<button class="tool-btn ${active[t.id] ? 'active' : ''}" type="button" data-tool="${t.id}" aria-pressed="${active[t.id] ? 'true' : 'false'}" title="${t.label}">${ico(t.icon)}<span class="t-label">${t.label}</span></button>`).join('');
  }

  clipIcon(c) {
    if (c.kind === 'idle') return 'wave';
    if (c.kind === 'action') return 'bolt';
    if (c.fly || c.id === 'fly' || c.id === 'glide') return 'wind';
    return 'walk';
  }

  renderDock() {
    const s = this.state, a = s.adapter;
    const dock = this.$('#dock');
    if (!a) { dock.innerHTML = ''; return; }
    dock.innerHTML = `<span class="dock-label">Animation</span>` + a.clips.map((c) => {
      const on = s.activeClip === c.id;
      return `<button class="clip-btn ${on ? 'active' : ''}" type="button" data-clip="${esc(c.id)}" aria-pressed="${on ? 'true' : 'false'}" title="${esc(c.label)}"><span class="c-ico">${ico(this.clipIcon(c))}</span>${esc(c.label)}</button>`;
    }).join('');
    const active = dock.querySelector('.clip-btn.active');
    if (active) requestAnimationFrame(() => active.scrollIntoView({ inline: 'nearest', block: 'nearest' }));
  }

  renderStagePills() {
    const s = this.state;
    const el = this.$('#stage-pills');
    const cur = s.replay.stageIdx;
    el.innerHTML = s.plan.stages.map((st, i) => {
      const cls = i < cur ? 'done' : i === cur ? 'active' : '';
      return `<span class="stage-pill ${cls}"><span class="dot"></span>${esc(st.label)}</span>`;
    }).join('');
  }

  // ------------------------------------------------------------------ rendering: left panels
  promptBubble(prompt, level = false) {
    return `<div class="prompt-bubble ${level ? 'level-prompt' : ''}">${esc(prompt)}</div>`;
  }

  replayRow(active, label, action, disabled = false, extra = '') {
    return `<div class="replay-row">
      <span class="status-chip ${active ? 'replaying' : ''}"><span class="live-dot"></span>${esc(label)}</span>
      <button class="replay-link" type="button" data-action="${action}" ${disabled ? 'disabled' : ''}><span class="dot"></span>Replay${extra}</button>
    </div>`;
  }

  creditLine() {
    return `<div class="credit-line">Built in the browser with <a href="https://threejs.org" target="_blank" rel="noopener">three.js</a>. Library animals come from <a href="https://github.com/majidmanzarpour/threejs-procedural-animals" target="_blank" rel="noopener">three.js Procedural Animals</a> (MIT). No model, texture or animation files are loaded.</div>`;
  }

  exportCard(mode = 'studio') {
    const s = this.state;
    const rec = !!(s.recording && s.recording.active);
    const busy = rec || s.exportingGLB || s.building || s.playLoading || s.replay.active;
    if (mode === 'play') {
      return `
      <div class="section-title"><span>Export</span><small>video</small></div>
      <div class="export-card">
        <button class="export-btn" type="button" data-action="record-play" ${busy ? 'disabled' : ''}>
          <span class="ex-ico">${ico('camera')}</span>
          <span><b>${rec ? 'Recording…' : 'Play clip video'}</b><small>${rec ? 'Finishing the clip' : '7 s of gameplay from this view'}</small></span>
        </button>
      </div>`;
    }
    const clip = s.adapter?.clipMap.get(s.activeClip);
    const clipName = clip ? clip.label : 'Idle';
    return `
      <div class="section-title"><span>Export</span><small>GLB · video</small></div>
      <div class="export-card">
        <button class="export-btn" type="button" data-action="export-glb" ${busy ? 'disabled' : ''}>
          <span class="ex-ico">${ico('cube')}</span>
          <span><b>${s.exportingGLB ? 'Building GLB…' : 'GLB model'}</b><small>Skeleton + baked clips, for Blender or 3D tools</small></span>
        </button>
        <button class="export-btn" type="button" data-action="record-turntable" ${busy ? 'disabled' : ''}>
          <span class="ex-ico">${ico('orbit')}</span>
          <span><b>${rec ? 'Recording…' : 'Turntable video'}</b><small>6 s full orbit of the stage</small></span>
        </button>
        <button class="export-btn" type="button" data-action="record-clip" ${busy ? 'disabled' : ''}>
          <span class="ex-ico">${ico('film')}</span>
          <span><b>${rec ? 'Recording…' : 'Clip video'}</b><small>6 s of “${esc(clipName)}” playing</small></span>
        </button>
      </div>`;
  }

  checkRowHtml(r, i, stateCls, attr, stageIdx) {
    const icon = stateCls === 'done' ? ico('check') : '';
    return `<button class="check-row ${stateCls}" type="button" ${attr}="${i}" ${stageIdx !== undefined ? `data-replay-stage="${stageIdx}"` : ''} title="${esc(r.detail || r.label)}">
      <span class="check-ico">${icon}</span>
      <span class="check-label">${esc(r.label)}</span>
      <span class="check-value">${esc(r.value)}</span>
    </button>`;
  }

  modelLeft() {
    const s = this.state, plan = s.plan, rec = s.recipe;
    const total = plan.rows.length;
    const rows = s.replay.active ? s.replay.rows : total;
    const stageForRow = (i) => {
      let idx = 0;
      for (let k = 0; k < plan.stages.length; k++) if (plan.stages[k].reveal > i) { idx = k; break; }
      return idx;
    };
    const statusLabel = s.replay.active ? 'Replaying build…' : `Built in ${(s.lastBuildMs / 1000).toFixed(1)} s`;
    return `
      <div class="left-head"><span class="overline">Character</span><button class="new-btn" type="button" data-action="new" title="Start a new prompt">${ico('plus')} New</button></div>
      ${this.promptBubble(rec.prompt)}
      ${this.replayRow(s.replay.active, statusLabel, 'replay', s.replay.active || s.building, '')}
      <div class="section-title"><span>Build checklist</span><small>${total} checks</small></div>
      <div class="checklist" id="checklist">${plan.rows.map((r, i) => {
        const cls = s.replay.active ? (i < rows ? 'done' : i === rows ? 'active' : '') : 'done';
        return this.checkRowHtml(r, i, cls, 'data-row', s.replay.active ? stageForRow(i) : undefined);
      }).join('')}</div>
      <p class="summary">${plan.summary}</p>
      <div class="meta-box">
        <div class="meta-title">Provenance</div>
        ${plan.meta.facts.map((f) => `<div class="meta-fact">${esc(f)}</div>`).join('')}
        <div class="meta-fact">${esc(plan.meta.source)}</div>
      </div>
      ${this.exportCard('studio')}
      ${this.creditLine()}`;
  }

  animateLeft() {
    const s = this.state, a = s.adapter, rec = s.recipe;
    const statusLabel = s.replay.active ? 'Replaying build…' : `${a.clips.length} clips ready`;
    const cards = a.clips.map((c) => {
      const kind = c.kind === 'idle' ? 'Idle' : c.kind === 'move' ? 'Locomotion' : 'Action';
      const sub = c.kind === 'move'
        ? `${(c.speed || 1.4).toFixed(1)} m/s · looping gait`
        : c.kind === 'action'
          ? `${(c.duration || 2.4).toFixed(1)} s · one-shot, returns to idle`
          : 'looping · breathing & weight shift';
      const on = s.activeClip === c.id;
      return `<button class="clip-card ${on ? 'active' : ''}" type="button" data-clip="${esc(c.id)}">
        <span class="play-orb">${ico(on ? 'pause' : 'play')}</span>
        <span><b>${esc(c.label)}</b><small>${esc(sub)}</small></span>
        <span class="clip-kind">${kind}</span>
      </button>`;
    }).join('');
    const motionNote = s.replay.active
      ? 'The build is replaying — clip playback unlocks when it finishes.'
      : (a.kind === 'library'
        ? 'Gaits use the library\'s native IK foot-planting, driven by speed. Action clips are one-shot and ease back into Idle.'
        : 'This creature is hand-coded: every clip is a procedural joint rig with pure three.js transforms.');
    return `
      <div class="left-head"><span class="overline">Animate</span><button class="new-btn" type="button" data-action="new">${ico('plus')} New</button></div>
      ${this.promptBubble(rec.prompt)}
      ${this.replayRow(s.replay.active, statusLabel, 'replay', s.replay.active || s.building)}
      <div class="section-title"><span>Clips</span><small>${a.clips.length} available</small></div>
      <div class="clip-list">${cards}</div>
      <div class="info-card"><h4>How motion works</h4><p>${motionNote} Use the dock on the stage for quick playback, or press <b>R</b> to replay the build.</p></div>
      <div class="meta-box">
        <div class="meta-title">Rig</div>
        <div class="meta-fact">${a.stats.joints} joints · ${a.stats.bones || a.stats.joints} articulated bones</div>
        <div class="meta-fact">${(a.kind === 'library' ? 'Three.js Procedural Animals (MIT)' : 'Hand-coded three.js rig')}</div>
      </div>
      ${this.exportCard('studio')}`;
  }

  effectsLeft() {
    const s = this.state, rec = s.recipe, fx = s.fx;
    const statusLabel = s.replay.active ? 'Replaying build…' : 'Effects live';
    const toggle = (key, label, sub) => `<div class="fx-row">
      <div><span class="fx-label">${label}</span><span class="fx-sub">${sub}</span></div>
      <button class="switch ${fx[key] ? 'on' : ''}" type="button" role="switch" aria-checked="${fx[key] ? 'true' : 'false'}" aria-label="${label}" data-fx="${key}"></button>
    </div>`;
    return `
      <div class="left-head"><span class="overline">Effects</span><button class="new-btn" type="button" data-action="new">${ico('plus')} New</button></div>
      ${this.promptBubble(rec.prompt)}
      ${this.replayRow(s.replay.active, statusLabel, 'replay', s.replay.active || s.building)}
      <div class="section-title"><span>Atmosphere</span><small>rendered live around the creature</small></div>
      ${toggle('embers', 'Embers', 'Rising warm sparks around the stage')}
      ${toggle('fireflies', 'Fireflies', 'Drifting green-gold points of light')}
      ${toggle('mist', 'Ground mist', 'Low additive haze along the floor')}
      ${toggle('halo', 'Halo lights', 'Two coloured lights orbiting the subject')}
      <div class="slider-row">
        <div class="slider-head"><span>Bloom</span><span id="fx-out-bloom">${Math.round(fx.bloom * 100)}%</span></div>
        <input type="range" min="0.05" max="1" step="0.01" value="${fx.bloom}" data-fx-range="bloom" aria-label="Bloom strength">
      </div>
      <div class="slider-row">
        <div class="slider-head"><span>Fog density</span><span id="fx-out-fog">${(fx.fog * 1000).toFixed(0)}</span></div>
        <input type="range" min="0.004" max="0.06" step="0.001" value="${fx.fog}" data-fx-range="fog" aria-label="Fog density">
      </div>
      <div class="section-title"><span>Looks</span><small>one-click setups</small></div>
      <div class="chip-row">
        <button class="chip" type="button" data-fx-preset="subtle">Subtle</button>
        <button class="chip" type="button" data-fx-preset="cinematic">Cinematic</button>
        <button class="chip" type="button" data-fx-preset="clear">Clear</button>
      </div>
      <div class="section-title"><span>Performance</span><small id="quality-fps">${Math.round(s.qualityFps || 60)} fps</small></div>
      <div class="chip-row">
        ${[['auto', 'Auto'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']].map(([id, label]) => `<button class="chip ${s.qualityMode === id ? 'active' : ''}" type="button" data-quality="${id}" title="Render quality: ${label}">${label}</button>`).join('')}
      </div>
      <div class="info-card"><h4>Quality — now ${esc((QUALITY_LEVELS[s.qualityTier] || QUALITY_LEVELS.high).label)}</h4><p>${s.qualityMode === 'auto' ? 'Auto watches the frame rate. When a device runs slow it lowers render resolution, shadows, bloom and coat detail. When the frame rate recovers it raises them again.' : 'Manual quality. Pick Auto to let the app adapt to the device.'}</p></div>
      <div class="info-card"><h4>Stage lighting</h4><p>These controls sit on top of the Model toolbar. <b>Lit</b> toggles the studio key light, <b>Light</b> warms the fill and rim, and <b>Cinema</b> adds letterbox bars and vignette.</p></div>`;
  }

  dailyCardHtml() {
    const daily = getDailyChallenge();
    const result = getDailyResult(daily.date);
    return `<div class="daily-card">
      <div class="daily-top"><span class="daily-tag">Daily challenge</span><small>${esc(formatDailyDate(daily.date))}</small></div>
      <h4>${esc(daily.creatureName)} <span>in</span> ${esc(daily.levelName)}</h4>
      <p>${result
        ? `Done today in <b>${result.time.toFixed(1)} s</b> with ${result.total || 8}/${result.total || 8} shards. Share the card or try for a faster run.`
        : 'Hunt all 8 rune shards with today\'s creature and level. Same pairing for everyone today.'}</p>
      <div class="daily-actions">
        <button class="cta-btn ${result ? 'secondary' : ''}" type="button" data-action="daily">${ico('play')} ${result ? 'Play again' : "Play today's challenge"}</button>
        ${result ? `<button class="cta-btn secondary" type="button" data-action="share-daily">${ico('camera')} Share result card</button>` : ''}
      </div>
    </div>`;
  }

  levelsLeft() {
    const s = this.state;
    const lvl = s.levelRecipe || levelFromPreset(s.levelPreset);
    const st = this.levelWorld.stats;
    const presetName = (LEVEL_PRESETS[s.levelPreset] || LEVEL_PRESETS.sunset).name;
    const rows = [
      { label: 'Terrain', value: 'Heightfield' },
      { label: 'Stone path', value: `${st.stones} flagstones` },
      { label: 'Ruined arches', value: `${st.arches} arches · ${st.blocks} blocks` },
      { label: 'Forest', value: `${st.trees} conifers` },
      { label: 'Atmosphere', value: 'Pond · light · particles' },
    ];
    const reveal = s.levelReveal;
    const statusLabel = s.levelRevealing ? `Assembling scene… ${Math.min(rows.length, reveal)}/${rows.length}` : 'Scene assembled';
    const chips = Object.entries(LEVEL_PRESETS).map(([id, p]) => `<button class="chip ${id === s.levelPreset ? 'active' : ''}" type="button" data-preset="${id}">${esc(p.name.replace(' ruins', ''))}</button>`).join('');
    const rowHtml = rows.map((r, i) => {
      const cls = s.levelRevealing ? (i < reveal ? 'done' : i === reveal ? 'active' : '') : 'done';
      return `<button class="check-row ${cls}" type="button" data-level-row="${i}" title="${esc(r.label)}">
        <span class="check-ico">${cls === 'done' ? ico('check') : ''}</span>
        <span class="check-label">${esc(r.label)}</span>
        <span class="check-value">${esc(r.value)}</span>
      </button>`;
    }).join('');
    return `
      <div class="left-head"><span class="overline">Level</span><button class="new-btn" type="button" data-action="new">${ico('plus')} New</button></div>
      ${this.promptBubble(lvl.prompt, true)}
      ${this.replayRow(s.levelRevealing, statusLabel, 'replay-level', s.levelRevealing)}
      <div class="section-title"><span>Scene checklist</span><small>procedural</small></div>
      <div class="checklist" id="level-checklist">${rowHtml}</div>
      <p class="summary">Four stone arches raised across a winding forest path. <b>${st.stones} flagstones</b>, <b>${st.arches} arches</b> from ${st.blocks} blocks, <b>${st.trees} conifers</b>, a reflecting pond and ${esc((LEVEL_PRESETS[s.levelPreset] || {}).label || 'golden')} light — all generated in code and ready to walk.</p>
      <div class="level-stats-row">
        <div class="stat-tile"><b>${st.arches}</b><span>Arches</span></div>
        <div class="stat-tile"><b>${st.stones}</b><span>Stones</span></div>
        <div class="stat-tile"><b>${st.trees}</b><span>Trees</span></div>
      </div>
      <div class="section-title"><span>Preset</span><small>${esc(presetName)}</small></div>
      <div class="chip-row">${chips}</div>
      <div style="margin-top:16px">
        <button class="cta-btn" type="button" data-action="enter-play">${ico('play')} Enter play — ${esc((s.creatureRecipe || { name: 'Snow leopard' }).name)}</button>
      </div>
      ${this.dailyCardHtml()}
      <div class="info-card"><h4>Then take control</h4><p>In Play, drive your current creature down this trail — camera chase, IK gaits, sprint and a one-shot action. Press <b>Esc</b> to return to the studio.</p></div>`;
  }

  playLeft() {
    const s = this.state, a = s.playAdapter;
    const lvl = s.levelRecipe || levelFromPreset(s.levelPreset);
    if (!a) {
      return `
        <div class="left-head"><span class="overline">Play</span></div>
        ${this.promptBubble(s.building || s.playLoading ? (s.recipe ? s.recipe.prompt : HERO_PROMPT) : HERO_PROMPT)}
        <div class="section-title"><span>Preparing</span><small>play mode</small></div>
        <div class="info-card"><h4>Getting the rig ready…</h4><p>The playable version is being bound to the level. This takes a moment for library animals.</p></div>`;
    }
    const rec = s.creatureRecipe || { name: a.recipe.name, prompt: a.recipe.prompt };
    const swimmer = !!a.info.swimmer;
    const best = getBest(rec, s.levelPreset);
    const actionInfo = this.playActionInfo(a);
    return `
      <div class="left-head"><span class="overline">Play</span><button class="new-btn" type="button" data-action="new">${ico('plus')} New</button></div>
      ${this.promptBubble(rec.prompt)}
      <div class="section-title"><span>Take control</span><small>${swimmer ? 'swim' : 'walk'} · chase camera</small></div>
      <div class="info-card">
        <h4>${esc(rec.name)} in ${esc(lvl.name)}</h4>
        <p>${esc(lvl.blurb || '')}</p>
        <p class="best-line">${best ? `Personal best: <b>${best.time.toFixed(1)} s</b>` : 'No best time yet — collect all shards to set one.'}</p>
      </div>
      ${this.dailyCardHtml()}
      ${this.exportCard('play')}
      <div class="info-card">
        <h4>Controls</h4>
        <div class="kbd-row"><span class="kbd">W</span><span class="kbd">↑</span> ${swimmer ? 'Swim forward' : 'Walk forward (hold to build speed)'}</div>
        <div class="kbd-row"><span class="kbd">S</span><span class="kbd">↓</span> Slow down / back up</div>
        <div class="kbd-row"><span class="kbd">A</span><span class="kbd">D</span> Turn left / right</div>
        <div class="kbd-row"><span class="kbd">Shift</span> Sprint — unlocks faster gaits</div>
        <div class="kbd-row"><span class="kbd">Space</span> ${esc(actionInfo.label)}</div>
        <div class="kbd-row"><span class="kbd">R</span> Restart at the trailhead</div>
        <div class="kbd-row"><span class="kbd">Esc</span> Exit back to the studio</div>
        <div class="kbd-row"><span class="kbd">Pad</span> Left stick moves · A action · RB sprint · Start restart</div>
      </div>
      <div class="info-card">
        <h4>Rune shard hunt</h4>
        <p>${(this.levelWorld.shardTotal || 8)} glowing rune shards wait along the trail${swimmer ? ' — your swimmer finds them around the pond' : ''}. Touch each one to collect it. The timer runs from the trailhead; <b>R</b> restarts the run.</p>
        <p>Watch for red spikes, dark pits and hostile creatures. Each hazard costs health. Your attack clip strikes enemies in reach, with damage set by the attack stat. If health reaches zero, the run ends — press <b>R</b> or use the panel to restart.</p>
      </div>
      <div class="meta-box">
        <div class="meta-title">Playable rig</div>
        <div class="meta-fact">${a.stats.joints} joints · ${a.kind === 'library' ? 'IK gaits driven by follow()' : 'procedural joint rig'}</div>
        <div class="meta-fact">${a.kind === 'library' ? 'Three.js Procedural Animals (MIT)' : 'Hand-coded three.js creature'}</div>
      </div>
      <div style="margin-top:14px; display:flex; flex-direction:column; gap:8px">
        <button class="cta-btn secondary" type="button" data-tab="model">${ico('close')} Exit play</button>
        <button class="cta-btn secondary" type="button" data-tab="levels">${ico('arch')} Back to levels</button>
      </div>
      ${this.creditLine()}`;
  }

  emptyLeft() {
    const recent = this.getRecent ? this.getRecent() : [];
    const recentHtml = recent.length
      ? `<div class="recent-list">${recent.map((p) => `<button class="recent-item" type="button" data-prompt="${esc(p)}" title="${esc(p)}"><span class="r-ico">${ico('repeat')}</span><span class="r-text">${esc(p)}</span></button>`).join('')}</div>`
      : `<p class="summary">Builds you forge show up here, so you can reopen them with one click.</p>`;
    return `
      <div class="left-head"><span class="overline">New build</span></div>
      <div class="section-title"><span>How it works</span></div>
      <div class="info-card"><h4>1 · Describe</h4><p>Type a creature with colours, coat, age or mood — or describe a level at sunset, dawn, night, autumn or in snow.</p></div>
      <div class="info-card"><h4>2 · Watch it form</h4><p>Skeleton, volume, weights, wireframe, skin and coat appear stage by stage while the checklist ticks off.</p></div>
      <div class="info-card"><h4>3 · Animate, light, play</h4><p>Play gait and action clips, switch inspection views, tune atmosphere, then take your creature through a ruined forest trail.</p></div>
      ${this.dailyCardHtml()}
      <div class="section-title"><span>Recent builds</span><small>${recent.length ? 'tap to reopen' : 'none yet'}</small></div>
      ${recentHtml}
      <div class="meta-box">
        <div class="meta-title">Bestiary</div>
        <div class="meta-fact">Real animals: snow leopard, lion, tiger, cheetah, cat, fox, wolf, dog, mouse, rat, rabbit, squirrel, deer, horse, cow, sheep, goat, fish, shark, dolphin, eagle, owl, crow, parrot, duck, frog, snake, lizard, spider and more</div>
        <div class="meta-fact">Bespoke builds: dragon, robot dog, praying mantis, butterfly, dinosaur, phoenix</div>
        <div class="meta-fact">Traits: colours, sizes from tiny to giant, and moods like playful, fierce or sleepy</div>
        <div class="meta-fact">Levels: sunset · moonlit · dawn · snow · autumn ruins</div>
      </div>
      ${this.creditLine()}`;
  }

  loadingLeft(tab) {
    const label = tab === 'animate' ? 'Animate' : tab === 'effects' ? 'Effects' : 'Character';
    return `
      <div class="left-head"><span class="overline">${label}</span></div>
      <div class="info-card"><h4>Forging in progress…</h4><p id="loading-sub">${esc(this.state.forgeSub || DEFAULT_LOADING_TEXT)}</p>
        <div class="forge-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" style="margin-top:8px"><div class="forge-progress-bar"></div></div>
        <div class="forge-step-list" style="margin-top:8px">
          <span class="forge-step" data-step="0">Sculpt</span>
          <span class="forge-step" data-step="1">Bind</span>
          <span class="forge-step" data-step="2">Weave</span>
          <span class="forge-step" data-step="3">Finish</span>
        </div></div>
      <div class="checklist" style="margin-top:14px">
        ${[64, 82, 55, 74, 48, 70].map((w) => `<div class="check-row"><span class="check-ico"></span><span class="check-label" style="width:${w}%; height:9px; border-radius:5px; background:#1c202a;"></span><span class="check-value">····</span></div>`).join('')}
      </div>`;
  }

  // ------------------------------------------------------------------ rendering: overlays
  renderLevelsOverlay() {
    const s = this.state;
    const lvl = s.levelRecipe || levelFromPreset(s.levelPreset);
    const st = this.levelWorld.stats;
    const presetName = (LEVEL_PRESETS[s.levelPreset] || LEVEL_PRESETS.sunset).name;
    const chips = Object.entries(LEVEL_PRESETS).map(([id, p]) => `<button class="chip ${id === s.levelPreset ? 'active' : ''}" type="button" data-preset="${id}" title="${esc(p.summary || p.name)}">${esc(p.name.replace(' ruins', ''))}</button>`).join('');
    const creature = (s.creatureRecipe || { name: 'Snow leopard' }).name;
    this.$('#levels-overlay').innerHTML = `
      <div class="level-title">
        <div class="overline">Level preview · ${esc(presetName)}</div>
        <h2>${esc(lvl.name)}</h2>
        <p>${esc(lvl.blurb || '')}</p>
      </div>
      <div class="level-badge"><b>${st.arches} arches</b><i>·</i> ${fmt(st.stones)} stones <i>·</i> ${st.trees} trees</div>
      <div class="levels-bottom">
        <div class="level-chipbar">${chips}</div>
        <button class="enter-play daily" type="button" data-action="daily" title="Daily challenge">${ico('spark')} Daily</button>
        ${s.playLoading ? '' : `<button class="enter-play" type="button" data-action="enter-play">${ico('play')} Enter play</button>`}
      </div>`;
  }

  playActionInfo(a) {
    const rec = this.state.creatureRecipe || a.recipe;
    const act = pickPlayAction(a, rec);
    if (act) return { id: act.id, label: act.label || clipLabel(act.id) };
    return { id: idleClipId(a.clips), label: 'Action' };
  }

  renderPlayHud() {
    const s = this.state, a = s.playAdapter;
    if (!a) return;
    const rec = s.creatureRecipe || { name: a.recipe.name };
    const lvl = s.levelRecipe || levelFromPreset(s.levelPreset);
    const info = this.playActionInfo(a);
    this.playActionLabel = info.label;
    const totalClips = a.kind === 'library' ? (a.totalClips || a.clips.length) : a.clips.length;
    const swimmer = !!a.info.swimmer;
    const recActive = !!(s.recording && s.recording.active && s.recording.kind === 'play');
    const best = getBest(rec, s.levelPreset);
    this.$('#play-hud').innerHTML = `
      <div class="play-top">
        <div class="play-card">
          <div class="overline"><span class="live-dot"></span> Now exploring</div>
          <h2>${esc(rec.name)}</h2>
          <p>${esc(lvl.name)} — ${esc(lvl.blurb || 'a ruined forest trail')}</p>
          <div class="play-meta">
            <span><b>${a.stats.joints}</b> joints</span>
            <span><b>${totalClips}</b> clips</span>
            <span><b>${a.kind === 'library' ? 'IK gait' : 'Procedural rig'}</b></span>
          </div>
          <div class="play-meta shards">
            <span>Shards <b id="play-shards">0/${this.levelWorld.shardTotal || 0}</b></span>
            <span>Time <b id="play-timer">0.0 s</b></span>
            <span>Best <b id="play-best">${best ? `${best.time.toFixed(1)} s` : '—'}</b></span>
            <span id="play-health-wrap">HP <b id="play-health">${Math.max(0, Math.round(this.levelWorld.health))}/${Math.round(this.levelWorld.maxHealth)}</b></span>
            <span>Foes <b id="play-foes">${this.levelWorld.enemies.filter((e) => !e.dead).length}</b></span>
          </div>
        </div>
        <button class="play-exit" type="button" data-action="exit-play">${ico('close')} Exit play <span class="key" style="height:18px;min-width:20px;font-size:9px">Esc</span></button>
      </div>
      <div class="play-badge"><span class="live-dot"></span> Live <i>·</i> <b>${a.stats.joints} joints</b> <i>/</i> <b>${totalClips} clips</b></div>
      <div class="play-controls">
        <span class="ctrl-hint"><span class="key">W</span><span class="key">A</span><span class="key">S</span><span class="key">D</span> ${swimmer ? 'Swim' : 'Move'}</span>
        <span class="ctrl-hint"><span class="key">Shift</span> Sprint</span>
        <button class="play-action-btn rec-btn ${recActive ? 'recording' : ''}" type="button" data-action="record-play" ${recActive ? 'disabled' : ''} title="Record a short play clip">${ico('camera')} ${recActive ? 'Recording…' : 'Record'}</button>
        <button class="play-action-btn" type="button" data-action="play-action" title="Space">${ico('bolt')} ${esc(info.label)}</button>
        <button class="play-action-btn" type="button" data-action="toggle-mute" title="Mute creature sounds">${ico('volume')} ${isMuted() ? 'Muted' : 'Sound'}</button>
        <span class="play-now">Now <b id="play-now-clip">Idle</b></span>
      </div>
      <div class="touch-pad" aria-label="Touch controls">
        <div class="touch-dpad">
          <button class="touch-btn touch-up" type="button" data-touch-key="forward" aria-label="Forward">▲</button>
          <div class="touch-mid-row">
            <button class="touch-btn touch-left" type="button" data-touch-key="left" aria-label="Left">◀</button>
            <button class="touch-btn touch-right" type="button" data-touch-key="right" aria-label="Right">▶</button>
          </div>
          <button class="touch-btn touch-down" type="button" data-touch-key="back" aria-label="Back">▼</button>
        </div>
        <div class="touch-side">
          <button class="touch-btn touch-sprint" type="button" data-touch-sprint aria-label="Sprint">Sprint</button>
          <button class="touch-btn touch-action" type="button" data-touch-action aria-label="Action">${ico('bolt')}</button>
          <button class="touch-btn touch-restart" type="button" data-touch-restart aria-label="Restart">↻</button>
        </div>
      </div>
      <div class="play-death" id="play-death" style="display:none">
        <div class="play-death-card">
          <span class="overline">Run over</span>
          <h3>You fell on the trail</h3>
          <p id="play-death-sum">The run ended. Restart at the trailhead.</p>
          <button class="play-action-btn" type="button" data-action="restart-play">Restart run</button>
        </div>
      </div>`;
  }

  updatePlayHudLive() {
    const s = this.state, a = s.playAdapter, lw = this.levelWorld;
    if (!a) return;
    let label = 'Idle';
    if (lw.actionTimer > 0 && s.playActionName) {
      label = a.clipMap?.get(s.playActionName)?.label || this.playActionLabel || clipLabel(s.playActionName);
    } else {
      const c = a.clipMap.get(lw.currentMoveClip);
      if (c) label = c.label;
      else if (lw.currentMoveClip && lw.currentMoveClip !== '__reset__') label = clipLabel(lw.currentMoveClip);
    }
    const el = this.$('#play-now-clip');
    if (el && el.textContent !== label) el.textContent = label;
    const shEl = this.$('#play-shards');
    if (shEl) {
      const mark = lw.runFailed ? ' ✗' : lw.runDone ? ' ✓' : '';
      const txt = `${lw.shardsCollected}/${lw.shardTotal}` + mark;
      if (shEl.textContent !== txt) shEl.textContent = txt;
    }
    const tmEl = this.$('#play-timer');
    if (tmEl) {
      const txt = `${lw.runElapsed().toFixed(1)} s`;
      if (tmEl.textContent !== txt) tmEl.textContent = txt;
    }
    const hpWrap = this.$('#play-health-wrap');
    const hpEl = this.$('#play-health');
    if (hpWrap) hpWrap.style.display = '';
    if (hpEl) {
      const txt = `${Math.max(0, Math.round(lw.health))}/${Math.round(lw.maxHealth)}`;
      if (hpEl.textContent !== txt) hpEl.textContent = txt;
    }
    const foesEl = this.$('#play-foes');
    if (foesEl) {
      const txt = String(lw.enemies.filter((e) => !e.dead).length);
      if (foesEl.textContent !== txt) foesEl.textContent = txt;
    }
    const death = this.$('#play-death');
    if (death) {
      const show = !!lw.dead;
      death.style.display = show ? 'flex' : 'none';
      if (show) {
        const sum = this.$('#play-death-sum');
        if (sum) {
          const txt = `Run ended at ${lw.runTime.toFixed(1)} s with ${lw.shardsCollected}/${lw.shardTotal} shards.`;
          if (sum.textContent !== txt) sum.textContent = txt;
        }
      }
    }
  }

  // ------------------------------------------------------------------ checklist state
  applyChecklistState() {
    const s = this.state;
    const rows = this.root.querySelectorAll('#checklist .check-row');
    if (!rows.length || !s.plan) return;
    const total = s.plan.rows.length;
    const cur = s.replay.active ? s.replay.rows : total;
    rows.forEach((el, i) => {
      const done = s.replay.active ? i < cur : true;
      const active = s.replay.active && i === cur && cur < total;
      el.classList.toggle('done', done);
      el.classList.toggle('active', active);
      const ic = el.querySelector('.check-ico');
      if (ic) ic.innerHTML = done ? ico('check') : '';
    });
  }

  applyLevelChecklistState() {
    const s = this.state;
    const rows = this.root.querySelectorAll('#level-checklist .check-row');
    if (!rows.length) return;
    const total = LEVEL_ROW_DEFS.length;
    const reveal = s.levelReveal;
    const revealing = s.levelRevealing;
    rows.forEach((el, i) => {
      const done = revealing ? i < reveal : true;
      const active = revealing && i === reveal && reveal < total;
      el.classList.toggle('done', done);
      el.classList.toggle('active', active);
      const ic = el.querySelector('.check-ico');
      if (ic) ic.innerHTML = done ? ico('check') : '';
    });
  }

  // ------------------------------------------------------------------ toast
  showToast(html, ms = 3600) {
    const el = this.$('#toast');
    if (!el) return;
    el.innerHTML = html;
    el.classList.add('show');
    this.state.toastTimer = ms / 1000;
  }
}
