import * as THREE from 'three';
import { clamp, hashString, mulberry32 } from './custom/utils.js';

// Canvas coat textures: fur, hair, feathers, scales, chitin and metal, plus pattern overlays.
// Textures are cached by surface + colours + pattern, so preview rebuilds stay cheap.

const CACHE = new Map();
const CACHE_MAX = 16;
const BASE_SIZE = 512;

function textureSize() {
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  if (!nav) return BASE_SIZE;
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(String(nav.userAgent || ''));
  const mem = Number(nav.deviceMemory) || 0;
  return (mobile || (mem && mem <= 2)) ? 256 : BASE_SIZE;
}
const normColor = (v) => String(v || '').trim().toLowerCase();
const noopGrad = { addColorStop() {} };
const noopCtx = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: '', globalAlpha: 1,
  beginPath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, bezierCurveTo() {},
  arc() {}, ellipse() {}, fill() {}, stroke() {}, fillRect() {},
  createLinearGradient() { return noopGrad; }, createRadialGradient() { return noopGrad; },
};

function parseHex(hex, fallback = [138, 106, 74]) {
  const s = String(hex || '').trim();
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s);
  if (!m) return fallback.slice();
  let h = m[1];
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const shade = (c, k) => [clamp(c[0] * k, 0, 255), clamp(c[1] * k, 0, 255), clamp(c[2] * k, 0, 255)];
const css = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;

function strokeHair(ctx, bump, x, y, len, lean, lw, tone, alpha) {
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + lean * 0.4, y + len * 0.55, x + lean, y + len);
    ctx.stroke();
  };
  ctx.strokeStyle = css(tone, alpha);
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  path();
  if (!bump) return;
  bump.strokeStyle = `rgba(255,255,255,${Math.min(0.85, alpha * 0.9)})`;
  bump.lineWidth = lw;
  bump.lineCap = 'round';
  bump.beginPath();
  bump.moveTo(x, y);
  bump.quadraticCurveTo(x + lean * 0.4, y + len * 0.55, x + lean, y + len);
  bump.stroke();
}

function drawFur(ctx, bump, w, h, R, base) {
  for (let i = 0; i < 26; i++) {
    const x = R() * w, y = R() * h, r = 34 + R() * 64;
    const tone = R() < 0.5 ? shade(base, 1.16) : shade(base, 0.8);
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, css(tone, 0.24));
    g.addColorStop(1, css(tone, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 1500; i++) {
    const x = R() * w, y = R() * h;
    const len = 9 + R() * 19;
    const lean = (R() - 0.5) * 11;
    const tone = R() < 0.5 ? shade(base, 1.22 + R() * 0.34) : shade(base, 0.52 + R() * 0.26);
    strokeHair(ctx, bump, x, y, len, lean, 1.1 + R() * 1.7, tone, 0.28 + R() * 0.4);
  }
}

function drawHair(ctx, bump, w, h, R, base) {
  for (let i = 0; i < 12; i++) {
    const x = R() * w, y = R() * h, r = 50 + R() * 70;
    const g = ctx.createLinearGradient(x - r, y, x + r, y + r * 0.4);
    g.addColorStop(0, css(shade(base, 1.22), 0.22));
    g.addColorStop(0.5, css(shade(base, 0.78), 0.14));
    g.addColorStop(1, css(shade(base, 1.1), 0.2));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 820; i++) {
    const x = R() * w, y = R() * h;
    const len = 26 + R() * 54;
    const lean = (R() - 0.5) * 13;
    const glossy = R() < 0.16;
    const tone = glossy ? mix(base, [255, 255, 255], 0.45) : R() < 0.5 ? shade(base, 1.3 + R() * 0.32) : shade(base, 0.46 + R() * 0.26);
    strokeHair(ctx, bump, x, y, len, lean, 0.8 + R() * 1.5, tone, glossy ? 0.4 : 0.3 + R() * 0.35);
  }
}

function drawFeathers(ctx, bump, w, h, R, base) {
  const rows = 8, cols = 8;
  const cw = w / cols, ch = h / rows;
  const featherPath = (x, y) => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + cw * 0.44, y + ch * 0.18, x + cw * 0.38, y + ch * 0.86, x, y + ch);
    ctx.bezierCurveTo(x - cw * 0.38, y + ch * 0.86, x - cw * 0.44, y + ch * 0.18, x, y);
    ctx.closePath();
  };
  for (let r = -1; r <= rows; r++) {
    for (let c = -1; c <= cols; c++) {
      const x = (c + (r % 2 ? 0.5 : 0)) * cw + cw * 0.5;
      const y = r * ch - ch * 0.22;
      const tone = mix(base, R() < 0.5 ? [255, 255, 255] : [0, 0, 0], 0.06 + R() * 0.14);
      const grad = ctx.createLinearGradient(x, y, x, y + ch);
      grad.addColorStop(0, css(shade(tone, 0.72)));
      grad.addColorStop(0.55, css(tone));
      grad.addColorStop(1, css(shade(tone, 1.22)));
      ctx.fillStyle = grad;
      featherPath(x, y);
      ctx.fill();
      ctx.strokeStyle = css(shade(base, 0.38), 0.6);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.strokeStyle = css(shade(base, 0.58), 0.72);
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(x, y + ch * 0.08);
      ctx.lineTo(x, y + ch * 0.82);
      ctx.stroke();
      ctx.strokeStyle = css(shade(base, 0.5), 0.35);
      ctx.lineWidth = 1;
      for (let b = 1; b <= 4; b++) {
        const yy = y + ch * (0.16 + b * 0.15);
        const spread = cw * (0.18 + b * 0.035);
        ctx.beginPath();
        ctx.moveTo(x, yy);
        ctx.lineTo(x + spread, yy - ch * 0.12);
        ctx.moveTo(x, yy);
        ctx.lineTo(x - spread, yy - ch * 0.12);
        ctx.stroke();
      }
      bump.fillStyle = css(shade(tone, 1.35), 0.85);
      bump.beginPath();
      bump.ellipse(x, y + ch * 0.5, cw * 0.34, ch * 0.42, 0, 0, Math.PI * 2);
      bump.fill();
      bump.strokeStyle = 'rgba(30,30,30,0.55)';
      bump.lineWidth = 2;
      bump.stroke();
    }
  }
}

