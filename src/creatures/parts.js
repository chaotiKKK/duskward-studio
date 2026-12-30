import * as THREE from 'three';

// ------------------------------------------------------------------ materials & patterns
export const SURFACES = {
  fur: { roughness: 0.85, metalness: 0.0, colorMul: 1.0, bump: 0.02 },
  hair: { roughness: 0.7, metalness: 0.0, colorMul: 1.05, bump: 0.01 },
  scales: { roughness: 0.4, metalness: 0.15, colorMul: 0.95, bump: 0.06 },
  feathers: { roughness: 0.6, metalness: 0.0, colorMul: 1.1, bump: 0.03 },
  chitin: { roughness: 0.28, metalness: 0.25, colorMul: 0.95, bump: 0.05 },
  metal: { roughness: 0.35, metalness: 0.75, colorMul: 1.0, bump: 0.01 },
  smooth: { roughness: 0.5, metalness: 0.05, colorMul: 1.0, bump: 0 },
};

export const PATTERNS = ['none', 'stripes', 'spots', 'belly', 'gradient'];

export function patternTexture(pattern, accent = '#202020') {
  if (!pattern || pattern === 'none' || typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 128;
  const g = canvas.getContext && canvas.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 128, 128);
  let col = '#202020';
  try { col = '#' + new THREE.Color(accent).getHexString(); } catch (_) { /* keep default */ }
  g.fillStyle = col;
  if (pattern === 'stripes') {
    g.globalAlpha = 0.55;
    for (let x = 0; x < 128; x += 32) {
      g.beginPath();
      g.moveTo(x, 0); g.lineTo(x + 14, 0); g.lineTo(x + 32, 128); g.lineTo(x + 18, 128);
      g.closePath(); g.fill();
    }
  } else if (pattern === 'spots') {
    g.globalAlpha = 0.55;
    const pts = [[18, 24], [64, 14], [100, 36], [36, 64], [84, 74], [16, 100], [60, 104], [108, 98], [112, 60], [44, 40]];
    for (const [x, y] of pts) {
      g.beginPath();
      g.arc(x, y, 7 + ((x * y) % 9), 0, Math.PI * 2);
      g.fill();
    }
  } else if (pattern === 'belly') {
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, 'rgba(0,0,0,0.42)');
    gr.addColorStop(0.35, 'rgba(0,0,0,0)');
    gr.addColorStop(0.65, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(0,0,0,0.42)');
    g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  } else if (pattern === 'gradient') {
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, 'rgba(0,0,0,0.5)');
    gr.addColorStop(1, 'rgba(255,255,255,0.18)');
    g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function surfaceMat(color, surface = 'fur', opts = {}) {
  const key = surface === 'none' ? 'smooth' : surface;
  const s = SURFACES[key] || SURFACES.fur;
  let c;
  try { c = new THREE.Color(color); } catch (_) { c = new THREE.Color('#8a6a4a'); }
  c.multiplyScalar(s.colorMul);
  const mat = new THREE.MeshStandardMaterial({ color: c, roughness: s.roughness, metalness: s.metalness });
  const pattern = opts && opts.pattern;
  if (pattern && pattern !== 'none') {
    const tex = patternTexture(pattern, (opts && opts.accent) || '#202020');
    if (tex) { mat.map = tex; mat.needsUpdate = true; }
  }
  return mat;
}

// ------------------------------------------------------------------ geometry primitives
export function bodyGeo(size = 1, shape = 'round') {
  const r = size * 0.5;
  switch (shape) {
    case 'long': {
      const g = new THREE.SphereGeometry(r, 40, 28);
      g.scale(0.95, 0.68, 1.65);
      return g;
    }
    case 'stocky': {
      const g = new THREE.SphereGeometry(r * 1.05, 40, 28);
      g.scale(1.32, 0.96, 1.12);
      return g;
    }
    case 'blob': {
      const g = new THREE.SphereGeometry(r * 1.1, 40, 28);
      g.scale(1.2, 0.9, 1.18);
      return g;
    }
    case 'boxy':
      return new THREE.BoxGeometry(size * 0.95, size * 0.72, size * 1.05, 4, 3, 4);
    case 'tubed': {
      const g = new THREE.CapsuleGeometry(r * 0.7, size * 0.55, 8, 24);
      g.rotateX(Math.PI / 2);
      return g;
    }
    default: {
      const g = new THREE.SphereGeometry(r, 40, 28);
      g.scale(1.15, 0.82, 1.05);
      return g;
    }
  }
}

export function headGeo(size = 0.45, shape = 'round') {
  switch (shape) {
    case 'long': {
      const g = new THREE.SphereGeometry(size, 32, 22);
      g.scale(0.85, 0.82, 1.4);
      return g;
    }
    case 'beaked': {
      const g = new THREE.SphereGeometry(size, 32, 22);
      g.scale(0.9, 0.85, 1.05);
      return g;
    }
    case 'blocky':
      return new THREE.BoxGeometry(size * 1.7, size * 1.45, size * 1.7, 3, 3, 3);
    case 'insect':
      return new THREE.SphereGeometry(size * 0.82, 32, 22);
    case 'skull': {
      const g = new THREE.SphereGeometry(size * 1.05, 32, 22);
      g.scale(1.02, 0.95, 1.02);
      return g;
    }
    default: {
      const g = new THREE.SphereGeometry(size, 32, 22);
      g.scale(1.0, 0.88, 0.92);
      return g;
    }
  }
}

export function legGeo(length = 1, thickness = 0.12) {
  const g = new THREE.CylinderGeometry(thickness * 0.75, thickness * 1.05, length, 18, 6);
  g.translate(0, -length / 2, 0);
  return g;
}

export function armGeo(length = 0.8, thickness = 0.1) {
  const g = new THREE.CylinderGeometry(thickness * 0.7, thickness * 1.0, length, 16, 5);
  g.translate(0, -length / 2, 0);
  return g;
}

export function wingGeo(span = 1.2, kind = 'bat') {
  const shape = new THREE.Shape();
  if (kind === 'bird') {
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(span * 0.3, span * 0.42, span * 1.0, span * 0.16);
    shape.quadraticCurveTo(span * 0.55, -span * 0.06, 0, 0);
  } else if (kind === 'insect' || kind === 'fairy') {
    const w = kind === 'fairy' ? span * 0.52 : span * 0.46;
    const h = kind === 'fairy' ? span * 0.36 : span * 0.26;
    shape.absellipse(w * 0.9, 0, w, h, 0, Math.PI * 2, false, 0);
  } else {
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(span * 0.35, span * 0.24, span * 0.85, span * 0.06);
    shape.quadraticCurveTo(span * 0.7, -span * 0.02, span * 0.55, -span * 0.1);
    shape.quadraticCurveTo(span * 0.45, 0, span * 0.35, -span * 0.12);
    shape.quadraticCurveTo(span * 0.2, -span * 0.02, 0, 0);
  }
  const depth = kind === 'insect' || kind === 'fairy' ? 0.02 : 0.05;
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 });
  g.rotateY(Math.PI / 2);
  return g;
}

