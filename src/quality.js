// Adaptive render quality: keeps motion smooth on slow devices.
// Tiers only change render cost (resolution, shadows, bloom, coat detail, particles).

export const QUALITY_ORDER = ['low', 'medium', 'high'];

export const QUALITY_LEVELS = {
  high: {
    label: 'High',
    pixelRatio: 2, shadows: true, shadowSize: 2048, bloom: true, fx: true, rays: true,
    coat: 'high', lod: 0, particles: 1,
  },
  medium: {
    label: 'Medium',
    pixelRatio: 1.35, shadows: true, shadowSize: 1024, bloom: false, fx: true, rays: true,
    coat: 'medium', lod: 1, particles: 0.6,
  },
  low: {
    label: 'Low',
    pixelRatio: 1, shadows: false, shadowSize: 512, bloom: false, fx: false, rays: false,
    coat: 'low', lod: 2, particles: 0.35,
  },
};

export const DEFAULT_QUALITY = QUALITY_LEVELS.high;

/** Pick a starting tier from the device hints (the adaptive controller refines it at runtime). */
export function detectStartTier(nav = typeof navigator !== 'undefined' ? navigator : {}) {
  const ua = String(nav.userAgent || '');
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const cores = Number(nav.hardwareConcurrency) || 0;
  const mem = Number(nav.deviceMemory) || 0;
  if ((cores && cores <= 2) || (mem && mem <= 1)) return 'low';
  if (mobile || (cores && cores <= 4) || (mem && mem <= 2)) return 'medium';
  return 'high';
}

/**
 * Watches the real frame time and steps the tier down when the frame rate drops.
 * Steps back up only after a long stable period, so it does not oscillate.
 */
export class AdaptiveQuality {
  constructor({ startTier = 'high', onChange = () => {} } = {}) {
    this.tier = QUALITY_LEVELS[startTier] ? startTier : 'high';
    this.auto = true;
    this.onChange = onChange;
    this.frameMs = 16.7;
    this.fps = 60;
    this.acc = 0;
    this.frames = 0;
    this.bad = 0;
    this.good = 0;
    this.warmup = 2.5;
  }

  /** Ignore the next `seconds` of frames (mode switches, big builds). */
  reset(seconds = 1.5) {
    this.warmup = Math.max(this.warmup, seconds);
    this.bad = 0;
    this.good = 0;
    this.acc = 0;
    this.frames = 0;
  }

  setMode(mode, startTier) {
    if (mode === 'auto') {
      this.auto = true;
      const t = QUALITY_LEVELS[startTier] ? startTier : this.tier;
      this.tier = t;
      this.warmup = 1.5; this.bad = 0; this.good = 0;
      this.onChange(t, 'init');
      return;
    }
    if (!QUALITY_LEVELS[mode]) return;
    this.auto = false;
    const changed = this.tier !== mode;
    this.tier = mode;
    this.warmup = 1.5; this.bad = 0; this.good = 0;
    this.onChange(mode, changed ? 'mode' : 'init');
  }

  /** Feed the real (unclamped) frame time in seconds. */
  sample(dt) {
    if (!(dt > 0) || dt > 1) return;
    this.warmup = Math.max(0, this.warmup - dt);
    this.frameMs += (dt * 1000 - this.frameMs) * 0.05;
    this.acc += dt;
    this.frames++;
    if (this.acc < 1) return;
    this.fps = this.frames / this.acc;
    this.acc = 0;
    this.frames = 0;
    if (!this.auto || this.warmup > 0) return;
    if (this.fps < 30) { this.bad++; this.good = 0; }
    else if (this.fps > 55) { this.good++; this.bad = 0; }
    else { this.bad = 0; this.good = 0; }
    const idx = QUALITY_ORDER.indexOf(this.tier);
    if (this.bad >= 2 && idx > 0) {
      this.bad = 0; this.good = -8; // wait longer before stepping up again
      this.tier = QUALITY_ORDER[idx - 1];
      this.warmup = 2;
      this.onChange(this.tier, 'auto-down');
    } else if (this.good >= 6 && idx < QUALITY_ORDER.length - 1) {
      this.good = 0; this.bad = 0;
      this.tier = QUALITY_ORDER[idx + 1];
      this.warmup = 2;
      this.onChange(this.tier, 'auto-up');
    }
  }
}
