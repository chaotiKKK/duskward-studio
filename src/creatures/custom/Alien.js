import * as THREE from 'three';
import { CustomCreature } from './base.js';
import * as U from './utils.js';

const PALETTES = {
  grey: { skin: '#8b8f93', skinDark: '#4a4f55', belly: '#b9bcc0', ridge: '#6a6f75', eye: '#08090c', eyeGlow: '#7ff0ff', claw: '#2a2c30', node: '#7ff0ff', mouth: '#22242a' },
  green: { skin: '#6f9a5a', skinDark: '#33492c', belly: '#b8c79a', ridge: '#4d6e3f', eye: '#06080a', eyeGlow: '#b8ff6a', claw: '#24301e', node: '#b8ff6a', mouth: '#1e2818' },
  violet: { skin: '#8a6aa8', skinDark: '#44305a', belly: '#c9b6d9', ridge: '#5e4478', eye: '#08060c', eyeGlow: '#ff9eff', claw: '#2c2038', node: '#ff9eff', mouth: '#241a30' },
  crimson: { skin: '#a84a44', skinDark: '#54201e', belly: '#d9a89a', ridge: '#7a2e2a', eye: '#0a0606', eyeGlow: '#ffb85a', claw: '#331412', node: '#ffb85a', mouth: '#2a1210' },
  obsidian: { skin: '#3a3e4a', skinDark: '#16181f', belly: '#7a7f8c', ridge: '#262a34', eye: '#020204', eyeGlow: '#ff4fd8', claw: '#101218', node: '#ff4fd8', mouth: '#14161c' },
  gold: { skin: '#c99a3a', skinDark: '#6a4a1a', belly: '#eed9a0', ridge: '#9a742a', eye: '#0a0804', eyeGlow: '#fff0a0', claw: '#3a2a10', node: '#fff0a0', mouth: '#2a1e0a' },
  azure: { skin: '#4f86b8', skinDark: '#223f5a', belly: '#b0d0e8', ridge: '#3a6a94', eye: '#04080c', eyeGlow: '#8fe8ff', claw: '#16283a', node: '#8fe8ff', mouth: '#101c28' },
  ivory: { skin: '#d9d2c0', skinDark: '#7a7464', belly: '#f4efe2', ridge: '#b0a890', eye: '#0a0a0c', eyeGlow: '#a0ffe8', claw: '#3a352c', node: '#a0ffe8', mouth: '#2a2822' },
  rose: { skin: '#c97a9a', skinDark: '#6a3048', belly: '#ecc0d2', ridge: '#9a506f', eye: '#0c0608', eyeGlow: '#ffb0d8', claw: '#3a1c28', node: '#ffb0d8', mouth: '#2a1420' },
};

function bodyRadius(f) {
  const keys = [[0, [0.12, 0.1]], [0.25, [0.15, 0.115]], [0.55, [0.215, 0.15]], [0.8, [0.19, 0.135]], [1, [0.085, 0.08]]];
  if (f <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (f <= keys[i][0]) {
      const [f0, a] = keys[i - 1], [f1, b] = keys[i];
      const k = U.smoothstep(0, 1, (f - f0) / (f1 - f0));
      return [U.lerp(a[0], b[0], k), U.lerp(a[1], b[1], k)];
    }
  }
  return keys[keys.length - 1][1];
}