export function hornGeo(length = 0.4, thickness = 0.06) {
  const g = new THREE.ConeGeometry(thickness, length, 16, 6);
  g.translate(0, length / 2, 0);
  return g;
}

export function tailGeo(length = 1, thickness = 0.1) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.08, length * 0.35),
    new THREE.Vector3(0, -0.06, length * 0.7),
    new THREE.Vector3(0, -0.15, length),
  ]);
  const g = new THREE.TubeGeometry(curve, 24, thickness, 12, false);
  return g;
}

// A flat fin / plate shape, upright in the YZ plane (length along z).
export function finGeo(length = 0.6, height = 0.35) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(length, 0);
  shape.quadraticCurveTo(length * 0.55, height, 0, height * 0.25);
  shape.lineTo(0, 0);
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1 });
  g.rotateY(Math.PI / 2);
  return g;
}

// ------------------------------------------------------------------ part library
export const COLOR_SWATCHES = [
  { name: 'Crimson', hex: '#c0392b' }, { name: 'Ember', hex: '#e2572b' }, { name: 'Amber', hex: '#d99022' },
  { name: 'Gold', hex: '#e0b84a' }, { name: 'Lime', hex: '#8bc34a' }, { name: 'Emerald', hex: '#2f9e62' },
  { name: 'Teal', hex: '#1f9e9a' }, { name: 'Cyan', hex: '#35b6d6' }, { name: 'Azure', hex: '#3b82d6' },
  { name: 'Indigo', hex: '#4a52b8' }, { name: 'Violet', hex: '#7d4fc4' }, { name: 'Magenta', hex: '#c43b9e' },
  { name: 'Rose', hex: '#e0608f' }, { name: 'Coral', hex: '#ef7f66' }, { name: 'Peach', hex: '#f2b085' },
  { name: 'Cream', hex: '#efe0bd' }, { name: 'Ivory', hex: '#f4f0e4' }, { name: 'Snow', hex: '#e8eef5' },
  { name: 'Tan', hex: '#b98b5e' }, { name: 'Brown', hex: '#7a5230' }, { name: 'Rust', hex: '#9c4b28' },
  { name: 'Olive', hex: '#6e7a3c' }, { name: 'Jade', hex: '#4aa88a' }, { name: 'Slate', hex: '#5e6f82' },
  { name: 'Grey', hex: '#8a8f98' }, { name: 'Charcoal', hex: '#3c414c' }, { name: 'Obsidian', hex: '#1d1f26' },
  { name: 'Moss', hex: '#55703c' }, { name: 'Sand', hex: '#d6c08a' }, { name: 'Bone', hex: '#d9d2bd' },
];

