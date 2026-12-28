import { StudioWorld } from './studio/StudioWorld.js';
import { LevelWorld, LEVEL_PRESETS, POND } from './level/LevelWorld.js';
import { parsePrompt, HERO_PROMPT, SUGGESTIONS, levelFromPreset } from './creatures/recipe.js';
import { createAdapter, clipLabel, fmt } from './creatures/Adapter.js';
import { idleClipId } from './creatures/clips.js';
import { buildPlan } from './creatures/plan.js';
import { RenderMixin } from './render.js';
import { FlowMixin } from './flow.js';
import { PlayMixin } from './play.js';
import { ExportMixin } from './export.js';
import * as C from './constants.js';
import { AdaptiveQuality, QUALITY_LEVELS, detectStartTier } from './quality.js';
import { buildShareUrl } from './challenge.js';
import { setupUpdater, handleUpdateClick } from './updates.js';
import { pickMoodAction } from './creatures/moods.js';
const { esc, sleep, LOGO, ICONS, ico, TOOL_DEFS, HERO_CARDS, LEVEL_ROW_DEFS, FX_PRESETS, GIZMO, DEFAULT_LOADING_TEXT } = C;

export class App extends RenderMixin {
  constructor(root) {
    super();
    this.root = root;
    this.state = {
      tab: 'model', view: 'studio', empty: false, panelOpen: false,
      recipe: null, creatureRecipe: null, levelRecipe: null, levelPreset: 'sunset',
      adapter: null, plan: null,
      building: false, buildLabel: '', playLoading: false, lastBuildMs: 0,
      replay: { active: false, t: 0, stageIdx: -1, rows: 0, total: 0 },
      activeClip: 'idle', clipReturn: 0,
      toolbar: { skeleton: false, weights: false },
      fx: { embers: true, fireflies: true, mist: true, halo: true, bloom: 0.42, fog: 0.03 },
      levelReveal: 0, levelRevealing: false, levelRevealT: 0,
      playAdapter: null, playActionName: '',
      draft: '', heroDraft: '', toastTimer: 0, forgeSub: DEFAULT_LOADING_TEXT, forgeProgress: 0, forgeStep: 0,
      qualityMode: 'auto', qualityTier: 'high', qualityFps: 60, qualityTick: 0,
      update: { status: 'idle', version: '', percent: 0, url: '' },
      recording: null, exportingGLB: false,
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
    this.levelWorld.onShardEvent = (type, n, total, time) => this.handleShardEvent(type, n, total, time);
    this.world.setFxConfig(this.state.fx);
    this.bindEvents();
    setupUpdater(this);
    this.onResize();
    if (window.ResizeObserver) {
      this.ro = new ResizeObserver(() => this.onResize());
      this.ro.observe(this.$('#stage'));
    }

    // adaptive quality: start from device hints, then follow the measured frame rate
    let savedQuality = 'auto';
    try { savedQuality = localStorage.getItem('duskward-quality') || 'auto'; } catch (_) { /* ignore */ }
    this.qualityCtl = new AdaptiveQuality({
      startTier: detectStartTier(),
      onChange: (tier, source) => this.onQualityChange(tier, source),
    });
    this.applyQualityMode(savedQuality, true);

    // boot: forge the hero creature
    this.$('#empty').classList.remove('show');
    this.renderAll();
    this.last = performance.now();
    requestAnimationFrame(this.frame);
    const shared = this.readShareParams();
    this.submitPrompt(shared.prompt || HERO_PROMPT).then(() => this.applySharedPreset(shared));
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
        <button class="icon-btn menu-btn" type="button" data-action="toggle-panel" aria-label="Open inspector" aria-expanded="false" aria-controls="leftpanel">${ico('menu')}</button>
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
          <button class="update-pill" id="update-pill" type="button" data-action="update" style="display:none"></button>
          <button class="icon-btn" type="button" data-action="capture" title="Save screenshot (P)" aria-label="Save screenshot">${ico('camera')}</button>
          <button class="icon-btn" type="button" data-action="share" title="Copy share link" aria-label="Copy share link">${ico('link')}</button>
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
        <div class="panel-scrim" data-action="close-panel" aria-hidden="true"></div>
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
          <div class="rec-badge" id="rec-badge" aria-live="polite"></div>
          <div class="forging" id="forging" role="status" aria-live="polite">
            <div class="forge-card">
              <div class="spinner"></div>
              <div class="forge-text">
                <b id="forge-title">Forging…</b>
                <span id="forge-sub">${DEFAULT_LOADING_TEXT}</span>
                <div class="forge-progress" id="forge-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="forge-progress-bar" id="forge-progress-bar"></div></div>
                <div class="forge-step-list" id="forge-step-list">
                  <span class="forge-step" data-step="0">Sculpt</span>
                  <span class="forge-step" data-step="1">Bind</span>
                  <span class="forge-step" data-step="2">Weave</span>
                  <span class="forge-step" data-step="3">Finish</span>
                </div>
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
      const t = e.target.closest('[data-tab],[data-rail],[data-action],[data-prompt],[data-clip],[data-tool],[data-fx],[data-fx-preset],[data-preset],[data-quality],[data-replay-stage]');
      if (!t) return;
      const d = t.dataset;
      if (d.tab) { this.setTab(d.tab); return; }
      if (d.rail) { this.setTab(d.rail === 'character' ? 'model' : d.rail); return; }
      if (d.prompt) { this.setPanel(false); this.submitPrompt(d.prompt); return; }
      if (d.clip) { this.selectClip(d.clip); return; }
      if (d.tool) { this.onTool(d.tool); return; }
      if (d.fx) { this.onFxToggle(d.fx); return; }
      if (d.fxPreset) { this.applyFxPreset(d.fxPreset); return; }
      if (d.preset) { this.setLevelPreset(d.preset); return; }
      if (d.quality) { this.applyQualityMode(d.quality); return; }
      if (d.replayStage !== undefined) { this.startReplay(parseInt(d.replayStage, 10) || 0); return; }
      if (!d.action) return;
      switch (d.action) {
        case 'toggle-panel': this.togglePanel(); break;
        case 'close-panel': this.setPanel(false); break;
        case 'new': this.setPanel(false); this.goEmpty(); break;
        case 'replay': this.replayFromCurrent(); break;
        case 'replay-level': this.startLevelReveal(); this.renderLeft(); this.renderStageChrome(); break;
        case 'enter-play': this.enterPlay(); break;
        case 'play-action': this.doPlayAction(); break;
        case 'exit-play': this.setTab('model'); break;
        case 'restart-play': this.restartPlay(); break;
        case 'capture': this.saveScreenshot(); break;
        case 'share': this.copyShareLink(); break;
        case 'export-glb': this.exportGLB(); break;
        case 'record-turntable': this.startTurntableVideo(); break;
        case 'record-clip': this.startClipVideo(); break;
        case 'record-play': this.startPlayVideo(); break;
        case 'daily': this.startDailyChallenge(); break;
        case 'share-daily': this.shareDailyResult(); break;
        case 'update': handleUpdateClick(this); break;
        case 'surprise': this.surpriseMe(); break;
        case 'fullscreen': this.toggleFullscreen(); break;
        case 'about': this.showToast('Duskward Studio — a procedural creature forge in pure three.js. No model, texture or animation files are loaded.', 4600); break;
        default: break;
      }
    });

