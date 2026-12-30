import { exportCreatureGLB } from './glb.js';
import * as C from './constants.js';
import { isNativeAndroid, saveBlobNative, savedLocationNote } from './native.js';
const { esc } = C;

const VIDEO_MIMES = [
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
  'video/mp4;codecs=avc1',
  'video/mp4',
];

const TURNTABLE_SECONDS = 6;
const CLIP_SECONDS = 6;
const PLAY_SECONDS = 7;

export class ExportMixin {
  slugify(raw) {
    return String(raw || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'duskward';
  }

  stamp() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  }

  recordingBusy() {
    const s = this.state;
    if (s.recording && s.recording.active) {
      this.showToast('Recording a clip — wait for it to finish.', 2200);
      return true;
    }
    return false;
  }

  /** Save a Blob as a download, or open the phone share sheet when available. */
  async saveBlob(blob, filename, shareTitle, savedMsg) {
    if (isNativeAndroid()) {
      try {
        const res = await saveBlobNative(blob, filename, blob.type);
        this.showToast(`${savedMsg}${esc(savedLocationNote(res))}`, 3800);
        return true;
      } catch (err) {
        this.showToast('Could not save the file: ' + esc(err.message || String(err)), 4400);
        return false;
      }
    }
    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    const file = typeof File !== 'undefined' ? new File([blob], filename, { type: blob.type || 'application/octet-stream' }) : null;
    if (file && coarse && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: shareTitle });
        this.showToast(savedMsg, 3600);
        return true;
      } catch (err) {
        if (err && err.name === 'AbortError') return false;
        // fall through to a normal download if sharing failed
      }
    }
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 8000);
      this.showToast(savedMsg, 3600);
      return true;
    } catch (err) {
      this.showToast('Could not save the file: ' + esc(err.message || String(err)), 4200);
      return false;
    }
  }

  // ------------------------------------------------------------------ GLB model
  async exportGLB() {
    const s = this.state;
    if (this.recordingBusy()) return;
    if (s.building || s.playLoading) { this.showToast('Still forging — one moment.'); return; }
    if (s.empty || !s.adapter || !s.creatureRecipe) { this.showToast('Forge a creature first — then you can export it.'); return; }
    if (s.replay.active) { this.showToast('Wait for the build replay to finish, then export the model.'); return; }
    if (s.exportingGLB) return;
    s.exportingGLB = true;
    if (s.tab === 'model' || s.tab === 'animate') this.renderLeft();
    this.showToast('Building the GLB model…', 8000);
    try {
      const rec = s.creatureRecipe;
      const buf = await exportCreatureGLB(s.adapter, rec);
      const filename = `duskward-${this.slugify(rec.name)}.glb`;
      const blob = new Blob([buf], { type: 'model/gltf-binary' });
      await this.saveBlob(blob, filename, `Duskward Studio — ${rec.name}`,
        `GLB saved — <b>${esc(filename)}</b> (${(blob.size / 1024).toFixed(0)} KB)`);
    } catch (err) {
      console.error('[export] GLB failed', err);
      this.showToast('GLB export failed: ' + esc(err.message || String(err)), 4600);
    } finally {
      s.exportingGLB = false;
      if (s.tab === 'model' || s.tab === 'animate') this.renderLeft();
    }
  }

  // ------------------------------------------------------------------ video clips
  pickVideoMime() {
    if (typeof MediaRecorder === 'undefined') return null;
    if (typeof MediaRecorder.isTypeSupported !== 'function') return '';
    for (const t of VIDEO_MIMES) {
      try { if (MediaRecorder.isTypeSupported(t)) return t; } catch (_) { /* next */ }
    }
    return '';
  }

  startTurntableVideo(duration = TURNTABLE_SECONDS) {
    this.startRecording('turntable', { duration });
  }

  startClipVideo(duration = CLIP_SECONDS) {
    this.startRecording('clip', { duration });
  }

  startPlayVideo(duration = PLAY_SECONDS) {
    this.startRecording('play', { duration });
  }

  startRecording(kind, { duration, clipId } = {}) {
    const s = this.state;
    if (s.recording && s.recording.active) { this.showToast('Already recording — one moment.', 2200); return; }
    if (s.building || s.playLoading) { this.showToast('Still forging — one moment.'); return; }
    const canvas = this.world.canvas;
    if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
      this.showToast('Video recording is not available in this browser. GLB export still works.', 4200);
      return;
    }

    let name = 'creature';
    let suffix = 'clip';
    let label = 'Clip';
    let subject = '';
    let prevFollow = this.world.follow;
    let clip = null;

    if (kind === 'play') {
      if (s.tab !== 'play' || s.view !== 'play' || !s.playAdapter) {
        this.showToast('Enter Play first — then record a play clip.'); return;
      }
      const rec = s.creatureRecipe || { name: s.playAdapter.recipe.name };
      name = rec.name || 'creature';
      suffix = 'play';
      label = 'Play clip';
      subject = name;
    } else {
      if (!(s.tab === 'model' || s.tab === 'animate' || s.tab === 'effects')) {
        this.showToast('Open the Model or Animate tab to record the creature.'); return;
      }
      if (s.empty || !s.adapter || !s.creatureRecipe) { this.showToast('Forge a creature first — then you can record it.'); return; }
      if (s.replay.active) { this.showToast('Wait for the build replay to finish, then record the video.'); return; }
      name = s.creatureRecipe.name || 'creature';
      subject = name;
      if (kind === 'turntable') {
        suffix = 'turntable';
        label = 'Turntable';
      } else {
        suffix = 'clip';
        clipId = clipId || s.activeClip || 'idle';
        clip = s.adapter.clipMap.get(clipId);
        if (!clip) { this.showToast('Pick an animation clip first.'); return; }
        label = clip.label;
      }
    }

    const mime = this.pickVideoMime();
    if (mime === null) { this.showToast('Video recording is not available in this browser.', 3800); return; }
    let stream;
    try {
      stream = canvas.captureStream(30);
    } catch (err) {
      this.showToast('Could not start video capture: ' + esc(err.message || String(err)), 3800);
      return;
    }
    let recorder;
    try {
      recorder = mime ? new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6000000 }) : new MediaRecorder(stream);
    } catch (err) {
      try { stream.getTracks().forEach((t) => t.stop()); } catch (_) { /* ignore */ }
      this.showToast('Could not start video recording: ' + esc(err.message || String(err)), 3800);
      return;
    }
    const usedMime = recorder.mimeType || mime || 'video/webm';
    const ext = /mp4/i.test(usedMime) ? 'mp4' : 'webm';
    const filename = `duskward-${this.slugify(name)}-${suffix}-${this.stamp()}.${ext}`;

    // prepare the studio stage: clean final view, no overlays, idle camera drift off
    if (kind !== 'play') {
      this.world.follow = false;
      s.adapter.applyStage('final', { skeleton: false, weights: false });
      s.toolbar = { skeleton: false, weights: false };
      s.adapter.idleForStudio();
      s.activeClip = 'idle';
      s.clipReturn = 0;
    }

    const chunks = [];
    const rec = {
      active: true, finishing: false, kind, t: 0, duration,
      label, name, subject, clipId: kind === 'clip' ? clipId : null,
      startAz: this.world.cam.az, prevFollow, prevSkeleton: false, prevWeights: false,
      stream, recorder, mime: usedMime, chunks, filename,
    };

    recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    recorder.onerror = (e) => {
      console.error('[export] recorder error', e);
      if (s.recording === rec) s.recording = null;
      try { stream.getTracks().forEach((t) => t.stop()); } catch (_) { /* ignore */ }
      this.hideRecBadge();
      if (kind !== 'play') this.world.follow = prevFollow;
      this.showToast('Video recording failed.', 3600);
    };
    recorder.onstop = () => {
      try { stream.getTracks().forEach((t) => t.stop()); } catch (_) { /* ignore */ }
      if (s.recording === rec) s.recording = null;
      if (kind !== 'play') { this.world.follow = prevFollow; this.applyFinalView(); }
      this.hideRecBadge();
      if (s.tab === 'model' || s.tab === 'animate') this.renderLeft();
      if (s.tab === 'play') this.renderStageChrome();
      const blob = new Blob(chunks, { type: rec.mime || 'video/webm' });
      if (!blob.size) { this.showToast('Video recording failed — no frames were captured.', 4000); return; }
      const mb = (blob.size / 1048576).toFixed(1);
      this.saveBlob(blob, rec.filename, `Duskward Studio — ${subject}`,
        `Video saved — <b>${esc(rec.filename)}</b> (${mb} MB)`);
    };

    s.recording = rec;
    if (kind === 'clip') this.selectClip(clipId);
    try {
      recorder.start(250);
    } catch (err) {
      s.recording = null;
      try { stream.getTracks().forEach((t) => t.stop()); } catch (_) { /* ignore */ }
      if (kind !== 'play') { this.world.follow = prevFollow; this.applyFinalView(); }
      this.showToast('Could not start video recording: ' + esc(err.message || String(err)), 3800);
      return;
    }
    this.updateRecBadge(rec);
    if (s.tab === 'model' || s.tab === 'animate') this.renderLeft();
    if (s.tab === 'play') this.renderStageChrome();
    this.showToast(`Recording ${kind === 'play' ? 'play clip' : `<b>${esc(label)}</b>`} — <b>${duration.toFixed(0)} s</b>…`, Math.min(3200, duration * 1000));
  }

  /** Called once per frame while a recording is running. */
  recordingFrame(dt) {
    const s = this.state, rec = s.recording;
    if (!rec || !rec.active) return;
    rec.t += dt;
    rec.frames = (rec.frames || 0) + 1;
    if (rec.kind === 'turntable' && s.adapter) {
      const prog = Math.max(0, Math.min(1, rec.t / rec.duration));
      const az = rec.startAz + prog * Math.PI * 2;
      this.world.cam.want.az = az;
      this.world.cam.az = az;
    } else if (rec.kind === 'clip' && s.adapter && rec.t < rec.duration && s.activeClip !== rec.clipId) {
      this.selectClip(rec.clipId);
    }
    this.updateRecBadge(rec);
  }

  updateRecBadge(rec) {
    const badge = this.$('#rec-badge');
    if (!badge) return;
    const left = Math.max(0, rec.duration - rec.t);
    const text = `REC · ${rec.label} · ${left.toFixed(1)} s`;
    if (badge.textContent !== text) badge.textContent = text;
    badge.classList.add('show');
  }

  hideRecBadge() {
    const badge = this.$('#rec-badge');
    if (!badge) return;
    badge.classList.remove('show');
    badge.textContent = '';
  }

  stopRecording() {
    const rec = this.state.recording;
    if (!rec || !rec.active) return;
    rec.active = false;
    if (rec.finishing) return;
    rec.finishing = true;
    const finish = () => {
      try {
        if (rec.recorder.state !== 'inactive') rec.recorder.stop();
        else rec.recorder.onstop?.();
      } catch (err) {
        console.error('[export] stop failed', err);
        if (this.state.recording === rec) this.state.recording = null;
        try { rec.stream.getTracks().forEach((t) => t.stop()); } catch (_) { /* ignore */ }
        this.hideRecBadge();
      }
    };
    // Let the last rendered frame reach the capture stream before stopping.
    setTimeout(finish, 220);
  }
}
