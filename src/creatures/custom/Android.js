import * as THREE from 'three';
import { CustomCreature } from './base.js';
import * as U from './utils.js';

const PALETTES = {
  steel: { base: '#8b98a8', plate: '#aeb9c8', dark: '#2a303a', accent: '#d9a441', glow: '#7fe9ff', seam: '#1c222b' },
  gold: { base: '#c99a3a', plate: '#e2bb6c', dark: '#3a2a14', accent: '#fff0c0', glow: '#ffe27a', seam: '#241a0c' },
  obsidian: { base: '#343946', plate: '#4a5060', dark: '#10131a', accent: '#9b7bd8', glow: '#ff5bd8', seam: '#080a0e' },
  ivory: { base: '#e2d8c4', plate: '#f4ead6', dark: '#5c5344', accent: '#c9a35a', glow: '#7fffe0', seam: '#3a342c' },
  rose: { base: '#e8b8b0', plate: '#f6d6ce', dark: '#5a3a3a', accent: '#f2c46a', glow: '#ff9ec4', seam: '#3d2626' },
  jade: { base: '#4a8f77', plate: '#7fbf9f', dark: '#1d3830', accent: '#e2c070', glow: '#b8ff8a', seam: '#122620' },
  copper: { base: '#b8703a', plate: '#d99a62', dark: '#3a2414', accent: '#ffd9a0', glow: '#ffb347', seam: '#24160c' },
  crimson: { base: '#a83a38', plate: '#cf6460', dark: '#3a1616', accent: '#f2c46a', glow: '#ff8a6a', seam: '#240e0e' },
  violet: { base: '#6d4fa8', plate: '#9a7cd0', dark: '#2a1d48', accent: '#e2d0f5', glow: '#e0a0ff', seam: '#1a1230' },
  cobalt: { base: '#3f6fb8', plate: '#6a9ce0', dark: '#16284a', accent: '#d0e2ff', glow: '#7fe0ff', seam: '#0e1a30' },
};

export class Android extends CustomCreature {
  constructor({ seed = 13, palette = 'steel', size = 1 } = {}) {
    const pal = PALETTES[palette] || PALETTES.steel;
    super({
      clips: [
        { id: 'idle', label: 'Idle', kind: 'idle' },
        { id: 'walk', label: 'Walk', kind: 'move', speed: 1.1 },
        { id: 'run', label: 'Run', kind: 'move', speed: 2.2 },
        { id: 'wave', label: 'Wave', kind: 'action', duration: 2.0 },
        { id: 'scan', label: 'Scan', kind: 'action', duration: 2.4 },
      ],
      radius: 1.15, center: new THREE.Vector3(0, 1.05, 0), flyY: 0, size,
    });
    this.palette = pal;
    this.paletteName = palette;
    this.R = U.mulberry32(seed * 29 + 3);
    this.wWalk = 0; this.wRun = 0; this.wWave = 0; this.wScan = 0;
    this.jointSize = 0.034;
    this.effectsEnabled = true;

    this.plateMat = new THREE.MeshStandardMaterial({ color: pal.plate, roughness: 0.34, metalness: 0.62, envMapIntensity: 0.9 });
    this.baseMat = new THREE.MeshStandardMaterial({ color: pal.base, roughness: 0.42, metalness: 0.55, envMapIntensity: 0.85 });
    this.darkMat = new THREE.MeshStandardMaterial({ color: pal.dark, roughness: 0.48, metalness: 0.7, envMapIntensity: 0.9 });
    this.jointMat = new THREE.MeshStandardMaterial({ color: '#1b1f27', roughness: 0.36, metalness: 0.85, envMapIntensity: 1.0 });
    this.trimMat = new THREE.MeshStandardMaterial({ color: pal.accent, roughness: 0.28, metalness: 0.9, envMapIntensity: 1.1 });
    this.seamMat = new THREE.MeshStandardMaterial({ color: pal.seam, roughness: 0.6, metalness: 0.4 });
    this.glowMat = new THREE.MeshStandardMaterial({ color: pal.glow, emissive: pal.glow, emissiveIntensity: 1.7, roughness: 0.18, metalness: 0.25 });
    this.darkGlowMat = new THREE.MeshStandardMaterial({ color: pal.glow, emissive: pal.glow, emissiveIntensity: 0.35, roughness: 0.3, metalness: 0.4 });

    this.buildTorso();
    this.buildHead();
    this.buildArms();
    this.buildLegs();
    this.buildDetails();
    this.setupRig();
    this.collectMeshes();
    this.calcStats();
    this.applyView({ rep: 'final' });
    this.update(0);
  }

