import { SUGGESTIONS, parsePrompt, levelFromPreset } from './creatures/recipe.js';
import { PUBLIC_URL } from './constants.js';

const CREATURE_POOL = SUGGESTIONS.filter((p) => parsePrompt(p).kind === 'creature');
const LEVEL_POOL = ['sunset', 'moonlit', 'dawn', 'snow', 'autumn'];
const BEST_KEY = 'duskward-best-times';
const DAILY_KEY = 'duskward-daily';

const pad = (n) => String(n).padStart(2, '0');

export function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function formatDailyDate(dateKey) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || ''));
  if (!m) return String(dateKey || '');
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  try {
    return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  } catch (_) {
    return dateKey;
  }
}

function dateHash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Same date -> same creature and level on every device.
export function getDailyChallenge(dateKey = todayKey()) {
  const h = dateHash('duskward-daily:' + dateKey);
  const creaturePrompt = CREATURE_POOL[h % CREATURE_POOL.length];
  const levelPreset = LEVEL_POOL[Math.floor(h / 97) % LEVEL_POOL.length];
  const rec = parsePrompt(creaturePrompt);
  const level = levelFromPreset(levelPreset);
  return {
    date: dateKey,
    creaturePrompt,
    creatureName: rec.name,
    levelPreset,
    levelName: level.name,
  };
}

// Stable identity for a recipe, so two wordings of the same animal share a record.
export function creatureKey(rec) {
  if (!rec) return '';
  const mood = rec.mood || '';
  if (rec.source === 'custom') return `custom:${rec.custom}:${rec.palette || ''}:${rec.options?.size || ''}:${mood}`;
  const o = rec.options || {};
  return `lib:${rec.species || 'unknown'}:${o.variant || ''}:${o.age || ''}:${o.sex || ''}:${o.overrides?.size ?? ''}:${mood}`;
}

export function bestKey(creature, levelPreset) {
  return `${creatureKey(creature)}||${levelPreset || 'sunset'}`;
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const v = JSON.parse(raw);
    return v && typeof v === 'object' ? v : fallback;
  } catch (_) {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (_) {
    return false;
  }
}

export function getBest(creature, levelPreset) {
  const all = readJson(BEST_KEY, {});
  const entry = all[bestKey(creature, levelPreset)];
  if (!entry || !Number.isFinite(entry.time)) return null;
  return entry;
}

export function saveBest(creature, levelPreset, time, date = todayKey()) {
  const key = bestKey(creature, levelPreset);
  const all = readJson(BEST_KEY, {});
  const prev = all[key] && Number.isFinite(all[key].time) ? all[key] : null;
  const entry = { time, date, name: creature?.name || '' };
  if (!prev || time < prev.time) {
    all[key] = entry;
    writeJson(BEST_KEY, all);
    return { best: entry, previous: prev, improved: true };
  }
  return { best: prev, previous: prev, improved: false };
}

export function getDailyResult(dateKey = todayKey()) {
  const rec = readJson(DAILY_KEY, null);
  if (!rec || rec.date !== dateKey || !Number.isFinite(rec.time)) return null;
  return rec;
}

export function saveDailyResult(dateKey, { time, creaturePrompt, levelPreset, total }) {
  const prev = getDailyResult(dateKey);
  const result = { date: dateKey, time, creaturePrompt, levelPreset, total };
  if (!prev || time < prev.time) {
    writeJson(DAILY_KEY, result);
    return { result, previous: prev, improved: true };
  }
  return { result: prev, previous: prev, improved: false };
}

export function buildShareUrl({ prompt = '', preset = '', daily = '' } = {}) {
  let base = PUBLIC_URL;
  try {
    const loc = window.location;
    const host = (loc.hostname || '').toLowerCase();
    const isLocal = !host || host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host === '::1' || host === '[::1]';
    if ((loc.protocol === 'https:' || loc.protocol === 'http:') && !isLocal) base = `${loc.origin}${loc.pathname}`;
  } catch (_) { /* use the public URL */ }
  const parts = [];
  if (prompt) parts.push(`p=${encodeURIComponent(prompt)}`);
  if (preset) parts.push(`l=${encodeURIComponent(preset)}`);
  if (daily) parts.push(`d=${encodeURIComponent(daily)}`);
  return parts.length ? `${base}#${parts.join('&')}` : base;
}