function drawScales(ctx, bump, w, h, R, base) {
  const cell = 32;
  const rows = Math.round(h / cell), cols = Math.round(w / (cell * 1.15));
  const cw = w / cols, ch = h / rows;
  for (let r = -1; r <= rows; r++) {
    for (let c = -1; c <= cols; c++) {
      const x = (c + (r % 2 ? 0.5 : 0)) * cw + cw * 0.5;
      const y = r * ch + ch * 0.5;
      const tone = shade(base, 1.02 + R() * 0.24);
      const grad = ctx.createRadialGradient(x, y - ch * 0.28, 1, x, y, ch);
      grad.addColorStop(0, css(shade(tone, 1.3)));
      grad.addColorStop(0.62, css(tone));
      grad.addColorStop(1, css(shade(base, 0.42)));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(x, y, cw * 0.55, ch * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = css(shade(base, 0.32), 0.65);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.24)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(x, y - ch * 0.08, cw * 0.4, ch * 0.5, 0, Math.PI * 1.08, Math.PI * 1.94);
      ctx.stroke();
      bump.fillStyle = css(shade(tone, 1.25), 0.8);
      bump.beginPath();
      bump.ellipse(x, y, cw * 0.46, ch * 0.62, 0, 0, Math.PI * 2);
      bump.fill();
      bump.strokeStyle = 'rgba(25,25,25,0.6)';
      bump.lineWidth = 2;
      bump.stroke();
    }
  }
}

