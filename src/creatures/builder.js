import * as THREE from 'three';
import { ModularCreature } from './custom/Modular.js';
import {
  surfaceMat, normalizeAssembly, bodyGeo, headGeo, legGeo, armGeo, wingGeo, hornGeo, tailGeo, finGeo,
} from './parts.js';

const mesh = (geo, mat, name) => {
  const m = new THREE.Mesh(geo, mat);
  if (name) m.name = name;
  return m;
};

function makeLeg(kind, legLen, thick, mat, darkMat) {
  const g = new THREE.Group();
  const len = legLen;
  const t = thick;
  const base = mesh(legGeo(len, t), mat, 'leg');
  if (kind === 'fin') base.scale.set(1, 1, 2.2);
  g.add(base);
  if (kind === 'hoof') {
    const hoof = mesh(new THREE.CylinderGeometry(t * 1.35, t * 1.55, len * 0.22, 12), darkMat, 'hoof');
    hoof.position.y = -len + len * 0.1;
    g.add(hoof);
  } else if (kind === 'claw') {
    for (let c = -1; c <= 1; c++) {
      const claw = mesh(new THREE.ConeGeometry(t * 0.55, len * 0.22, 6), darkMat, 'claw');
      claw.position.set(c * t * 0.9, -len, t * 0.55);
      claw.rotation.x = Math.PI * 0.5;
      g.add(claw);
    }
  } else if (kind === 'insect') {
    const tip = mesh(new THREE.ConeGeometry(t * 1.2, len * 0.22, 6), darkMat, 'claw');
    tip.position.y = -len;
    tip.rotation.x = Math.PI;
    g.add(tip);
  }
  return g;
}

function makeArm(kind, len, thick, mat, darkMat) {
  const g = new THREE.Group();
  if (kind === 'tentacle') {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -len * 0.35, 0.08),
      new THREE.Vector3(0, -len * 0.72, -0.07),
      new THREE.Vector3(0, -len, 0.05),
    ]);
    g.add(mesh(new THREE.TubeGeometry(curve, 18, thick * 0.95, 10, false), mat, 'arm'));
    return g;
  }
  g.add(mesh(armGeo(len, thick), mat, 'arm'));
  if (kind === 'claws') {
    for (let c = -1; c <= 1; c++) {
      const claw = mesh(new THREE.ConeGeometry(thick * 0.6, len * 0.24, 6), darkMat, 'claw');
      claw.position.set(c * thick * 1.0, -len, thick * 0.4);
      claw.rotation.x = Math.PI * 0.55;
      g.add(claw);
    }
  }
  return g;
}

function makeWing(kind, span, mat, membraneMat) {
  const g = new THREE.Group();
  const m = mesh(wingGeo(span, kind), kind === 'insect' || kind === 'fairy' ? membraneMat : mat, 'wing');
  g.add(m);
  if (kind === 'insect' || kind === 'fairy') {
    const m2 = mesh(wingGeo(span * 0.68, kind), membraneMat, 'wing');
    m2.position.set(0, -span * 0.04, span * 0.42);
    m2.rotation.y = -0.55;
    g.add(m2);
  }
  return g;
}