export function dailyCaption({ daily, creatureName, time, total, url }) {
  const label = formatDailyDate(daily.date);
  const n = total || 8;
  return `🌙 Duskward Studio Daily Challenge — ${label}\n${creatureName} in ${daily.levelName}: ${n}/${n} rune shards in ${time.toFixed(1)} s ⏱️\nCan you beat my time? Play free in the browser, on Windows and on Android:\n${url}\n#indiedev #gamedev #3d`;
}

// ------------------------------------------------------------------ result card (1080 x 1350)
function roundRect(g, x, y, w, h, r) {
  if (typeof g.roundRect === 'function') {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    return;
  }
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

function fitFont(g, text, maxWidth, size, weight, family) {
  let s = size;
  do {
    g.font = `${weight} ${s}px ${family}`;
    if (g.measureText(text).width <= maxWidth) break;
    s -= 2;
  } while (s > 24);
  return s;
}

function drawCover(g, img, x, y, w, h) {
  const sw = img && (img.width || img.videoWidth);
  const sh = img && (img.height || img.videoHeight);
  if (!sw || !sh) return false;
  const scale = Math.max(w / sw, h / sh);
  const cw = w / scale, ch = h / scale;
  const sx = (sw - cw) / 2, sy = (sh - ch) / 2;
  g.drawImage(img, sx, sy, cw, ch, x, y, w, h);
  return true;
}

export function createDailyCard({ dateLabel, creatureName, levelName, time, total, bestTime, url, sceneCanvas }) {
  const W = 1080, H = 1350;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const FONT = '"Inter Variable", Inter, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
  const padX = 64;
  const innerW = W - padX * 2;

  // background
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1a1109');
  bg.addColorStop(0.45, '#0c0d11');
  bg.addColorStop(1, '#08090c');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(930, 40, 10, 930, 40, 640);
  glow.addColorStop(0, 'rgba(255,122,47,0.42)');
  glow.addColorStop(1, 'rgba(255,122,47,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);

  // brand row
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  g.beginPath();
  g.arc(padX + 20, 88, 18, 0, Math.PI * 2);
  g.fillStyle = '#ff7a2f';
  g.fill();
  g.fillStyle = '#eef0f5';
  g.font = `700 27px ${FONT}`;
  g.fillText('DUSKWARD STUDIO', padX + 52, 97);

  // tag pill (right)
  g.font = `700 21px ${FONT}`;
  const tag = 'DAILY CHALLENGE';
  const tw = g.measureText(tag).width + 44;
  const tx = W - padX - tw;
  roundRect(g, tx, 62, tw, 50, 25);
  g.fillStyle = 'rgba(255,122,47,0.16)';
  g.fill();
  g.strokeStyle = 'rgba(255,170,102,0.55)';
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = '#ffc28f';
  g.fillText(tag, tx + 22, 95);

  // scene window
  const sx = padX, sy = 166, sw = innerW, sh = 552;
  g.save();
  roundRect(g, sx, sy, sw, sh, 34);
  g.clip();
  const sceneGrad = g.createLinearGradient(sx, sy, sx + sw, sy + sh);
  sceneGrad.addColorStop(0, '#2c1c12');
  sceneGrad.addColorStop(1, '#10131b');
  g.fillStyle = sceneGrad;
  g.fillRect(sx, sy, sw, sh);
  let drew = false;
  if (sceneCanvas) {
    try { drew = drawCover(g, sceneCanvas, sx, sy, sw, sh); } catch (_) { drew = false; }
  }
  if (!drew) {
    g.fillStyle = 'rgba(255,255,255,0.06)';
    g.beginPath();
    g.arc(sx + sw * 0.72, sy + sh * 0.42, 120, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.04)';
    g.beginPath();
    g.moveTo(sx, sy + sh);
    g.lineTo(sx + sw * 0.24, sy + sh * 0.62);
    g.lineTo(sx + sw * 0.48, sy + sh * 0.86);
    g.lineTo(sx + sw * 0.7, sy + sh * 0.54);
    g.lineTo(sx + sw, sy + sh * 0.9);
    g.lineTo(sx + sw, sy + sh);
    g.closePath();
    g.fill();
  }
  // soft fade at the bottom of the scene window
  const fade = g.createLinearGradient(0, sy + sh - 150, 0, sy + sh);
  fade.addColorStop(0, 'rgba(8,9,12,0)');
  fade.addColorStop(1, 'rgba(8,9,12,0.72)');
  g.fillStyle = fade;
  g.fillRect(sx, sy + sh - 150, sw, 150);
  g.restore();
  g.strokeStyle = 'rgba(255,255,255,0.10)';
  g.lineWidth = 2;
  roundRect(g, sx, sy, sw, sh, 34);
  g.stroke();

  // date overline
  g.fillStyle = '#ffb066';
  g.font = `700 23px ${FONT}`;
  try { g.letterSpacing = '3px'; } catch (_) { /* ignore */ }
  g.fillText(`${String(dateLabel || '').toUpperCase()}  ·  RUNE SHARD HUNT`, padX, 786);
  try { g.letterSpacing = '0px'; } catch (_) { /* ignore */ }

  // creature + level
  g.fillStyle = '#ffffff';
  fitFont(g, creatureName || 'Creature', innerW, 82, 800, FONT);
  g.fillText(creatureName || 'Creature', padX, 866);
  g.fillStyle = '#b3bac9';
  fitFont(g, `in ${levelName || 'the ruins'}`, innerW, 40, 500, FONT);
  g.fillText(`in ${levelName || 'the ruins'}`, padX, 920);

  // divider
  g.strokeStyle = 'rgba(255,255,255,0.10)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(padX, 962);
  g.lineTo(W - padX, 962);
  g.stroke();

  // time block (left)
  g.fillStyle = '#8a92a6';
  g.font = `700 22px ${FONT}`;
  try { g.letterSpacing = '3px'; } catch (_) { /* ignore */ }
  g.fillText('TIME', padX, 1018);
  try { g.letterSpacing = '0px'; } catch (_) { /* ignore */ }
  g.fillStyle = '#ffb066';
  const timeText = `${Number(time || 0).toFixed(1)} s`;
  fitFont(g, timeText, 500, 128, 800, FONT);
  g.fillText(timeText, padX - 4, 1124);

  // shards block (right)
  const rx = 648;
  g.fillStyle = '#8a92a6';
  g.font = `700 22px ${FONT}`;
  try { g.letterSpacing = '3px'; } catch (_) { /* ignore */ }
  g.fillText('SHARDS', rx, 1018);
  g.fillStyle = '#ffe3c2';
  g.font = `700 58px ${FONT}`;
  g.fillText(`${total || 8} / ${total || 8}`, rx, 1084);
  if (Number.isFinite(bestTime)) {
    g.fillStyle = '#8a92a6';
    g.font = `700 22px ${FONT}`;
    g.fillText('PERSONAL BEST', rx, 1134);
    g.fillStyle = '#dde2ee';
    g.font = `700 34px ${FONT}`;
    g.fillText(`${bestTime.toFixed(1)} s`, rx, 1176);
  }
  try { g.letterSpacing = '0px'; } catch (_) { /* ignore */ }

  // footer bar
  roundRect(g, padX, 1208, innerW, 92, 26);
  g.fillStyle = 'rgba(255,255,255,0.05)';
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.10)';
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = '#eef0f5';
  g.font = `700 26px ${FONT}`;
  g.fillText('Play free · Windows · Android · Web', padX + 28, 1248);
  g.fillStyle = '#98a0b3';
  const shown = String(url || '').split('#')[0].split('?')[0].replace(/^https?:\/\//, '').replace(/\/$/, '');
  fitFont(g, shown, innerW - 28 - 110, 22, 500, FONT);
  g.fillText(shown, padX + 28, 1280);
  // play badge
  g.beginPath();
  g.arc(W - padX - 52, 1254, 26, 0, Math.PI * 2);
  g.fillStyle = '#ff7a2f';
  g.fill();
  g.beginPath();
  g.moveTo(W - padX - 59, 1240);
  g.lineTo(W - padX - 39, 1254);
  g.lineTo(W - padX - 59, 1268);
  g.closePath();
  g.fillStyle = '#160b04';
  g.fill();

  return c;
}
