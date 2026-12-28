import * as C from './constants.js';
const { esc } = C;
import { POND } from './level/LevelWorld.js';
import { parsePrompt, HERO_PROMPT } from './creatures/recipe.js';
import { createAdapter } from './creatures/Adapter.js';

export class PlayMixin {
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
    this.applyQualityToAdapter(adapter);
    this.qualityCtl?.reset(2);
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


}