export const PART_SLOTS = [
  {
    id: 'body', label: 'Body', items: [
      { value: 'round', label: 'Round' }, { value: 'long', label: 'Long' }, { value: 'stocky', label: 'Stocky' },
      { value: 'blob', label: 'Blob' }, { value: 'boxy', label: 'Boxy' }, { value: 'tubed', label: 'Tubed' },
    ],
  },
  {
    id: 'head', label: 'Head', items: [
      { value: 'round', label: 'Round' }, { value: 'long', label: 'Long' }, { value: 'beaked', label: 'Beaked' },
      { value: 'blocky', label: 'Blocky' }, { value: 'insect', label: 'Insect' }, { value: 'skull', label: 'Skull' },
    ],
  },
  {
    id: 'eyes', label: 'Eyes', items: [
      { value: 'round', label: 'Round' }, { value: 'big', label: 'Big' }, { value: 'slit', label: 'Slit' },
      { value: 'multi', label: 'Four eyes' }, { value: 'stalk', label: 'Stalks' }, { value: 'glow', label: 'Glowing' },
      { value: 'none', label: 'None' },
    ],
  },
  {
    id: 'ears', label: 'Ears', items: [
      { value: 'none', label: 'None' }, { value: 'pointed', label: 'Pointed' }, { value: 'long', label: 'Long' },
      { value: 'round', label: 'Round' }, { value: 'tufted', label: 'Tufted' }, { value: 'bat', label: 'Bat' },
      { value: 'fin', label: 'Fin' },
    ],
  },
  {
    id: 'horns', label: 'Horns', items: [
      { value: 'none', label: 'None' }, { value: 'small', label: 'Small' }, { value: 'large', label: 'Large' },
      { value: 'curved', label: 'Curved' }, { value: 'antlers', label: 'Antlers' }, { value: 'spikes', label: 'Spikes' },
      { value: 'crown', label: 'Crown' }, { value: 'unicorn', label: 'Unicorn' },
    ],
  },
  {
    id: 'legsType', label: 'Leg style', items: [
      { value: 'paw', label: 'Paw' }, { value: 'hoof', label: 'Hoof' }, { value: 'claw', label: 'Clawed' },
      { value: 'thin', label: 'Thin' }, { value: 'stubby', label: 'Stubby' }, { value: 'insect', label: 'Insect' },
      { value: 'fin', label: 'Flipper' },
    ],
  },
  {
    id: 'legs', label: 'Leg count', items: [
      { value: '0', label: '0' }, { value: '2', label: '2' }, { value: '4', label: '4' }, { value: '6', label: '6' },
      { value: '8', label: '8' }, { value: '10', label: '10' }, { value: '12', label: '12' },
    ],
  },
  {
    id: 'armsType', label: 'Arms', items: [
      { value: 'short', label: 'Short' }, { value: 'long', label: 'Long' }, { value: 'claws', label: 'Claws' },
      { value: 'tentacle', label: 'Tentacles' },
    ],
  },
  {
    id: 'arms', label: 'Arm count', items: [
      { value: '0', label: '0' }, { value: '2', label: '2' }, { value: '4', label: '4' }, { value: '6', label: '6' },
    ],
  },
  {
    id: 'wings', label: 'Wings', items: [
      { value: 'none', label: 'None' }, { value: 'bat', label: 'Bat' }, { value: 'bird', label: 'Bird' },
      { value: 'insect', label: 'Insect' }, { value: 'fairy', label: 'Fairy' },
    ],
  },
  {
    id: 'tail', label: 'Tail', items: [
      { value: 'none', label: 'None' }, { value: 'short', label: 'Short' }, { value: 'long', label: 'Long' },
      { value: 'bushy', label: 'Bushy' }, { value: 'club', label: 'Club' }, { value: 'spiked', label: 'Spiked' },
      { value: 'fin', label: 'Fin' }, { value: 'tentacle', label: 'Tentacle' },
    ],
  },
  {
    id: 'back', label: 'Back & extras', items: [
      { value: 'none', label: 'None' }, { value: 'spikes', label: 'Spikes' }, { value: 'shell', label: 'Shell' },
      { value: 'mane', label: 'Mane' }, { value: 'frill', label: 'Frill' }, { value: 'plates', label: 'Plates' },
      { value: 'fins', label: 'Dorsal fin' },
    ],
  },
  {
    id: 'surface', label: 'Coat', items: [
      { value: 'fur', label: 'Fur' }, { value: 'hair', label: 'Hair' }, { value: 'scales', label: 'Scales' },
      { value: 'feathers', label: 'Feathers' }, { value: 'chitin', label: 'Chitin' }, { value: 'metal', label: 'Metal' },
      { value: 'smooth', label: 'Smooth' },
    ],
  },
  {
    id: 'pattern', label: 'Pattern', items: [
      { value: 'none', label: 'Plain' }, { value: 'stripes', label: 'Stripes' }, { value: 'spots', label: 'Spots' },
      { value: 'belly', label: 'Belly' }, { value: 'gradient', label: 'Gradient' },
    ],
  },
];

