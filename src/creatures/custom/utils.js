import * as THREE from 'three';

// ---------------------------------------------------------------- deterministic random
export function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

// ---------------------------------------------------------------- canvas textures
export function canvasTexture(w, h, draw, { repeat = [1, 1], srgb = true, wrap = true, aniso = 4 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

function valueNoise(seed) {
  const R = mulberry32(seed);
  const g = new Float32Array(256 * 256);
  for (let i = 0; i < g.length; i++) g[i] = R();
  const at = (x, y) => g[((y & 255) << 8) | (x & 255)];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  };
}

/** Organic reptile scale pattern. Kept light enough that per-vertex colours drive the palette. */
export function makeScaleTexture({ seed = 7, base = '#b9b3a8', cell = 26, repeat = [1, 1] } = {}) {
  return canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    const R = mulberry32(seed);
    const rows = Math.round(h / cell), cols = Math.round(w / (cell * 1.15));
    const cw = w / cols, ch = h / rows;
    for (let r = 0; r < rows + 1; r++) {
      for (let c = -1; c < cols + 1; c++) {
        const x = (c + (r % 2 ? 0.5 : 0)) * cw;
        const y = r * ch;
        const grad = ctx.createRadialGradient(x, y - ch * 0.25, 1, x, y, ch * 0.95);
        const light = 210 + Math.floor(R() * 38);
        grad.addColorStop(0, `rgba(${light},${light},${light - 6},0.92)`);
        grad.addColorStop(0.62, `rgba(${Math.floor(light * 0.8)},${Math.floor(light * 0.8)},${Math.floor(light * 0.77)},0.86)`);
        grad.addColorStop(1, 'rgba(34,30,28,0.95)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(x, y, cw * 0.52, ch * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
        // tiny highlight on the upper edge
        ctx.strokeStyle = 'rgba(255,250,238,0.26)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(x, y - ch * 0.08, cw * 0.4, ch * 0.5, 0, Math.PI * 1.08, Math.PI * 1.94);
        ctx.stroke();
      }
    }
    // micro grain
    const img = ctx.getImageData(0, 0, w, h);
    const noise = valueNoise(seed * 13 + 5);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const n = (noise(x * 0.08, y * 0.08) - 0.5) * 20;
        img.data[i] = clamp(img.data[i] + n, 0, 255);
        img.data[i + 1] = clamp(img.data[i + 1] + n, 0, 255);
        img.data[i + 2] = clamp(img.data[i + 2] + n, 0, 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  }, { repeat });
}

/** Rusted, painted metal with scratches, grit, grime and worn edges. */
export function makeMetalTexture({ seed = 11, base = '#8e4324', dark = '#35231c', patina = '#3f6a63', accent = '#b97a3c', repeat = [1, 1] } = {}) {
  return canvasTexture(512, 512, (ctx, w, h) => {
    const noise = valueNoise(seed * 7 + 3);
    const img = ctx.createImageData(w, h);
    const cBase = new THREE.Color(base), cDark = new THREE.Color(dark), cPat = new THREE.Color(patina), cAcc = new THREE.Color(accent);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const n1 = noise(x * 0.025, y * 0.025);
        const n2 = noise(x * 0.09 + 20, y * 0.09 + 4);
        const n3 = noise(x * 0.31 + 60, y * 0.31 + 11);
        let t = clamp((n1 - 0.28) * 1.8, 0, 1);
        let r = lerp(cDark.r, cBase.r, t) * (0.72 + 0.5 * n2) * (0.88 + 0.24 * n3);
        let g = lerp(cDark.g, cBase.g, t) * (0.72 + 0.5 * n2) * (0.88 + 0.24 * n3);
        let b = lerp(cDark.b, cBase.b, t) * (0.72 + 0.5 * n2) * (0.88 + 0.24 * n3);
        const pat = smoothstep(0.67, 0.8, noise(x * 0.04 + 80, y * 0.04 + 31)) * 0.65;
        r = lerp(r, cPat.r, pat); g = lerp(g, cPat.g, pat); b = lerp(b, cPat.b, pat);
        const acc = smoothstep(0.78, 0.9, noise(x * 0.018 + 7, y * 0.018 + 90)) * 0.45;
        r = lerp(r, cAcc.r, acc); g = lerp(g, cAcc.g, acc); b = lerp(b, cAcc.b, acc);
        // convert linear-ish values to display space
        img.data[i] = clamp(Math.pow(r, 1 / 2.2) * 255, 0, 255);
        img.data[i + 1] = clamp(Math.pow(g, 1 / 2.2) * 255, 0, 255);
        img.data[i + 2] = clamp(Math.pow(b, 1 / 2.2) * 255, 0, 255);
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const R = mulberry32(seed * 31 + 1);
    // panel seams
    ctx.strokeStyle = 'rgba(15,12,10,0.55)';
    ctx.lineWidth = 3;
    for (let k = 0; k < 3; k++) {
      const px = 60 + R() * 390;
      ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px + (R() - 0.5) * 16, h); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(0, 230 + R() * 80); ctx.lineTo(w, 230 + R() * 80); ctx.stroke();
    // bright worn scratches & rust streaks
    for (let k = 0; k < 80; k++) {
      const x = R() * w, y = R() * h, len = 4 + R() * 34, ang = R() * Math.PI;
      ctx.strokeStyle = R() < 0.45 ? 'rgba(240,196,140,0.20)' : 'rgba(30,18,10,0.25)';
      ctx.lineWidth = 0.7 + R() * 1.1;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); ctx.stroke();
    }
    for (let k = 0; k < 28; k++) {
      const x = R() * w, y = R() * h * 0.7, len = 25 + R() * 80;
      const g = ctx.createLinearGradient(x, y, x, y + len);
      g.addColorStop(0, 'rgba(66,32,16,0.32)'); g.addColorStop(1, 'rgba(66,32,16,0)');
      ctx.fillStyle = g; ctx.fillRect(x, y, 1.5 + R() * 3, len);
    }
    // rivets on the panel seams
    for (let k = 0; k < 34; k++) {
      const x = 14 + R() * (w - 28), y = R() < 0.5 ? 18 + R() * 10 : h - 22 + R() * 8;
      ctx.fillStyle = 'rgba(18,14,12,0.6)'; ctx.beginPath(); ctx.arc(x, y, 3.4, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(236,192,136,0.36)'; ctx.beginPath(); ctx.arc(x - 1, y - 1, 1.7, 0, 7); ctx.fill();
    }
  }, { repeat });
}

/** Leathery dragon wing membrane with branching veins. */
export function makeMembraneTexture({ seed = 3, base = '#5c1e1d', edge = '#2a1113', vein = '#1a0b0d', hot = '#8c2c26', repeat = [1, 1] } = {}) {
  return canvasTexture(512, 512, (ctx, w, h) => {
    const noise = valueNoise(seed * 5 + 9);
    const img = ctx.createImageData(w, h);
    const cb = new THREE.Color(base), ce = new THREE.Color(edge), ch = new THREE.Color(hot);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const n = noise(x * 0.03, y * 0.03), n2 = noise(x * 0.12 + 4, y * 0.12 + 8);
      const t = clamp(n * 0.65 + n2 * 0.35, 0, 1);
      const k = 0.25 + 0.6 * t;
      const r = lerp(ce.r, cb.r, k) + ch.r * smoothstep(0.55, 0.95, t) * 0.25;
      const g = lerp(ce.g, cb.g, k) + ch.g * smoothstep(0.55, 0.95, t) * 0.25;
      const b = lerp(ce.b, cb.b, k) + ch.b * smoothstep(0.55, 0.95, t) * 0.25;
      img.data[i] = clamp(Math.pow(r, 1 / 2.2) * 255, 0, 255);
      img.data[i + 1] = clamp(Math.pow(g, 1 / 2.2) * 255, 0, 255);
      img.data[i + 2] = clamp(Math.pow(b, 1 / 2.2) * 255, 0, 255);
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const R = mulberry32(seed * 53 + 1);
    // veins fanning from the wing's leading root (left-middle edge) into the membrane
    const drawVein = (x0, y0, x1, y1, w0, depth) => {
      ctx.strokeStyle = vein; ctx.lineCap = 'round'; ctx.lineWidth = w0;
      ctx.beginPath(); ctx.moveTo(x0, y0);
      const cx = (x0 + x1) / 2 + (R() - 0.5) * 90, cy = (y0 + y1) / 2 + (R() - 0.5) * 70;
      ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke();
      if (depth > 0) {
        const mx = (x0 + 2 * cx + x1) / 4, my = (y0 + 2 * cy + y1) / 4;
        drawVein(mx, my, mx + 60 + R() * 120, my - 45 - R() * 95, w0 * 0.55, depth - 1);
        drawVein(mx, my, mx + 50 + R() * 95, my + 35 + R() * 100, w0 * 0.5, depth - 1);
      }
    };
    for (let i = 0; i < 9; i++) drawVein(0, 256 + (R() - 0.5) * 160, 160 + R() * 330, R() * 512, 6.5 + R() * 3, 2);
    // subtle darkening at edges
    const g = ctx.createRadialGradient(w * 0.3, h * 0.5, 20, w * 0.5, h * 0.5, w * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.75, 'rgba(15,4,6,0.14)'); g.addColorStop(1, 'rgba(15,4,6,0.55)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }, { repeat });
}

/** A soft radial glow sprite. */
export function makeGlowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)', size = 128) {
  return canvasTexture(size, size, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, inner);
    g.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '0.55)'));
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, { wrap: false });
}