function addEyes(head, kind, hs, headShape, eyeMat, accent) {
  if (kind === 'none') return [];
  const out = [];
  const zFront = hs * (headShape === 'long' ? 1.02 : headShape === 'beaked' ? 0.86 : headShape === 'blocky' ? 0.88 : 0.8);
  const xSide = hs * (headShape === 'blocky' ? 0.42 : 0.32);
  const ySide = hs * 0.14;
  const r = kind === 'big' ? hs * 0.28 : kind === 'multi' ? hs * 0.13 : hs * 0.19;
  if (kind === 'stalk') {
    for (const side of [-1, 1]) {
      const g = new THREE.Group();
      g.position.set(side * hs * 0.3, hs * 0.32, hs * 0.42);
      g.rotation.x = -0.45;
      g.rotation.z = -side * 0.25;
      const stalk = mesh(new THREE.CylinderGeometry(hs * 0.06, hs * 0.08, hs * 0.7, 8), eyeMat, 'ear');
      stalk.position.y = hs * 0.35;
      g.add(stalk);
      const ball = mesh(new THREE.SphereGeometry(hs * 0.2, 16, 12), eyeMat, 'eye');
      ball.position.y = hs * 0.74;
      g.add(ball);
      head.add(g);
      out.push(ball);
    }
    return out;
  }
  const spots = kind === 'multi'
    ? [[-xSide, hs * 0.2], [xSide, hs * 0.2], [-xSide * 0.65, -hs * 0.08], [xSide * 0.65, -hs * 0.08]]
    : [[-xSide, ySide], [xSide, ySide]];
  for (const [x, y] of spots) {
    const eye = mesh(new THREE.SphereGeometry(r, 16, 12), eyeMat, 'eye');
    eye.position.set(x, y, zFront * (x === 0 ? 1 : 1));
    if (kind === 'slit') eye.scale.set(0.55, 1.2, 0.55);
    if (kind === 'glow') eye.userData.glow = true;
    head.add(eye);
    out.push(eye);
  }
  return out;
}

function addEars(head, kind, hs, mat, accentMat) {
  if (kind === 'none') return [];
  const out = [];
  for (const side of [-1, 1]) {
    let ear;
    const x = side * hs * 0.55;
    const y = hs * 0.6;
    if (kind === 'pointed') {
      ear = mesh(new THREE.ConeGeometry(hs * 0.17, hs * 0.58, 10), mat, 'ear');
      ear.position.set(x, y + hs * 0.2, -hs * 0.04);
      ear.rotation.z = -side * 0.25;
    } else if (kind === 'long') {
      ear = mesh(new THREE.SphereGeometry(hs * 0.22, 14, 10), mat, 'ear');
      ear.scale.set(0.65, 2.6, 0.65);
      ear.position.set(side * hs * 0.38, y + hs * 0.55, -hs * 0.05);
      ear.rotation.z = -side * 0.22;
    } else if (kind === 'round') {
      ear = mesh(new THREE.SphereGeometry(hs * 0.25, 14, 10), mat, 'ear');
      ear.position.set(x, y + hs * 0.08, -hs * 0.04);
      ear.scale.set(1, 1, 0.65);
    } else if (kind === 'tufted') {
      ear = new THREE.Group();
      const cone = mesh(new THREE.ConeGeometry(hs * 0.16, hs * 0.5, 10), mat, 'ear');
      cone.position.y = hs * 0.25;
      ear.add(cone);
      const tuft = mesh(new THREE.SphereGeometry(hs * 0.11, 10, 8), accentMat, 'ear');
      tuft.position.y = hs * 0.52;
      ear.add(tuft);
      ear.position.set(x, y, -hs * 0.04);
      ear.rotation.z = -side * 0.25;
    } else if (kind === 'bat') {
      ear = mesh(new THREE.ConeGeometry(hs * 0.3, hs * 0.55, 8), mat, 'ear');
      ear.scale.set(1, 1, 0.3);
      ear.position.set(x, y + hs * 0.18, -hs * 0.04);
      ear.rotation.z = -side * 0.45;
    } else {
      ear = mesh(new THREE.ConeGeometry(hs * 0.22, hs * 0.6, 8), accentMat, 'ear');
      ear.scale.set(0.45, 1, 1.3);
      ear.position.set(side * hs * 0.4, y + hs * 0.2, -hs * 0.1);
      ear.rotation.x = -0.35;
    }
    head.add(ear);
    out.push(ear);
  }
  return out;
}