export const DEFAULT_ASSEMBLY = {
  name: 'My creature',
  color: '#8a6a4a',
  accent: '#efe0bd',
  surface: 'fur',
  pattern: 'none',
  bodySize: 1,
  body: 'round',
  head: 'round',
  eyes: 'round',
  ears: 'pointed',
  horns: 'none',
  legsType: 'paw',
  legs: 4,
  armsType: 'short',
  arms: 0,
  wings: 'none',
  tail: 'short',
  back: 'none',
};

const SLOT_VALUES = {};
for (const slot of PART_SLOTS) SLOT_VALUES[slot.id] = new Set(slot.items.map((i) => String(i.value)));
// Legacy values that used to be accepted by the old builder.
const LEGACY = {
  wings: { large: 'bat' },
  surface: { none: 'smooth' },
};

export function partItemLabel(slotId, value) {
  const slot = PART_SLOTS.find((s) => s.id === slotId);
  if (!slot) return String(value ?? '');
  const found = slot.items.find((i) => String(i.value) === String(value));
  return found ? found.label : String(value ?? '');
}

export function normalizeAssembly(cfg = {}) {
  const out = { ...DEFAULT_ASSEMBLY };
  const src = cfg && typeof cfg === 'object' ? cfg : {};
  for (const key of Object.keys(DEFAULT_ASSEMBLY)) {
    if (src[key] === undefined || src[key] === null) continue;
    if (!(key in SLOT_VALUES)) { out[key] = src[key]; continue; }
    let v = src[key];
    if (key === 'legs' || key === 'arms') v = String(Math.round(Number(v) || 0));
    if (key === 'bodySize') v = Number(v);
    if (LEGACY[key] && LEGACY[key][v]) v = LEGACY[key][v];
    if (SLOT_VALUES[key].has(String(v))) out[key] = key === 'legs' || key === 'arms' ? Number(v) : v;
  }
  // Legacy numeric counts can exceed the tile list; keep them in a legal range.
  out.legs = Math.max(0, Math.min(12, Math.round(Number(out.legs) || 0)));
  out.arms = Math.max(0, Math.min(6, Math.round(Number(out.arms) || 0)));
  out.bodySize = Math.max(0.4, Math.min(2.2, Number(out.bodySize) || 1));
  if (src.headSize !== undefined) out.headSize = Number(src.headSize) || 0.45;
  return out;
}