function drawChitin(ctx, bump, w, h, R, base) {
  const bands = 6;
  const bh = h / bands;
  for (let i = 0; i < bands; i++) {
    const y0 = i * bh;
    const grad = ctx.createLinearGradient(0, y0, 0, y0 + bh);
    grad.addColorStop(0, css(shade(base, 0.58)));
    grad.addColorStop(0.3, css(shade(base, 1.2)));
    grad.addColorStop(0.72, css(shade(base, 0.98)));
    grad.addColorStop(1, css(shade(base, 0.46)));
    ctx.fillStyle = grad;
    ctx.fillRect(0, y0, w, bh);
    ctx.strokeStyle = css(shade(base, 0.3), 0.75);
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, y0 + 0.5);
    ctx.lineTo(w, y0 + 0.5);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, y0 + bh * 0.22);
    ctx.quadraticCurveTo(w * 0.5, y0 + bh * 0.12, w, y0 + bh * 0.22);
    ctx.stroke();
    const bgrad = bump.createLinearGradient(0, y0, 0, y0 + bh);
    bgrad.addColorStop(0, 'rgba(255,255,255,0.65)');
    bgrad.addColorStop(0.25, 'rgba(255,255,255,0.2)');
    bgrad.addColorStop(0.9, 'rgba(0,0,0,0.25)');
    bgrad.addColorStop(1, 'rgba(0,0,0,0.6)');
    bump.fillStyle = bgrad;
    bump.fillRect(0, y0, w, bh);
  }
  for (let i = 0; i < 260; i++) {
    const x = R() * w, y = R() * h, r = 1 + R() * 2.2;
    ctx.fillStyle = css(shade(base, R() < 0.5 ? 0.55 : 1.3), 0.14);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMetal(ctx, bump, w, h, R, base) {
  ctx.fillStyle = css(base);
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 240; i++) {
    const x = R() * w, y = R() * h, len = 50 + R() * 240, dy = (R() - 0.5) * 4;
    const tone = shade(base, 0.72 + R() * 0.58);
    const alpha = 0.16 + R() * 0.24;
    const lw = 0.7 + R() * 1.7;
    ctx.strokeStyle = css(tone, alpha);
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + dy);
    ctx.stroke();
    bump.strokeStyle = `rgba(255,255,255,${alpha * 0.9})`;
    bump.lineWidth = lw;
    bump.beginPath();
    bump.moveTo(x, y);
    bump.lineTo(x + len, y + dy);
    bump.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const x = R() * w, y = R() * h, len = 8 + R() * 42, ang = R() * Math.PI;
    ctx.strokeStyle = R() < 0.5 ? 'rgba(255,255,255,0.24)' : 'rgba(0,0,0,0.26)';
    ctx.lineWidth = 0.8 + R();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  for (let i = 0; i < 1600; i++) {
    const x = R() * w, y = R() * h;
    ctx.fillStyle = `rgba(${R() < 0.5 ? 255 : 0},${R() < 0.5 ? 255 : 0},${R() < 0.5 ? 255 : 0},0.05)`;
    ctx.fillRect(x, y, 1.4, 1.4);
  }
}

