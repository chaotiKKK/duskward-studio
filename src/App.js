import { StudioWorld } from './studio/StudioWorld.js';
import { LevelWorld, LEVEL_PRESETS, POND } from './level/LevelWorld.js';
import { randomPrompt, HERO_PROMPT, levelFromPreset, creatorPrompt } from './creatures/recipe.js';
import { normalizeAssembly, randomAssembly, randomName } from './creatures/parts.js';
import { partsStudioHTML, wirePartsStudio, refreshPartsStudio } from './partsStudio.js';
import { createAdapter, clipLabel, fmt } from './creatures/Adapter.js';
import { idleClipId } from './creatures/clips.js';
import { buildPlan } from './creatures/plan.js';
import { RenderMixin } from './render.js';
import { FlowMixin } from './flow.js';
import { PlayMixin } from './play.js';
import { toggleMuted, isMuted } from './sound.js';
import { ExportMixin } from './export.js';
import * as C from './constants.js';
import { AdaptiveQuality, QUALITY_LEVELS, detectStartTier } from './quality.js';
import { buildShareUrl } from './challenge.js';
import { setupUpdater, handleUpdateClick } from './updates.js';
import { isOnlineEnabled, ensureSignedIn, saveCreatureOnline, fetchPublicCreatures, syncLocalCreatures, deleteCreatureOnline, updateCreatureOnline, getCurrentUser } from './online.js';
import { pickMoodAction } from './creatures/moods.js';
import { isNativeAndroid, nativeFiles, saveBlobOnAndroid, getNativeFullscreen } from './native.js';
const { esc, sleep, LOGO, ICONS, ico, TOOL_DEFS, HERO_CARDS, LEVEL_ROW_DEFS, FX_PRESETS, GIZMO, DEFAULT_LOADING_TEXT } = C;