function addHorns(head, kind, hs, mat, darkMat) {
  const out = [];
  if (kind === 'none') return out;
  const add = (geo, x, y, z, rz = 0) => {
    const m = mesh(geo, mat, 'horn');
    m.position.set(x, y, z);
    m.rotation.z = rz;
    head.add(m);
    out.push(m);
    return m;
  };
  if (kind === 'small') {
    add(hornGeo(hs * 0.85, hs * 0.16), 0, hs * 0.7, -hs * 0.05);
  } else if (kind === 'large') {
    add(hornGeo(hs * 1.7, hs * 0.2), -hs * 0.34, hs * 0.7, -hs * 0.05, 0.35);
    add(hornGeo(hs * 1.7, hs * 0.2), hs * 0.34, hs * 0.7, -hs * 0.05, -0.35);
  } else if (kind === 'curved') {
    for (const side of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * hs * 0.5, hs * 0.5, 0),
        new THREE.Vector3(side * hs * 0.78, hs * 1.02, -hs * 0.12),
        new THREE.Vector3(side * hs * 0.55, hs * 1.32, -hs * 0.36),
      ]);
      const m = mesh(new THREE.TubeGeometry(curve, 16, hs * 0.13, 8, false), mat, 'horn');
      m.position.set(side * hs * 0.32, hs * 0.66, 0);
      head.add(m);
      out.push(m);
    }
  } else if (kind === 'antlers') {
    for (const side of [-1, 1]) {
      const g = new THREE.Group();
      const main = mesh(new THREE.CylinderGeometry(hs * 0.07, hs * 0.1, hs * 1.5, 8), mat, 'horn');
      main.position.y = hs * 0.75;
      g.add(main);
      const b1 = mesh(new THREE.CylinderGeometry(hs * 0.05, hs * 0.07, hs * 0.7, 7), mat, 'horn');
      b1.position.set(0, hs * 0.8, 0);
      b1.rotation.z = side * 0.8;
      b1.position.x = side * hs * 0.2;
      g.add(b1);
      const b2 = mesh(new THREE.CylinderGeometry(hs * 0.04, hs * 0.06, hs * 0.55, 7), mat, 'horn');
      b2.position.set(side * hs * 0.28, hs * 1.2, 0);
      b2.rotation.z = -side * 0.6;
      g.add(b2);
      g.position.set(side * hs * 0.3, hs * 0.66, -hs * 0.05);
      g.rotation.z = -side * 0.3;
      head.add(g);
      out.push(g);
    }
  } else if (kind === 'spikes') {
    for (let i = 0; i < 5; i++) {
      const k = i - 2;
      const len = hs * (0.55 - Math.abs(k) * 0.08);
      add(hornGeo(len, hs * 0.13), k * hs * 0.26, hs * 0.66, -hs * 0.02, -k * 0.12);
    }
  } else if (kind === 'crown') {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const len = hs * (i % 2 === 0 ? 0.75 : 0.5);
      add(hornGeo(len, hs * 0.1), Math.cos(a) * hs * 0.46, hs * 0.62, Math.sin(a) * hs * 0.46, -Math.cos(a) * 0.25);
    }
  } else if (kind === 'unicorn') {
    add(hornGeo(hs * 2.0, hs * 0.15), 0, hs * 0.6, hs * 0.12, 0);
  }
  // dark tips accent for large horns
  if (kind === 'large') {
    for (const h of out) {
      const tip = mesh(new THREE.SphereGeometry(hs * 0.1, 8, 6), darkMat, 'horn');
      tip.position.y = hs * 1.7;
      h.add(tip);
    }
  }
  return out;
}

