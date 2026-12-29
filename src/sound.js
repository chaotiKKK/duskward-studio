let ctx = null;
let muted = false;
export function setMuted(v) { muted = !!v; }
export function isMuted() { return muted; }
export function toggleMuted() { muted = !muted; return muted; }
function getCtx() {
  if (ctx) return ctx;
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
  return ctx;
}

export function playBeep(freq = 440, dur = 0.06, vol = 0.05, type = 'square') {
  if (muted) return;
  const c = getCtx();
  if (!c) return;
  try {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.value = vol;
    o.connect(g); g.connect(c.destination);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.stop(c.currentTime + dur);
  } catch (e) { /* ignore */ }
}

export function stepSound() { playBeep(180, 0.04, 0.03, 'triangle'); }
export function jumpSound() { playBeep(520, 0.1, 0.06, 'sine'); }
export function attackSound(power = 1) { playBeep(260, 0.08, 0.04 + 0.04 * power, 'sawtooth'); }