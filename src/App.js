import { StudioWorld } from './studio/StudioWorld.js';
import { LevelWorld, LEVEL_PRESETS, POND } from './level/LevelWorld.js';
import { parsePrompt, HERO_PROMPT, SUGGESTIONS, levelFromPreset } from './creatures/recipe.js';
import { createAdapter, clipLabel, fmt } from './creatures/Adapter.js';
import { buildPlan } from './creatures/plan.js';
import { RenderMixin } from './render.js';
import * as C from './constants.js';
const { esc, sleep, LOGO, ICONS, ico, TOOL_DEFS, HERO_CARDS, LEVEL_ROW_DEFS, FX_PRESETS, GIZMO, DEFAULT_LOADING_TEXT } = C;

export class App extends RenderMixin {
  constructor(root) {
    super();
    this.root = root;
    this.state = {
      tab: 'model', view: 'studio', empty: false,
      recipe: null, creatureRecipe: null, levelRecipe: null, levelPreset: 'sunset',
      adapter: null, plan: null,
      building: false, buildLabel: '', playLoading: false, lastBuildMs: 0,
      replay: { active: false, t: 0, stageIdx: -1, rows: 0, total: 0 },
      activeClip: 'idle', clipReturn: 0,
      toolbar: { skeleton: false, weights: false },
      fx: { embers: true, fireflies: true, mist: true, halo: true, bloom: 0.42, fog: 0.03 },
      levelReveal: 0, levelRevealing: false, levelRevealT: 0,
      playAdapter: null, playActionName: '',
      draft: '', heroDraft: '', toastTimer: 0, forgeSub: DEFAULT_LOADING_TEXT,
    };
    this.studioAdapter = null;
    this.playActionLabel = 'Action';
    this.$ = (sel) => this.root.querySelector(sel);
    this.frame = this.frame.bind(this);
    this.onResize = this.onResize.bind(this);
    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);

    this.buildDom();
    this.world = new StudioWorld(this.$('#gl'), this.$('#stage'));
    this.levelWorld = new LevelWorld(this.world.renderer);
    this.world.setFxConfig(this.state.fx);
    this.bindEvents();
    this.onResize();
    if (window.ResizeObserver) {
      this.ro = new ResizeObserver(() => this.onResize());
      this.ro.observe(this.$('#stage'));
    }