    // Fallback for Android WebView: ensure tapping the scrim closes the drawer even if
    // the synthetic click is swallowed by the canvas's touch-action: none.
    const scrim = this.root.querySelector('.panel-scrim');
    if (scrim) {
      scrim.addEventListener('touchend', (e) => { e.preventDefault(); this.setPanel(false); }, { passive: false });
      scrim.addEventListener('click', (e) => { e.stopPropagation(); this.setPanel(false); });
    }

    this.root.addEventListener('submit', (e) => {
      const f = e.target.closest('form[data-form]');
      if (!f) return;
      e.preventDefault();
      const input = f.querySelector('[data-draft]');
      const val = input ? input.value : '';
      if (f.dataset.form === 'hero') this.state.heroDraft = val; else { this.state.draft = val; this.setPanel(false); }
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

    // pointer controls for play mode (mouse + touch)
    const activePointers = new Map();
    const releaseSprintIfNone = () => {
      if (![...activePointers.values()].some((v) => v.kind === 'sprint')) this.levelWorld.setKey('sprint', false);
    };
    this.root.addEventListener('pointerdown', (e) => {
      const btn = e.target && e.target.closest ? e.target.closest('[data-touch-key],[data-touch-sprint],[data-touch-action],[data-touch-restart]') : null;
      if (!btn) return;
      // only handle primary button / touch
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      try { btn.setPointerCapture?.(e.pointerId); } catch (_) { /* ignore */ }
      if (btn.hasAttribute('data-touch-key')) {
        const key = btn.dataset.touchKey;
        this.levelWorld.setKey(key, true);
        activePointers.set(e.pointerId, { kind: 'key', key });
      } else if (btn.hasAttribute('data-touch-sprint')) {
        this.levelWorld.setKey('sprint', true);
        activePointers.set(e.pointerId, { kind: 'sprint' });
      } else if (btn.hasAttribute('data-touch-action')) {
        this.doPlayAction();
        activePointers.set(e.pointerId, { kind: 'action' });
      } else if (btn.hasAttribute('data-touch-restart')) {
        this.restartPlay();
        activePointers.set(e.pointerId, { kind: 'action' });
      }
    });

    this.root.addEventListener('pointermove', (e) => {
      const info = activePointers.get(e.pointerId);
      if (!info || info.kind !== 'key') return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const btn = el && el.closest ? el.closest('[data-touch-key]') : null;
      const newKey = btn ? btn.dataset.touchKey : null;
      if (newKey === info.key) return;
      this.levelWorld.setKey(info.key, false);
      if (newKey) this.levelWorld.setKey(newKey, true);
      if (newKey) info.key = newKey; else activePointers.delete(e.pointerId);
    });

    const endPointer = (e) => {
      const info = activePointers.get(e.pointerId);
      if (!info) return;
      if (info.kind === 'key') this.levelWorld.setKey(info.key, false);
      activePointers.delete(e.pointerId);
      releaseSprintIfNone();
    };
    this.root.addEventListener('pointerup', endPointer);
    this.root.addEventListener('pointercancel', endPointer);
    this.root.addEventListener('pointerleave', (e) => {
      // only release if the pointer left the button area
      const info = activePointers.get(e.pointerId);
      if (!info || info.kind !== 'key') return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const btn = el && el.closest ? el.closest('[data-touch-key]') : null;
      if (btn && btn.dataset.touchKey === info.key) return;
      this.levelWorld.setKey(info.key, false);
      activePointers.delete(e.pointerId);
      releaseSprintIfNone();
    });
  }

  onResize() {
    if (this.state.panelOpen && window.innerWidth > 820) this.setPanel(false);
    const stage = this.$('#stage');
    if (!stage) return;
    this.world.resize();
    this.levelWorld.resize(stage.clientWidth || window.innerWidth || 1440, stage.clientHeight || window.innerHeight || 900);
  }

  setPanel(open) {
    this.state.panelOpen = !!open;
    this.root.classList.toggle('panel-open', this.state.panelOpen);
    const btn = this.$('.menu-btn');
    if (btn) {
      btn.setAttribute('aria-expanded', this.state.panelOpen ? 'true' : 'false');
      btn.setAttribute('aria-label', this.state.panelOpen ? 'Close inspector' : 'Open inspector');
    }
  }

  togglePanel() {
    this.setPanel(!this.state.panelOpen);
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
    if (e.code === 'Escape' && s.panelOpen) { e.preventDefault(); this.setPanel(false); return; }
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
    if (e.code === 'KeyP' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault(); this.saveScreenshot(); return;
    }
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
    if (s.recording && s.recording.active) { this.showToast('Recording a clip — wait for it to finish.', 2200); return; }
    if (!s.adapter || !s.plan || s.building) return;
    if (!(s.tab === 'model' || s.tab === 'animate' || s.tab === 'effects')) return;
    const stages = s.plan.stages;
    const idx = Math.max(0, Math.min(stages.length - 1, fromStage));
    let before = 0;
    for (let i = 0; i < idx; i++) before += stages[i].dur;
    const total = stages.reduce((a, x) => a + x.dur, 0);
    s.replay = { active: true, t: before, stageIdx: -1, rows: idx > 0 ? stages[idx - 1].reveal : 0, total };
    s.activeClip = idleClipId(s.adapter.clips); s.clipReturn = 0;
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
    const idle = idleClipId(s.adapter.clips);
    s.activeClip = idle; s.clipReturn = 0;
    s.toolbar = { skeleton: false, weights: false };
    this.applyFinalView();
    s.adapter.setClip(idle, { heading: 0 });
    if (s.recipe) {
      const moodAction = pickMoodAction(s.adapter, s.recipe);
      if (moodAction) {
        const moodClip = s.adapter.clipMap.get(moodAction);
        if (moodClip && moodClip.kind !== 'move') this.selectClip(moodAction);
        else if (!moodClip) s.adapter.playAction(moodAction);
      }
    }
    this.renderLeft();
    this.renderStageChrome();
    this.applyChecklistState();
    const moodNote = s.recipe && s.recipe.moodLabel ? ` Mood: ${esc(s.recipe.moodLabel)}.` : '';
    this.showToast(`<b>${esc(s.recipe.name)}</b> is ready — ${esc(s.plan.exportLabel)}.${moodNote} Drag to orbit, pick a clip below.`);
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
            this.selectClip(idleClipId(s.adapter.clips));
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

  // ------------------------------------------------------------------ capture / share / recent
  saveScreenshot() {
    const s = this.state;
    const canvas = this.world.canvas;
    if (s.tab === 'levels' || s.tab === 'play') this.world.renderer.render(this.levelWorld.scene, this.levelWorld.camera);
    else this.world.render();
    const raw = s.tab === 'levels'
      ? (s.levelRecipe?.name || 'level')
      : s.tab === 'play'
        ? `${s.creatureRecipe?.name || 'creature'} in ${s.levelRecipe?.name || 'level'}`
        : (s.recipe?.name || 'duskward');
    const slug = String(raw).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'duskward';
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const filename = `duskward-${slug}-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.png`;
    canvas.toBlob((blob) => {
      if (!blob) { this.showToast('Could not save the screenshot.'); return; }
      const file = typeof File !== 'undefined' ? new File([blob], filename, { type: 'image/png' }) : null;
      if (file && typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: 'Duskward Studio screenshot' })
          .then(() => this.showToast('Screenshot shared.', 2400))
          .catch(() => { /* cancelled */ });
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      this.showToast(`Screenshot saved — <b>${esc(filename)}</b>`, 3400);
    }, 'image/png');
  }

  readShareParams() {
    const out = { prompt: '', preset: '' };
    try {
      const hash = location.hash || '';
      const get = (key) => {
        const m = new RegExp(`(?:^#|[#&])${key}=([^&]+)`).exec(hash);
        return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
      };
      out.prompt = get('p').slice(0, 400);
      const preset = get('l');
      if (LEVEL_PRESETS[preset]) out.preset = preset;
    } catch (_) { /* ignore */ }
    return out;
  }

  setShareHash(prompt, preset = '') {
    try {
      let hash = `#p=${encodeURIComponent(prompt)}`;
      if (preset && LEVEL_PRESETS[preset]) hash += `&l=${encodeURIComponent(preset)}`;
      history.replaceState(null, '', `${location.pathname}${location.search}${hash}`);
    } catch (_) { /* ignore */ }
  }

  applySharedPreset(shared) {
    if (!shared || !shared.preset || !LEVEL_PRESETS[shared.preset]) return;
    const s = this.state;
    s.levelPreset = shared.preset;
    s.levelRecipe = levelFromPreset(shared.preset);
    if (s.tab === 'levels') { this.ensureLevel(); this.renderAll(); }
    const prompt = s.tab === 'levels' ? (s.levelRecipe?.prompt || '') : (s.creatureRecipe?.prompt || '');
    if (prompt) this.setShareHash(prompt, shared.preset);
  }

  clearShareHash() {
    try { history.replaceState(null, '', `${location.pathname}${location.search}`); } catch (_) { /* ignore */ }
  }

  async copyText(text) {
    try {
      if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; }
    } catch (_) { /* fall through to the selection copy */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (_) { /* ignore */ }
      ta.remove();
      return ok;
    } catch (_) { return false; }
  }

