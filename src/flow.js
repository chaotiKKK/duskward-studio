import * as C from './constants.js';
const { esc, sleep, DEFAULT_LOADING_TEXT } = C;
import { parsePrompt, levelFromPreset } from './creatures/recipe.js';
import { createAdapter } from './creatures/Adapter.js';
import { idleClipId } from './creatures/clips.js';
import { buildPlan } from './creatures/plan.js';

export class FlowMixin {
  async submitPrompt(text) {
    const s = this.state;
    if (this.recordingBusy()) return;
    const prompt = String(text || '').trim();
    if (!prompt) return;
    this.setPanel?.(false);
    if (s.building) { this.showToast('Still forging the last one — one moment.'); return; }
    if (s.playLoading) return;
    if (s.tab === 'play') await this.exitPlay();
    const rec = parsePrompt(prompt);
    this.setShareHash(rec.prompt);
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
    let text = null, step = this.state.forgeStep, progress = this.state.forgeProgress;
    if (/mesh|sdf|volume|sculpt/.test(k)) { text = 'Sculpting the signed-distance volume…'; step = 0; progress = Math.max(progress, 0.18); }
    else if (/weight|skin|bind/.test(k)) { text = 'Binding dual-quaternion skin weights…'; step = 1; progress = Math.max(progress, 0.52); }
    else if (/coat|fur|feather|scale|cover|shell/.test(k)) { text = 'Weaving the procedural coat, shell by shell…'; step = 2; progress = Math.max(progress, 0.78); }
    else if (/rig|bone|skelet/.test(k)) { text = 'Assembling the articulated skeleton…'; step = 0; progress = Math.max(progress, 0.1); }
    else if (/finish|ready|done|complete/.test(k)) { text = 'Finishing the coat and checking the rig…'; step = 3; progress = Math.max(progress, 0.94); }
    if (!text) return;
    // throttle: only touch the DOM when the step changes or progress moves noticeably
    const changed = step !== this.state.forgeStep || progress > this.state.forgeProgress + 0.04;
    if (!changed) { this.state.forgeSub = text; return; }
    this.state.forgeSub = text;
    this.state.forgeStep = step;
    this.state.forgeProgress = progress;
    for (const id of ['forge-sub', 'loading-sub']) {
      const el = this.root.querySelector('#' + id);
      if (el) el.textContent = text;
    }
    if (typeof this.updateForgeBar === 'function') this.updateForgeBar();
  }


  async buildCreature(rec) {
    const s = this.state;
    s.empty = false; s.draft = ''; s.tab = 'model'; s.view = 'studio';
    s.recipe = rec; s.creatureRecipe = rec;
    s.building = true; s.buildLabel = rec.name; s.forgeSub = DEFAULT_LOADING_TEXT; s.forgeProgress = 0; s.forgeStep = 0;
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
    this.applyQualityToAdapter(adapter);
    this.recordRecent(rec.prompt);
    s.building = false; s.lastBuildMs = elapsed; s.forgeSub = DEFAULT_LOADING_TEXT; s.forgeProgress = 1; s.forgeStep = 4;
    s.toolbar = { skeleton: false, weights: false };
    this.world.setAdapter(adapter);
    this.world.setFxTab(s.tab === 'effects');
    this.renderAll();
    this.startReplay(0);
    if (rec.novel) {
      this.showToast(`New creation forged from your prompt: <b>${esc(rec.name)}</b>`);
    } else if (rec.approximate) {
      this.showToast(`No exact match — forged <b>${esc(rec.name)}</b> on the ${esc(rec.approximateSpecies)} rig. This is an approximation.`);
    } else if (rec.fallback) {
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
    this.recordRecent(rec.prompt);
    this.startLevelReveal();
    this.renderAll();
    this.showToast(`Level forged — <b>${esc(rec.name)}</b>. Enter play to walk the path.`);
  }

  // ------------------------------------------------------------------ flow: tabs / modes

  async setTab(tab) {
    const s = this.state;
    if (this.recordingBusy()) return;
    // Bottom navigation and rail always close the mobile drawer, whatever tab is chosen.
    this.setPanel?.(false);
    if (s.moreOpen) this.setMore?.(false, { restore: false });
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
    if (tab === 'levels' || tab === 'play') this.qualityCtl?.reset(1.5);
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
      const idle = idleClipId(s.adapter.clips);
      s.activeClip = idle; s.clipReturn = 0;
      s.adapter.setClip(idle, { heading: 0 });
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
    this.setPanel?.(false);
    if (s.tab === 'play') await this.exitPlay();
    s.empty = false; s.tab = 'levels'; s.view = 'levels';
    s.levelPreset = preset; s.levelRecipe = levelFromPreset(preset);
    this.world.setFxTab(false);
    this.levelWorld.build(preset);
    this.startLevelReveal();
    this.renderAll();
  }


  goEmpty() {
    const s = this.state;
    if (this.recordingBusy()) return;
    this.setPanel?.(false);
    if (s.building || s.playLoading) return;
    this.releaseKeys();
    if (s.tab === 'play') { this.exitPlay(); }
    s.empty = true; s.draft = ''; s.heroDraft = '';
    s.tab = 'model'; s.view = 'studio'; s.levelRevealing = false;
    this.clearShareHash();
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

}