    // boot: forge the hero creature
    this.$('#empty').classList.remove('show');
    this.renderAll();
    this.last = performance.now();
    requestAnimationFrame(this.frame);
    this.submitPrompt(HERO_PROMPT);
  }

  // ------------------------------------------------------------------ static DOM
  buildDom() {
    const emptyCards = HERO_CARDS.map((c) => `
      <button class="suggestion" type="button" data-prompt="${esc(c.prompt)}">
        <span class="s-ico">${ico(c.icon)}</span>
        <span><b>${esc(c.title)}</b><small>${esc(c.sub)}</small></span>
      </button>`).join('');

    this.root.innerHTML = `
      <header class="topbar">
        <div class="brand-zone">
          <div class="logo-box">${LOGO}</div>
          <div class="brand">Duskward<span>Studio</span></div>
          <nav class="breadcrumb" aria-label="Breadcrumb">
            <span>Studio</span><i>/</i><span id="crumb-section">Characters</span><i>/</i><b id="crumb-name">Snow leopard</b>
          </nav>
        </div>
        <div class="top-actions">
          <div class="tabs" role="tablist" aria-label="Workspace">
            <button class="tab-btn" role="tab" data-tab="model">Model</button>
            <button class="tab-btn" role="tab" data-tab="animate">Animate</button>
            <button class="tab-btn" role="tab" data-tab="effects">Effects</button>
            <button class="tab-btn" role="tab" data-tab="levels">Levels</button>
            <button class="tab-btn" role="tab" data-tab="play">Play</button>
          </div>
          <button class="icon-btn" type="button" data-action="fullscreen" title="Toggle fullscreen" aria-label="Toggle fullscreen">${ico('expand')}</button>
        </div>
      </header>
      <nav class="rail" aria-label="Shortcuts">
        <button class="rail-btn" type="button" data-rail="character" title="Characters" aria-label="Characters">${ico('paw')}</button>
        <button class="rail-btn" type="button" data-rail="levels" title="Levels" aria-label="Levels">${ico('arch')}</button>
        <button class="rail-btn" type="button" data-rail="play" title="Play" aria-label="Play">${ico('play')}</button>
        <div class="rail-sep"></div>
        <button class="rail-btn" type="button" data-action="replay" title="Replay build (R)" aria-label="Replay build">${ico('repeat')}</button>
        <div class="rail-spacer"></div>
        <span class="rail-tip">PROCEDURAL · THREE.JS</span>
        <button class="rail-btn" type="button" data-action="about" title="About Duskward Studio" aria-label="About">${ico('info')}</button>
      </nav>
      <div class="workspace">
        <aside class="leftpanel" id="leftpanel" aria-label="Inspector">
          <div class="left-scroll" id="left-scroll"></div>
          <div class="prompt-dock" id="prompt-dock"></div>
        </aside>
        <section class="stage" id="stage">
          <canvas id="gl" tabindex="0" aria-label="3D stage — drag to orbit, scroll to zoom"></canvas>
          <div class="stage-vignette"></div>
          <div class="cinema-bar top"></div>
          <div class="cinema-bar bottom"></div>
          <div class="stats" id="stats"></div>
          <div class="toolbar" id="toolbar" style="display:none"></div>
          <div class="stage-pills" id="stage-pills"></div>
          <div class="overlay-layer" id="levels-overlay"></div>
          <div class="overlay-layer" id="play-hud"></div>
          <div class="dock hidden" id="dock"></div>
          <div class="gizmo" id="gizmo">${GIZMO}</div>
          <div class="toast" id="toast" role="status" aria-live="polite"></div>
          <div class="forging" id="forging" role="status" aria-live="polite">
            <div class="forge-card">
              <div class="spinner"></div>
              <div class="forge-text">
                <b id="forge-title">Forging…</b>
                <span id="forge-sub">${DEFAULT_LOADING_TEXT}</span>
                <div class="forge-steps"><i></i></div>
              </div>
            </div>
          </div>
          <div class="empty" id="empty">
            <div class="hero-mark">${LOGO}</div>
            <h1>Describe it. Watch it <em>take shape.</em></h1>
            <p class="lede">Type any creature or scene and Duskward forges it live in your browser — sculpted, rigged, coated and animated with pure three.js. No model files, no textures, no downloads.</p>
            <form class="hero-composer" data-form="hero" autocomplete="off">
              <input id="hero-input" data-draft="hero" type="text" placeholder="Describe a creature or a level…" aria-label="Describe a creature or level">
              <button class="hero-send" type="submit">${ico('spark')} Forge</button>
            </form>
            <div class="hero-try">Try one of these</div>
            <div class="suggestion-grid">${emptyCards}</div>
            <div class="empty-foot"><span>Procedural meshes</span><i></i><span>Live rigs &amp; IK</span><i></i><span>Fur, feathers &amp; scales in code</span><i></i><span>Playable levels</span></div>
          </div>
        </section>
      </div>`;
  }

  // ------------------------------------------------------------------ events
  bindEvents() {
    this.root.addEventListener('click', (e) => {
      const t = e.target.closest('[data-tab],[data-rail],[data-action],[data-prompt],[data-clip],[data-tool],[data-fx],[data-fx-preset],[data-preset],[data-replay-stage]');
      if (!t) return;
      const d = t.dataset;
      if (d.tab) { this.setTab(d.tab); return; }
      if (d.rail) { this.setTab(d.rail === 'character' ? 'model' : d.rail); return; }
      if (d.prompt) { this.submitPrompt(d.prompt); return; }
      if (d.clip) { this.selectClip(d.clip); return; }
      if (d.tool) { this.onTool(d.tool); return; }
      if (d.fx) { this.onFxToggle(d.fx); return; }
      if (d.fxPreset) { this.applyFxPreset(d.fxPreset); return; }
      if (d.preset) { this.setLevelPreset(d.preset); return; }
      if (d.replayStage !== undefined) { this.startReplay(parseInt(d.replayStage, 10) || 0); return; }
      if (!d.action) return;
      switch (d.action) {
        case 'new': this.goEmpty(); break;
        case 'replay': this.replayFromCurrent(); break;
        case 'replay-level': this.startLevelReveal(); this.renderLeft(); this.renderStageChrome(); break;
        case 'enter-play': this.enterPlay(); break;
        case 'play-action': this.doPlayAction(); break;
        case 'exit-play': this.setTab('model'); break;
        case 'fullscreen': this.toggleFullscreen(); break;
        case 'about': this.showToast('Duskward Studio — a procedural creature forge in pure three.js. No model, texture or animation files are loaded.', 4600); break;
        default: break;
      }
    });

    this.root.addEventListener('submit', (e) => {
      const f = e.target.closest('form[data-form]');
      if (!f) return;
      e.preventDefault();
      const input = f.querySelector('[data-draft]');
      const val = input ? input.value : '';
      if (f.dataset.form === 'hero') this.state.heroDraft = val; else this.state.draft = val;
      this.submitPrompt(val);
    });

    this.root.addEventListener('input', (e) => {
      const t = e.target;
      if (t.dataset.draft === 'main') { this.state.draft = t.value; return; }
      if (t.dataset.draft === 'hero') { this.state.heroDraft = t.value; return; }
      if (t.dataset.fxRange) {
        const key = t.dataset.fxRange;
        const val = Number(t.value);
        this.state.fx[key] = val;
        this.world.setFxConfig(this.state.fx);
        const out = this.$('#fx-out-' + key);
        if (out) out.textContent = key === 'bloom' ? `${Math.round(val * 100)}%` : `${(val * 1000).toFixed(0)}`;
      }
    });

    this.root.addEventListener('keydown', (e) => {
      if (e.target && e.target.matches && e.target.matches('textarea[data-draft]') && e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        e.target.form?.requestSubmit();
      }
    });

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
  }

  onResize() {
    const stage = this.$('#stage');
    if (!stage) return;
    this.world.resize();
    this.levelWorld.resize(stage.clientWidth || window.innerWidth || 1440, stage.clientHeight || window.innerHeight || 900);
  }

  toggleFullscreen() {
    try {
      if (document.fullscreenElement) document.exitFullscreen?.();
      else this.root.requestFullscreen?.().catch(() => {});
    } catch (_) { /* ignore */ }
  }

  releaseKeys() {
    for (const k of ['forward', 'back', 'left', 'right', 'sprint']) this.levelWorld.setKey(k, false);
  }

  onKeyDown(e) {
    const s = this.state;
    const tag = (e.target && e.target.tagName ? e.target.tagName : '').toLowerCase();
    const typing = tag === 'textarea' || tag === 'input';
    if (s.tab === 'play' && s.view === 'play' && s.playAdapter) {
      const map = {
        KeyW: 'forward', ArrowUp: 'forward', KeyS: 'back', ArrowDown: 'back',
        KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
        ShiftLeft: 'sprint', ShiftRight: 'sprint',
      };
      if (map[e.code]) { this.levelWorld.setKey(map[e.code], true); e.preventDefault(); return; }
      if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) this.doPlayAction(); return; }
      if (e.code === 'Escape') { e.preventDefault(); this.setTab('model'); return; }
      if (e.code === 'KeyR') { e.preventDefault(); if (!e.repeat) this.restartPlay(); return; }
    }
    if (typing) return;
    if (e.code === 'KeyR' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const studio = s.tab === 'model' || s.tab === 'animate' || s.tab === 'effects';
      if (studio && !s.empty) { e.preventDefault(); this.replayFromCurrent(); }
    }
  }

  onKeyUp(e) {
    const map = {
      KeyW: 'forward', ArrowUp: 'forward', KeyS: 'back', ArrowDown: 'back',
      KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
      ShiftLeft: 'sprint', ShiftRight: 'sprint',
    };
    if (map[e.code]) this.levelWorld.setKey(map[e.code], false);
  }

  // ------------------------------------------------------------------ flow: prompts / builds
  async submitPrompt(text) {
    const s = this.state;
    const prompt = String(text || '').trim();
    if (!prompt) return;
    if (s.building) { this.showToast('Still forging the last one — one moment.'); return; }
    if (s.playLoading) return;
    if (s.tab === 'play') await this.exitPlay();
    const rec = parsePrompt(prompt);
    if (rec.kind === 'level') {
      s.draft = ''; s.heroDraft = '';
      await this.buildLevelFromPrompt(rec);
      return;
    }
    s.heroDraft = '';
    await this.buildCreature(rec);
  }

  onBuildProgress(m) {
    const key = typeof m === 'string' ? m : (m && (m.stage || m.phase || m.label || m.message)) || '';
    const k = String(key).toLowerCase();
    let text = null;
    if (/mesh|sdf|volume|sculpt/.test(k)) text = 'Sculpting the signed-distance volume…';
    else if (/weight|skin|bind/.test(k)) text = 'Binding dual-quaternion skin weights…';
    else if (/coat|fur|feather|scale|cover|shell/.test(k)) text = 'Weaving the procedural coat, shell by shell…';
    else if (/rig|bone|skelet/.test(k)) text = 'Assembling the articulated skeleton…';
    else if (/finish|ready|done|complete/.test(k)) text = 'Finishing the coat and checking the rig…';
    if (!text) return;
    this.state.forgeSub = text;
    for (const id of ['forge-sub', 'loading-sub']) {
      const el = this.root.querySelector('#' + id);
      if (el) el.textContent = text;
    }
  }

  async buildCreature(rec) {
    const s = this.state;
    s.empty = false; s.draft = ''; s.tab = 'model'; s.view = 'studio';
    s.recipe = rec; s.creatureRecipe = rec;
    s.building = true; s.buildLabel = rec.name; s.forgeSub = DEFAULT_LOADING_TEXT;
    s.adapter = null; s.plan = null; s.activeClip = 'idle'; s.clipReturn = 0;
    s.replay = { active: false, t: 0, stageIdx: -1, rows: 0, total: 0 };
    s.toolbar = { skeleton: false, weights: false };
    if (this.studioAdapter) {
      this.world.detachAdapter(this.studioAdapter);
      this.studioAdapter.dispose();
      this.studioAdapter = null;
    }
    this.world.setAdapter(null);
    this.world.setFxTab(false);
    this.renderAll();

    const t0 = performance.now();
    let adapter;
    try {
      adapter = await createAdapter(rec, { worker: true, onProgress: (m) => this.onBuildProgress(m) });
    } catch (err) {
      console.error('[build] failed', err);
      if (s.recipe === rec) {
        s.building = false;
        this.renderAll();
        this.showToast('Build failed: ' + esc(err.message || String(err)));
      }
      return;
    }
    const elapsed = performance.now() - t0;
    if (elapsed < 320) await sleep(320 - elapsed);
    if (s.recipe !== rec) { adapter.dispose(); return; }

    this.studioAdapter = adapter;
    s.adapter = adapter; s.plan = buildPlan(adapter);
    s.building = false; s.lastBuildMs = elapsed; s.forgeSub = DEFAULT_LOADING_TEXT;
    s.toolbar = { skeleton: false, weights: false };
    this.world.setAdapter(adapter);
    this.world.setFxTab(s.tab === 'effects');
    this.renderAll();
    this.startReplay(0);
    if (rec.fallback) {
      this.showToast(`No exact match in the bestiary — forged the closest relative: <b>${esc(rec.name)}</b>`);
    }
  }

  async buildLevelFromPrompt(rec) {
    const s = this.state;
    s.empty = false; s.draft = ''; s.heroDraft = '';
    s.tab = 'levels'; s.view = 'levels';
    s.levelPreset = rec.preset; s.levelRecipe = rec;
    this.world.setFxTab(false);
    this.levelWorld.build(rec.preset);
    this.startLevelReveal();
    this.renderAll();
    this.showToast(`Level forged — <b>${esc(rec.name)}</b>. Enter play to walk the path.`);
  }

  // ------------------------------------------------------------------ flow: tabs / modes
  async setTab(tab) {
    const s = this.state;
    if (s.building && (tab === 'play' || tab === 'levels')) { this.showToast('Still forging — one moment.'); return; }
    if (s.tab === tab) {
      if (tab === 'play' && s.view !== 'play' && !s.playAdapter && !s.playLoading) await this.enterPlay();
      return;
    }
    if (s.playLoading && tab !== 'play') return;
    const wasPlay = s.tab === 'play';
    if (wasPlay && tab !== 'play') await this.exitPlay();
    if (tab === 'levels' || tab === 'play') this.settleStudio();
    s.tab = tab;
    if (tab === 'levels') {
      this.world.setFxTab(false);
      this.ensureLevel();
      this.startLevelReveal();
      this.renderAll();
    } else if (tab === 'play') {
      this.world.setFxTab(false);
      this.ensureLevel();
      s.view = 'levels';
      this.renderAll();
      await this.enterPlay();
    } else {
      s.view = 'studio';
      this.world.setFxTab(tab === 'effects');
      if (tab === 'effects') this.world.setFxConfig(s.fx);
      this.renderAll();
    }
  }

  settleStudio() {
    const s = this.state;
    if (s.replay.active && s.adapter) {
      s.replay.active = false;
      s.toolbar = { skeleton: false, weights: false };
      this.applyFinalView();
      s.activeClip = 'idle'; s.clipReturn = 0;
      s.adapter.setClip('idle', { heading: 0 });
    }
    s.clipReturn = 0;
  }

  ensureLevel() {
    const s = this.state;
    if (!s.levelRecipe) s.levelRecipe = levelFromPreset(s.levelPreset);
    if (this.levelWorld.presetId !== s.levelPreset) this.levelWorld.build(s.levelPreset);
  }

  startLevelReveal() {
    const s = this.state;
    s.levelReveal = 0; s.levelRevealing = true; s.levelRevealT = 0;
  }

  async setLevelPreset(preset) {
    const s = this.state;
    if (s.playLoading) return;
    if (s.tab === 'play') await this.exitPlay();
    s.empty = false; s.tab = 'levels'; s.view = 'levels';
    s.levelPreset = preset; s.levelRecipe = levelFromPreset(preset);
    this.world.setFxTab(false);
    this.levelWorld.build(preset);
    this.startLevelReveal();
    this.renderAll();
  }

  async enterPlay() {
    const s = this.state;
    if (s.playLoading) return;
    if (s.playAdapter) { s.view = 'play'; this.renderAll(); return; }
    const rec = s.creatureRecipe || parsePrompt(HERO_PROMPT);
    s.creatureRecipe = rec;
    this.ensureLevel();
    s.playLoading = true; s.buildLabel = rec.name; s.forgeSub = 'Binding the playable rig to the level…';
    s.view = 'levels';
    this.renderAll();
    const swimmer = rec.source === 'library' && (rec.species === 'fish' || rec.species === 'shark');
    const water = swimmer ? (x, z) => (Math.hypot(x - POND.x, z - POND.z) < POND.r ? POND.waterY : null) : null;
    let adapter;
    try {
      adapter = await createAdapter(rec, { worker: true, water, onProgress: (m) => this.onBuildProgress(m) });
    } catch (err) {
      console.error('[play] failed', err);
      s.playLoading = false;
      s.view = 'levels';
      this.renderAll();
      this.showToast('Could not prepare play mode: ' + esc(err.message || String(err)));
      return;
    }
    if (s.tab !== 'play') { adapter.dispose(); s.playLoading = false; return; }
    s.playAdapter = adapter; s.playLoading = false; s.view = 'play';
    s.playActionName = '';
    this.levelWorld.setPlayCreature(adapter);
    this.renderAll();
    this.showToast(`Use <b>W A S D</b> to move, <b>Shift</b> to sprint, <b>Space</b> for an action — <b>Esc</b> to exit.`, 4600);
  }

  async exitPlay() {
    const s = this.state;
    this.releaseKeys();
    if (s.playAdapter) {
      this.levelWorld.clearPlayCreature();
      s.playAdapter.dispose();
      s.playAdapter = null;
    }
    s.playLoading = false; s.playActionName = '';
    s.view = 'studio';
  }

  restartPlay() {
    const s = this.state;
    if (!s.playAdapter) return;
    s.playActionName = '';
    this.levelWorld.setPlayCreature(s.playAdapter);
    this.showToast('Back to the trailhead.');
  }

  doPlayAction() {
    const s = this.state;
    if (!s.playAdapter) return;
    if (this.levelWorld.actionTimer > 0) return;
    const name = this.levelWorld.triggerAction();
    if (name) s.playActionName = name;
  }

  goEmpty() {
    const s = this.state;
    if (s.building || s.playLoading) return;
    this.releaseKeys();
    if (s.tab === 'play') { this.exitPlay(); }
    s.empty = true; s.draft = ''; s.heroDraft = '';
    s.tab = 'model'; s.view = 'studio'; s.levelRevealing = false;
    s.replay = { active: false, t: 0, stageIdx: -1, rows: 0, total: 0 };
    s.clipReturn = 0; s.activeClip = 'idle';
    if (this.studioAdapter) {
      this.world.detachAdapter(this.studioAdapter);
      this.studioAdapter.dispose();
      this.studioAdapter = null;
    }
    s.adapter = null; s.plan = null; s.recipe = null; s.levelRecipe = null;
    s.toolbar = { skeleton: false, weights: false };
    this.world.setAdapter(null);
    this.world.setFxTab(false);
    this.world.setLit(true); this.world.setLight(true);
    this.world.setCinemaCss(false);
    this.renderAll();
    const hi = this.$('#hero-input');
    if (hi) { hi.value = ''; setTimeout(() => hi.focus(), 60); }
  }

  // ------------------------------------------------------------------ replay
  replayFromCurrent() {
    const s = this.state;
    if (s.empty) { this.showToast('Type a prompt first — or pick one of the ideas.'); return; }
    if (s.building) return;
    if (s.tab === 'levels' || s.tab === 'play') {
      if (s.playLoading) return;
      if (s.tab === 'play') return;
      this.startLevelReveal(); this.renderLeft(); this.renderStageChrome();
      return;
    }
    this.startReplay(0);
  }

  startReplay(fromStage = 0) {
    const s = this.state;
    if (!s.adapter || !s.plan || s.building) return;
    if (!(s.tab === 'model' || s.tab === 'animate' || s.tab === 'effects')) return;
    const stages = s.plan.stages;
    const idx = Math.max(0, Math.min(stages.length - 1, fromStage));
    let before = 0;
    for (let i = 0; i < idx; i++) before += stages[i].dur;
    const total = stages.reduce((a, x) => a + x.dur, 0);
    s.replay = { active: true, t: before, stageIdx: -1, rows: idx > 0 ? stages[idx - 1].reveal : 0, total };
    s.activeClip = 'idle'; s.clipReturn = 0;
    this.world.setAdapter(s.adapter);
    this.world.setFxConfig(s.fx);
    s.adapter.idleForStudio();
    this.applyReplayStage(idx);
    this.renderLeft();
    this.renderStageChrome();
    this.applyChecklistState();
  }

  applyReplayStage(idx) {
    const s = this.state;
    const st = s.plan.stages[idx];
    if (!st) return;
    s.adapter.applyStage(st.rep, { skeleton: false, weights: false, wire: false });
    s.replay.stageIdx = idx;
    s.replay.rows = st.reveal;
    this.renderStagePills();
    this.applyChecklistState();
    this.renderStats();
  }

  finishReplay() {
    const s = this.state;
    s.replay.active = false;
    s.replay.rows = s.plan.rows.length;
    s.replay.stageIdx = s.plan.stages.length - 1;
    s.activeClip = 'idle'; s.clipReturn = 0;
    s.toolbar = { skeleton: false, weights: false };
    this.applyFinalView();
    s.adapter.setClip('idle', { heading: 0 });
    this.renderLeft();
    this.renderStageChrome();
    this.applyChecklistState();
    this.showToast(`<b>${esc(s.recipe.name)}</b> is ready — ${esc(s.plan.exportLabel)}. Drag to orbit, pick a clip below.`);
  }

  updateReplay(dt) {
    const s = this.state;
    if (!s.replay.active || !s.plan) return;
    s.replay.t += dt;
    if (s.replay.t >= s.replay.total) { this.finishReplay(); return; }
    let acc = 0, idx = 0;
    const stages = s.plan.stages;
    for (let i = 0; i < stages.length; i++) {
      acc += stages[i].dur;
      idx = i;
      if (s.replay.t < acc) break;
    }
    if (idx !== s.replay.stageIdx) this.applyReplayStage(idx);
  }

  // ------------------------------------------------------------------ clips / toolbar
  selectClip(id) {
    const s = this.state;
    if (!s.adapter || s.replay.active) return;
    const clip = s.adapter.clipMap.get(id);
    if (!clip) return;
    s.activeClip = id;
    s.clipReturn = clip.kind === 'action' ? (clip.duration || 2.4) : 0;
    s.adapter.setClip(id, { heading: 0 });
    if (clip.kind === 'action' && s.adapter.lastActionPromise) {
      const p = s.adapter.lastActionPromise;
      if (p && p.then) {
        p.then((res) => {
          if (res === 'done' && this.state.activeClip === id && !this.state.replay.active && this.state.adapter === s.adapter) {
            this.selectClip('idle');
          }
        }).catch(() => {});
      }
    }
    this.renderDock();
    if (s.tab === 'animate') this.renderLeft();
  }

  applyFinalView() {
    const s = this.state;
    if (!s.adapter || s.replay.active) return;
    s.adapter.applyStage('final', { skeleton: s.toolbar.skeleton, weights: s.toolbar.weights });
  }

  onTool(id) {
    const s = this.state;
    const w = this.world;
    if (id === 'perspective') {
      w.resetCamera();
      const btn = this.root.querySelector(`[data-tool="perspective"]`);
      if (btn) { btn.classList.add('flash'); setTimeout(() => btn.classList.remove('flash'), 180); }
      return;
    }
    if (id === 'lit') w.setLit(!w.litOn);
    else if (id === 'cinema') w.setCinemaCss(!w.cinema);
    else if (id === 'light') w.setLight(!w.lightOn);
    else if (id === 'grid') w.setGrid(!w.gridOn);
    else if (id === 'follow') w.setFollow(!w.follow);
    else if (id === 'skeleton') {
      s.toolbar.skeleton = !s.toolbar.skeleton;
      if (s.toolbar.skeleton) s.toolbar.weights = false;
      if (s.adapter && !s.replay.active && !s.empty) this.applyFinalView();
    } else if (id === 'weights') {
      s.toolbar.weights = !s.toolbar.weights;
      if (s.toolbar.weights) s.toolbar.skeleton = false;
      if (s.adapter && !s.replay.active && !s.empty) this.applyFinalView();
    }
    this.renderStageChrome();
  }

  onFxToggle(key) {
    const s = this.state;
    s.fx[key] = !s.fx[key];
    this.world.setFxConfig(s.fx);
    this.renderLeft();
  }

  applyFxPreset(name) {
    const p = FX_PRESETS[name];
    if (!p) return;
    this.state.fx = { ...this.state.fx, ...p };
    this.world.setFxConfig(this.state.fx);
    this.renderLeft();
  }

  // ------------------------------------------------------------------ frame loop
  frame(now) {
    const rawDt = Math.max(0.001, (now - this.last) / 1000);
    const dt = Math.min(0.05, rawDt);
    const uiDt = Math.min(0.6, rawDt);
    this.last = now;
    const s = this.state;
    const inLevel = s.tab === 'levels' || s.tab === 'play';
    if (inLevel) {
      const mode = s.tab === 'play' && s.view === 'play' && s.playAdapter ? 'play' : 'levels';
      this.levelWorld.update(dt, mode);
      if (s.playAdapter && mode === 'play') {
        s.playAdapter.update(dt);
        if (this.levelWorld.actionTimer <= 0 && s.playActionName) s.playActionName = '';
      }
      this.world.renderer.render(this.levelWorld.scene, this.levelWorld.camera);
      if (mode === 'play') this.updatePlayHudLive();
    } else {
      if (s.adapter) s.adapter.update(dt);
      this.world.update(dt);
      this.world.render();
    }

    if (s.replay.active) this.updateReplay(uiDt);
    if (s.clipReturn > 0 && !s.replay.active && s.adapter) {
      s.clipReturn -= uiDt;
      if (s.clipReturn <= 0) { s.clipReturn = 0; this.selectClip('idle'); }
    }

    if (s.levelRevealing) {
      s.levelRevealT += uiDt;
      const total = LEVEL_ROW_DEFS.length;
      const target = Math.min(total, Math.floor(s.levelRevealT / 0.42));
      if (target !== s.levelReveal) {
        s.levelReveal = target;
        if (s.levelReveal >= total) {
          s.levelRevealing = false;
          if (s.tab === 'levels') this.renderLeft();
        } else {
          this.applyLevelChecklistState();
        }
      }
    }

    if (s.toastTimer > 0) {
      s.toastTimer -= uiDt;
      if (s.toastTimer <= 0) this.$('#toast').classList.remove('show');
    }
    requestAnimationFrame(this.frame);
  }

  // ------------------------------------------------------------------ rendering: shell
}

export default App;