  async copyShareLink() {
    const s = this.state;
    let prompt = '', preset = '';
    if (s.tab === 'levels') {
      prompt = s.levelRecipe?.prompt || '';
      preset = s.levelPreset || '';
    } else if (s.tab === 'play') {
      prompt = s.creatureRecipe?.prompt || s.recipe?.prompt || '';
      preset = s.levelPreset || '';
    } else {
      prompt = s.recipe?.prompt || '';
    }
    if (!prompt) { this.showToast('Forge something first — then you can share it.'); return; }
    const url = buildShareUrl({ prompt, preset });
    const ok = await this.copyText(url);
    this.showToast(ok ? 'Share link copied — it opens this build in any browser.' : 'Could not copy the link automatically. Copy the address bar URL instead.', 3600);
  }

  getRecent() {
    try {
      const v = JSON.parse(localStorage.getItem('duskward-recent') || '[]');
      return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 8) : [];
    } catch (_) { return []; }
  }

  recordRecent(prompt) {
    const p = String(prompt || '').trim();
    if (!p) return;
    const list = this.getRecent().filter((x) => x !== p);
    list.unshift(p);
    try { localStorage.setItem('duskward-recent', JSON.stringify(list.slice(0, 8))); } catch (_) { /* ignore */ }
  }

  surpriseMe() {
    const s = this.state;
    if (s.building || s.playLoading) return;
    const isLevel = s.tab === 'levels';
    const pool = SUGGESTIONS.filter((p) => parsePrompt(p).kind === (isLevel ? 'level' : 'creature'));
    const cur = isLevel ? (s.levelRecipe?.prompt || '') : (s.recipe?.prompt || '');
    const options = pool.filter((p) => p !== cur);
    const pick = options[Math.floor(Math.random() * options.length)] || pool[0];
    if (pick) this.submitPrompt(pick);
  }

  // ------------------------------------------------------------------ quality
  applyQualityMode(mode, initial = false) {
    const s = this.state;
    const m = (mode === 'auto' || QUALITY_LEVELS[mode]) ? mode : 'auto';
    s.qualityMode = m;
    try { localStorage.setItem('duskward-quality', m); } catch (_) { /* ignore */ }
    if (!initial) this.qualityCtl.reset(1.2);
    if (m === 'auto') {
      const start = initial ? detectStartTier() : this.qualityCtl.tier;
      this.qualityCtl.setMode('auto', start);
    } else {
      this.qualityCtl.setMode(m, m);
    }
    if (!initial) this.renderLeft();
  }

  applyQualityToAdapter(adapter) {
    if (!adapter) return;
    adapter.applyQuality(QUALITY_LEVELS[this.state.qualityTier] || QUALITY_LEVELS.high, 0);
  }

  onQualityChange(tier, source) {
    const s = this.state;
    const q = QUALITY_LEVELS[tier] || QUALITY_LEVELS.high;
    s.qualityTier = tier;
    this.world.applyQuality(q);
    this.levelWorld.applyQuality(q);
    const ease = source === 'auto-down' || source === 'auto-up' ? 0.4 : 0;
    if (s.adapter) s.adapter.applyQuality(q, ease);
    if (s.playAdapter) s.playAdapter.applyQuality(q, ease);
    if (source === 'auto-down') this.showToast(`Auto quality: switched to <b>${q.label}</b> to keep motion smooth.`, 2800);
    else if (source === 'auto-up') this.showToast(`Auto quality: switched back to <b>${q.label}</b>.`, 2200);
    if (source === 'auto-down' || source === 'auto-up') this.renderLeft();
  }

  // ------------------------------------------------------------------ frame loop
  frame(now) {
    const rawDt = Math.max(0.001, (now - this.last) / 1000);
    this.qualityCtl.sample(rawDt);
    const dt = Math.min(0.05, rawDt);
    const uiDt = Math.min(0.6, rawDt);
    this.last = now;
    const s = this.state;
    if (s.recording && s.recording.active) this.recordingFrame(rawDt);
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

    const recNow = s.recording;
    if (recNow && recNow.active && recNow.t >= recNow.duration && ((recNow.frames || 0) >= 3 || recNow.t >= recNow.duration + 6)) this.stopRecording();
    if (s.replay.active) this.updateReplay(uiDt);
    if (s.clipReturn > 0 && !s.replay.active && s.adapter) {
      s.clipReturn -= uiDt;
      if (s.clipReturn <= 0) { s.clipReturn = 0; this.selectClip(idleClipId(s.adapter.clips)); }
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
    s.qualityTick += uiDt;
    if (s.qualityTick > 0.5) {
      s.qualityTick = 0;
      s.qualityFps = Math.round(this.qualityCtl.fps);
      const qf = this.$('#quality-fps');
      if (qf) qf.textContent = `${s.qualityFps} fps`;
    }
    requestAnimationFrame(this.frame);
  }

  // ------------------------------------------------------------------ rendering: shell
}

for (const Mixin of [FlowMixin, PlayMixin, ExportMixin]) {
  for (const name of Object.getOwnPropertyNames(Mixin.prototype)) {
    if (name !== 'constructor') App.prototype[name] = Mixin.prototype[name];
  }
}

export default App;