export class App extends RenderMixin {
  constructor(root) {
    super();
    this.root = root;
    this.state = {
      tab: 'model', view: 'studio', empty: false, panelOpen: false, moreOpen: false,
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
      creatorOpen: false, photoOpen: false, savedCreatures: [], creatorMode: 'parts', partsCfg: null,
      hallOpen: false, hallCreatures: [], hallLoading: false, editingRemoteId: null,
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
    this.levelWorld.onPlayerEvent = (type, data) => this.handlePlayEvent(type, data);
    // Persisted settings: sound mute and effect look.
    try { setMuted(localStorage.getItem('duskward-muted') === '1'); } catch (_) { /* ignore */ }
    try {
      const savedFx = JSON.parse(localStorage.getItem('duskward-fx') || 'null');
      if (savedFx && typeof savedFx === 'object') this.state.fx = { ...this.state.fx, ...savedFx };
    } catch (_) { /* ignore */ }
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
    this.loadSavedCreatures();
    if (isOnlineEnabled()) syncLocalCreatures(this.state.savedCreatures.filter((c) => !c.photoId && !c.glbId && !c.localOnly)).then(() => this.persistSavedCreatures()).catch(() => {});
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
          <nav class="tabs" aria-label="Workspace">
            <button class="tab-btn" type="button" data-tab="model">Model</button>
            <button class="tab-btn" type="button" data-tab="animate">Animate</button>
            <button class="tab-btn" type="button" data-tab="effects">Effects</button>
            <button class="tab-btn" type="button" data-tab="levels">Levels</button>
            <button class="tab-btn" type="button" data-tab="play">Play</button>
          </nav>
          <button class="icon-btn" type="button" data-action="creator" title="Create a creature" aria-label="Create a creature">${ico('plus')}</button>
          <button class="icon-btn" type="button" data-action="hall" title="Hall of Fame" aria-label="Hall of Fame">${ico('spark')}</button>
          <button class="update-pill" id="update-pill" type="button" data-action="update" style="display:none"></button>
          <button class="icon-btn" type="button" data-action="capture" title="Save screenshot (P)" aria-label="Save screenshot">${ico('camera')}</button>
          <button class="icon-btn" type="button" data-action="share" title="Copy share link" aria-label="Copy share link">${ico('link')}</button>
          <button class="icon-btn" type="button" data-action="fullscreen" title="Toggle fullscreen" aria-label="Toggle fullscreen">${ico('expand')}</button>
          <button class="icon-btn more-btn" type="button" data-action="more" title="More actions" aria-label="More actions" aria-haspopup="dialog" aria-expanded="false" aria-controls="more-sheet">${ico('more')}</button>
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
        <aside class="leftpanel" id="leftpanel" aria-label="Inspector" tabindex="-1">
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
      </div>
      <nav class="bottom-nav" id="bottom-nav" aria-label="Main">
        <button class="bnav-btn" type="button" data-tab="model">${ico('paw')}<span>Model</span></button>
        <button class="bnav-btn" type="button" data-tab="animate">${ico('walk')}<span>Animate</span></button>
        <button class="bnav-btn" type="button" data-tab="effects">${ico('spark')}<span>Effects</span></button>
        <button class="bnav-btn" type="button" data-tab="levels">${ico('arch')}<span>Levels</span></button>
        <button class="bnav-btn" type="button" data-tab="play">${ico('play')}<span>Play</span></button>
      </nav>
      <div class="creator-backdrop" id="creator-backdrop" style="display:none" data-action="creator-close"></div>
      <div class="creator-modal" id="creator-modal" style="display:none" role="dialog" aria-modal="true" aria-label="Creature creator" tabindex="-1">
        <div class="creator-card">
          <div class="creator-head">
            <span class="overline">Creature creator</span>
            <button class="icon-btn" type="button" data-action="creator-close" aria-label="Close creator">${ico('close')}</button>
          </div>
          <div class="creator-body" id="creator-body"></div>
        </div>
      </div>
      <div class="creator-backdrop" id="hall-backdrop" style="display:none" data-action="hall-close"></div>
      <div class="creator-modal" id="hall-modal" style="display:none" role="dialog" aria-modal="true" aria-label="Hall of Fame" tabindex="-1">
        <div class="creator-card">
          <div class="creator-head">
            <span class="overline">Hall of Fame</span>
            <button class="icon-btn" type="button" data-action="hall-close" aria-label="Close">${ico('close')}</button>
          </div>
          <div class="creator-body" id="hall-body"></div>
        </div>
      </div>
      <div class="creator-backdrop" id="photo-backdrop" style="display:none" data-action="photo-close"></div>
      <div class="creator-modal" id="photo-modal" style="display:none" role="dialog" aria-modal="true" aria-label="Photo import" tabindex="-1">
        <div class="creator-card photo-card">
          <div class="creator-head">
            <span class="overline">Photo import — local</span>
            <button class="icon-btn" type="button" data-action="photo-close" aria-label="Close photo import">${ico('close')}</button>
          </div>
          <div class="creator-body" id="photo-body"></div>
        </div>
      </div>
      <div class="more-backdrop" id="more-backdrop" style="display:none" data-action="more-close" aria-hidden="true"></div>
      <div class="more-sheet" id="more-sheet" style="display:none" role="dialog" aria-modal="true" aria-label="More actions" tabindex="-1">
        <div class="more-title">More</div>
        <button class="more-item" type="button" data-action="photo">${ico('camera')}<span>Photo creature</span></button>
        <button class="more-item" type="button" data-action="hall">${ico('spark')}<span>Hall of Fame</span></button>
        <button class="more-item" type="button" data-action="capture">${ico('camera')}<span>Save screenshot</span></button>
        <button class="more-item" type="button" data-action="share">${ico('link')}<span>Copy share link</span></button>
        <button class="more-item" type="button" data-action="fullscreen">${ico('expand')}<span>Toggle fullscreen</span></button>
        <button class="more-item" type="button" data-action="replay">${ico('repeat')}<span>Replay build</span></button>
        <button class="more-item" type="button" data-action="about">${ico('info')}<span>About Duskward Studio</span></button>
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
      if (this.state.moreOpen && d.action !== 'more' && d.action !== 'more-close') this.setMore(false);
      switch (d.action) {
        case 'more': this.toggleMore(); break;
        case 'more-close': this.setMore(false); break;
        case 'photo': this.openPhotoStudio(); break;
        case 'photo-close': this.closePhotoStudio(); break;
        case 'toggle-panel': this.togglePanel(); break;
        case 'close-panel': this.setPanel(false); break;
        case 'new': this.setPanel(false); this.goEmpty(); break;
        case 'replay': this.replayFromCurrent(); break;
        case 'replay-level': this.startLevelReveal(); this.renderLeft(); this.renderStageChrome(); break;
        case 'enter-play': this.enterPlay(); break;
        case 'play-action': this.doPlayAction(); break;
        case 'toggle-mute': this.toggleMute(); break;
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
        case 'creator': this.toggleCreator(); break;
        case 'creator-close': this.closeCreator(); break;
        case 'creator-forge': this.forgeCreator(); break;
        case 'creator-save': this.saveCreator(); break;
        case 'creator-load': this.loadSavedCreature(parseInt(t.dataset.idx, 10)); break;
        case 'creator-delete': this.deleteSavedCreature(parseInt(t.dataset.idx, 10)); break;
        case 'creator-surprise': this.surpriseCreator(); break;
        case 'hall': this.toggleHall(); break;
        case 'hall-close': this.closeHall(); break;
        case 'hall-load': this.loadHallCreature(parseInt(t.dataset.idx, 10)); break;
        case 'hall-edit': this.editHallCreature(parseInt(t.dataset.idx, 10)); break;
        case 'hall-delete': this.deleteHallCreature(parseInt(t.dataset.idx, 10)); break;
        case 'hall-share': this.shareCurrentCreature(); break;
        case 'hall-refresh': this.refreshHall(); break;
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
        this.saveFx();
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

    // touch controls for play mode: analog stick on the left, buttons on the right
    const activeTouches = new Map();
    let stickPointer = null;
    const STICK_TRAVEL = 34;
    const setStick = (x, y) => {
      this.levelWorld.setStick(x, y);
      const knob = this.$('.touch-stick-knob');
      if (knob) knob.style.transform = `translate(${(x * STICK_TRAVEL).toFixed(1)}px, ${(y * STICK_TRAVEL).toFixed(1)}px)`;
      const el = this.$('.touch-stick');
      if (el) el.classList.toggle('active', Math.hypot(x, y) > 0.01);
    };
    this._resetStick = () => {
      stickPointer = null;
      setStick(0, 0);
      const el = this.$('.touch-stick');
      if (el) el.classList.remove('active', 'dragging');
    };
    const updateStick = (e) => {
      const el = this.$('.touch-stick');
      if (!el) return;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const maxR = Math.max(28, r.width * 0.34);
      let dx = (e.clientX - cx) / maxR, dy = (e.clientY - cy) / maxR;
      const len = Math.hypot(dx, dy);
      if (len > 1) { dx /= len; dy /= len; }
      if (Math.hypot(dx, dy) < 0.14) { dx = 0; dy = 0; }
      setStick(dx, dy);
    };
    this.root.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const stick = e.target && e.target.closest ? e.target.closest('[data-touch-stick]') : null;
      if (stick) {
        e.preventDefault();
        stickPointer = e.pointerId;
        try { stick.setPointerCapture?.(e.pointerId); } catch (_) { /* ignore */ }
        stick.classList.add('dragging');
        updateStick(e);
        return;
      }
      const btn = e.target && e.target.closest ? e.target.closest('[data-touch-sprint],[data-touch-action],[data-touch-restart]') : null;
      if (!btn) return;
      e.preventDefault();
      try { btn.setPointerCapture?.(e.pointerId); } catch (_) { /* ignore */ }
      if (btn.hasAttribute('data-touch-sprint')) {
        this.levelWorld.setKey('sprint', true);
        activeTouches.set(e.pointerId, { kind: 'sprint', btn });
      } else if (btn.hasAttribute('data-touch-action')) {
        this.doPlayAction();
        activeTouches.set(e.pointerId, { kind: 'action', btn });
      } else if (btn.hasAttribute('data-touch-restart')) {
        this.restartPlay();
        activeTouches.set(e.pointerId, { kind: 'action', btn });
      }
      btn.classList.add('pressed');
    });

    this.root.addEventListener('pointermove', (e) => {
      if (e.pointerId === stickPointer) updateStick(e);
    });

    const endPointer = (e) => {
      if (e.pointerId === stickPointer) {
        this._resetStick();
        return;
      }
      const info = activeTouches.get(e.pointerId);
      if (!info) return;
      if (info.kind === 'sprint') this.levelWorld.setKey('sprint', false);
      info.btn.classList.remove('pressed');
      activeTouches.delete(e.pointerId);
    };
    this.root.addEventListener('pointerup', endPointer);
    this.root.addEventListener('pointercancel', endPointer);
    this.root.addEventListener('contextmenu', (e) => {
      if (e.target && e.target.closest && e.target.closest('.touch-pad')) e.preventDefault();
    });
    if (isNativeAndroid()) {
      // Android can restore the system bars while the app is in the background (app switch,
      // home button). Re-read the real bar state when the app comes back to the foreground.
      const sync = () => { if (!document.hidden) this.syncNativeFullscreen(); };
      document.addEventListener('visibilitychange', sync);
      window.addEventListener('focus', sync);
    }
  }