/** Draw a butterfly wing on a transparent 512 canvas in normalised shape coordinates. */
export function makeWingTexture({ kind = 'fore', seed = 5, palette = {} } = {}) {
  const P = {
    primary: '#f28a1d', secondary: '#ffb63b', edge: '#120d0b', vein: '#17100d', spot: '#fbf5e6', accent: '#e2610f',
    ...palette,
  };
  return canvasTexture(512, 512, (ctx, w, h) => {
    const R = mulberry32(seed + (kind === 'fore' ? 17 : 71));
    ctx.clearRect(0, 0, w, h);
    // Wing shape function: normalised (u outward 0..1, v forward/up 0..1)
    // We draw the full square, the geometry clips it to the wing silhouette.
    const px = (u) => 20 + u * 470;
    const py = (v) => h - (28 + v * 456);
    const base = kind === 'fore' ? { u: 0.06, v: 0.48 } : { u: 0.08, v: 0.56 };

    // gradient base
    const g = ctx.createRadialGradient(px(base.u), py(base.v), 10, px(0.5), py(0.5), 330);
    g.addColorStop(0, P.accent);
    g.addColorStop(0.28, P.primary);
    g.addColorStop(0.72, P.secondary);
    g.addColorStop(1, P.primary);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // soft cellular shading
    for (let i = 0; i < 70; i++) {
      const u = R(), v = R();
      const rg = ctx.createRadialGradient(px(u), py(v), 2, px(u), py(v), 22 + R() * 36);
      rg.addColorStop(0, R() < 0.5 ? 'rgba(255,220,140,0.13)' : 'rgba(160,64,8,0.12)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg; ctx.fillRect(px(u) - 70, py(v) - 70, 140, 140);
    }

    // Cell borders / veins from the root to key points on the margin
    const targets = kind === 'fore'
      ? [[0.9, 0.86], [0.98, 0.65], [0.88, 0.42], [0.7, 0.21], [0.5, 0.06], [0.29, 0.07], [0.14, 0.2], [0.05, 0.37]]
      : [[0.78, 0.12], [0.92, 0.3], [0.85, 0.13], [0.62, 0.03], [0.37, 0.08], [0.14, 0.25], [0.02, 0.52]];
    ctx.lineCap = 'round';
    ctx.strokeStyle = P.vein;
    for (const [tu, tv] of targets) {
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      ctx.moveTo(px(base.u), py(base.v));
      const mu = (base.u + tu) / 2 + (R() - 0.5) * 0.08, mv = (base.v + tv) / 2 + (R() - 0.5) * 0.08;
      ctx.quadraticCurveTo(px(mu), py(mv), px(tu), py(tv));
      ctx.stroke();
    }
    // thin secondary veins
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 14; i++) {
      const a = R() * Math.PI * 2, r = 60 + R() * 180;
      const x0 = px(base.u) + Math.cos(a) * 30, y0 = py(base.v) + Math.sin(a) * 30;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + Math.cos(a + 0.3) * r * 0.6, y0 + Math.sin(a + 0.3) * r * 0.6, x0 + Math.cos(a) * r, y0 + Math.sin(a) * r); ctx.stroke();
    }

    // Black outer border band with scalloped inner edge
    ctx.save();
    // build a large outer border: stroke around the full canvas edge isn't aligned to wing shape, so draw a wide dark band around the shape's inferred boundary
    if (kind === 'fore') {
      ctx.fillStyle = P.edge;
      const bandPts = [
        [[0.0, 0.42], [0.07, 1.03]], // leading edge inner border line
      ];
      // margin along apex & outer edge: polygon outside a curved inner line
      ctx.beginPath();
      ctx.moveTo(px(0.08), py(1.04)); ctx.lineTo(px(1.05), py(1.04)); ctx.lineTo(px(1.05), py(0.04)); ctx.lineTo(px(0.25), py(0.0));
      ctx.quadraticCurveTo(px(0.66), py(0.26), px(0.74), py(0.42));
      ctx.quadraticCurveTo(px(0.82), py(0.55), px(0.76), py(0.66));
      ctx.quadraticCurveTo(px(0.68), py(0.6), px(0.58), py(0.73));
      ctx.quadraticCurveTo(px(0.5), py(0.83), px(0.38), py(0.86));
      ctx.quadraticCurveTo(px(0.26), py(0.9), px(0.12), py(0.9));
      ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = P.edge;
      ctx.beginPath();
      ctx.moveTo(px(0.03), py(0.5));
      ctx.quadraticCurveTo(px(0.0), py(0.2), px(0.16), py(0.04));
      ctx.quadraticCurveTo(px(0.48), py(-0.05), px(0.76), py(0.04));
      ctx.quadraticCurveTo(px(0.94), py(0.12), px(0.95), py(0.3));
      ctx.quadraticCurveTo(px(0.8), py(0.42), px(0.72), py(0.5));
      ctx.quadraticCurveTo(px(0.62), py(0.6), px(0.53), py(0.58));
      ctx.quadraticCurveTo(px(0.46), py(0.7), px(0.36), py(0.67));
      ctx.quadraticCurveTo(px(0.28), py(0.78), px(0.19), py(0.72));
      ctx.quadraticCurveTo(px(0.12), py(0.8), px(0.05), py(0.72));
      ctx.closePath(); ctx.fill();
    }
    // Carve orange "cells" back into the border for a hand-painted stained-glass feel
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();

    // White margin spots: two staggered rows near the outer edge
    const dots = [];
    if (kind === 'fore') {
      for (let i = 0; i < 9; i++) {
        const t = i / 8;
        const u = 0.26 + t * 0.57, v = 0.9 - 0.26 * t + 0.04 * Math.sin(t * 9);
        dots.push([u, v, 0.024 + 0.008 * Math.sin(t * 12) ** 2]);
      }
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        dots.push([0.78 + 0.055 * Math.sin(t * 7), 0.3 + t * 0.32, 0.022]);
        dots.push([0.6 + t * 0.1, 0.09 + t * 0.04, 0.015]);
      }
    } else {
      for (let i = 0; i < 7; i++) {
        const t = i / 6;
        const a = -2.55 + t * 2.15;
        dots.push([0.45 + Math.cos(a) * 0.44, 0.46 + Math.sin(a) * 0.44 + 0.05, 0.027]);
      }
      for (let i = 0; i < 4; i++) dots.push([0.25 + i * 0.15, 0.12, 0.02]);
    }
    for (const [u, v, r] of dots) {
      ctx.fillStyle = P.spot;
      ctx.beginPath();
      ctx.ellipse(px(u), py(v), r * 470, r * 470 * 0.82, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(px(u) + 2, py(v) + 2, r * 470 * 0.55, r * 470 * 0.45, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Inner black spots near the body (monarch's dark wing base)
    ctx.fillStyle = P.edge;
    ctx.beginPath();
    ctx.ellipse(px(0.07), py(kind === 'fore' ? 0.47 : 0.55), 120, 170, 0.4, 0, Math.PI * 2);
    ctx.fill();
    // small orange flecks in the dark base
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = P.secondary;
      const u = 0.08 + R() * 0.14, v = 0.32 + R() * 0.38;
      ctx.beginPath(); ctx.ellipse(px(u), py(v), 3 + R() * 4, 5 + R() * 5, R() * 3, 0, 7); ctx.fill();
    }

    // Dark outline stroke around the whole canvas border isn't needed: geometry defines the silhouette,
    // but a vignette keeps edges rich.
    const vg = ctx.createLinearGradient(0, 0, w, h);
    vg.addColorStop(0, 'rgba(0,0,0,0.12)'); vg.addColorStop(0.4, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.08)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  }, { wrap: false, repeat: [1, 1] });
}

/** Mottled stone texture for level ruins and flagstones. */
export function makeStoneTexture({ seed = 21, base = '#7f8079', dark = '#4a4c49', light = '#b3b2a7', moss = '#52613a', repeat = [1, 1] } = {}) {
  return canvasTexture(512, 512, (ctx, w, h) => {
    const noise = valueNoise(seed * 3 + 5);
    const img = ctx.createImageData(w, h);
    const cb = new THREE.Color(base), cd = new THREE.Color(dark), cl = new THREE.Color(light), cm = new THREE.Color(moss);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const n1 = noise(x * 0.018, y * 0.018), n2 = noise(x * 0.06 + 9, y * 0.06 + 17), n3 = noise(x * 0.2 + 31, y * 0.2 + 7);
      let t = clamp((n1 * 0.55 + n2 * 0.3 + n3 * 0.15 - 0.2) * 1.6, 0, 1);
      let r = lerp(cd.r, cb.r, t), g = lerp(cd.g, cb.g, t), b = lerp(cd.b, cb.b, t);
      const hl = smoothstep(0.6, 0.92, n2) * 0.4;
      r = lerp(r, cl.r, hl); g = lerp(g, cl.g, hl); b = lerp(b, cl.b, hl);
      const mo = smoothstep(0.58, 0.82, noise(x * 0.02 + 71, y * 0.02 + 43)) * 0.6;
      r = lerp(r, cm.r, mo); g = lerp(g, cm.g, mo); b = lerp(b, cm.b, mo);
      img.data[i] = clamp(Math.pow(r, 1 / 2.2) * 255, 0, 255);
      img.data[i + 1] = clamp(Math.pow(g, 1 / 2.2) * 255, 0, 255);
      img.data[i + 2] = clamp(Math.pow(b, 1 / 2.2) * 255, 0, 255);
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    // cracks
    const R = mulberry32(seed * 17 + 2);
    ctx.strokeStyle = 'rgba(26,26,24,0.4)';
    for (let k = 0; k < 14; k++) {
      ctx.lineWidth = 0.8 + R() * 1.6;
      let x = R() * w, y = R() * h;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let j = 0; j < 5; j++) { x += (R() - 0.5) * 90; y += (R() - 0.3) * 55; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  }, { repeat });
}

/** Earthy path/terrain texture. */
export function makeGroundTexture({ seed = 13, repeat = [8, 8] } = {}) {
  return canvasTexture(512, 512, (ctx, w, h) => {
    const noise = valueNoise(seed * 11 + 2);
    const img = ctx.createImageData(w, h);
    const c1 = new THREE.Color('#4d4635'), c2 = new THREE.Color('#6e6a4d'), c3 = new THREE.Color('#3e4a33'), c4 = new THREE.Color('#7a6548');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const a = noise(x * 0.02, y * 0.02), b = noise(x * 0.07 + 30, y * 0.07 + 71), c = noise(x * 0.22 + 11, y * 0.22 + 5);
      const t = clamp(a * 0.6 + b * 0.3 + c * 0.1, 0, 1);
      let r = lerp(c1.r, c2.r, t), g = lerp(c1.g, c2.g, t), bl = lerp(c1.b, c2.b, t);
      const grass = smoothstep(0.48, 0.72, noise(x * 0.025 + 100, y * 0.025 + 33)) * 0.6;
      r = lerp(r, c3.r, grass); g = lerp(g, c3.g, grass); bl = lerp(bl, c3.b, grass);
      const dirt = smoothstep(0.6, 0.85, b) * 0.35;
      r = lerp(r, c4.r, dirt); g = lerp(g, c4.g, dirt); bl = lerp(bl, c4.b, dirt);
      const shade = 0.8 + 0.35 * c;
      img.data[i] = clamp(Math.pow(r * shade, 1 / 2.2) * 255, 0, 255);
      img.data[i + 1] = clamp(Math.pow(g * shade, 1 / 2.2) * 255, 0, 255);
      img.data[i + 2] = clamp(Math.pow(bl * shade, 1 / 2.2) * 255, 0, 255);
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, { repeat });
}

// ---------------------------------------------------------------- geometry helpers
export function taperedTubeGeometry(points, radiusFn, { segments = 24, radial = 8, uvScale = [1, 1] } = {}) {
  const nRings = segments + 1;
  const count = nRings * (radial + 1);
  const pos = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const idx = [];
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j, b = a + radial + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  updateTubeGeometry(geo, points, radiusFn, { segments, radial, uvScale });
  return geo;
}

const _up = new THREE.Vector3(0, 1, 0);
const _right = new THREE.Vector3();
const _upN = new THREE.Vector3();
const _p = new THREE.Vector3();
const _t = new THREE.Vector3();
const _fallback = new THREE.Vector3(1, 0, 0);
export const _curve = new THREE.CatmullRomCurve3([], false, 'catmullrom', 0.5);

export function updateTubeGeometry(geo, points, radiusFn, { segments = 24, radial = 8, uvScale = [1, 1] } = {}) {
  _curve.points = points.length && points[0].isVector3 ? points : points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  _curve.updateArcLengths();
  const pos = geo.attributes.position.array;
  const uv = geo.attributes.uv.array;
  const nRings = segments + 1;
  let ptr = 0, uptr = 0;
  for (let i = 0; i < nRings; i++) {
    const f = i / segments;
    _curve.getPointAt(f, _p);
    _curve.getTangentAt(f, _t);
    if (_t.lengthSq() < 1e-8) _t.set(0, 0, 1);
    _right.crossVectors(_up, _t);
    if (_right.lengthSq() < 1e-5) _right.copy(_fallback);
    _right.normalize();
    _upN.crossVectors(_t, _right).normalize();
    const r = radiusFn(f);
    const rx = Array.isArray(r) ? r[0] : r;
    const ry = Array.isArray(r) ? r[1] : r;
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const cx = Math.cos(a), sy = Math.sin(a);
      pos[ptr++] = _p.x + _right.x * cx * rx + _upN.x * sy * ry;
      pos[ptr++] = _p.y + _right.y * cx * rx + _upN.y * sy * ry;
      pos[ptr++] = _p.z + _right.z * cx * rx + _upN.z * sy * ry;
      uv[uptr++] = (j / radial) * uvScale[0];
      uv[uptr++] = f * uvScale[1];
    }
  }
  geo.attributes.position.needsUpdate = true;
  geo.attributes.uv.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export function mesh(geo, mat, { pos, rot, scale, cast = true, receive = true, name } = {}) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  if (scale) Array.isArray(scale) ? m.scale.set(scale[0], scale[1], scale[2]) : m.scale.setScalar(scale);
  m.castShadow = cast;
  m.receiveShadow = receive;
  if (name) m.name = name;
  return m;
}

export function sphere(r, mat, opts = {}) {
  return mesh(new THREE.SphereGeometry(r, opts.ws || 20, opts.hs || 14), mat, { ...opts, scale: opts.scale || [1, 1, 1] });
}

export function box(w, h, d, mat, opts = {}) {
  return mesh(new THREE.BoxGeometry(w, h, d), mat, opts);
}

export function cylinder(rt, rb, h, mat, opts = {}) {
  return mesh(new THREE.CylinderGeometry(rt, rb, h, opts.radial || 12, 1, false), mat, opts);
}

export function cone(r, h, mat, opts = {}) {
  return mesh(new THREE.ConeGeometry(r, h, opts.radial || 10), mat, opts);
}

/** Tube mesh along a Catmull-Rom spline (radius may be a number or fn(t)). */
export function curveTube(points, radius, mat, { tubular = 32, radial = 8, name } = {}) {
  const pts = points.map((p) => (p.isVector3 ? p : new THREE.Vector3(p[0], p[1], p[2])));
  const curve = new THREE.CatmullRomCurve3(pts);
  if (typeof radius === 'function') {
    const geo = taperedTubeGeometry(pts, radius, { segments: tubular, radial });
    return mesh(geo, mat, { name });
  }
  const geo = new THREE.TubeGeometry(curve, tubular, radius, radial, false);
  return mesh(geo, mat, { name });
}

export function cylinderBetween(a, b, r, mat, radial = 10) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const d = new THREE.Vector3().subVectors(B, A);
  const len = d.length();
  const m = mesh(new THREE.CylinderGeometry(r, r, len, radial), mat);
  m.position.copy(A).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}

/** Soft particle burst / drifting motes using additive Points. */
export class ParticleField {
  constructor({ count = 120, area = [4, 2, 4], color = 0xffb066, size = 0.06, opacity = 0.8, speed = 0.25, rise = 0.3, map = null, blending = THREE.AdditiveBlending, origin = [0, 1, 0] } = {}) {
    this.count = count;
    this.area = area;
    this.origin = new THREE.Vector3(...origin);
    this.speed = speed;
    this.rise = rise;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    this.seed = new Float32Array(count * 3);
    this.base = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.base[i * 3] = (Math.random() - 0.5) * area[0];
      this.base[i * 3 + 1] = Math.random() * area[1];
      this.base[i * 3 + 2] = (Math.random() - 0.5) * area[2];
      this.seed[i * 3] = Math.random() * Math.PI * 2;
      this.seed[i * 3 + 1] = 0.4 + Math.random() * 0.9;
      this.seed[i * 3 + 2] = Math.random() * Math.PI * 2;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.material = new THREE.PointsMaterial({
      color, size, map, transparent: true, opacity, depthWrite: false, blending, sizeAttenuation: true,
      alphaTest: map ? 0.01 : 0, vertexColors: false,
    });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    this.t = 0;
    this.update(0);
  }
  update(dt) {
    this.t += dt;
    const pos = this.points.geometry.attributes.position.array;
    const [ax, ay, az] = this.area;
    for (let i = 0; i < this.count; i++) {
      const s = this.seed[i * 3], sp = this.seed[i * 3 + 1], s2 = this.seed[i * 3 + 2];
      const life = ((this.t * this.speed * sp + s2 / 6.283) % 1 + 1) % 1;
      pos[i * 3] = this.origin.x + this.base[i * 3] + Math.sin(this.t * 0.5 * sp + s) * 0.28;
      pos[i * 3 + 1] = this.origin.y + this.base[i * 3 + 1] * 0.7 + life * this.rise * ay;
      pos[i * 3 + 2] = this.origin.z + this.base[i * 3 + 2] + Math.cos(this.t * 0.4 * sp + s) * 0.24;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
  dispose() {
    this.points.removeFromParent();
    this.points.geometry.dispose();
    this.material.dispose();
  }
}
