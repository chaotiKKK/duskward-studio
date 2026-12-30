import * as C from './constants.js';
const { esc } = C;
import { POND, groundHeight } from './level/LevelWorld.js';
import { parsePrompt, HERO_PROMPT, levelFromPreset } from './creatures/recipe.js';
import { createAdapter } from './creatures/Adapter.js';
import { toggleMuted, isMuted } from './sound.js';
import { isNativeAndroid, saveBlobNative, savedLocationNote } from './native.js';
import {
  getDailyChallenge, getDailyResult, saveDailyResult, getBest, saveBest, creatureKey,
  todayKey, formatDailyDate, buildShareUrl, dailyCaption, createDailyCard,
} from './challenge.js';

export class PlayMixin {
  async enterPlay() {
    const s = this.state;
    if (this.recordingBusy()) return;
    if (s.playLoading) return;
    if (s.playAdapter) { s.view = 'play'; this.renderAll(); return; }
    const rec = s.creatureRecipe || parsePrompt(HERO_PROMPT);
    s.creatureRecipe = rec;
    this.ensureLevel();
    s.playLoading = true; s.buildLabel = rec.name; s.forgeSub = 'Binding the playable rig to the level…'; s.forgeProgress = 0; s.forgeStep = 0;
    s.view = 'levels';
    this.renderAll();
    const swimmer = rec.source === 'library' && (rec.species === 'fish' || rec.species === 'shark');
    const water = swimmer ? (x, z) => (Math.hypot(x - POND.x, z - POND.z) < POND.r ? POND.waterY : null) : null;
    let adapter;
    try {
      adapter = await createAdapter(rec, { worker: true, water, groundHeight, onProgress: (m) => this.onBuildProgress(m) });
    } catch (err) {
      console.error('[play] failed', err);
      s.playLoading = false;
      s.view = 'levels';
      this.renderAll();
      this.showToast('Could not prepare play mode: ' + esc(err.message || String(err)));
      return;
    }
    if (s.tab !== 'play') { adapter.dispose(); s.playLoading = false; return; }
    s.playAdapter = adapter; s.playLoading = false; s.view = 'play'; s.forgeProgress = 1; s.forgeStep = 4;
    s.playActionName = '';
    this.levelWorld.setPlayCreature(adapter);
    this.applyQualityToAdapter(adapter);
    this.qualityCtl?.reset(2);
    this.renderAll();
    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    if (coarse) this.showToast('Drag the stick to move and steer. Hold <b>Sprint</b>, tap <b>Action</b> for an action.', 3600);
    else this.showToast(`Use <b>W A S D</b> to move, <b>Shift</b> to sprint, <b>Space</b> for an action — <b>Esc</b> to exit.`, 4600);
  }


  async exitPlay() {
    const s = this.state;
    if (this.recordingBusy()) return;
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
    this.showToast('Run restarted — back to the trailhead.');
  }


  toggleMute() {
    const muted = toggleMuted();
    try { localStorage.setItem('duskward-muted', muted ? '1' : '0'); } catch (_) { /* ignore */ }
    const btn = this.$('[data-action="toggle-mute"]');
    if (btn) btn.textContent = muted ? 'Muted' : 'Sound';
  }


  handlePlayEvent(type, data = {}) {
    if (type === 'death') this.showToast('You fell. The run is over — press <b>R</b> or <b>Restart run</b> to try again.', 4200);
  }

  doPlayAction() {
    const s = this.state;
    if (!s.playAdapter) return;
    if (this.levelWorld.actionTimer > 0) return;
    const name = this.levelWorld.triggerAction();
    if (name) s.playActionName = name;
  }