  onResize() {
    if (this.state.panelOpen && window.innerWidth > 820) this.setPanel(false);
    this.applyPanelA11y();
    const stage = this.$('#stage');
    if (!stage) return;
    this.world.resize();
    this.levelWorld.resize(stage.clientWidth || window.innerWidth || 1440, stage.clientHeight || window.innerHeight || 900);
  }

  setPanel(open) {
    const was = this.state.panelOpen;
    this.state.panelOpen = !!open;
    this.root.classList.toggle('panel-open', this.state.panelOpen);
    const btn = this.$('.menu-btn');
    if (btn) {
      btn.setAttribute('aria-expanded', this.state.panelOpen ? 'true' : 'false');
      btn.setAttribute('aria-label', this.state.panelOpen ? 'Close inspector' : 'Open inspector');
    }
    this.applyPanelA11y();
    if (window.matchMedia('(max-width: 820px)').matches) {
      const lp = this.$('#leftpanel');
      if (this.state.panelOpen && !was) {
        this._panelReturn = document.activeElement;
        const focusPanel = (tries = 0) => {
          if (!this.state.panelOpen || !lp) return;
          try { lp.focus({ preventScroll: true }); } catch (_) { /* ignore */ }
          if (!lp.contains(document.activeElement) && tries < 60) setTimeout(() => focusPanel(tries + 1), 25);
        };
        setTimeout(() => focusPanel(0), 0);
      } else if (!this.state.panelOpen && was) {
        if (lp && lp.contains(document.activeElement)) btn?.focus();
      }
    }
  }

  applyPanelA11y() {
    const lp = this.$('#leftpanel');
    if (!lp) return;
    const hidden = window.matchMedia('(max-width: 820px)').matches && !this.state.panelOpen;
    if (hidden) { lp.setAttribute('inert', ''); lp.setAttribute('aria-hidden', 'true'); }
    else { lp.removeAttribute('inert'); lp.removeAttribute('aria-hidden'); }
  }

  togglePanel() {
    this.setPanel(!this.state.panelOpen);
  }

  toggleMore() {
    this.setMore(!this.state.moreOpen);
  }

  setMore(open, opts = {}) {
    const next = !!open;
    const was = this.state.moreOpen;
    if (was === next) return;
    if (next) {
      this._moreReturn = document.activeElement;
      this.setPanel(false);
    }
    this.state.moreOpen = next;
    const backdrop = this.$('#more-backdrop');
    const sheet = this.$('#more-sheet');
    const btn = this.$('.more-btn');
    if (backdrop) backdrop.style.display = next ? 'block' : 'none';
    if (sheet) sheet.style.display = next ? 'flex' : 'none';
    if (btn) btn.setAttribute('aria-expanded', next ? 'true' : 'false');
    if (next) this.focusDialog(sheet);
    else if (was && opts.restore !== false) this.restoreFocus(this._moreReturn);
  }

  getDialog() {
    if (this.state.moreOpen) return this.$('#more-sheet');
    if (this.state.photoOpen) return this.$('#photo-modal');
    if (this.state.creatorOpen) return this.$('#creator-modal');
    if (this.state.hallOpen) return this.$('#hall-modal');
    return null;
  }

  closeDialog(dialog) {
    if (!dialog) return;
    if (dialog.id === 'more-sheet') this.setMore(false);
    else if (dialog.id === 'photo-modal') this.closePhotoStudio();
    else if (dialog.id === 'creator-modal') this.closeCreator();
    else if (dialog.id === 'hall-modal') this.closeHall();
  }

  focusDialog(dialog) {
    if (!dialog) return;
    const items = this.focusableIn(dialog);
    const target = items[0] || dialog;
    try { target.focus({ preventScroll: true }); } catch (_) { target.focus(); }
  }

  focusableIn(container) {
    const sel = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
    return Array.from(container.querySelectorAll(sel)).filter((el) => el.getClientRects().length > 0);
  }

  trapTab(e, dialog) {
    const items = this.focusableIn(dialog);
    if (!items.length) { e.preventDefault(); dialog.focus(); return; }
    const first = items[0], last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === dialog)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
    else if (!dialog.contains(active)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
  }

  restoreFocus(el) {
    if (el && el.isConnected && typeof el.focus === 'function') {
      try { el.focus({ preventScroll: true }); return; } catch (_) { /* ignore */ }
    }
    const fallback = this.$('.menu-btn');
    if (fallback && fallback.getClientRects().length) fallback.focus();
    else this.$('#gl')?.focus();
  }

