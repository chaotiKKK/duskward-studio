import { faces, torsos, sculpt } from './forms.js';
import * as THREE from 'three';
import { coatTexture } from './coat.js';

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

export const PATTERNS = ['none', 'stripes', 'spots', 'belly', 'gradient', 'rosettes', 'patches', 'socks'];

export function surfaceMat(color, surface = 'fur', opts = {}) {
  const key = surface === 'none' ? 'smooth' : surface;
  const s = SURFACES[key] || SURFACES.fur;
  let c;
  try { c = new THREE.Color(color); } catch (_) { c = new THREE.Color('#8a6a4a'); }
  c.multiplyScalar(s.colorMul);
  const coat = coatTexture({
    surface: key,
    color: '#' + c.getHexString(),
    accent: (opts && opts.accent) || '#202020',
    pattern: (opts && opts.pattern) || 'none',
    bump: s.bump > 0,
  });
  const mat = new THREE.MeshStandardMaterial({
    color: coat ? 0xffffff : c,
    roughness: s.roughness,
    metalness: s.metalness,
  });
  if (coat) {
    mat.map = coat.map;
    if (coat.bump) {
      mat.bumpMap = coat.bump;
      mat.bumpScale = s.bump;
    }
    mat.needsUpdate = true;
  }
  return mat;
}

// ------------------------------------------------------------------ geometry primitives
export function bodyGeo(size = 1, shape = 'round', length = 1) {
  let g;
  if (Object.hasOwn(torsos, shape)) {
    g = sculpt(size, shape, false);
  } else {
    const r = size * 0.5;
    switch (shape) {
      case 'long': {
        g = new THREE.SphereGeometry(r, 40, 28);
        g.scale(0.95, 0.68, 1.65);
        break;
      }
      case 'stocky': {
        g = new THREE.SphereGeometry(r * 1.05, 40, 28);
        g.scale(1.32, 0.96, 1.12);
        break;
      }
      case 'blob': {
        g = new THREE.SphereGeometry(r * 1.1, 40, 28);
        g.scale(1.2, 0.9, 1.18);
        break;
      }
      case 'boxy':
        g = new THREE.BoxGeometry(size * 0.95, size * 0.72, size * 1.05, 4, 3, 4);
        break;
      case 'tubed': {
        g = new THREE.CapsuleGeometry(r * 0.7, size * 0.55, 8, 24);
        g.rotateX(Math.PI / 2);
        break;
      }
      default: {
        g = new THREE.SphereGeometry(r, 40, 28);
        g.scale(1.15, 0.82, 1.05);
      }
    }
  }
  const k = Number(length);
  if (Number.isFinite(k) && Math.abs(k - 1) > 1e-6) g.scale(1, 1, k);
  return g;
}

export function headGeo(size = 0.45, shape = 'round') {
  if (Object.hasOwn(faces,shape)) return sculpt(size,shape,true);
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

// Deform a closed UV sphere. The poles stay rounded and the UV seam stays smooth.
// Each profile gives width, depth and forward offset in units of limb thickness.
function organicLimb(length, thickness, profile, lateral = () => 0) {
  const geo = new THREE.SphereGeometry(1, 24, 32);
  const pos = geo.attributes.position;
  for (let row = 0; row <= 32; row++) {
    const t = (1 - Math.cos(Math.PI * row / 32)) / 2;
    const [width, depth, bend] = profile(t);
    const cap = Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - t / .16, 1 - (1 - t) / .11) ** 2));
    for (let col = 0; col <= 24; col++) {
      const a = 2 * Math.PI * col / 24;
      pos.setXYZ(row * 25 + col, lateral(t) - thickness * cap * width * Math.cos(a),
        -length * t, thickness * (bend + cap * depth * Math.sin(a)));
    }
  }
  geo.computeVertexNormals();
  const normals = geo.attributes.normal;
  const n = new THREE.Vector3();
  for (let row = 0; row <= 32; row++) {
    const first = row * 25;
    const pole = row === 0 || row === 32;
    const step = pole ? 1 : 24;
    n.set(0, 0, 0);
    for (let i = first; i <= first + 24; i += step) {
      n.x += normals.getX(i); n.y += normals.getY(i); n.z += normals.getZ(i);
    }
    n.normalize();
    for (let i = first; i <= first + 24; i += step) normals.setXYZ(i, n.x, n.y, n.z);
  }
  return geo;
}

const bulge = (t, center, span) => Math.exp(-(((t - center) / span) ** 2));