function addBack(group, kind, bs, mat, accentMat) {
  const out = [];
  if (kind === 'none') return out;
  if (kind === 'spikes') {
    for (let i = 0; i < 6; i++) {
      const k = i - 2.5;
      const len = bs * (0.3 - Math.abs(k) * 0.025);
      const m = mesh(hornGeo(len, bs * 0.07), accentMat, 'back');
      m.position.set(0, bs * 0.88, k * bs * 0.16 - bs * 0.05);
      group.add(m);
      out.push(m);
    }
  } else if (kind === 'shell') {
    const g = new THREE.SphereGeometry(bs * 0.52, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const m = mesh(g, accentMat, 'back');
    m.position.set(0, bs * 0.54, -bs * 0.06);
    m.scale.set(1.15, 0.85, 1.02);
    group.add(m);
    out.push(m);
  } else if (kind === 'mane') {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const m = mesh(new THREE.SphereGeometry(bs * 0.15, 10, 8), accentMat, 'back');
      m.position.set(Math.cos(a) * bs * 0.42, bs * 0.55 + Math.sin(a) * bs * 0.4, bs * 0.3);
      m.scale.set(1, 1, 0.8);
      group.add(m);
      out.push(m);
    }
  } else if (kind === 'frill') {
    const cy = bs * 0.74, cz = bs * 0.2;
    for (let i = 0; i < 7; i++) {
      const a = -1.05 + (i / 6) * 2.1;
      const m = mesh(hornGeo(bs * 0.46, bs * 0.09), accentMat, 'back');
      m.position.set(0, cy, cz);
      m.rotation.z = a;
      group.add(m);
      out.push(m);
    }
  } else if (kind === 'plates') {
    for (let i = 0; i < 4; i++) {
      const s = 1 - Math.abs(i - 1.5) * 0.16;
      const m = mesh(new THREE.BoxGeometry(bs * 0.06, bs * 0.34 * s, bs * 0.26), accentMat, 'back');
      m.position.set(0, bs * 0.9, -bs * 0.3 + i * bs * 0.2);
      m.rotation.y = 0.25;
      group.add(m);
      out.push(m);
    }
  } else if (kind === 'fins') {
    const m = mesh(finGeo(bs * 0.75, bs * 0.42), accentMat, 'back');
    m.position.set(0, bs * 0.86, -bs * 0.34);
    group.add(m);
    out.push(m);
  }
  return out;
}

function addTail(group, kind, bs, mat, darkMat, accentMat) {
  if (!kind || kind === 'none') return null;
  const g = new THREE.Group();
  const thick = bs * 0.06;
  let len = kind === 'long' ? bs * 1.2 : kind === 'short' ? bs * 0.6 : bs * 1.0;
  if (kind === 'tentacle') len = bs * 1.35;
  if (kind === 'tentacle') {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.1, len * 0.3),
      new THREE.Vector3(0, -0.05, len * 0.6),
      new THREE.Vector3(0, -0.2, len * 0.85),
      new THREE.Vector3(0, -0.35, len),
    ]);
    g.add(mesh(new THREE.TubeGeometry(curve, 22, thick * 0.95, 10, false), mat, 'tail'));
  } else if (kind === 'fin') {
    const m = mesh(finGeo(len * 0.75, bs * 0.42), accentMat, 'tail');
    g.add(m);
  } else if (kind === 'bushy' || kind === 'club' || kind === 'spiked') {
    const base = mesh(tailGeo(len, kind === 'bushy' ? thick * 2.1 : thick), mat, 'tail');
    g.add(base);
    const end = (y, z) => new THREE.Vector3(0, y, z);
    if (kind === 'bushy') {
      const tuft = mesh(new THREE.SphereGeometry(bs * 0.2, 16, 12), accentMat, 'tail');
      tuft.position.copy(end(-0.12, len * 0.92));
      tuft.scale.set(1, 1, 1.35);
      g.add(tuft);
      const tuft2 = mesh(new THREE.SphereGeometry(bs * 0.13, 12, 10), accentMat, 'tail');
      tuft2.position.copy(end(-0.02, len * 0.72));
      g.add(tuft2);
    } else if (kind === 'club') {
      const club = mesh(new THREE.SphereGeometry(bs * 0.17, 16, 12), darkMat, 'tail');
      club.position.copy(end(-0.14, len * 0.94));
      g.add(club);
    } else if (kind === 'spiked') {
      for (let i = 0; i < 4; i++) {
        const t = 0.35 + i * 0.17;
        const spike = mesh(new THREE.ConeGeometry(bs * 0.045, bs * 0.22, 6), darkMat, 'tail');
        spike.position.set(0, 0.12, len * t);
        g.add(spike);
      }
    }
  } else {
    g.add(mesh(tailGeo(len, thick), mat, 'tail'));
  }
  g.position.set(0, bs * 0.46, -bs * 0.46);
  g.rotation.y = Math.PI;
  g.rotation.x = 0.25;
  group.add(g);
  return g;
}