  setNativeFullscreenState(hidden) {
    this._nativeFullscreen = !!hidden;
    const label = hidden ? 'Exit fullscreen' : 'Toggle fullscreen';
    const item = this.root.querySelector('.more-item[data-action="fullscreen"] span');
    if (item) item.textContent = label;
    const btn = this.root.querySelector('.top-actions > [data-action="fullscreen"]');
    if (btn) {
      btn.setAttribute('title', label);
      btn.setAttribute('aria-label', label);
    }
  }

  /** Re-read the real system bar state from Android and update the UI state. */
  async syncNativeFullscreen() {
    if (!isNativeAndroid() || this._fullscreenBusy) return;
    const seq = this._fullscreenSeq = (this._fullscreenSeq || 0) + 1;
    const hidden = await getNativeFullscreen();
    if (hidden === null || this._fullscreenBusy || seq !== this._fullscreenSeq) return;
    this.setNativeFullscreenState(hidden);
  }

  async toggleFullscreen() {
    if (this._fullscreenBusy) return;
    this._fullscreenSeq = (this._fullscreenSeq || 0) + 1;
    this._fullscreenBusy = true;
    try {
      if (isNativeAndroid()) {
        try {
          const { SystemBars } = await import('@capacitor/core');
          const next = !this._nativeFullscreen;
          if (next) await SystemBars.hide({ animation: 'NONE' });
          else await SystemBars.show({ animation: 'NONE' });
          this.setNativeFullscreenState(next);
          return;
        } catch (_) { /* fall through to the browser API */ }
      }
      try {
        if (document.fullscreenElement) document.exitFullscreen?.();
        else this.root.requestFullscreen?.().catch(() => {});
      } catch (_) { /* ignore */ }
    } finally {
      this._fullscreenBusy = false;
    }
  }

  /** Android hardware / gesture back button. Returns true when the app handled it. */
  handleBack() {
    const s = this.state;
    const dialog = this.getDialog();
    if (dialog) { this.closeDialog(dialog); return true; }
    if (s.panelOpen) { this.setPanel(false); return true; }
    if (this._nativeFullscreen) { this.toggleFullscreen(); return true; }
    if (this.recordingBusy()) return true;
    if (s.playLoading) { this.showToast('Still preparing play — one moment.'); return true; }
    if (s.tab === 'play') { this.setTab('model'); return true; }
    if (s.tab !== 'model') { this.setTab('model'); return true; }
    return false;
  }

  releaseKeys() {
    for (const k of ['forward', 'back', 'left', 'right', 'sprint']) this.levelWorld.setKey(k, false);
    this._resetStick?.();
  }