export function legGeo(length = 1, thickness = .12, kind = 'paw', side = 1, front = false) {
  const crab = kind === 'crab';
  const insect = kind === 'insect' || crab;
  const compact = kind === 'stubby';
  const splay = insect ? (crab ? 1.25 : 1.12) : kind === 'fin' ? .52 : .12;
  return organicLimb(length, thickness, t => {
    if (kind === 'fin') return [.85 - .55*t, .8 + 1.55*bulge(t,.71,.32), .6*t];
    if (kind === 'column') return [1.04 - .06*t, 1.06 - .08*t, .08*t];
    if (insect) return [.72 + .4*bulge(t,.36,.065) - .43*t, .76 - .46*t, -.68*Math.sin(Math.PI*t)];
    const thigh = bulge(t,.18,.23), calf = bulge(t,.58,.13), ankle = bulge(t,.84,.09);
    const r = .69 + .65*thigh + .22*calf - .16*ankle;
    const bend = .59*bulge(t,.4,.19) - .46*bulge(t,.73,.15);
    return [r, r + .21*thigh + .09*calf, bend * (compact ? .35 : front ? -.65 : 1)];
  }, t => side * length * splay * (insect ? 1.65*t - 1.21*(Math.sqrt((t-.36)**2 + .0036) - .365) : t));
}

export function armGeo(length = .8, thickness = .1, kind = 'short') {
  return organicLimb(length, thickness, t => {
    if (kind === 'tentacle') {
      const r = 1.14 - 1.06*t;
      return [r, r, 1.15*Math.sin(2.15*Math.PI*t)];
    }
    const r = .56 + .57*bulge(t,.17,.22) + .32*bulge(t,.61,.15) + .25*bulge(t,.93,.07);
    return [r, r*1.12, -.87*bulge(t,.48,.23) + .57*t*t];
  });
}

export function wingGeo(span = 1.2, kind = 'bat') {
  const shape = new THREE.Shape();
  if (kind === 'bird') {
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(span * 0.3, span * 0.42, span * 1.0, span * 0.16);
    shape.quadraticCurveTo(span * 0.55, -span * 0.06, 0, 0);
  } else if (kind === 'insect' || kind === 'fairy' || kind === 'moth') {
    const w = kind === 'fairy' ? span * 0.52 : kind === 'moth' ? span * 0.62 : span * 0.46;
    const h = kind === 'fairy' ? span * 0.36 : kind === 'moth' ? span * 0.46 : span * 0.26;
    shape.absellipse(w * 0.9, 0, w, h, 0, Math.PI * 2, false, 0);
  } else {
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(span * 0.35, span * 0.24, span * 0.85, span * 0.06);
    shape.quadraticCurveTo(span * 0.7, -span * 0.02, span * 0.55, -span * 0.1);
    if (kind === 'dragon') {
      shape.quadraticCurveTo(span * 0.48, -span * 0.02, span * 0.4, -span * 0.17);
      shape.quadraticCurveTo(span * 0.3, -span * 0.04, span * 0.22, -span * 0.19);
    } else {
      shape.quadraticCurveTo(span * 0.45, 0, span * 0.35, -span * 0.12);
    }
    shape.quadraticCurveTo(span * 0.2, -span * 0.02, 0, 0);
  }
  const depth = kind === 'insect' || kind === 'fairy' || kind === 'moth' ? 0.02 : 0.05;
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
      ...Object.keys(torsos).map(value=>({value,label:value[0].toUpperCase()+value.slice(1)})),
      { value: 'round', label: 'Round' }, { value: 'long', label: 'Long' }, { value: 'stocky', label: 'Stocky' },
      { value: 'blob', label: 'Blob' }, { value: 'boxy', label: 'Boxy' }, { value: 'tubed', label: 'Tubed' },
    ],
  },
  {
    id: 'head', label: 'Head', items: [
      ...Object.keys(faces).map(value=>({value,label:value[0].toUpperCase()+value.slice(1)})),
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
      { value: 'droopy', label: 'Droopy' }, { value: 'fan', label: 'Fan' }, { value: 'spiky', label: 'Spiky' },
    ],
  },
  {
    id: 'horns', label: 'Horns', items: [
      { value: 'none', label: 'None' }, { value: 'small', label: 'Small' }, { value: 'large', label: 'Large' },
      { value: 'curved', label: 'Curved' }, { value: 'antlers', label: 'Antlers' }, { value: 'spikes', label: 'Spikes' },
      { value: 'crown', label: 'Crown' }, { value: 'unicorn', label: 'Unicorn' },
      { value: 'ram', label: 'Ram curls' }, { value: 'rhino', label: 'Nose horn' },
      { value: 'swept', label: 'Swept back' }, { value: 'forked', label: 'Forked' },
    ],
  },
  {
    id: 'extras', label: 'Extras', items: [
      { value: 'none', label: 'None' }, { value: 'tusks', label: 'Tusks' }, { value: 'whiskers', label: 'Whiskers' },
      { value: 'cheeks', label: 'Cheek fluff' }, { value: 'beard', label: 'Chin beard' }, { value: 'antennae', label: 'Antennae' },
    ],
  },
  {
    id: 'legsType', label: 'Leg style', items: [
      { value: 'paw', label: 'Paw' }, { value: 'hoof', label: 'Hoof' }, { value: 'claw', label: 'Clawed' },
      { value: 'thin', label: 'Thin' }, { value: 'stubby', label: 'Stubby' }, { value: 'insect', label: 'Insect' },
      { value: 'fin', label: 'Flipper' },
      { value: 'root', label: 'Roots' }, { value: 'talon', label: 'Talons' },
      { value: 'piston', label: 'Pistons' }, { value: 'webbed', label: 'Webbed' },
      { value: 'avian', label: 'Avian' }, { value: 'crab', label: 'Crab' },
      { value: 'column', label: 'Column' }, { value: 'jointed', label: 'Jointed' },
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
      { value: 'pincer', label: 'Pincers' }, { value: 'vine', label: 'Vines' },
      { value: 'blade', label: 'Blades' }, { value: 'paddle', label: 'Paddles' },
      { value: 'scythe', label: 'Scythes' }, { value: 'club', label: 'Clubs' }, { value: 'wing', label: 'Wing arms' },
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
      { value: 'dragon', label: 'Dragon' }, { value: 'moth', label: 'Moth' },
    ],
  },
  {
    id: 'tail', label: 'Tail', items: [
      { value: 'none', label: 'None' }, { value: 'short', label: 'Short' }, { value: 'long', label: 'Long' },
      { value: 'bushy', label: 'Bushy' }, { value: 'club', label: 'Club' }, { value: 'spiked', label: 'Spiked' },
      { value: 'fin', label: 'Fin' }, { value: 'tentacle', label: 'Tentacle' },
      { value: 'whip', label: 'Whip' }, { value: 'paddle', label: 'Paddle' }, { value: 'plume', label: 'Plume' },
      { value: 'scorpion', label: 'Scorpion' }, { value: 'multi', label: 'Three tails' },
    ],
  },
  {
    id: 'back', label: 'Back & extras', items: [
      { value: 'none', label: 'None' }, { value: 'spikes', label: 'Spikes' }, { value: 'shell', label: 'Shell' },
      { value: 'mane', label: 'Mane' }, { value: 'frill', label: 'Frill' }, { value: 'plates', label: 'Plates' },
      { value: 'fins', label: 'Dorsal fin' },
      { value: 'sail', label: 'Sail' }, { value: 'crest', label: 'Crest' }, { value: 'armor', label: 'Armor' },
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
      { value: 'rosettes', label: 'Rosettes' }, { value: 'patches', label: 'Patches' }, { value: 'socks', label: 'Socks' },
    ],
  },
];