function drawPattern(ctx, w, h, pattern, accent, base, R) {
  if (!pattern || pattern === 'none') return;
  ctx.save();
  const wrap = (x, y, r, draw) => {
    for (const ox of [0, -w, w]) {
      for (const oy of [0, -h, h]) {
        if (x + ox + r < 0 || x + ox - r > w || y + oy + r < 0 || y + oy - r > h) continue;
        draw(x + ox, y + oy);
      }
    }
  };
  if (pattern === 'stripes') {
    ctx.fillStyle = css(accent, 0.86);
    for (let x = -w; x < w * 2; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 23, 0);
      ctx.lineTo(x + 23 - 26, h);
      ctx.lineTo(x - 26, h);
      ctx.closePath();
      ctx.fill();
    }
  } else if (pattern === 'spots') {
    ctx.fillStyle = css(accent, 0.9);
    const pts = [[18, 24], [64, 14], [100, 36], [36, 64], [84, 74], [16, 100], [60, 104], [108, 98], [112, 60], [44, 40], [132, 52], [144, 84], [128, 120], [8, 54], [74, 132], [104, 12]];
    for (const [px, py] of pts) {
      const x = px * 4, y = py * 4, r = 26 + ((x * y) % 36);
      wrap(x % w, y % h, r, (cx, cy) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  } else if (pattern === 'belly') {
    const top = ctx.createLinearGradient(0, 0, 0, h * 0.34);
    top.addColorStop(0, css(accent, 0.92));
    top.addColorStop(1, css(accent, 0));
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, w, h * 0.34);
    const bot = ctx.createLinearGradient(0, h, 0, h * 0.66);
    bot.addColorStop(0, css(accent, 0.92));
    bot.addColorStop(1, css(accent, 0));
    ctx.fillStyle = bot;
    ctx.fillRect(0, h * 0.66, w, h * 0.34);
  } else if (pattern === 'gradient') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, css(shade(base, 0.5), 0.55));
    g.addColorStop(0.5, css(accent, 0));
    g.addColorStop(1, css(accent, 0.62));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else if (pattern === 'rosettes') {
    ctx.strokeStyle = css(accent, 0.92);
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const cx = R() * w, cy = R() * h, r = 22 + R() * 22;
      ctx.lineWidth = 6 + R() * 5;
      const start = R() * Math.PI * 2;
      const arcs = [];
      for (let k = 0; k < 3; k++) arcs.push(start + k * (Math.PI * 2 / 3) + 0.2);
      wrap(cx, cy, r + 6, (ox, oy) => {
        for (const a0 of arcs) {
          ctx.beginPath();
          ctx.arc(ox, oy, r, a0, a0 + 1.3);
          ctx.stroke();
        }
        ctx.fillStyle = css(shade(base, 0.68), 0.36);
        ctx.beginPath();
        ctx.arc(ox, oy, r * 0.5, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  } else if (pattern === 'patches') {
    ctx.fillStyle = css(accent, 0.88);
    for (let i = 0; i < 8; i++) {
      const cx = R() * w, cy = R() * h;
      const blobs = [];
      for (let k = 0; k < 4; k++) {
        const a = R() * Math.PI * 2, d = 12 + R() * 34;
        blobs.push([Math.cos(a) * d, Math.sin(a) * d, 26 + R() * 22, 22 + R() * 20, R() * Math.PI]);
      }
      wrap(cx, cy, 96, (ox, oy) => {
        ctx.beginPath();
        for (const [dx, dy, rx, ry, rot] of blobs) {
          ctx.moveTo(ox + dx + 34, oy + dy);
          ctx.ellipse(ox + dx, oy + dy, rx, ry, rot, 0, Math.PI * 2);
        }
        ctx.fill();
      });
    }
  } else if (pattern === 'socks') {
    const g = ctx.createLinearGradient(0, h * 0.73, 0, h * 0.85);
    g.addColorStop(0, css(accent, 0));
    g.addColorStop(0.45, css(accent, 0.95));
    g.addColorStop(1, css(accent, 0.98));
    ctx.fillStyle = g;
    ctx.fillRect(0, h * 0.73, w, h * 0.27);
    ctx.fillStyle = css(accent, 0.95);
    for (let x = 0; x <= w; x += 32) {
      ctx.beginPath();
      ctx.arc(x + 16, h * 0.78, 16, Math.PI, 0);
      ctx.fill();
    }
  }
  ctx.restore();
}

const SURFACE_DRAW = {
  fur: drawFur, hair: drawHair, feathers: drawFeathers,
  scales: drawScales, chitin: drawChitin, metal: drawMetal,
};

export function coatTexture({ surface = 'smooth', color = '#8a6a4a', accent = '#efe0bd', pattern = 'none', bump = true } = {}) {
  const surf = surface === 'none' ? 'smooth' : String(surface || 'smooth');
  const pat = pattern || 'none';
  const draw = SURFACE_DRAW[surf];
  if (!draw && pat === 'none') return null;
  if (typeof document === 'undefined') return null;
  const size = textureSize();
  const wantBump = !!(bump && draw);
  const key = `${surf}|${normColor(color)}|${normColor(accent)}|${pat}|${size}|${wantBump ? 1 : 0}`;
  const hit = CACHE.get(key);
  if (hit) {
    CACHE.delete(key);
    CACHE.set(key, hit);
    return hit;
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return null;
    const k = size / BASE_SIZE;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    const w = BASE_SIZE, h = BASE_SIZE;
    const base = parseHex(color);
    const acc = parseHex(accent, [32, 32, 32]);
    ctx.fillStyle = css(base);
    ctx.fillRect(0, 0, w, h);
    let bumpCanvas = null, bctx = null;
    if (wantBump) {
      bumpCanvas = document.createElement('canvas');
      bumpCanvas.width = size; bumpCanvas.height = size;
      bctx = bumpCanvas.getContext && bumpCanvas.getContext('2d');
      if (!bctx) { bumpCanvas = null; } else {
        bctx.setTransform(k, 0, 0, k, 0, 0);
        bctx.fillStyle = 'rgb(96,96,96)';
        bctx.fillRect(0, 0, w, h);
      }
    }
    if (draw) draw(ctx, bctx || noopCtx, w, h, mulberry32((hashString(key) + 7) >>> 0), base);
    drawPattern(ctx, w, h, pat, acc, base, mulberry32((hashString(key) + 131) >>> 0));
    const map = new THREE.CanvasTexture(canvas);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    map.needsUpdate = true;
    map.userData.cached = true;
    let bumpMap = null;
    if (bumpCanvas && bctx) {
      bumpMap = new THREE.CanvasTexture(bumpCanvas);
      bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
      bumpMap.anisotropy = 4;
      bumpMap.needsUpdate = true;
      bumpMap.userData.cached = true;
    }
    const entry = { map, bump: bumpMap };
    CACHE.set(key, entry);
    while (CACHE.size > CACHE_MAX) {
      const oldestKey = CACHE.keys().next().value;
      const old = CACHE.get(oldestKey);
      CACHE.delete(oldestKey);
      old?.map?.dispose?.();
      old?.bump?.dispose?.();
    }
    return entry;
  } catch (err) {
    return null;
  }
}