export class Alien extends CustomCreature {
  constructor({ seed = 9, palette = 'grey', size = 1, queen = false } = {}) {
    const pal = PALETTES[palette] || PALETTES.grey;
    const sc = size * (queen ? 1.22 : 1);
    super({
      clips: [
        { id: 'idle', label: 'Idle', kind: 'idle' },
        { id: 'walk', label: 'Walk', kind: 'move', speed: 1.0 },
        { id: 'stalk', label: 'Stalk', kind: 'move', speed: 1.75 },
        { id: 'shriek', label: 'Shriek', kind: 'action', duration: 2.0 },
        { id: 'psi', label: 'Psi Pulse', kind: 'action', duration: 2.6 },
      ],
      radius: 1.2, center: new THREE.Vector3(0, 1.12, 0), flyY: 0, size: sc,
    });
    this.palette = pal;
    this.paletteName = palette;
    this.queen = !!queen;
    this.R = U.mulberry32(seed * 37 + 11);
    this.wWalk = 0; this.wStalk = 0; this.wShriek = 0; this.wPsi = 0;
    this.jointSize = 0.036;
    this.effectsEnabled = true;

    this.skinMat = new THREE.MeshStandardMaterial({ color: pal.skin, roughness: 0.46, metalness: 0.08, envMapIntensity: 0.7 });
    this.darkMat = new THREE.MeshStandardMaterial({ color: pal.skinDark, roughness: 0.52, metalness: 0.06 });
    this.bellyMat = new THREE.MeshStandardMaterial({ color: pal.belly, roughness: 0.5, metalness: 0.04 });
    this.ridgeMat = new THREE.MeshStandardMaterial({ color: pal.ridge, roughness: 0.4, metalness: 0.18 });
    this.clawMat = new THREE.MeshStandardMaterial({ color: pal.claw, roughness: 0.28, metalness: 0.35, envMapIntensity: 1.0 });
    this.mouthMat = new THREE.MeshStandardMaterial({ color: pal.mouth, roughness: 0.6 });
    this.eyeMat = new THREE.MeshPhysicalMaterial({ color: pal.eye, roughness: 0.08, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05, emissive: new THREE.Color(pal.eyeGlow), emissiveIntensity: 0.3, envMapIntensity: 1.3 });
    this.glintMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75 });
    this.glowMat = new THREE.MeshStandardMaterial({ color: pal.node, emissive: pal.node, emissiveIntensity: 1.6, roughness: 0.25, metalness: 0.1 });

    this.buildTorso();
    this.buildHead();
    this.buildArms();
    this.buildLegs();
    this.buildTail();
    this.buildDetails();
    this.setupRig();
    this.collectMeshes();
    this.calcStats();
    this.applyView({ rep: 'final' });
    this.update(0);
  }

  buildTorso() {
    const T = (this.torso = new THREE.Group());
    T.position.set(0, 1.0, 0);
    this.model.add(T);
    const ctrl = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.2, 0.015), new THREE.Vector3(0, 0.43, 0.02), new THREE.Vector3(0, 0.64, 0.01), new THREE.Vector3(0, 0.78, 0)];
    T.add(U.mesh(U.taperedTubeGeometry(ctrl, bodyRadius, { segments: 26, radial: 14, uvScale: [1.6, 2.2] }), this.skinMat, { name: 'alien-torso' }));
    // pale belly plates
    for (let i = 0; i < 4; i++) {
      const y = 0.12 + i * 0.13;
      T.add(U.sphere(0.13 - 0.01 * i, this.bellyMat, { pos: [0, y, 0.115 + i * 0.006], scale: [1.05, 0.5, 0.32], ws: 16, hs: 10 }));
    }
    // pelvis
    this.model.add(U.sphere(0.16, this.skinMat, { pos: [0, 0.96, 0], scale: [1.25, 0.8, 1.0], ws: 20, hs: 14 }));
    this.model.add(U.sphere(0.13, this.bellyMat, { pos: [0, 0.96, 0.07], scale: [1.0, 0.7, 0.55], ws: 16, hs: 10 }));
    for (const s of [-1, 1]) {
      this.model.add(U.sphere(0.07, this.darkMat, { pos: [s * 0.14, 0.97, 0], scale: [0.8, 1.0, 1.0] }));
      this.model.add(U.cone(0.04, 0.13, this.ridgeMat, { pos: [s * 0.17, 1.05, -0.02], rot: [0, 0, s * -0.55], radial: 8 }));
    }
  }

  buildHead() {
    const N = (this.neck = new THREE.Group());
    N.position.set(0, 0.72, 0.01);
    this.torso.add(N);
    N.add(U.cylinder(0.08, 0.095, 0.2, this.skinMat, { pos: [0, 0.1, 0], radial: 14 }));
    for (const s of [-1, 1]) {
      N.add(U.curveTube([[s * 0.055, 0.02, -0.05], [s * 0.07, 0.1, -0.065], [s * 0.055, 0.19, -0.04]], 0.016, this.darkMat, { tubular: 10, radial: 6 }));
    }
    const H = (this.head = new THREE.Group());
    H.position.set(0, 0.2, 0.03);
    N.add(H);
    // big cranium and narrow face
    H.add(U.sphere(0.27, this.skinMat, { pos: [0, 0.05, -0.01], scale: [1.12, 1.25, 1.15], ws: 28, hs: 20, name: 'alien-head' }));
    H.add(U.sphere(0.19, this.skinMat, { pos: [0, -0.09, 0.05], scale: [0.9, 0.95, 0.82], ws: 22, hs: 16 }));
    H.add(U.sphere(0.2, this.darkMat, { pos: [0, 0.075, 0.17], scale: [1.08, 0.22, 0.45], ws: 20, hs: 10 }));
    for (const s of [-1, 1]) {
      // huge glossy almond eyes with a glint
      H.add(U.sphere(0.105, this.eyeMat, { pos: [s * 0.13, 0.005, 0.205], scale: [0.6, 1.05, 0.42], rot: [0.12, s * 0.22, s * -0.42], ws: 22, hs: 16 }));
      H.add(U.sphere(0.016, this.glintMat, { pos: [s * 0.105, 0.04, 0.252], scale: [1.2, 0.7, 0.5], ws: 8, hs: 6 }));
      H.add(U.sphere(0.065, this.darkMat, { pos: [s * 0.165, -0.08, 0.115], scale: [0.65, 0.8, 0.9] }));
      // ear holes and tiny cheek spikes
      H.add(U.sphere(0.05, this.mouthMat, { pos: [s * 0.255, 0.0, 0.02], scale: [0.24, 0.55, 0.45], ws: 12, hs: 8 }));
      H.add(U.cone(0.022, 0.08, this.ridgeMat, { pos: [s * 0.2, -0.055, 0.06], rot: [0.4, 0, s * -1.1], radial: 7 }));
    }
    // nostril slits and thin mouth
    for (const s of [-1, 1]) H.add(U.box(0.022, 0.035, 0.02, this.mouthMat, { pos: [s * 0.03, -0.095, 0.292], rot: [0.2, 0, s * 0.25] }));
    H.add(U.box(0.11, 0.016, 0.03, this.mouthMat, { pos: [0, -0.165, 0.262] }));
    // articulated lower jaw
    const jaw = (this.jaw = new THREE.Group());
    jaw.position.set(0, -0.165, 0.1);
    H.add(jaw);
    jaw.add(U.sphere(0.085, this.darkMat, { pos: [0, -0.035, 0.09], scale: [1.05, 0.55, 1.0], ws: 18, hs: 12 }));
    jaw.add(U.sphere(0.06, this.mouthMat, { pos: [0, 0.02, 0.12], scale: [1.1, 0.35, 0.7], ws: 14, hs: 8 }));
    // psi node on the forehead
    H.add(U.sphere(0.028, this.glowMat, { pos: [0, 0.2, 0.205], scale: [1.0, 1.2, 0.55], ws: 10, hs: 8 }));
    // crest: small ridges on a grey alien, a tall crown on a queen
    const crest = (this.crest = new THREE.Group());
    H.add(crest);
    if (this.queen) {
      for (let i = -2; i <= 2; i++) {
        const len = 0.34 + (2 - Math.abs(i)) * 0.09;
        crest.add(U.cone(0.052, len, this.ridgeMat, { pos: [i * 0.085, 0.3, -0.03 - Math.abs(i) * 0.015], rot: [-0.55, 0, i * 0.2], radial: 9 }));
        crest.add(U.sphere(0.03, this.clawMat, { pos: [i * 0.085, 0.31, -0.03], scale: [0.9, 0.6, 0.9], ws: 8, hs: 6 }));
      }
      for (const s of [-1, 1]) crest.add(U.cone(0.04, 0.22, this.ridgeMat, { pos: [s * 0.24, 0.16, -0.04], rot: [-0.4, 0, s * -0.85], radial: 8 }));
    } else {
      for (let i = -1; i <= 1; i++) {
        crest.add(U.cone(0.034, 0.14 - Math.abs(i) * 0.03, this.ridgeMat, { pos: [i * 0.065, 0.29, -0.03], rot: [-0.6, 0, i * 0.18], radial: 8 }));
      }
    }
  }

  buildArms() {
    this.arms = [];
    for (const s of [-1, 1]) {
      const shoulder = new THREE.Group();
      shoulder.position.set(s * 0.235, 0.56, 0.015);
      this.torso.add(shoulder);
      shoulder.add(U.sphere(0.085, this.skinMat, { pos: [0, 0, 0], scale: [1.05, 0.95, 1.0], ws: 18, hs: 12 }));
      shoulder.add(U.cone(0.045, 0.16, this.ridgeMat, { pos: [s * 0.06, 0.06, -0.01], rot: [-0.2, 0, s * -0.75], radial: 8 }));
      shoulder.add(U.mesh(U.taperedTubeGeometry([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.18, 0.01), new THREE.Vector3(0, -0.36, 0.02)], (t) => [U.lerp(0.064, 0.05, t), U.lerp(0.06, 0.046, t)], { segments: 12, radial: 10 }), this.skinMat, {}));
      const elbow = new THREE.Group();
      elbow.position.set(0, -0.36, 0.02);
      shoulder.add(elbow);
      elbow.add(U.sphere(0.062, this.darkMat, { pos: [0, 0, 0], ws: 16, hs: 10 }));
      elbow.add(U.cone(0.03, 0.12, this.clawMat, { pos: [0, 0.01, -0.055], rot: [-2.2, 0, 0], radial: 7 }));
      elbow.add(U.mesh(U.taperedTubeGeometry([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.18, 0.015), new THREE.Vector3(0, -0.36, 0.02)], (t) => [U.lerp(0.052, 0.04, t), U.lerp(0.048, 0.036, t)], { segments: 12, radial: 10 }), this.skinMat, {}));
      const hand = new THREE.Group();
      hand.position.set(0, -0.36, 0.02);
      elbow.add(hand);
      hand.add(U.sphere(0.052, this.darkMat, { pos: [0, 0, 0], scale: [1.1, 0.72, 0.66], ws: 14, hs: 10 }));
      const fingers = [];
      for (let f = 0; f < 3; f++) {
        const fg = new THREE.Group();
        fg.position.set((f - 1) * 0.032, -0.03, 0.012);
        hand.add(fg);
        fg.add(U.mesh(U.taperedTubeGeometry([new THREE.Vector3(0, 0, 0), new THREE.Vector3((f - 1) * 0.008, -0.12, 0.03), new THREE.Vector3((f - 1) * 0.014, -0.24, 0.045)], (t) => [0.017 * (1 - t * 0.45), 0.016 * (1 - t * 0.45)], { segments: 10, radial: 7 }), this.skinMat, {}));
        fg.add(U.cone(0.015, 0.075, this.clawMat, { pos: [(f - 1) * 0.014, -0.28, 0.05], rot: [Math.PI, 0, 0], radial: 7 }));
        fg.add(U.sphere(0.018, this.ridgeMat, { pos: [0, -0.1, 0.006], scale: [1.1, 0.8, 0.7], ws: 8, hs: 6 }));
        fingers.push(fg);
      }
      const thumb = new THREE.Group();
      thumb.position.set(s * -0.05, -0.015, 0.018);
      hand.add(thumb);
      thumb.add(U.mesh(U.taperedTubeGeometry([new THREE.Vector3(0, 0, 0), new THREE.Vector3(s * -0.06, -0.08, 0.025), new THREE.Vector3(s * -0.08, -0.15, 0.035)], (t) => [0.017 * (1 - t * 0.4), 0.016 * (1 - t * 0.4)], { segments: 9, radial: 7 }), this.skinMat, {}));
      thumb.add(U.cone(0.014, 0.06, this.clawMat, { pos: [s * -0.085, -0.18, 0.038], rot: [Math.PI, 0, s * 0.35], radial: 7 }));
      fingers.push(thumb);
      this.arms.push({ side: s, shoulder, elbow, hand, fingers });
    }
  }

  buildLegs() {
    this.legs = [];
    for (const s of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(s * 0.115, 0.96, 0);
      this.model.add(hip);
      hip.add(U.sphere(0.09, this.darkMat, { pos: [0, 0, 0], scale: [0.9, 0.95, 1.0], ws: 16, hs: 10 }));
      hip.add(U.mesh(U.taperedTubeGeometry([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.22, 0.02), new THREE.Vector3(0, -0.44, 0.03)], (t) => [U.lerp(0.086, 0.066, t), U.lerp(0.08, 0.062, t)], { segments: 12, radial: 10 }), this.skinMat, {}));
      hip.add(U.box(0.075, 0.16, 0.05, this.ridgeMat, { pos: [0, -0.18, 0.07], rot: [0.08, 0, 0] }));
      const knee = new THREE.Group();
      knee.position.set(0, -0.44, 0.03);
      hip.add(knee);
      knee.add(U.sphere(0.066, this.darkMat, { pos: [0, 0, 0], ws: 14, hs: 10 }));
      knee.add(U.cone(0.03, 0.11, this.clawMat, { pos: [0, 0.02, 0.06], rot: [1.35, 0, 0], radial: 7 }));
      knee.add(U.mesh(U.taperedTubeGeometry([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.2, 0.0), new THREE.Vector3(0, -0.42, -0.02)], (t) => [U.lerp(0.06, 0.044, t), U.lerp(0.056, 0.04, t)], { segments: 12, radial: 10 }), this.skinMat, {}));
      const foot = new THREE.Group();
      foot.position.set(0, -0.44, -0.02);
      knee.add(foot);
      foot.add(U.sphere(0.062, this.darkMat, { pos: [0, -0.045, 0.09], scale: [1.1, 0.55, 2.0], ws: 16, hs: 10 }));
      foot.add(U.sphere(0.05, this.skinMat, { pos: [0, -0.02, 0.11], scale: [1.0, 0.7, 1.6], ws: 14, hs: 8 }));
      for (const x of [-0.045, 0, 0.045]) foot.add(U.cone(0.018, 0.1, this.clawMat, { pos: [x, -0.06, 0.25], rot: [Math.PI / 2 - 0.15, 0, 0], radial: 7 }));
      this.legs.push({ side: s, hip, knee, foot });
    }
  }

  buildTail() {
    this.tail = [];
    this.tailTilt = [1.28, -0.18, -0.2, -0.24];
    let parent = this.model;
    const lens = [0.36, 0.32, 0.28, 0.22];
    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Group();
      if (i === 0) seg.position.set(0, 0.95, -0.11);
      else seg.position.set(0, -lens[i - 1] + 0.02, 0);
      parent.add(seg);
      const len = lens[i];
      const r0 = 0.086 - i * 0.017, r1 = Math.max(0.012, r0 - 0.022);
      seg.add(U.mesh(new THREE.CylinderGeometry(r1, r0, len, 12), this.skinMat, { pos: [0, -len / 2, 0] }));
      seg.add(U.sphere(r0 * 0.96, this.darkMat, { pos: [0, 0, 0], ws: 12, hs: 8 }));
      seg.add(U.cone(0.03 - i * 0.004, 0.1 - i * 0.012, this.ridgeMat, { pos: [0, -len * 0.35, -r0 * 0.75], rot: [-1.25, 0, 0], radial: 7 }));
      seg.add(U.cone(0.024 - i * 0.003, 0.075 - i * 0.01, this.ridgeMat, { pos: [0, -len * 0.72, -r1 * 0.75], rot: [-1.25, 0, 0], radial: 7 }));
      this.tail.push(seg);
      parent = seg;
    }
    // tail tip blade
    parent.add(U.cone(0.03, 0.16, this.clawMat, { pos: [0, -0.26, 0], rot: [Math.PI, 0, 0], radial: 8 }));
  }

  buildDetails() {
    const T = this.torso;
    // dorsal spines down the back
    for (let i = 0; i < 4; i++) {
      const y = 0.18 + i * 0.14;
      T.add(U.cone(0.04 - i * 0.004, 0.15 + Math.sin(i * 0.8) * 0.04, this.ridgeMat, { pos: [0, y, -0.145 - Math.sin(i * 0.6) * 0.015], rot: [-0.95, 0, 0], radial: 8 }));
    }
    // collarbone ridges and rib arcs
    for (const s of [-1, 1]) {
      T.add(U.curveTube([[s * 0.03, 0.68, 0.09], [s * 0.12, 0.65, 0.1], [s * 0.21, 0.57, 0.05]], 0.018, this.darkMat, { tubular: 10, radial: 6 }));
      for (const y of [0.27, 0.37]) {
        T.add(U.curveTube([[s * 0.17, y, -0.06], [s * 0.2, y - 0.012, 0.05], [s * 0.12, y - 0.02, 0.135]], 0.015, this.darkMat, { tubular: 10, radial: 6 }));
      }
    }
    // glowing psi node in the chest with a dark ring
    T.add(U.mesh(new THREE.TorusGeometry(0.078, 0.015, 8, 20), this.ridgeMat, { pos: [0, 0.5, 0.165] }));
    this.node = U.sphere(0.06, this.glowMat, { pos: [0, 0.5, 0.172], scale: [1.0, 1.15, 0.5], ws: 16, hs: 12 });
    T.add(this.node);
    // small knuckle bumps on hands
    for (const arm of this.arms) {
      for (let i = 0; i < 3; i++) arm.hand.add(U.sphere(0.015, this.ridgeMat, { pos: [(i - 1) * 0.032, -0.035, 0.03], ws: 7, hs: 5 }));
    }
  }

  setupRig() {
    const pts = [], names = [], bones = [];
    const add = (n, p) => { pts.push(p); names.push(n); return pts.length - 1; };
    const pelvis = add('pelvis', [0, 0.96, 0]);
    const chest = add('chest', [0, 1.48, 0.01]);
    const neck = add('neck', [0, 1.74, 0.02]);
    const head = add('head', [0, 1.94, 0.04]);
    const jaw = add('jaw', [0, 1.82, 0.2]);
    bones.push([pelvis, chest], [chest, neck], [neck, head], [head, jaw]);
    for (const arm of this.arms) {
      const s = arm.side;
      const sh = add('shoulder', [s * 0.235, 1.56, 0.015]);
      const el = add('elbow', [s * 0.235, 1.2, 0.035]);
      const ha = add('hand', [s * 0.235, 0.84, 0.055]);
      bones.push([chest, sh], [sh, el], [el, ha]);
    }
    for (const leg of this.legs) {
      const s = leg.side;
      const hp = add('hip', [s * 0.115, 0.96, 0]);
      const kn = add('knee', [s * 0.115, 0.52, 0.03]);
      const ft = add('foot', [s * 0.115, 0.08, 0.01]);
      bones.push([pelvis, hp], [hp, kn], [kn, ft]);
    }
    const tb = add('tail', [0, 0.95, -0.11]);
    const tm = add('tail', [0, 0.8, -0.42]);
    const tt = add('tail', [0, 0.76, -0.74]);
    const te = add('tail', [0, 0.86, -1.02]);
    bones.push([pelvis, tb], [tb, tm], [tm, tt], [tt, te]);
    this.rigPoints = pts; this.rigPointNames = names; this.rigBones = bones;
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    this.time += dt; this.clipTime += dt;
    const t = this.time, clip = this.currentClip;
    const k = Math.min(1, dt * 6);
    this.wWalk += ((clip === 'walk' ? 1 : 0) - this.wWalk) * k;
    this.wStalk += ((clip === 'stalk' ? 1 : 0) - this.wStalk) * Math.min(1, dt * 5);
    const shriekNow = clip === 'shriek' && this.clipTime < 2.0;
    const psiNow = clip === 'psi' && this.clipTime < 2.6;
    this.wShriek += ((shriekNow ? 1 : 0) - this.wShriek) * Math.min(1, dt * 8);
    this.wPsi += ((psiNow ? 1 : 0) - this.wPsi) * Math.min(1, dt * 5);
    const wW = this.wWalk, wS = this.wStalk, moving = Math.max(wW, wS);
    const shriekEnv = shriekNow ? Math.sin(Math.min(1, this.clipTime / 2.0) * Math.PI) * this.wShriek : 0;
    const psiEnv = psiNow ? Math.sin(Math.min(1, this.clipTime / 2.6) * Math.PI) * this.wPsi : 0;
    const stalkBlend = wS / Math.max(0.001, wW + wS);

    // levitation and crouch
    this.model.position.y = Math.sin(t * 1.5) * 0.012 + psiEnv * 0.1 + shriekEnv * 0.02;
    const phase = t * (5.2 + 2.8 * stalkBlend);
    const stride = 0.42 * wW + 0.68 * wS;
    const kneeAmp = 0.55 * wW + 0.95 * wS;

    // torso lean, twist and breathing
    const bob = Math.abs(Math.sin(phase)) * (0.018 * wW + 0.03 * wS) + Math.sin(t * 1.4) * 0.009 * (1 - moving);
    this.torso.position.set(Math.sin(phase) * 0.018 * moving, 1.0 + bob - 0.05 * stalkBlend * moving, 0.02 * stalkBlend * moving);
    this.torso.rotation.x = 0.04 * wW + 0.24 * wS - 0.12 * shriekEnv - 0.04 * psiEnv + Math.sin(t * 1.2) * 0.012 * (1 - moving);
    this.torso.rotation.y = Math.sin(phase) * 0.09 * moving + Math.sin(t * 0.9) * 0.025 * (1 - moving);
    this.torso.rotation.z = Math.sin(t * 1.1) * 0.018 * (1 - moving) + Math.sin(t * 26) * 0.02 * shriekEnv;

    // neck and head
    this.neck.rotation.x = Math.sin(t * 1.2) * 0.025 + 0.04 * wW - 0.14 * wS - 0.12 * shriekEnv - 0.1 * psiEnv;
    this.head.rotation.x = Math.sin(t * 1.3 + 0.5) * 0.03 - 0.26 * shriekEnv - 0.1 * psiEnv;
    this.head.rotation.y = Math.sin(t * 0.6) * 0.14 * (1 - moving) + Math.sin(t * 2.2) * 0.03 * moving + Math.sin(t * 32) * 0.035 * shriekEnv;
    this.head.rotation.z = Math.sin(t * 0.9) * 0.035 * (1 - moving) + 0.16 * psiEnv + Math.sin(t * 1.6) * 0.03 * psiEnv;
    this.jaw.rotation.x = 0.04 + Math.sin(t * 1.1) * 0.02 + shriekEnv * 0.58 + psiEnv * 0.1;
    this.crest.scale.setScalar(1 + shriekEnv * 0.16 + Math.sin(t * 2.1) * 0.02 * (1 - shriekEnv));

    // arms and fingers
    for (const arm of this.arms) {
      const s = arm.side;
      const ph = s === 1 ? 0 : Math.PI;
      let sx = Math.sin(t * 1.2 + s) * 0.05 * (1 - moving) + Math.sin(phase + ph) * 0.34 * moving;
      let sz = s * 0.16;
      let ex = -0.28 + Math.sin(t * 1.6 + s) * 0.06 * (1 - moving) - Math.sin(phase + ph) * 0.2 * moving;
      let hx = -0.05;
      if (psiEnv > 0.001) {
        sx = U.lerp(sx, -1.42, psiEnv);
        sz = U.lerp(sz, s * (0.16 + 0.42 * psiEnv), 1);
        ex = U.lerp(ex, -0.22, psiEnv);
        hx = U.lerp(hx, -0.5, psiEnv);
      }
      if (shriekEnv > 0.001) {
        sx = U.lerp(sx, 0.36 + Math.sin(t * 22 + s) * 0.06, shriekEnv);
        sz = U.lerp(sz, s * (0.16 + 0.75 * shriekEnv), 1);
        ex = U.lerp(ex, -0.12, shriekEnv);
        hx = U.lerp(hx, -0.3, shriekEnv);
      }
      arm.shoulder.rotation.x = sx;
      arm.shoulder.rotation.z = sz;
      arm.shoulder.rotation.y = s * -0.05;
      arm.elbow.rotation.x = ex;
      arm.hand.rotation.x = hx;
      arm.hand.rotation.z = Math.sin(t * 1.8 + s) * 0.06 * (1 - moving);
      for (let i = 0; i < arm.fingers.length; i++) {
        const f = arm.fingers[i];
        const isThumb = i === 3;
        f.rotation.x = Math.sin(t * 2.1 + i * 0.8 + s) * 0.045 + psiEnv * -0.32 + shriekEnv * -0.28;
        f.rotation.z = psiEnv * (isThumb ? s * -0.34 : (i - 1) * 0.22) + shriekEnv * (isThumb ? s * -0.25 : (i - 1) * 0.12);
      }
    }

    // digitigrade legs
    for (const leg of this.legs) {
      const ph = leg.side === 1 ? 0 : Math.PI;
      const s = Math.sin(phase + ph);
      const lift = Math.max(0, Math.sin(phase + ph + 0.55));
      leg.hip.rotation.x = -s * stride + Math.sin(t * 1.0 + ph) * 0.015 * (1 - moving);
      leg.knee.rotation.x = lift * kneeAmp + 0.05 * moving;
      leg.foot.rotation.x = s * stride * 0.35 - lift * kneeAmp * 0.36;
      leg.hip.rotation.z = leg.side * 0.02;
    }

    // whip tail
    for (let i = 0; i < this.tail.length; i++) {
      const seg = this.tail[i];
      seg.rotation.x = this.tailTilt[i] + Math.sin(t * 1.3 + i * 0.6) * 0.045 - (i === 0 ? 0.1 * wS : 0) + shriekEnv * Math.sin(t * 12 + i * 0.7) * 0.16 + psiEnv * -0.08;
      seg.rotation.y = Math.sin(t * 1.1 + i * 0.7) * 0.2 * (1 - moving * 0.35) + Math.sin(phase - i * 0.45) * 0.16 * moving + psiEnv * Math.sin(t * 1.8 + i * 0.5) * 0.1;
    }

    // bioluminescent nodes and eyes
    this.glowMat.emissiveIntensity = 1.5 + Math.sin(t * 2.4) * 0.35 + psiEnv * 3.2 + shriekEnv * 1.1;
    this.eyeMat.emissiveIntensity = 0.3 + shriekEnv * 1.8 + psiEnv * 0.9;
    this.node.scale.set(1 + psiEnv * 0.25 + Math.sin(t * 3.2) * 0.04, 1.15 + psiEnv * 0.25, 0.5);
  }
}

export { PALETTES as ALIEN_PALETTES };