export function buildCreature(cfg = {}) {
  const c = normalizeAssembly(cfg);
  const {
    color, accent, surface, pattern, bodySize, body: bodyShape, head: headShape,
    eyes, ears, horns, legsType, legs, armsType, arms, wings, tail, back,
  } = c;
  const headSize = c.headSize || 0.45;
  const bs = bodySize;

  const mat = surfaceMat(color, surface, { pattern, accent });
  const accentMat = surfaceMat(accent, (surface === 'fur' || surface === 'hair') ? 'smooth' : surface, { pattern: 'none' });
  let darkColor, accentColor;
  try { darkColor = new THREE.Color(color).multiplyScalar(0.45); } catch (_) { darkColor = new THREE.Color('#3a2c20'); }
  try { accentColor = new THREE.Color(accent); } catch (_) { accentColor = new THREE.Color('#efe0bd'); }
  const darkMat = new THREE.MeshStandardMaterial({ color: darkColor, roughness: 0.55, metalness: 0.1 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x121216, roughness: 0.12, metalness: 0.2 });
  if (eyes === 'glow') {
    eyeMat.color.copy(accentColor);
    eyeMat.emissive = accentColor.clone();
    eyeMat.emissiveIntensity = 1.1;
  }
  const membraneMat = new THREE.MeshStandardMaterial({
    color: accentColor, roughness: 0.5, metalness: 0.05,
    transparent: wings === 'insect' || wings === 'fairy', opacity: wings === 'insect' || wings === 'fairy' ? 0.82 : 1,
  });

  const creature = new ModularCreature({ size: 1 });
  const group = creature.model;
  const parts = { legs: [], arms: [], wings: [], horns: [], eyes: [], ears: [], back: [] };

  // Body
  const body = mesh(bodyGeo(bs, bodyShape), mat, 'body');
  body.position.set(0, bs * 0.5, 0);
  group.add(body);
  parts.body = body;
  creature._baseBodyY = bs * 0.5;

  // Head
  const head = mesh(headGeo(headSize, headShape), mat, 'head');
  head.position.set(0, bs * 0.5 + headSize * 0.9, bs * 0.45);
  group.add(head);
  parts.head = head;

  parts.eyes = addEyes(head, eyes, headSize, headShape, eyeMat, accent);
  parts.ears = addEars(head, ears, headSize, mat, accentMat);
  parts.horns = addHorns(head, horns, headSize, mat, darkMat);

  if (headShape === 'beaked') {
    const beak = mesh(new THREE.ConeGeometry(headSize * 0.28, headSize * 0.9, 12), accentMat, 'beak');
    beak.position.set(0, -headSize * 0.02, headSize * 1.2);
    beak.rotation.x = Math.PI / 2;
    head.add(beak);
  } else if (headShape === 'insect') {
    for (const side of [-1, 1]) {
      const g = new THREE.Group();
      g.position.set(side * headSize * 0.26, headSize * 0.6, headSize * 0.1);
      g.rotation.x = 0.5;
      g.rotation.z = -side * 0.35;
      const stalk = mesh(new THREE.CylinderGeometry(headSize * 0.03, headSize * 0.04, headSize * 0.95, 6), darkMat, 'ear');
      stalk.position.y = headSize * 0.48;
      g.add(stalk);
      const tip = mesh(new THREE.SphereGeometry(headSize * 0.09, 8, 6), accentMat, 'ear');
      tip.position.y = headSize * 1.0;
      g.add(tip);
      head.add(g);
      parts.ears.push(g);
    }
  }

  // Legs
  const legCount = Math.max(0, Math.min(12, Math.round(Number(legs) || 0)));
  const legLenK = legsType === 'stubby' ? 0.55 : (legsType === 'thin' || legsType === 'insect') ? 1.08 : 1;
  const legThickK = legsType === 'stubby' ? 1.55 : (legsType === 'thin' || legsType === 'insect') ? 0.62 : 1;
  // Pivot sits one leg length above the ground, so feet rest on the ground at y = 0.
  const legBase = bs * 0.45 * legLenK;
  const legRadius = bs * 0.6;
  for (let i = 0; i < legCount; i++) {
    const angle = (i / Math.max(1, legCount)) * Math.PI * 2;
    const leg = makeLeg(legsType, legBase, bs * 0.08 * legThickK, mat, darkMat);
    // Long bodies spread their legs out along the body axis.
    const spread = bodyShape === 'long' || bodyShape === 'tubed' ? 1.35 : 1;
    leg.position.set(Math.cos(angle) * legRadius, legBase, Math.sin(angle) * legRadius * spread);
    leg.rotation.y = -angle + Math.PI / 2;
    leg.userData.phase = i * 0.5;
    group.add(leg);
    parts.legs.push(leg);
  }

  // Arms
  const armCount = Math.max(0, Math.min(6, Math.round(Number(arms) || 0)));
  const armLen = bs * (armsType === 'long' || armsType === 'claws' || armsType === 'tentacle' ? 0.95 : 0.55);
  for (let i = 0; i < armCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const idx = Math.floor(i / 2);
    const arm = makeArm(armsType, armLen, bs * 0.07, mat, darkMat);
    arm.position.set(side * bs * 0.6, bs * (0.68 + idx * 0.14), 0.02);
    arm.rotation.z = side * 0.32;
    arm.userData.phase = i * 0.7;
    group.add(arm);
    parts.arms.push(arm);
  }

  // Wings
  if (wings && wings !== 'none') {
    for (const side of [-1, 1]) {
      const w = makeWing(wings, bs * 1.15, mat, membraneMat);
      w.position.set(side * bs * 0.28, bs * 0.84, -bs * 0.1);
      w.rotation.y = side > 0 ? 0 : Math.PI;
      w.scale.x = side;
      group.add(w);
      parts.wings.push(w);
    }
  }

  // Tail
  parts.tail = addTail(group, tail, bs, mat, darkMat, accentMat);

  // Back & extras
  parts.back = addBack(group, back, bs, mat, accentMat);
  parts.extras = parts.back;

  creature.parts = parts;
  creature._hasWings = parts.wings.length > 0;
  creature._bodySize = bs;

  const hornAtk = { none: 0, small: 0.2, large: 0.5, curved: 0.42, antlers: 0.45, spikes: 0.32, crown: 0.38, unicorn: 0.4 }[horns] || 0;
  const tailAtk = { none: 0, short: 0, long: 0.1, bushy: 0.05, club: 0.16, spiked: 0.2, fin: 0.05, tentacle: 0.12 }[tail] || 0;
  const legSpeedK = { paw: 1, hoof: 1.04, claw: 1.02, thin: 1.12, stubby: 0.9, insect: 1.12, fin: 0.95 }[legsType] || 1;
  const bodySpeed = { round: 0, long: 0.07, stocky: -0.04, blob: -0.06, boxy: -0.02, tubed: 0.04 }[bodyShape] || 0;
  const wingJump = wings === 'fairy' ? 0.35 : (wings && wings !== 'none') ? 0.25 : 0;
  creature._stats = {
    speed: 0.8 + legCount * 0.05 * legSpeedK + (parts.wings.length > 0 ? 0.1 : 0) + bodySpeed,
    jump: 1 + wingJump + (legCount >= 6 ? 0.1 : 0) + (legsType === 'claw' ? 0.08 : 0),
    attack: 1 + hornAtk + (armCount > 0 ? (armsType === 'claws' ? 0.22 : 0.15) : 0) + tailAtk + (back === 'spikes' ? 0.15 : 0),
  };
  creature._stats.speed = Math.min(1.7, creature._stats.speed);
  creature._maxHealth = Math.round(84 + bs * 36 + (bodyShape === 'stocky' ? 8 : 0) + (back === 'shell' ? 10 : 0));
  creature._health = creature._maxHealth;
  if (Array.isArray(creature.clips)) {
    for (const cl of creature.clips) {
      if (cl.kind === 'move') cl.speed = (cl.speed || 1.4) * creature._stats.speed;
    }
  }
  creature._bodyRadius = bs * 0.575;
  creature._legLength = legBase;
  creature.name = c.name || 'Creature';
  creature.calcStats();
  creature.collectMeshes();
  return creature;
}