// ------------------------------------------------------------------ random forge
const NAME_START = ['Zor', 'Brim', 'Glim', 'Mor', 'Fen', 'Thal', 'Krag', 'Lun', 'Vex', 'Spro', 'Quil', 'Dra', 'Nym', 'Obb', 'Pex', 'Ruk', 'Syl', 'Tob', 'Ulg', 'Wren', 'Yar', 'Zeph', 'Gob', 'Hob', 'Mur', 'Snor', 'Bib', 'Plon', 'Grub', 'Fizz', 'Brak', 'Crim', 'Dusk', 'Eld', 'Frost', 'Grim'];
const NAME_MID = ['', '', 'a', 'o', 'i', 'u', 'ba', 'lo', 'ri', 'mu', 'na', 'ze', 'ku', 'tha', 'gro', 'sna', 'fle', 'dor'];
const NAME_END = ['bo', 'gon', 'nik', 'pod', 'maw', 'fang', 'wick', 'tail', 'snout', 'claw', 'horn', 'wing', 'bop', 'ster', 'zle', 'mite', 'gore', 'puff', 'doodle', 'ax', 'ora', 'is', 'us', 'ok', 'em', 'ix', 'ara', 'oth', 'urk', 'ip'];

export function randomName(rng = Math.random) {
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const name = pick(NAME_START) + pick(NAME_MID) + pick(NAME_END);
  return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
}

export function randomAssembly(rng = Math.random) {
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const items = (slot) => PART_SLOTS.find((s) => s.id === slot).items.map((i) => i.value);
  const weighted = (arr, extra) => (rng() < 0.5 ? pick(extra) : pick(arr));
  const colors = COLOR_SWATCHES;
  const color = pick(colors).hex;
  let accent = pick(colors).hex;
  if (accent === color) accent = colors[(colors.findIndex((c) => c.hex === color) + 7) % colors.length].hex;
  const bodySize = Math.round((0.6 + rng() * 1.25) * 20) / 20;
  const legs = pick([0, 2, 4, 4, 4, 6, 6, 8, 8, 10, 12]);
  const arms = pick([0, 0, 2, 2, 2, 4, 4, 6]);
  return normalizeAssembly({
    name: randomName(rng),
    color,
    accent,
    surface: pick(items('surface')),
    pattern: weighted(items('pattern'), ['none', 'stripes', 'spots', 'belly', 'gradient']),
    bodySize,
    body: pick(items('body')),
    head: pick(items('head')),
    eyes: weighted(items('eyes'), ['round', 'big', 'slit', 'multi', 'glow']),
    ears: weighted(items('ears'), ['pointed', 'long', 'tufted', 'bat', 'round']),
    horns: weighted(items('horns'), ['none', 'small', 'curved', 'antlers', 'spikes', 'crown', 'unicorn', 'large']),
    legsType: pick(items('legsType')),
    legs: legs === 0 && rng() < 0.65 ? 4 : legs,
    armsType: pick(items('armsType')),
    arms,
    wings: weighted(items('wings'), ['none', 'none', 'bat', 'bird', 'insect', 'fairy']),
    tail: pick(items('tail')),
    back: weighted(items('back'), ['none', 'none', 'spikes', 'shell', 'mane', 'frill', 'plates', 'fins']),
  });
}

// Kept for older code that reads the short part summary.
export const PARTS = {
  body: ['round', 'long', 'stocky', 'blob', 'boxy', 'tubed'],
  legs: { min: 0, max: 12 },
  arms: { min: 0, max: 6 },
  wings: ['none', 'bat', 'bird', 'insect', 'fairy'],
  horns: ['none', 'small', 'large', 'curved', 'antlers', 'spikes', 'crown', 'unicorn'],
  tail: ['none', 'short', 'long', 'bushy', 'club', 'spiked', 'fin', 'tentacle'],
  surface: ['fur', 'hair', 'scales', 'feathers', 'chitin', 'metal', 'smooth'],
};