export const traits = {
  element: ['fire','water','air','earth','ice','lightning','lava','shadow','light'],
  substance: ['natural','stone','copper','iron','plant','robotic','crystal','wood','gold'],
  metabolism: ['aerobic','anaerobic','photosynthetic','synthetic'],
};
export const dimensions = {
  headScale: ['Head size', .55, 1.65],
  bodyLength: ['Body length', .7, 1.6],
  legLength: ['Leg length', .65, 1.65], legWidth: ['Leg thickness', .5, 1.65],
  armLength: ['Arm length', .5, 1.6], armWidth: ['Arm thickness', .5, 1.75],
  tailLength: ['Tail length', .5, 2.0],
  hornLength: ['Horn length', .4, 1.8],
  earLength: ['Ear length', .5, 1.8],
  wingSpan: ['Wing span', .6, 1.6],
  intensity: ['Element strength', .1, 1.5],
};
export const DEFAULT_ASSEMBLY = {
  elemental: false, element: 'fire', substance: 'natural', metabolism: 'aerobic',
  headScale: 1, bodyLength: 1, legLength: 1, legWidth: 1, armLength: 1, armWidth: 1,
  tailLength: 1, hornLength: 1, earLength: 1, wingSpan: 1, intensity: 1,
  legPairs: [], armPairs: [],
  name: 'My creature',
  color: '#8a6a4a',
  accent: '#efe0bd',
  hornColor: '',
  eyeColor: '',
  surface: 'fur',
  pattern: 'none',
  bodySize: 1,
  body: 'round',
  head: 'round',
  eyes: 'round',
  ears: 'pointed',
  horns: 'none',
  extras: 'none',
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

function normHex(v) {
  if (typeof v !== 'string') return '';
  const s = v.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  if (/^#[0-9a-f]{3}$/.test(s)) return '#' + s.slice(1).split('').map((ch) => ch + ch).join('');
  return '';
}

export function resolveHornColor(cfg = {}) {
  const own = normHex(cfg.hornColor);
  if (own) return own;
  try {
    return '#' + new THREE.Color(cfg.color || '#8a6a4a').multiplyScalar(0.45).getHexString();
  } catch (_) {
    return '#3a2c20';
  }
}

export function resolveEyeColor(cfg = {}) {
  const own = normHex(cfg.eyeColor);
  if (own) return own;
  return cfg.eyes === 'glow' ? normHex(cfg.accent) || '#efe0bd' : '#121216';
}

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
  out.elemental = src.elemental === true;
  for (const [key, values] of Object.entries(traits)) {
    if (!values.includes(out[key])) out[key] = DEFAULT_ASSEMBLY[key];
  }
  for (const [key, [,min,max]] of Object.entries(dimensions)) {
    const n = Number(out[key]);
    out[key] = Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : 1;
  }
  out.hornColor = normHex(out.hornColor);
  out.eyeColor = normHex(out.eyeColor);
  for (const [key,slot,count] of [['legPairs','legsType',6],['armPairs','armsType',3]]) {
    out[key] = Array.from({length:count}, (_,i) => SLOT_VALUES[slot].has(src[key]?.[i]) ? src[key][i] : '');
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
  const step = (v) => Math.round(v * 20) / 20;
  const colors = COLOR_SWATCHES;
  const color = pick(colors).hex;
  let accent = pick(colors).hex;
  if (accent === color) accent = colors[(colors.findIndex((c) => c.hex === color) + 7) % colors.length].hex;
  const bodySize = Math.round((0.6 + rng() * 1.25) * 20) / 20;
  const legs = pick([0, 2, 4, 4, 4, 6, 6, 8, 8, 10, 12]);
  const arms = pick([0, 0, 2, 2, 2, 4, 4, 6]);
  return normalizeAssembly({
    elemental: rng() < .32, element: pick(traits.element), substance: pick(traits.substance),
    metabolism: pick(traits.metabolism),
    name: randomName(rng),
    color,
    accent,
    hornColor: rng() < .5 ? pick(colors).hex : '',
    eyeColor: rng() < .5 ? pick(colors).hex : '',
    surface: pick(items('surface')),
    pattern: pick(items('pattern')),
    bodySize,
    bodyLength: step(.85 + rng() * .4),
    tailLength: step(.7 + rng() * .7),
    hornLength: step(.7 + rng() * .7),
    earLength: step(.7 + rng() * .7),
    wingSpan: step(.8 + rng() * .5),
    body: pick(items('body')),
    head: pick(items('head')),
    eyes: weighted(items('eyes'), ['round', 'big', 'slit', 'multi', 'glow']),
    ears: weighted(items('ears'), ['pointed', 'long', 'tufted', 'bat', 'round', 'droopy', 'fan', 'spiky']),
    horns: weighted(items('horns'), ['none', 'small', 'curved', 'antlers', 'spikes', 'crown', 'unicorn', 'large', 'ram', 'rhino', 'swept', 'forked']),
    extras: rng() < .55 ? 'none' : pick(items('extras').filter((v) => v !== 'none')),
    legsType: pick(items('legsType')),
    legs: legs === 0 && rng() < 0.65 ? 4 : legs,
    armsType: pick(items('armsType')),
    arms,
    wings: weighted(items('wings'), ['none', 'none', 'bat', 'bird', 'insect', 'fairy', 'dragon', 'moth']),
    tail: pick(items('tail')),
    back: weighted(items('back'), ['none', 'none', 'spikes', 'shell', 'mane', 'frill', 'plates', 'fins', 'sail', 'crest', 'armor']),
  });
}

// Kept for older code that reads the short part summary.
export const PARTS = {
  body: [...Object.keys(torsos),'round', 'long', 'stocky', 'blob', 'boxy', 'tubed'],
  legs: { min: 0, max: 12 },
  arms: { min: 0, max: 6 },
  wings: ['none', 'bat', 'bird', 'insect', 'fairy', 'dragon', 'moth'],
  horns: ['none', 'small', 'large', 'curved', 'antlers', 'spikes', 'crown', 'unicorn', 'ram', 'rhino', 'swept', 'forked'],
  tail: ['none', 'short', 'long', 'bushy', 'club', 'spiked', 'fin', 'tentacle', 'whip', 'paddle', 'plume', 'scorpion', 'multi'],
  surface: ['fur', 'hair', 'scales', 'feathers', 'chitin', 'metal', 'smooth'],
  pattern: PATTERNS.slice(),
  extras: ['none', 'tusks', 'whiskers', 'cheeks', 'beard', 'antennae'],
};