  onKeyDown(e) {
    const s = this.state;
    const dialog = this.getDialog();
    if (dialog) {
      if (e.code === 'Escape') { e.preventDefault(); this.closeDialog(dialog); return; }
      if (e.code === 'Tab') this.trapTab(e, dialog);
      return;
    }
    if (e.code === 'Escape' && s.panelOpen) { e.preventDefault(); this.setPanel(false); return; }
    const tag = (e.target && e.target.tagName ? e.target.tagName : '').toLowerCase();
    const typing = tag === 'textarea' || tag === 'input';
    if (s.tab === 'play' && s.view === 'play' && s.playAdapter) {
      const map = {
        KeyW: 'forward', ArrowUp: 'forward', KeyS: 'back', ArrowDown: 'back',
        KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
        ShiftLeft: 'sprint', ShiftRight: 'sprint',
      };
      if (map[e.code]) { this.levelWorld.setKey(map[e.code], true); this._kbDown = this._kbDown || new Set(); this._kbDown.add(map[e.code]); e.preventDefault(); return; }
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
    if (map[e.code]) {
      const k = map[e.code];
      this._kbDown = this._kbDown || new Set();
      this._kbDown.delete(k);
      if (!this._kbDown.has(k)) this.levelWorld.setKey(k, false);
    }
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
    this.saveFx();
    this.renderLeft();
  }

  applyFxPreset(name) {
    const p = FX_PRESETS[name];
    if (!p) return;
    this.state.fx = { ...this.state.fx, ...p };
    this.world.setFxConfig(this.state.fx);
    this.saveFx();
    this.renderLeft();
  }

  saveFx() {
    try { localStorage.setItem('duskward-fx', JSON.stringify(this.state.fx)); } catch (_) { /* ignore */ }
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
    canvas.toBlob(async (blob) => {
      if (!blob) { this.showToast('Could not save the screenshot.'); return; }
      const file = typeof File !== 'undefined' ? new File([blob], filename, { type: 'image/png' }) : null;
      const native = await saveBlobOnAndroid(this, blob, filename, {
        savedMsg: `Screenshot saved — <b>${esc(filename)}</b>`,
        failedMsg: 'Could not save the screenshot',
      });
      if (native !== null) return;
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
    if (isNativeAndroid()) {
      try { await nativeFiles().copyText({ text }); return true; } catch (_) { /* fall through */ }
    }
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
    if (!isLevel && Math.random() < 0.5) {
      const rng = Math.random;
      const cfg = randomAssembly(rng);
      cfg.name = randomName(rng);
      this.state.partsCfg = cfg;
      this.buildModularCreature(cfg);
      return;
    }
    const cur = isLevel ? (s.levelRecipe?.prompt || '') : (s.recipe?.prompt || '');
    const pick = randomPrompt(isLevel ? 'level' : 'creature', { avoid: [cur, ...this.getRecent()] });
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

  // ------------------------------------------------------------------ creature creator
  loadSavedCreatures() {
    try {
      const v = JSON.parse(localStorage.getItem('duskward-creations') || '[]');
      this.state.savedCreatures = Array.isArray(v) ? v : [];
    } catch (_) { this.state.savedCreatures = []; }
  }

  persistSavedCreatures() {
    try { localStorage.setItem('duskward-creations', JSON.stringify(this.state.savedCreatures)); } catch (_) { /* ignore */ }
  }

  toggleCreator() {
    if (this.state.creatorOpen) { this.closeCreator(); return; }
    this._creatorReturn = document.activeElement;
    this.setMore(false, { restore: false });
    this.state.creatorOpen = true;
    this.renderCreator();
    this.focusDialog(this.$('#creator-modal'));
  }

  closeCreator() {
    const was = this.state.creatorOpen;
    this.state.creatorOpen = false;
    this.renderCreator();
    if (!was) return;
    const el = this._creatorReturn;
    this._creatorReturn = null;
    if (el) this.restoreFocus(el);
  }

  openPhotoStudio() {
    if (this.state.photoOpen) return;
    this._photoReturn = document.activeElement;
    this.setMore(false, { restore: false });
    if (this.state.creatorOpen) { this.state.creatorOpen = false; this.renderCreator(); }
    this.state.photoOpen = true;
    const bd = this.$('#photo-backdrop');
    const modal = this.$('#photo-modal');
    if (bd) bd.style.display = 'block';
    if (modal) modal.style.display = 'flex';
    import('./photo/photoStudio.js').then(({ mountPhotoStudio }) => {
      if (!this.state.photoOpen) return;
      this._photoCleanup?.();
      this._photoCleanup = mountPhotoStudio(this);
      this.focusDialog(this.$('#photo-modal'));
    }).catch((err) => {
      console.error('[photo] open failed', err);
      this.showToast('Photo import could not open: ' + esc(err.message || String(err)), 4200);
      this.closePhotoStudio();
    });
  }

  closePhotoStudio() {
    if (!this.state.photoOpen) return;
    this.state.photoOpen = false;
    this._photoCleanup?.();
    this._photoCleanup = null;
    const bd = this.$('#photo-backdrop');
    const modal = this.$('#photo-modal');
    if (bd) bd.style.display = 'none';
    if (modal) modal.style.display = 'none';
    const el = this._photoReturn;
    this._photoReturn = null;
    if (el) this.restoreFocus(el);
  }

  registerLocalModel({ id, name, kind = 'photo' }) {
    const key = kind === 'glb' ? 'glbId' : 'photoId';
    const list = (this.state.savedCreatures || []).filter((c) => c[key] !== id);
    list.unshift({ name: name || (kind === 'glb' ? 'Imported model' : 'Photo creature'), prompt: `${kind} model ${name || 'creature'}`, [key]: id, localOnly: true });
    this.state.savedCreatures = list.slice(0, 40);
    this.persistSavedCreatures();
    if (this.state.creatorOpen) this.renderCreator();
  }

  removeLocalModel(id) {
    this.state.savedCreatures = (this.state.savedCreatures || []).filter((c) => c.photoId !== id && c.glbId !== id);
    this.persistSavedCreatures();
    if (this.state.creatorOpen) this.renderCreator();
  }

  async loadLocalModel(id, kind = 'photo') {
    try {
      const { getPhotoRecord } = await import('./photo/photoStore.js');
      const rec = await getPhotoRecord(id);
      if (!rec) { this.showToast('This local model was not found on this device.', 3200); return; }
      const custom = kind === 'glb' ? 'glb' : 'photo';
      const name = rec.name || (custom === 'glb' ? 'Imported model' : 'Photo creature');
      const recipe = { kind: 'creature', source: 'custom', custom, name, prompt: `${custom} model ${name}`, options: rec.options || {} };
      await this.buildCreature(recipe);
    } catch (err) {
      console.error('[local model] failed', err);
      this.showToast('Could not open the local model: ' + esc(err.message || String(err)), 4400);
    }
  }

  renderCreator() {
    const open = this.state.creatorOpen;
    const backdrop = this.$('#creator-backdrop');
    const modal = this.$('#creator-modal');
    if (backdrop) backdrop.style.display = open ? 'block' : 'none';
    if (modal) modal.style.display = open ? 'flex' : 'none';
    if (!open) return;
    const body = this.$('#creator-body');
    if (!body) return;
    const saved = this.state.savedCreatures || [];
    const mode = this.state.creatorMode === 'prompt' ? 'prompt' : 'parts';
    if (!this.state.partsCfg) this.state.partsCfg = normalizeAssembly({});
    if (mode === 'parts') {
      body.innerHTML = partsStudioHTML({ cfg: normalizeAssembly(this.state.partsCfg), saved, esc });
      wirePartsStudio(this);
      return;
    }
    body.innerHTML = `
      <div class="creator-grid">
        <label>Mode
          <select id="cr-mode">
            <option value="prompt" selected>Prompt (species)</option>
            <option value="parts">Parts — assemble (drag &amp; drop)</option>
          </select>
        </label>
        <label>Name <input id="cr-name" type="text" value="My creature" maxlength="40"></label>
        <label>Base animal
          <select id="cr-base">
            <option value="fox">Fox</option>
            <option value="wolf">Wolf</option>
            <option value="cat">Cat</option>
            <option value="dog">Dog</option>
            <option value="lion">Lion</option>
            <option value="bear">Bear</option>
            <option value="deer">Deer</option>
            <option value="horse">Horse</option>
            <option value="rabbit">Rabbit</option>
            <option value="dragon">Dragon</option>
            <option value="frog">Frog</option>
            <option value="shark">Shark</option>
            <option value="eagle">Eagle</option>
            <option value="snake">Snake</option>
            <option value="spider">Spider</option>
            <option value="robot">Robot</option>
            <option value="alien">Alien</option>
            <option value="butterfly">Butterfly</option>
            <option value="ufo">UFO</option>
          </select>
        </label>
        <label>Style
          <select id="cr-style">
            <option value="normal">Normal</option>
            <option value="goofy">Goofy</option>
            <option value="mutant">Mutant</option>
            <option value="tiny">Tiny but fierce</option>
            <option value="giant">Giant</option>
            <option value="undead">Undead</option>
          </select>
        </label>
        <label>Legs <span id="cr-legs-val">4</span>
          <input id="cr-legs" type="range" min="2" max="12" step="2" value="4">
        </label>
        <label>Size <span id="cr-size-val">1.0</span>
          <input id="cr-size" type="range" min="0.5" max="2.0" step="0.1" value="1.0">
        </label>
        <label>Coat
          <select id="cr-coat">
            <option value="fur">Fur</option>
            <option value="hair">Hair</option>
            <option value="scales">Scales</option>
            <option value="feathers">Feathers</option>
            <option value="none">None</option>
          </select>
        </label>
        <label>Color <input id="cr-color" type="text" value="brown" maxlength="24"></label>
        <label>Horns
          <select id="cr-horns">
            <option value="none">None</option>
            <option value="small">Small</option>
            <option value="large">Large</option>
          </select>
        </label>
        <label>Wings
          <select id="cr-wings">
            <option value="none">None</option>
            <option value="bat">Bat</option>
            <option value="bird">Bird</option>
            <option value="insect">Insect</option>
          </select>
        </label>
        <label>Arms
          <select id="cr-arms">
            <option value="0">0</option>
            <option value="2">2</option>
            <option value="4">4</option>
            <option value="6">6</option>
          </select>
        </label>
        <label>Tail
          <select id="cr-tail">
            <option value="none">None</option>
            <option value="short">Short</option>
            <option value="long">Long</option>
          </select>
        </label>
        <label>Hooves <input id="cr-hooves" type="checkbox"></label>
        <label>Chemistry
          <select id="cr-chem">
            <option value="carbon">Carbon-hydrogen</option>
            <option value="sulfur">Sulfur</option>
            <option value="silicon">Silicon</option>
            <option value="ammonia">Ammonia</option>
            <option value="phosphorus">Phosphorus</option>
          </select>
        </label>
        <label>Behavior
          <select id="cr-behavior">
            <option value="passive">Passive</option>
            <option value="friendly">Friendly</option>
            <option value="curious">Curious</option>
            <option value="aggressive">Aggressive</option>
          </select>
        </label>
      </div>
      <div class="creator-actions">
        <button class="cta-btn" type="button" data-action="creator-forge">Forge creature</button>
        <button class="cta-btn secondary" type="button" data-action="creator-save">Save recipe</button>
        <button class="cta-btn secondary" type="button" data-action="creator-surprise">Surprise me</button>
        <button class="cta-btn secondary" type="button" data-action="photo">Photo import</button>
        <label class="creator-live"><input id="cr-live" type="checkbox"> Live preview</label>
      </div>
      <div class="section-title"><span>Saved creatures</span><small>${saved.length}</small></div>
      <div class="saved-list">
        ${saved.length ? saved.map((c, i) => `<div class="saved-item"><span>${esc(c.name)}</span><button class="chip" type="button" data-action="creator-load" data-idx="${i}">Load</button><button class="chip" type="button" data-action="creator-delete" data-idx="${i}">Delete</button></div>`).join('') : '<p class="summary">No saved creatures yet.</p>'}
      </div>`;
    this.wireCreatorLive();
  }

  wireCreatorLive() {
    const body = this.$('#creator-body');
    if (!body) return;
    const legs = this.$('#cr-legs');
    const legsVal = this.$('#cr-legs-val');
    const size = this.$('#cr-size');
    const sizeVal = this.$('#cr-size-val');
    if (legs && legsVal) legs.addEventListener('input', () => { legsVal.textContent = legs.value; this.maybeLiveForge(); });
    if (size && sizeVal) size.addEventListener('input', () => { sizeVal.textContent = Number(size.value).toFixed(1); this.maybeLiveForge(); });
    const live = this.$('#cr-live');
    if (live) live.addEventListener('change', () => this.maybeLiveForge());
    const modeSel = this.$('#cr-mode');
    if (modeSel) modeSel.addEventListener('change', () => this.setCreatorMode(modeSel.value));
    for (const id of ['cr-name','cr-base','cr-coat','cr-color','cr-horns','cr-wings','cr-hooves','cr-chem','cr-behavior','cr-style','cr-mode','cr-arms','cr-tail']) {
      const el = this.$('#' + id);
      if (el) el.addEventListener('change', () => this.maybeLiveForge());
      if (el && (el.tagName === 'INPUT' && el.type === 'text')) el.addEventListener('input', () => this.maybeLiveForge());
    }
  }

  maybeLiveForge() {
    const live = this.$('#cr-live');
    if (!live || !live.checked) return;
    if (this._liveForgeTimer) clearTimeout(this._liveForgeTimer);
    this._liveForgeTimer = setTimeout(() => { this.forgeCreator(); }, 250);
  }

  setCreatorMode(mode) {
    this.state.creatorMode = mode === 'prompt' ? 'prompt' : 'parts';
    this.renderCreator();
  }

  applyPartChoice(slot, value) {
    const prev = normalizeAssembly(this.state.partsCfg || {});
    const cfg = { ...prev };
    if (slot === 'legs' || slot === 'arms') cfg[slot] = Number(value) || 0;
    else cfg[slot] = value;
    const next = normalizeAssembly(cfg);
    if (JSON.stringify(prev) !== JSON.stringify(next)) {
      const history = this._partsUndo || (this._partsUndo = []);
      history.push(prev);
      if (history.length > 40) history.shift();
    }
    this.state.partsCfg = next;
    this._dragPart = null;
    refreshPartsStudio(this);
    const undoBtn = this.$('#parts-undo');
    if (undoBtn) undoBtn.disabled = (this._partsUndo || []).length === 0;
  }

  surpriseCreator() {
    // Every press forges a fresh modular creature with many random parts.
    const rng = Math.random;
    const cfg = randomAssembly(rng);
    cfg.name = randomName(rng);
    this.state.partsCfg = cfg;
    this.state.creatorMode = 'parts';
    this.forgeCreator();
  }

  readCreatorConfig() {
    const g = (id) => this.$('#' + id);
    const val = (id) => { const el = g(id); return el ? (el.value || '') : ''; };
    const checked = (id) => { const el = g(id); return !!(el && el.checked); };
    return {
      name: val('cr-name').trim() || 'My creature',
      base: val('cr-base'),
      legs: val('cr-legs'),
      size: val('cr-size'),
      coat: val('cr-coat'),
      color: val('cr-color').trim() || 'brown',
      horns: val('cr-horns'),
      wings: val('cr-wings'),
      hooves: checked('cr-hooves'),
      chemistry: val('cr-chem'),
      behavior: val('cr-behavior'),
      style: val('cr-style'),
    };
  }

  readPartsConfig() {
    const val = (id) => (this.$('#' + id) ? this.$('#' + id).value : '');
    const num = (id) => Number(val(id)) || 0;
    return {
      name: val('cr-name') || 'Creature',
      color: val('cr-color') || 'brown',
      surface: val('cr-coat') || 'fur',
      bodySize: num('cr-size') || 1,
      legs: num('cr-legs') || 4,
      arms: num('cr-arms') || 0,
      wings: val('cr-wings') || 'none',
      horns: val('cr-horns') || 'none',
      tail: val('cr-tail') || 'none',
    };
  }

  forgeCreator() {
    if (this.state.creatorMode !== 'prompt') {
      const cfg = normalizeAssembly(this.state.partsCfg || {});
      this.state.partsCfg = cfg;
      this.closeCreator();
      this.buildModularCreature(cfg);
      return;
    }
    const cfg = this.readCreatorConfig();
    const prompt = creatorPrompt(cfg);
    this.closeCreator();
    this.submitPrompt(prompt);
  }

  saveCreator() {
    if (this.state.creatorMode !== 'prompt') {
      const assembly = normalizeAssembly(this.state.partsCfg || {});
      const cfg = { name: assembly.name || 'My creature', assembly, prompt: `modular ${assembly.name || 'creature'}` };
      const list = this.state.savedCreatures || [];
      list.unshift(cfg);
      this.state.savedCreatures = list.slice(0, 20);
      this.persistSavedCreatures();
      if (isOnlineEnabled()) syncLocalCreatures([cfg]).then(() => this.persistSavedCreatures()).catch(() => {});
      this.renderCreator();
      this.showToast('Creature assembly saved.', 2400);
      return;
    }
    const cfg = this.readCreatorConfig();
    cfg.prompt = creatorPrompt(cfg);
    const list = this.state.savedCreatures || [];
    list.unshift(cfg);
    this.state.savedCreatures = list.slice(0, 20);
    this.persistSavedCreatures();
    if (isOnlineEnabled()) syncLocalCreatures([cfg]).then(() => this.persistSavedCreatures()).catch(() => {});
    this.renderCreator();
    this.showToast('Creature recipe saved.', 2400);
  }

  loadSavedCreature(idx) {
    const list = this.state.savedCreatures || [];
    const cfg = list[idx];
    if (!cfg) return;
    if (cfg.photoId || cfg.glbId) {
      const id = cfg.photoId || cfg.glbId;
      const kind = cfg.glbId ? 'glb' : 'photo';
      this.closeCreator();
      this.loadLocalModel(id, kind);
      return;
    }
    if (cfg.assembly) {
      this.state.partsCfg = normalizeAssembly(cfg.assembly);
      this.closeCreator();
      this.buildModularCreature(this.state.partsCfg);
      return;
    }
    this.closeCreator();
    this.submitPrompt(cfg.prompt || creatorPrompt(cfg));
  }

  buildModularCreature(cfg) {
    const a = normalizeAssembly(cfg || {});
    const rec = { source: 'custom', custom: 'modular', name: a.name || 'My creature', prompt: `modular ${a.name || 'creature'}`, options: a };
    this.buildCreature(rec);
  }

  deleteSavedCreature(idx) {
    const list = this.state.savedCreatures || [];
    if (idx < 0 || idx >= list.length) return;
    const removed = list[idx];
    if (removed && (removed.photoId || removed.glbId)) {
      const id = removed.photoId || removed.glbId;
      import('./photo/photoStore.js').then(({ deletePhotoRecord }) => deletePhotoRecord(id)).catch(() => {});
    }
    list.splice(idx, 1);
    this.state.savedCreatures = list;
    this.persistSavedCreatures();
    this.renderCreator();
  }

  // ------------------------------------------------------------------ gamepad support
  pollGamepad() {
    const lw = this.levelWorld;
    if (!lw || typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = Array.from(pads || []).find((p) => p && p.connected);
    if (!pad) return;
    const dz = 0.25;
    const ax = (pad.axes && pad.axes[0]) || 0;
    const ay = (pad.axes && pad.axes[1]) || 0;
    // D-pad (buttons 12-15) as fallback movement
    const dpUp = pad.buttons && pad.buttons[12] && pad.buttons[12].pressed;
    const dpDown = pad.buttons && pad.buttons[13] && pad.buttons[13].pressed;
    const dpLeft = pad.buttons && pad.buttons[14] && pad.buttons[14].pressed;
    const dpRight = pad.buttons && pad.buttons[15] && pad.buttons[15].pressed;
    const gp = {
      left: ax < -dz || !!dpLeft,
      right: ax > dz || !!dpRight,
      forward: ay < -dz || !!dpUp,
      back: ay > dz || !!dpDown,
    };
    const kb = this._kbDown || new Set();
    const prev = this._gpPrev || { left: false, right: false, forward: false, back: false, sprint: false };
    for (const k of ['left', 'right', 'forward', 'back']) {
      if (gp[k]) lw.setKey(k, true);
      else if (prev[k] && !kb.has(k)) lw.setKey(k, false);
    }
    const sprintBtn = pad.buttons && (pad.buttons[5] || pad.buttons[7]);
    const sprint = !!(sprintBtn && sprintBtn.pressed);
    if (sprint) lw.setKey('sprint', true);
    else if (prev.sprint && !kb.has('sprint')) lw.setKey('sprint', false);
    this._gpPrev = { ...gp, sprint };
    // action button (A / cross): button 0
    const actionBtn = pad.buttons && pad.buttons[0];
    if (actionBtn && actionBtn.pressed && !this._gpActionDown) {
      this._gpActionDown = true;
      this.doPlayAction();
    }
    if (actionBtn && !actionBtn.pressed) this._gpActionDown = false;
    // restart button (Start / Options): button 9
    const restartBtn = pad.buttons && pad.buttons[9];
    if (restartBtn && restartBtn.pressed && !this._gpRestartDown) {
      this._gpRestartDown = true;
      this.restartPlay();
    }
    if (restartBtn && !restartBtn.pressed) this._gpRestartDown = false;
  }

  // ------------------------------------------------------------------ Hall of Fame
  async toggleHall() {
    if (this.state.hallOpen) { await this.closeHall(); return; }
    this._hallReturn = document.activeElement;
    this.setMore(false, { restore: false });
    this.state.hallOpen = true;
    if (isOnlineEnabled()) await this.refreshHall();
    else this.renderHall();
    this.focusDialog(this.$('#hall-modal'));
  }
  async closeHall() {
    const was = this.state.hallOpen;
    this.state.hallOpen = false;
    this.renderHall();
    if (!was) return;
    const el = this._hallReturn;
    this._hallReturn = null;
    if (el) this.restoreFocus(el);
  }
  async refreshHall() {
    this.state.hallLoading = true;
    this.renderHall();
    try { this.state.hallCreatures = await fetchPublicCreatures(); }
    catch (_) { this.state.hallCreatures = []; }
    this.state.hallLoading = false;
    this.renderHall();
  }
  async renderHall() {
    const open = this.state.hallOpen;
    const backdrop = this.$('#hall-backdrop');
    const modal = this.$('#hall-modal');
    if (backdrop) backdrop.style.display = open ? 'block' : 'none';
    if (modal) modal.style.display = open ? 'flex' : 'none';
    if (!open) return;
    const body = this.$('#hall-body');
    if (!body) return;
    if (!isOnlineEnabled()) {
      body.innerHTML = '<p class="summary">Online sharing is off. Set Firebase config (VITE_FIREBASE_*) and rebuild to enable.</p>';
      return;
    }
    await ensureSignedIn();
    if (this.state.hallLoading) {
      body.innerHTML = '<p class="summary">Loading…</p>';
      return;
    }
    const me = getCurrentUser() ? getCurrentUser().uid : null;
    const items = (this.state.hallCreatures || []).map((c, i) => {
      const owned = me && c.ownerId === me;
      const btns = `<button class="chip" type="button" data-action="hall-load" data-idx="${i}">Load</button>` +
        (owned ? ` <button class="chip" type="button" data-action="hall-edit" data-idx="${i}">Edit</button> <button class="chip" type="button" data-action="hall-delete" data-idx="${i}">Delete</button>` : '');
      return `<div class="saved-item"><span><b>${esc(c.name || 'Creature')}</b> <small style="color:#8c93a5">by ${esc(c.ownerName || 'Anonymous')}</small></span>${btns}</div>`;
    }).join('');
    body.innerHTML = `
      <div class="creator-actions">
        <button class="cta-btn" type="button" data-action="hall-refresh">Refresh</button>
        <button class="cta-btn secondary" type="button" data-action="hall-share">Share current creature</button>
      </div>
      <div class="section-title"><span>Public creatures</span><small>${(this.state.hallCreatures || []).length}</small></div>
      <div class="saved-list">${items || '<p class="summary">No public creatures yet. Be the first!</p>'}</div>`;
  }
  async loadHallCreature(idx) {
    const list = this.state.hallCreatures || [];
    const c = list[idx];
    if (!c) return;
    this.state.editingRemoteId = null;
    this.closeHall();
    if (c.config && c.config.prompt) this.submitPrompt(c.config.prompt);
    else if (c.prompt) this.submitPrompt(c.prompt);
  }
  async editHallCreature(idx) {
    const list = this.state.hallCreatures || [];
    const c = list[idx];
    if (!c) return;
    const me = getCurrentUser() ? getCurrentUser().uid : null;
    if (!me || c.ownerId !== me) { this.showToast('You can only edit your own creatures.', 2400); return; }
    this.state.editingRemoteId = c.id;
    this.closeHall();
    if (c.config && c.config.prompt) this.submitPrompt(c.config.prompt);
    else if (c.prompt) this.submitPrompt(c.prompt);
    this.showToast('Editing shared creature. Share again to update.', 3000);
  }
  async deleteHallCreature(idx) {
    const list = this.state.hallCreatures || [];
    const c = list[idx];
    if (!c) return;
    const me = getCurrentUser() ? getCurrentUser().uid : null;
    if (!me || c.ownerId !== me) { this.showToast('You can only delete your own creatures.', 2400); return; }
    const ok = await deleteCreatureOnline(c.id);
    if (ok) { this.showToast('Deleted from Hall of Fame.', 2400); await this.refreshHall(); }
    else this.showToast('Could not delete. Check connection.', 2400);
  }
  async shareCurrentCreature() {
    const s = this.state;
    if (!s.recipe) { this.showToast('Forge a creature first.'); return; }
    if (!isOnlineEnabled()) { this.showToast('Online sharing is off. Configure Firebase first.'); return; }
    if (s.editingRemoteId) {
      const ok = await updateCreatureOnline(s.editingRemoteId, s.recipe);
      if (ok) { this.showToast('Shared creature updated.', 3000); s.editingRemoteId = null; await this.refreshHall(); }
      else this.showToast('Could not update. Check connection.', 3000);
      return;
    }
    const id = await saveCreatureOnline(s.recipe, { isPublic: true });
    if (id) { this.showToast('Shared to Hall of Fame.', 3000); await this.refreshHall(); }
    else this.showToast('Could not share. Check connection.', 3000);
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
      if (mode === 'play') this.pollGamepad();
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