  handleShardEvent(type, n, total, time) {
    const s = this.state;
    if (type !== 'done') {
      this.showToast(`Rune shard collected — <b>${n}/${total}</b>`, 1600);
      return;
    }
    const rec = s.creatureRecipe;
    const preset = s.levelPreset;
    const date = todayKey();
    let msg = `All <b>${total}</b> rune shards collected in <b>${time.toFixed(1)} s</b>!`;
    let isDaily = false;
    if (rec) {
      const res = saveBest(rec, preset, time, date);
      if (res.improved) {
        msg += res.previous ? ` <b>New best!</b> (was ${res.previous.time.toFixed(1)} s)` : ' <b>Best time saved!</b>';
      } else {
        msg += ` Your best: <b>${res.best.time.toFixed(1)} s</b>.`;
      }
      const daily = getDailyChallenge(date);
      isDaily = preset === daily.levelPreset && creatureKey(rec) === creatureKey(parsePrompt(daily.creaturePrompt));
      if (isDaily) {
        const dres = saveDailyResult(date, { time, creaturePrompt: daily.creaturePrompt, levelPreset: daily.levelPreset, total });
        msg = dres.improved
          ? `Daily challenge complete! <b>${total}/${total}</b> shards in <b>${time.toFixed(1)} s</b>.`
          : `Daily challenge done again — <b>${dres.result.time.toFixed(1)} s</b> stays as today's record.`;
        msg += ` <button class="toast-link" type="button" data-action="share-daily">Share result card</button>`;
      }
    }
    this.showToast(msg, isDaily ? 10000 : 5800);
    const bel = this.$('#play-best');
    if (bel && rec) {
      const best = getBest(rec, preset);
      if (best) bel.textContent = `${best.time.toFixed(1)} s`;
    }
    if (s.tab === 'play') this.renderLeft();
  }


  async startDailyChallenge() {
    const s = this.state;
    if (s.building || s.playLoading) { this.showToast('Still forging the last one — one moment.'); return; }
    const daily = getDailyChallenge();
    if (s.tab === 'play') await this.exitPlay();
    s.levelPreset = daily.levelPreset;
    s.levelRecipe = levelFromPreset(daily.levelPreset);
    await this.submitPrompt(daily.creaturePrompt);
    if (!s.creatureRecipe) return;
    s.levelPreset = daily.levelPreset;
    s.levelRecipe = levelFromPreset(daily.levelPreset);
    this.setShareHash(s.creatureRecipe.prompt, daily.levelPreset);
    await this.setTab('play');
  }


  async shareDailyResult() {
    const daily = getDailyChallenge();
    const result = getDailyResult(daily.date);
    if (!result) { this.showToast("Finish today's daily challenge first — then you can share the card."); return; }
    const s = this.state;
    const rec = parsePrompt(daily.creaturePrompt);
    const url = buildShareUrl({ prompt: daily.creaturePrompt, preset: daily.levelPreset, daily: daily.date });
    let sceneCanvas = null;
    if (s.tab === 'play' && s.playAdapter && s.levelPreset === daily.levelPreset && s.creatureRecipe && creatureKey(s.creatureRecipe) === creatureKey(rec)) {
      try {
        this.world.renderer.render(this.levelWorld.scene, this.levelWorld.camera);
        sceneCanvas = this.world.canvas;
      } catch (_) { sceneCanvas = null; }
    }
    const best = getBest(rec, daily.levelPreset);
    const total = result.total || this.levelWorld.shardTotal || 8;
    const canvas = createDailyCard({
      dateLabel: formatDailyDate(daily.date),
      creatureName: rec.name,
      levelName: daily.levelName,
      time: result.time,
      total,
      bestTime: best ? best.time : NaN,
      url,
      sceneCanvas,
    });
    const caption = dailyCaption({ daily, creatureName: rec.name, time: result.time, total, url });
    const filename = `duskward-daily-${daily.date}.png`;
    canvas.toBlob(async (blob) => {
      if (!blob) { this.showToast('Could not build the result card.'); return; }
      if (isNativeAndroid()) {
        try {
          const res = await saveBlobNative(blob, filename, 'image/png');
          const copied = await this.copyText(caption);
          const tail = copied ? ' Caption copied — post it anywhere!' : '';
          this.showToast(`Result card saved — <b>${esc(filename)}</b>${esc(savedLocationNote(res))}.${tail}`, 6200);
        } catch (err) {
          this.showToast('Could not save the result card: ' + esc(err.message || String(err)), 4400);
        }
        return;
      }
      const file = typeof File !== 'undefined' ? new File([blob], filename, { type: 'image/png' }) : null;
      const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
      if (file && coarse && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: 'Duskward Studio Daily Challenge', text: caption });
          this.showToast('Result card shared.', 2400);
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 6000);
      const copied = await this.copyText(caption);
      this.showToast(copied
        ? 'Result card saved — caption with link copied. Post it anywhere!'
        : `Result card saved — <b>${esc(filename)}</b>. Link: ${esc(url)}`, 6200);
    }, 'image/png');
  }


}