  buildTorso() {
    const T = (this.torso = new THREE.Group());
    T.position.set(0, 1.12, 0);
    this.model.add(T);
    // waist and abdomen
    T.add(U.cylinder(0.105, 0.13, 0.16, this.jointMat, { pos: [0, 0.02, 0], radial: 16 }));
    T.add(U.box(0.3, 0.16, 0.2, this.baseMat, { pos: [0, 0.07, 0] }));
    T.add(U.box(0.32, 0.04, 0.22, this.trimMat, { pos: [0, 0.0, 0] }));
    for (const s of [-1, 1]) T.add(U.box(0.03, 0.14, 0.18, this.darkMat, { pos: [s * 0.155, 0.06, 0] }));
    // chest shell
    T.add(U.box(0.44, 0.36, 0.27, this.baseMat, { pos: [0, 0.32, 0.0], name: 'android-chest' }));
    T.add(U.box(0.38, 0.25, 0.06, this.plateMat, { pos: [0, 0.34, 0.145] }));
    T.add(U.box(0.42, 0.05, 0.29, this.plateMat, { pos: [0, 0.505, 0] }));
    T.add(U.box(0.05, 0.3, 0.28, this.seamMat, { pos: [0, 0.3, 0.0] }));
    // collar and neck
    T.add(U.cylinder(0.085, 0.11, 0.12, this.darkMat, { pos: [0, 0.55, 0], radial: 14 }));
    T.add(U.mesh(new THREE.TorusGeometry(0.108, 0.022, 8, 20), this.trimMat, { pos: [0, 0.52, 0], rot: [Math.PI / 2, 0, 0] }));
    // chest reactor core
    T.add(U.mesh(new THREE.TorusGeometry(0.085, 0.02, 8, 22), this.trimMat, { pos: [0, 0.33, 0.17] }));
    const core = U.mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 20), this.glowMat, { pos: [0, 0.33, 0.178], rot: [Math.PI / 2, 0, 0] });
    T.add(core);
    this.core = core;
    // backpack, vents and antenna mast
    T.add(U.box(0.3, 0.26, 0.13, this.darkMat, { pos: [0, 0.33, -0.19] }));
    T.add(U.box(0.24, 0.2, 0.03, this.plateMat, { pos: [0, 0.33, -0.262] }));
    for (let i = 0; i < 4; i++) T.add(U.box(0.19, 0.018, 0.02, this.seamMat, { pos: [0, 0.26 + i * 0.045, -0.28] }));
    T.add(U.cylinderBetween([0.1, 0.45, -0.2], [0.14, 0.78, -0.26], 0.014, this.trimMat, 8));
    T.add(U.sphere(0.024, this.glowMat, { pos: [0.14, 0.79, -0.26], ws: 10, hs: 8 }));
    // side armour ribs
    for (const s of [-1, 1]) {
      T.add(U.box(0.035, 0.22, 0.2, this.plateMat, { pos: [s * 0.225, 0.33, 0] }));
      T.add(U.sphere(0.028, this.trimMat, { pos: [s * 0.12, 0.43, 0.16], ws: 10, hs: 8 }));
      T.add(U.sphere(0.022, this.trimMat, { pos: [s * 0.12, 0.23, 0.16], ws: 10, hs: 8 }));
    }
  }

  buildHead() {
    const H = (this.head = new THREE.Group());
    H.position.set(0, 0.62, 0);
    this.torso.add(H);
    H.add(U.cylinder(0.06, 0.07, 0.09, this.jointMat, { pos: [0, 0.02, 0], radial: 12 }));
    // skull shell
    H.add(U.sphere(0.165, this.baseMat, { pos: [0, 0.2, 0.0], scale: [0.94, 1.08, 1.0], ws: 24, hs: 18 }));
    H.add(U.box(0.24, 0.2, 0.06, this.plateMat, { pos: [0, 0.2, 0.135] }));
    H.add(U.box(0.2, 0.03, 0.07, this.plateMat, { pos: [0, 0.325, 0.11] }));
    // visor and glowing lenses
    H.add(U.box(0.3, 0.095, 0.05, this.jointMat, { pos: [0, 0.215, 0.165] }));
    for (const s of [-1, 1]) {
      H.add(U.box(0.075, 0.036, 0.025, this.glowMat, { pos: [s * 0.065, 0.215, 0.195] }));
      H.add(U.box(0.05, 0.045, 0.02, this.darkGlowMat, { pos: [s * 0.115, 0.205, 0.19], rot: [0, 0, s * 0.35] }));
      // ear discs and cheek vents
      H.add(U.mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 18), this.darkMat, { pos: [s * 0.163, 0.19, 0.0], rot: [0, 0, Math.PI / 2] }));
      H.add(U.mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 16), this.trimMat, { pos: [s * 0.172, 0.19, 0.0], rot: [0, 0, Math.PI / 2] }));
      H.add(U.box(0.03, 0.075, 0.04, this.glowMat, { pos: [s * 0.182, 0.19, 0.0] }));
      for (let i = 0; i < 3; i++) H.add(U.box(0.05, 0.008, 0.02, this.seamMat, { pos: [s * 0.082, 0.12 - i * 0.018, 0.16] }));
    }
    // chin and jaw plate
    H.add(U.box(0.14, 0.035, 0.08, this.trimMat, { pos: [0, 0.085, 0.145] }));
    H.add(U.box(0.1, 0.06, 0.09, this.darkMat, { pos: [0, 0.125, 0.12] }));
    // crest fin and twin antennae
    H.add(U.box(0.025, 0.07, 0.2, this.trimMat, { pos: [0, 0.345, -0.02] }));
    for (const s of [-1, 1]) {
      H.add(U.cylinderBetween([s * 0.09, 0.31, -0.03], [s * 0.14, 0.46, -0.09], 0.011, this.trimMat, 7));
      H.add(U.sphere(0.02, this.glowMat, { pos: [s * 0.14, 0.465, -0.09], ws: 8, hs: 6 }));
    }
  }

  buildArms() {
    this.arms = [];
    for (const s of [-1, 1]) {
      const shoulder = new THREE.Group();
      shoulder.position.set(s * 0.28, 0.44, 0);
      this.torso.add(shoulder);
      shoulder.add(U.sphere(0.095, this.plateMat, { pos: [0, 0.0, 0], scale: [1.1, 0.95, 1.0], ws: 18, hs: 12 }));
      shoulder.add(U.mesh(new THREE.TorusGeometry(0.082, 0.02, 8, 20), this.trimMat, { pos: [s * 0.04, 0.0, 0], rot: [0, Math.PI / 2, 0] }));
      shoulder.add(U.box(0.1, 0.06, 0.16, this.plateMat, { pos: [s * 0.065, 0.085, 0], rot: [0, 0, s * -0.35] }));
      shoulder.add(U.cylinder(0.06, 0.07, 0.26, this.baseMat, { pos: [0, -0.17, 0], radial: 12 }));
      shoulder.add(U.box(0.065, 0.14, 0.085, this.plateMat, { pos: [s * 0.035, -0.16, 0.025], rot: [0, 0, s * -0.08] }));
      const elbow = new THREE.Group();
      elbow.position.set(0, -0.32, 0);
      shoulder.add(elbow);
      elbow.add(U.sphere(0.068, this.jointMat, { pos: [0, 0, 0], ws: 16, hs: 10 }));
      elbow.add(U.mesh(new THREE.TorusGeometry(0.06, 0.016, 7, 18), this.trimMat, { pos: [0, 0, 0], rot: [0, 0, Math.PI / 2] }));
      elbow.add(U.cylinder(0.055, 0.065, 0.26, this.baseMat, { pos: [0, -0.16, 0], radial: 12 }));
      elbow.add(U.box(0.075, 0.17, 0.075, this.plateMat, { pos: [0, -0.15, 0.02] }));
      elbow.add(U.box(0.035, 0.04, 0.06, this.glowMat, { pos: [0, -0.11, 0.06] }));
      const hand = new THREE.Group();
      hand.position.set(0, -0.31, 0);
      elbow.add(hand);
      hand.add(U.sphere(0.052, this.jointMat, { pos: [0, 0.01, 0], ws: 14, hs: 10 }));
      hand.add(U.box(0.1, 0.1, 0.055, this.plateMat, { pos: [0, -0.06, 0.005] }));
      const fingers = [];
      for (let f = 0; f < 3; f++) {
        const fg = new THREE.Group();
        fg.position.set((f - 1) * 0.032, -0.1, 0.008);
        hand.add(fg);
        fg.add(U.box(0.022, 0.085, 0.03, this.darkMat, { pos: [0, -0.04, 0.006] }));
        fg.add(U.box(0.02, 0.05, 0.026, this.baseMat, { pos: [0, -0.1, 0.014], rot: [0.35, 0, 0] }));
        fg.add(U.sphere(0.012, this.trimMat, { pos: [0, -0.028, 0.02], ws: 7, hs: 5 }));
        fingers.push(fg);
      }
      const thumb = new THREE.Group();
      thumb.position.set(s * -0.052, -0.045, 0.015);
      hand.add(thumb);
      thumb.add(U.box(0.024, 0.07, 0.03, this.darkMat, { pos: [s * -0.018, -0.03, 0.01], rot: [0, 0, s * 0.65] }));
      thumb.add(U.sphere(0.012, this.trimMat, { pos: [s * -0.036, -0.06, 0.018], ws: 7, hs: 5 }));
      fingers.push(thumb);
      this.arms.push({ side: s, shoulder, elbow, hand, fingers });
    }
  }

  buildLegs() {
    this.legs = [];
    for (const s of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(s * 0.13, 0.92, 0);
      this.model.add(hip);
      hip.add(U.sphere(0.105, this.darkMat, { pos: [0, 0, 0], scale: [0.95, 0.9, 1], ws: 18, hs: 12 }));
      hip.add(U.mesh(new THREE.TorusGeometry(0.09, 0.02, 8, 20), this.trimMat, { pos: [s * 0.03, 0, 0], rot: [0, Math.PI / 2, 0] }));
      hip.add(U.cylinder(0.085, 0.1, 0.32, this.baseMat, { pos: [0, -0.2, 0], radial: 14 }));
      hip.add(U.box(0.09, 0.24, 0.11, this.plateMat, { pos: [0, -0.2, 0.045] }));
      hip.add(U.box(0.04, 0.12, 0.03, this.trimMat, { pos: [s * 0.06, -0.16, 0.04] }));
      const knee = new THREE.Group();
      knee.position.set(0, -0.42, 0);
      hip.add(knee);
      knee.add(U.sphere(0.082, this.jointMat, { pos: [0, 0, 0], ws: 16, hs: 10 }));
      knee.add(U.mesh(new THREE.TorusGeometry(0.07, 0.018, 7, 18), this.trimMat, { pos: [0, 0, 0.02], rot: [0, 0, 0] }));
      knee.add(U.box(0.105, 0.1, 0.075, this.plateMat, { pos: [0, 0.01, 0.062] }));
      knee.add(U.cylinder(0.07, 0.085, 0.34, this.baseMat, { pos: [0, -0.19, 0], radial: 14 }));
      knee.add(U.box(0.085, 0.2, 0.09, this.plateMat, { pos: [0, -0.18, 0.042] }));
      for (const z of [-0.03, 0.25]) knee.add(U.sphere(0.02, this.trimMat, { pos: [s * 0.07, -0.3, z], ws: 8, hs: 6 }));
      const foot = new THREE.Group();
      foot.position.set(0, -0.38, 0);
      knee.add(foot);
      foot.add(U.sphere(0.062, this.jointMat, { pos: [0, 0, 0], ws: 14, hs: 10 }));
      foot.add(U.box(0.145, 0.085, 0.3, this.darkMat, { pos: [0, -0.06, 0.075] }));
      foot.add(U.box(0.125, 0.045, 0.16, this.plateMat, { pos: [0, -0.008, 0.14] }));
      foot.add(U.box(0.155, 0.05, 0.1, this.plateMat, { pos: [0, -0.088, 0.12] }));
      for (const x of [-0.045, 0.045]) foot.add(U.box(0.035, 0.04, 0.07, this.trimMat, { pos: [x, -0.1, 0.19] }));
      this.legs.push({ side: s, hip, knee, foot, restY: 0.92 });
    }
  }

  buildDetails() {
    const T = this.torso;
    // belt bolts, plate seams and shoulder labels
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) T.add(U.sphere(0.016, this.trimMat, { pos: [s * 0.19, 0.22 + i * 0.07, 0.105], ws: 8, hs: 6 }));
      T.add(U.curveTube([[s * 0.05, 0.5, 0.14], [s * 0.14, 0.47, 0.14], [s * 0.2, 0.4, 0.12]], 0.012, this.glowMat, { tubular: 10, radial: 5 }));
      T.add(U.box(0.02, 0.05, 0.03, this.trimMat, { pos: [s * 0.232, 0.1, 0] }));
    }
    T.add(U.box(0.12, 0.025, 0.02, this.seamMat, { pos: [0, 0.42, 0.18] }));
    T.add(U.box(0.07, 0.07, 0.025, this.trimMat, { pos: [0, 0.44, 0.18], rot: [0, 0, Math.PI / 4] }));
    // hip skirt plates and back cables
    for (const s of [-1, 1]) {
      this.model.add(U.box(0.09, 0.16, 0.18, this.plateMat, { pos: [s * 0.17, 0.95, 0.0], rot: [0, 0, s * 0.12] }));
      this.model.add(U.sphere(0.024, this.trimMat, { pos: [s * 0.17, 1.0, 0.09], ws: 8, hs: 6 }));
      this.model.add(U.curveTube([[s * 0.1, 1.04, -0.16], [s * 0.14, 0.92, -0.17], [s * 0.15, 0.78, -0.12]], 0.016, this.seamMat, { tubular: 10, radial: 6 }));
    }
    this.model.add(U.mesh(new THREE.TorusGeometry(0.135, 0.022, 8, 22), this.darkMat, { pos: [0, 0.92, 0], rot: [Math.PI / 2, 0, 0] }));
    // knee bolt rows on the upper legs
    for (const leg of this.legs) {
      for (const y of [-0.12, -0.3]) leg.hip.add(U.sphere(0.017, this.trimMat, { pos: [leg.side * 0.088, y, 0], ws: 8, hs: 6 }));
    }
  }

  setupRig() {
    const pts = [], names = [], bones = [];
    const add = (n, p) => { pts.push(p); names.push(n); return pts.length - 1; };
    const pelvis = add('pelvis', [0, 0.95, 0]);
    const chest = add('chest', [0, 1.42, 0]);
    const neck = add('neck', [0, 1.66, 0]);
    const head = add('head', [0, 1.86, 0]);
    bones.push([pelvis, chest], [chest, neck], [neck, head]);
    for (const arm of this.arms) {
      const s = arm.side;
      const sh = add('shoulder', [s * 0.28, 1.56, 0]);
      const el = add('elbow', [s * 0.28, 1.24, 0]);
      const ha = add('hand', [s * 0.28, 0.92, 0]);
      bones.push([chest, sh], [sh, el], [el, ha]);
    }
    for (const leg of this.legs) {
      const s = leg.side;
      const hp = add('hip', [s * 0.13, 0.92, 0]);
      const kn = add('knee', [s * 0.13, 0.5, 0]);
      const ft = add('foot', [s * 0.13, 0.12, 0]);
      bones.push([pelvis, hp], [hp, kn], [kn, ft]);
    }
    this.rigPoints = pts; this.rigPointNames = names; this.rigBones = bones;
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    this.time += dt; this.clipTime += dt;
    const t = this.time, clip = this.currentClip;
    const k = Math.min(1, dt * 6);
    this.wWalk += ((clip === 'walk' ? 1 : 0) - this.wWalk) * k;
    this.wRun += ((clip === 'run' ? 1 : 0) - this.wRun) * Math.min(1, dt * 4.5);
    const waveNow = clip === 'wave' && this.clipTime < 2.0;
    const scanNow = clip === 'scan' && this.clipTime < 2.4;
    this.wWave += ((waveNow ? 1 : 0) - this.wWave) * Math.min(1, dt * 7);
    this.wScan += ((scanNow ? 1 : 0) - this.wScan) * Math.min(1, dt * 6);
    const wW = this.wWalk, wR = this.wRun, moving = Math.max(wW, wR);
    const waveEnv = waveNow ? Math.sin(Math.min(1, this.clipTime / 2.0) * Math.PI) * this.wWave : 0;
    const scanEnv = scanNow ? Math.sin(Math.min(1, this.clipTime / 2.4) * Math.PI) * this.wScan : 0;
    const wp = U.clamp(this.clipTime / 2.0, 0, 1);
    const sp = U.clamp(this.clipTime / 2.4, 0, 1);
    const waveMotion = waveEnv * (0.35 + 0.65 * Math.abs(Math.sin(Math.min(1, wp * 1.15) * Math.PI)));

    // torso sway / lean
    const bob = Math.sin(t * 1.6) * 0.008 * (1 - moving) + Math.abs(Math.sin(t * (6.4 + 5.2 * wR))) * (0.022 * wW + 0.045 * wR);
    this.torso.position.set(Math.sin(t * 6.4) * 0.012 * moving, 1.12 + bob + waveEnv * 0.01, 0);
    this.torso.rotation.x = 0.05 * wW + 0.2 * wR + scanEnv * 0.04;
    this.torso.rotation.y = Math.sin(t * 6.4) * 0.06 * moving + scanEnv * Math.sin(sp * Math.PI * 2) * 0.18;
    this.torso.rotation.z = Math.sin(t * 1.1) * 0.012 * (1 - moving);

    // head look, scan sweep and nod
    this.head.rotation.y = scanEnv * Math.sin(sp * Math.PI * 3) * 0.6 + Math.sin(t * 0.7) * 0.1 * (1 - moving) * (1 - scanEnv);
    this.head.rotation.x = Math.sin(t * 1.2) * 0.03 + scanEnv * -0.08 + waveEnv * 0.05;
    this.head.rotation.z = Math.sin(t * 0.8) * 0.02 + waveEnv * 0.08 + Math.sin(t * 5) * 0.03 * scanEnv;

    // legs
    const phase = t * (6.4 + 5.2 * wR);
    const stride = 0.42 * wW + 0.62 * wR;
    const kneeLift = 0.62 * wW + 0.9 * wR;
    for (const leg of this.legs) {
      const ph = leg.side === 1 ? 0 : Math.PI;
      const s = Math.sin(phase + ph);
      const lift = Math.max(0, Math.sin(phase + ph + 0.55));
      leg.hip.rotation.x = -s * stride + Math.sin(t * 1.1 + ph) * 0.015 * (1 - moving);
      leg.knee.rotation.x = lift * kneeLift + 0.05 * wW + 0.08 * wR;
      leg.foot.rotation.x = s * stride * 0.35 - lift * kneeLift * 0.4;
      leg.hip.rotation.z = leg.side * (0.015 + 0.02 * wR);
      leg.hip.position.y = 0.92 + Math.abs(Math.sin(phase + ph)) * (0.012 * wW + 0.03 * wR);
    }

    // arms: counter swing, wave and scan point
    for (const arm of this.arms) {
      const s = arm.side;
      const ph = s === 1 ? 0 : Math.PI;
      let sx = Math.sin(phase + ph) * (0.38 * wW + 0.58 * wR) + Math.sin(t * 1.2 + s) * 0.045 * (1 - moving);
      let sz = s * (0.09 + 0.03 * wR);
      let ex = -0.2 - Math.sin(phase + ph) * 0.25 * (wW + wR) - 0.15 * wR;
      let hz = 0;
      if (s === 1) {
        // wave: right arm lifts and the forearm swings side to side
        sx = U.lerp(sx, -0.12, waveMotion);
        sz = U.lerp(sz, 2.2, waveMotion);
        ex = U.lerp(ex, -0.35, waveMotion);
        hz = Math.sin(t * 11) * 0.45 * waveMotion;
      }
      if (s === 1) {
        // scan: right arm points forward
        sx = U.lerp(sx, -1.32, scanEnv * 0.9);
        sz = U.lerp(sz, 0.16, scanEnv * 0.9);
        ex = U.lerp(ex, -0.12, scanEnv * 0.9);
        hz = 0;
      }
      arm.shoulder.rotation.x = sx;
      arm.shoulder.rotation.z = sz;
      arm.shoulder.rotation.y = s * -0.05;
      arm.elbow.rotation.x = ex;
      arm.hand.rotation.z = hz;
      arm.hand.rotation.x = -0.08 + waveMotion * 0.15;
      for (let i = 0; i < arm.fingers.length; i++) {
        const f = arm.fingers[i];
        const curl = 0.12 + Math.sin(t * 1.4 + i + s) * 0.04 + waveMotion * -0.25 + scanEnv * 0.1;
        f.rotation.x = curl;
      }
    }

    // glowing visor, core and antenna tips
    this.glowMat.emissiveIntensity = 1.7 + Math.sin(t * 3.1) * 0.35 + scanEnv * 2.2 + waveEnv * 0.6;
    this.darkGlowMat.emissiveIntensity = 0.35 + Math.sin(t * 2.2 + 1) * 0.2 + scanEnv * 1.4;
    this.core.scale.setScalar(1 + scanEnv * 0.18 + Math.sin(t * 2.6) * 0.03);
  }
}

export { PALETTES as ANDROID_PALETTES };
