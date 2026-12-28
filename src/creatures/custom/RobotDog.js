import * as THREE from 'three';
import { CustomCreature } from './base.js';
import * as U from './utils.js';

const PALETTES = {
  rust: { base: '#8f4a25', dark: '#3a2319', patina: '#3f5a55', accent: '#c08046', plate: '#9c522a', plateDark: '#3b3430', eye: '#6fe8ff', status: '#ff9d3c' },
  steel: { base: '#7c8794', dark: '#20262f', patina: '#3b6f86', accent: '#c7d2df', plate: '#8b98a8', plateDark: '#2a303a', eye: '#8ff6ff', status: '#62ffd0' },
  gold: { base: '#a67a2c', dark: '#3a2a14', patina: '#4d6a4a', accent: '#e2bb6c', plate: '#b58a38', plateDark: '#33291c', eye: '#ffe27a', status: '#ff7a3c' },
  copper: { base: '#9a5a2b', dark: '#2e1c12', patina: '#3f6a5d', accent: '#e0a05a', plate: '#a8622e', plateDark: '#3a2a1e', eye: '#7ff0ff', status: '#ffb347' },
  obsidian: { base: '#2b2f38', dark: '#0d1015', patina: '#3a4a63', accent: '#8f9bb0', plate: '#343946', plateDark: '#171b22', eye: '#ff5bd8', status: '#b06bff' },
  ivory: { base: '#d8cfbd', dark: '#4a4338', patina: '#6e7d78', accent: '#f4ead6', plate: '#e2d8c4', plateDark: '#5c5344', eye: '#7fffe0', status: '#ff8a4a' },
  crimson: { base: '#9c2f2a', dark: '#3a1616', patina: '#6d5a4f', accent: '#e07a5f', plate: '#a83a30', plateDark: '#3a1a1a', eye: '#ffe27a', status: '#ff5d3c' },
  jade: { base: '#3f7f6a', dark: '#16302a', patina: '#7a6a4a', accent: '#a8d8b8', plate: '#4a8f77', plateDark: '#1d3830', eye: '#b8ff8a', status: '#ffd05a' },
};

const _v = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

function drum(radius, width, mat, pos = [0, 0, 0], opts = {}) {
  const m = U.mesh(new THREE.CylinderGeometry(radius, radius, width, opts.seg || 18), mat, { pos, rot: [0, 0, Math.PI / 2] });
  return m;
}
function piston(a, b, rOuter, matOuter, matInner) {
  const g = new THREE.Group();
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const mid = A.clone().lerp(B, 0.55);
  g.add(U.cylinderBetween(a, mid.toArray(), rOuter, matOuter, 10));
  g.add(U.cylinderBetween(mid.toArray(), b, rOuter * 0.48, matInner, 8));
  return g;
}

export class RobotDog extends CustomCreature {
  constructor({ seed = 11, palette = 'rust', size = 1 } = {}) {
    const pal = PALETTES[palette] || PALETTES.rust;
    super({
      clips: [
        { id: 'idle', label: 'Idle', kind: 'idle' },
        { id: 'walk', label: 'Walk', kind: 'move', speed: 1.2 },
        { id: 'gallop', label: 'Gallop', kind: 'move', speed: 2.7 },
        { id: 'attack', label: 'Attack', kind: 'action', duration: 1.9 },
        { id: 'bark', label: 'Bark', kind: 'action', duration: 1.6 },
      ],
      radius: 1.3, center: new THREE.Vector3(0, 0.82, 0.05), flyY: 0, size,
    });
    this.palette = pal;
    this.wWalk = 0; this.wGallop = 0; this.wAttack = 0; this.wBark = 0;
    this.jointSize = 0.036;
    this.effectsEnabled = true;

    const rustMap = U.makeMetalTexture({ seed: seed + 1, base: pal.base, dark: pal.dark, patina: pal.patina, accent: pal.accent, repeat: [1, 1] });
    const plateMap = U.makeMetalTexture({ seed: seed + 7, base: pal.plate, dark: pal.dark, patina: pal.patina, accent: pal.accent, repeat: [1, 1] });
    const darkMap = U.makeMetalTexture({ seed: seed + 13, base: '#4a4038', dark: '#161513', patina: '#2f4f4b', accent: '#8c7a66', repeat: [1, 1] });
    this.rustMap = rustMap;

    this.rustMat = new THREE.MeshStandardMaterial({ map: rustMap, roughness: 0.56, metalness: 0.5, envMapIntensity: 0.85 });
    this.plateMat = new THREE.MeshStandardMaterial({ map: plateMap, roughness: 0.52, metalness: 0.55, envMapIntensity: 0.9 });
    this.darkMat = new THREE.MeshStandardMaterial({ map: darkMap, roughness: 0.5, metalness: 0.72, envMapIntensity: 0.9 });
    this.gunMat = new THREE.MeshStandardMaterial({ color: pal.plateDark, roughness: 0.42, metalness: 0.82, envMapIntensity: 1.0 });
    this.brassMat = new THREE.MeshStandardMaterial({ color: '#bd8a44', roughness: 0.34, metalness: 0.9, envMapIntensity: 1.0 });
    this.chromeMat = new THREE.MeshStandardMaterial({ color: '#cfd5dc', roughness: 0.2, metalness: 0.96, envMapIntensity: 1.15 });
    this.rubberMat = new THREE.MeshStandardMaterial({ color: '#101113', roughness: 0.88, metalness: 0.1 });
    this.lensMat = new THREE.MeshStandardMaterial({ color: pal.eye, emissive: pal.eye, emissiveIntensity: 2.4, roughness: 0.16, metalness: 0.4 });
    this.lensRimMat = new THREE.MeshStandardMaterial({ color: '#0b0d10', roughness: 0.3, metalness: 0.85 });
    this.statusMat = new THREE.MeshStandardMaterial({ color: pal.status, emissive: pal.status, emissiveIntensity: 2.0, roughness: 0.35, metalness: 0.2 });
    this.glow = U.makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 96);

    this.model.position.y = 0;
    this.buildTorso();
    this.buildNeckAndHead();
    this.buildTail();
    this.buildLegs();
    this.buildEffects();
    this.buildDetails();
    this.setupRig();
    this.collectMeshes();
    this.calcStats();
    this.applyView({ rep: 'final' });
    this.update(0);
  }

  buildTorso() {
    const B = (this.body = new THREE.Group());
    B.position.set(0, 1.05, -0.02);
    this.model.add(B);
    // main hull
    B.add(U.box(0.52, 0.32, 0.9, this.rustMat, { pos: [0, 0, 0], name: 'robot-hull' }));
    B.add(U.box(0.46, 0.07, 0.84, this.gunMat, { pos: [0, 0.185, -0.01] }));
    B.add(U.box(0.5, 0.09, 0.62, this.darkMat, { pos: [0, -0.18, -0.02] }));
    // top ribs / vents
    for (const z of [-0.3, -0.14, 0.02, 0.18]) B.add(U.box(0.48, 0.035, 0.055, this.plateMat, { pos: [0, 0.225, z] }));
    B.add(U.box(0.3, 0.03, 0.2, this.gunMat, { pos: [0, 0.246, -0.22] }));
    for (let i = 0; i < 5; i++) B.add(U.box(0.02, 0.022, 0.16, this.rubberMat, { pos: [-0.09 + i * 0.045, 0.262, -0.22] }));
    // side armour plates + rivets
    for (const s of [-1, 1]) {
      B.add(U.box(0.045, 0.25, 0.72, this.plateMat, { pos: [s * 0.272, 0.0, 0.0] }));
      B.add(U.box(0.06, 0.07, 0.76, this.gunMat, { pos: [s * 0.278, 0.13, 0.0] }));
      for (const z of [-0.3, -0.1, 0.1, 0.3]) {
        B.add(U.sphere(0.02, this.brassMat, { pos: [s * 0.3, 0.105, z], ws: 8, hs: 6 }));
        B.add(U.sphere(0.02, this.brassMat, { pos: [s * 0.3, -0.105, z], ws: 8, hs: 6 }));
      }
      // hazard stripe block
      B.add(U.box(0.012, 0.1, 0.2, this.brassMat, { pos: [s * 0.298, 0.0, 0.2] }));
    }
    // chest plate and reactor core
    B.add(U.box(0.5, 0.28, 0.1, this.plateMat, { pos: [0, -0.01, 0.45] }));
    B.add(U.box(0.34, 0.17, 0.08, this.gunMat, { pos: [0, 0.02, 0.5] }));
    B.add(drum(0.095, 0.06, this.gunMat, [0, 0.02, 0.53]));
    const core = U.mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.03, 20), this.lensMat, { pos: [0, 0.02, 0.565], rot: [Math.PI / 2, 0, 0] });
    B.add(core);
    B.add(U.mesh(new THREE.TorusGeometry(0.092, 0.018, 8, 22), this.brassMat, { pos: [0, 0.02, 0.552] }));
    for (const s of [-1, 1]) B.add(U.box(0.06, 0.2, 0.07, this.darkMat, { pos: [s * 0.23, -0.01, 0.47] }));
    // rear battery / exhaust pack
    B.add(U.box(0.46, 0.27, 0.26, this.darkMat, { pos: [0, 0.06, -0.55] }));
    B.add(U.box(0.34, 0.05, 0.22, this.plateMat, { pos: [0, 0.215, -0.55] }));
    for (const s of [-1, 1]) {
      const can = U.mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.3, 16), this.rustMat, { pos: [s * 0.155, 0.08, -0.69] });
      B.add(can);
      B.add(drum(0.074, 0.03, this.brassMat, [s * 0.155, 0.225, -0.69]));
      B.add(U.mesh(new THREE.CylinderGeometry(0.038, 0.045, 0.16, 12), this.gunMat, { pos: [s * 0.155, 0.11, -0.82], rot: [Math.PI / 2 - 0.25, 0, 0] }));
      B.add(U.mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.04, 10), this.rubberMat, { pos: [s * 0.155, 0.16, -0.895], rot: [Math.PI / 2 - 0.25, 0, 0] }));
      // cables looping into the hull
      B.add(U.curveTube([[s * 0.2, 0.0, -0.68], [s * 0.3, -0.11, -0.56], [s * 0.3, -0.08, -0.34], [s * 0.25, 0.06, -0.28]], 0.022, this.rubberMat, { tubular: 16, radial: 7 }));
    }
    // rear status light bar
    B.add(U.box(0.24, 0.035, 0.02, this.statusMat, { pos: [0, 0.04, -0.685] }));
    B.add(U.box(0.3, 0.09, 0.02, this.gunMat, { pos: [0, 0.04, -0.675] }));
    this.core = core;
    this.bodyBase = new THREE.Vector3(0, 1.05, -0.02);
  }

  buildNeckAndHead() {
    const N = (this.neck = new THREE.Group());
    N.position.set(0, 0.15, 0.42);
    this.body.add(N);
    // corrugated neck column
    for (let i = 0; i < 4; i++) {
      N.add(U.mesh(new THREE.CylinderGeometry(0.085 - i * 0.004, 0.09 - i * 0.004, 0.045, 14), i % 2 ? this.gunMat : this.darkMat, { pos: [0, 0.03 + i * 0.035, 0.06 + i * 0.05], rot: [0.95, 0, 0] }));
    }
    N.add(U.box(0.11, 0.11, 0.3, this.darkMat, { pos: [0, 0.1, 0.17], rot: [0.75, 0, 0] }));
    for (const s of [-1, 1]) {
      N.add(piston([s * 0.13, 0.0, 0.02], [s * 0.11, 0.16, 0.25], 0.03, this.darkMat, this.chromeMat));
      N.add(U.sphere(0.035, this.brassMat, { pos: [s * 0.13, 0.0, 0.02], ws: 10, hs: 8 }));
    }

    const H = (this.head = new THREE.Group());
    H.position.set(0, 0.24, 0.31);
    N.add(H);
    // skull
    H.add(U.box(0.38, 0.26, 0.32, this.rustMat, { pos: [0, 0, 0], name: 'robot-skull' }));
    H.add(U.box(0.33, 0.055, 0.28, this.plateMat, { pos: [0, 0.152, -0.01] }));
    H.add(U.box(0.07, 0.05, 0.2, this.gunMat, { pos: [0, 0.185, -0.03] }));
    for (const s of [-1, 1]) {
      H.add(U.box(0.035, 0.21, 0.25, this.gunMat, { pos: [s * 0.198, -0.005, -0.01] }));
      H.add(drum(0.07, 0.05, this.darkMat, [s * 0.21, 0.0, 0.02]));
      H.add(drum(0.036, 0.06, this.brassMat, [s * 0.225, 0.0, 0.02]));
      for (const z of [-0.1, 0.1]) H.add(U.sphere(0.017, this.brassMat, { pos: [s * 0.2, 0.09, z], ws: 8, hs: 6 }));
    }
    // face plate
    H.add(U.box(0.33, 0.21, 0.06, this.gunMat, { pos: [0, 0.0, 0.165] }));
    // visor with two glowing lenses
    H.add(U.box(0.29, 0.095, 0.035, this.lensRimMat, { pos: [0, 0.062, 0.196] }));
    this.lenses = [];
    for (const s of [-1, 1]) {
      const rim = drum(0.062, 0.045, this.lensRimMat, [s * 0.078, 0.062, 0.21]);
      rim.rotation.set(Math.PI / 2, 0, 0);
      H.add(rim);
      const lens = U.mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.02, 20), this.lensMat, { pos: [s * 0.078, 0.062, 0.235], rot: [Math.PI / 2, 0, 0] });
      H.add(lens);
      this.lenses.push(lens);
      // brow plate
      H.add(U.box(0.14, 0.03, 0.08, this.plateMat, { pos: [s * 0.085, 0.125, 0.2], rot: [0.25, 0, s * -0.12] }));
    }
    // snout sensor pod
    H.add(U.box(0.2, 0.095, 0.17, this.plateMat, { pos: [0, -0.055, 0.24] }));
    H.add(U.box(0.16, 0.035, 0.14, this.darkMat, { pos: [0, 0.005, 0.245] }));
    const nose = U.sphere(0.036, this.gunMat, { pos: [0, -0.04, 0.335], ws: 12, hs: 9 });
    H.add(nose);
    H.add(U.sphere(0.018, this.statusMat, { pos: [0, -0.04, 0.362], ws: 8, hs: 6 }));
    // little antenna ears
    for (const s of [-1, 1]) {
      H.add(U.box(0.055, 0.07, 0.13, this.darkMat, { pos: [s * 0.13, 0.16, -0.09], rot: [-0.35, 0, s * 0.15] }));
      H.add(U.curveTube([[s * 0.16, 0.17, -0.1], [s * 0.2, 0.34, -0.15], [s * 0.19, 0.5, -0.18]], (t) => 0.016 * (1 - t * 0.55), this.gunMat, { tubular: 10, radial: 7 }));
      H.add(U.sphere(0.032, this.rustMat, { pos: [s * 0.19, 0.51, -0.185], ws: 10, hs: 8 }));
      H.add(U.sphere(0.016, this.statusMat, { pos: [s * 0.19, 0.548, -0.19], ws: 8, hs: 6 }));
    }
    // articulated jaw with steel teeth
    const jaw = (this.jaw = new THREE.Group());
    jaw.position.set(0, -0.135, 0.13);
    H.add(jaw);
    jaw.add(U.box(0.25, 0.06, 0.25, this.gunMat, { pos: [0, -0.025, 0.09] }));
    jaw.add(U.box(0.21, 0.045, 0.08, this.plateMat, { pos: [0, -0.015, 0.225] }));
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) jaw.add(U.cone(0.015, 0.055, this.chromeMat, { pos: [s * (0.065 + (i < 2 ? 0.035 : 0)), 0.03, 0.12 + (i % 2) * 0.06 + i * 0.015], radial: 6 }));
      jaw.add(U.sphere(0.028, this.brassMat, { pos: [s * 0.132, -0.02, 0.02], ws: 8, hs: 6 }));
    }
    jaw.add(U.cone(0.022, 0.085, this.chromeMat, { pos: [0, 0.035, 0.27], rot: [-0.25, 0, 0], radial: 7 }));
  }

  buildTail() {
    const T = (this.tail = []);
    const mkSeg = (parent, pos, len, thickness) => {
      const g = new THREE.Group();
      g.position.copy(pos);
      parent.add(g);
      g.add(U.box(thickness, thickness * 0.85, len, this.darkMat, { pos: [0, 0, len * 0.5] }));
      g.add(U.box(thickness * 1.15, thickness * 0.45, len * 0.55, this.plateMat, { pos: [0, thickness * 0.5, len * 0.5] }));
      g.add(drum(thickness * 0.72, thickness * 1.25, this.brassMat, [0, 0, 0.02]));
      return g;
    };
    const base = new THREE.Group();
    base.position.set(0, 0.12, -0.68);
    this.body.add(base);
    const s1 = mkSeg(base, new THREE.Vector3(0, 0, 0), 0.24, 0.075);
    const s2 = mkSeg(s1, new THREE.Vector3(0, 0.0, 0.25), 0.2, 0.062);
    const s3 = mkSeg(s2, new THREE.Vector3(0, 0.0, 0.21), 0.16, 0.05);
    s3.add(U.sphere(0.045, this.rustMat, { pos: [0, 0, 0.2], ws: 10, hs: 8 }));
    s3.add(U.sphere(0.024, this.statusMat, { pos: [0, 0, 0.25], ws: 8, hs: 6 }));
    s3.add(U.curveTube([[0, 0.02, 0.19], [0.03, 0.11, 0.24], [0, 0.16, 0.3]], (t) => 0.014 * (1 - t * 0.6), this.gunMat, { tubular: 8, radial: 6 }));
    base.rotation.x = -0.42; s1.rotation.x = -0.72; s2.rotation.x = 0.58; s3.rotation.x = 0.52;
    this.tail.push(base, s1, s2, s3);
  }

  buildLegs() {
    this.legs = [];
    const defs = [
      { name: 'FL', side: 1, front: true, phase: 0 },
      { name: 'FR', side: -1, front: true, phase: Math.PI },
      { name: 'HL', side: 1, front: false, phase: Math.PI },
      { name: 'HR', side: -1, front: false, phase: 0 },
    ];
    for (const d of defs) {
      const { side, front } = d;
      const pivot = new THREE.Group();
      const px = side * 0.335, py = 0.895, pz = front ? 0.34 : -0.36;
      pivot.position.set(px, py, pz);
      this.model.add(pivot);
      // hip axle & drum
      const axle = U.mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.16, 12), this.gunMat, { pos: [-side * 0.06, 0.04, 0], rot: [0, 0, Math.PI / 2] });
      pivot.add(axle);
      pivot.add(drum(0.115, 0.17, this.darkMat, [0, 0, 0]));
      pivot.add(drum(0.075, 0.19, this.brassMat, [0, 0, 0]));
      pivot.add(drum(0.045, 0.21, this.gunMat, [0, 0, 0]));

      const upper = new THREE.Group();
      pivot.add(upper);
      const kneePos = new THREE.Vector3(side * 0.035, -0.4, front ? -0.055 : 0.055);
      const thighCenter = kneePos.clone().multiplyScalar(0.5);
      upper.add(U.box(0.095, 0.43, 0.14, this.plateMat, { pos: [thighCenter.x, thighCenter.y, thighCenter.z], rot: [front ? 0.12 : -0.12, 0, 0], name: 'robot-thigh' }));
      upper.add(U.box(0.12, 0.3, 0.035, this.rustMat, { pos: [thighCenter.x + side * 0.035, thighCenter.y, thighCenter.z] }));
      upper.add(U.box(0.12, 0.3, 0.035, this.darkMat, { pos: [thighCenter.x - side * 0.035, thighCenter.y, thighCenter.z] }));

      const knee = new THREE.Group();
      knee.position.copy(kneePos);
      upper.add(knee);
      knee.add(drum(0.088, 0.16, this.darkMat, [0, 0, 0]));
      knee.add(drum(0.058, 0.18, this.brassMat, [0, 0, 0]));
      knee.add(drum(0.032, 0.2, this.gunMat, [0, 0, 0]));
      const anklePos = new THREE.Vector3(0, -0.4, front ? 0.06 : -0.05);
      // shin strut + exposed piston
      knee.add(U.box(0.075, 0.4, 0.1, this.darkMat, { pos: [0, -0.2, anklePos.z * 0.5], rot: [front ? -0.15 : 0.125, 0, 0] }));
      knee.add(U.box(0.1, 0.25, 0.03, this.rustMat, { pos: [side * 0.05, -0.2, anklePos.z * 0.5], rot: [front ? -0.15 : 0.125, 0, 0] }));
      knee.add(piston([side * 0.068, -0.03, -0.055 - (front ? 0 : 0.02)], [side * 0.068, -0.34, anklePos.z + 0.045], 0.028, this.brassMat, this.chromeMat));
      knee.add(U.curveTube([[-side * 0.05, -0.03, -0.04], [-side * 0.075, -0.2, -0.075], [-side * 0.045, -0.36, anklePos.z - 0.03]], 0.014, this.rubberMat, { tubular: 10, radial: 6 }));

      const foot = new THREE.Group();
      foot.position.copy(anklePos);
      knee.add(foot);
      foot.add(drum(0.068, 0.15, this.darkMat, [0, 0, 0]));
      foot.add(drum(0.04, 0.17, this.brassMat, [0, 0, 0]));
      // rubber paw pad + steel toe cap + claws
      foot.add(U.box(0.17, 0.085, 0.26, this.rubberMat, { pos: [0, -0.05, 0.05] }));
      foot.add(U.box(0.18, 0.05, 0.1, this.plateMat, { pos: [0, -0.004, 0.02] }));
      foot.add(U.box(0.155, 0.06, 0.07, this.rustMat, { pos: [0, -0.048, 0.19] }));
      for (const cx of [-0.055, 0.055]) {
        foot.add(U.box(0.045, 0.05, 0.085, this.gunMat, { pos: [cx, -0.068, 0.245], rot: [0.25, 0, 0] }));
      }
      this.legs.push({ ...d, pivot, upper, knee, foot, kneePos, anklePos, restY: py });
    }
  }

  buildEffects() {
    // exhaust steam puffs from the twin rear pipes
    const count = 26;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    this.steamSeeds = [];
    for (let i = 0; i < count; i++) this.steamSeeds.push({ s: i % 2 ? 1 : -1, t: Math.random(), sp: 0.55 + Math.random() * 0.5 });
    this.steamMat = new THREE.PointsMaterial({ color: 0xb9b2a8, size: 0.2, map: this.glow, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.NormalBlending });
    this.steam = new THREE.Points(geo, this.steamMat);
    this.steam.frustumCulled = false;
    this.model.add(this.steam);

    // attack sparks bursting from the jaw
    const sc = 30;
    const sgeo = new THREE.BufferGeometry();
    sgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sc * 3), 3));
    this.sparkSeeds = [];
    for (let i = 0; i < sc; i++) this.sparkSeeds.push({ x: Math.random() - 0.5, y: Math.random() - 0.5, z: Math.random(), sp: 0.6 + Math.random() });
    this.sparkMat = new THREE.PointsMaterial({ color: 0xffb55a, size: 0.09, map: this.glow, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.sparks = new THREE.Points(sgeo, this.sparkMat);
    this.sparks.frustumCulled = false;
    this.model.add(this.sparks);
  }

  setupRig() {
    const pts = [], names = [], bones = [];
    const add = (n, p) => { pts.push(p); names.push(n); return pts.length - 1; };
    // spine chain (5)
    const a0 = add('hips', [0, 1.05, -0.38]);
    const a1 = add('spine', [0, 1.08, -0.05]);
    const a2 = add('chest', [0, 1.1, 0.3]);
    const a3 = add('neck', [0, 1.28, 0.52]);
    const a4 = add('head', [0, 1.44, 0.74]);
    bones.push([a0, a1], [a1, a2], [a2, a3], [a3, a4]);
    // head cluster (5)
    const visor = add('head-visor', [0.058, 1.5, 0.955]);
    const visor2 = add('head-visor', [-0.058, 1.5, 0.955]);
    const jaw = add('jaw', [0, 1.3, 1.1]);
    const antL = add('antenna', [0.19, 1.97, 0.52]);
    const antR = add('antenna', [-0.19, 1.97, 0.52]);
    bones.push([a4, visor], [a4, visor2], [a4, jaw], [a4, antL], [a4, antR]);
    // tail (3 extra + base)
    const t0 = add('tail', [0, 1.19, -0.72]);
    const t1 = add('tail', [0, 1.29, -0.9]);
    const t2 = add('tail', [0, 1.4, -1.06]);
    bones.push([a0, t0], [t0, t1], [t1, t2]);
    // legs (4 x 4)
    for (const leg of this.legs) {
      const p = leg.pivot.position;
      const h = add(leg.name + '-hip', [p.x, p.y, p.z]);
      const k = add(leg.name + '-knee', [p.x + leg.kneePos.x, p.y + leg.kneePos.y, p.z + leg.kneePos.z]);
      const an = add(leg.name + '-ankle', [p.x + leg.kneePos.x + leg.anklePos.x, p.y + leg.kneePos.y + leg.anklePos.y, p.z + leg.kneePos.z + leg.anklePos.z]);
      const to = add(leg.name + '-toe', [p.x + leg.kneePos.x + leg.anklePos.x, 0.04, p.z + leg.kneePos.z + leg.anklePos.z + 0.16]);
      bones.push([a0, h], [h, k], [k, an], [an, to]);
    }
    this.rigPoints = pts; this.rigPointNames = names; this.rigBones = bones;
  }

  buildDetails() {
    const B = this.body;
    // twin exhaust stacks with glowing tips
    for (const s of [-1, 1]) {
      B.add(U.cylinderBetween([s * 0.145, 0.2, -0.36], [s * 0.165, 0.46, -0.5], 0.045, this.gunMat, 10));
      B.add(U.cylinderBetween([s * 0.165, 0.46, -0.5], [s * 0.172, 0.53, -0.545], 0.038, this.chromeMat, 10));
      B.add(U.sphere(0.036, this.statusMat, { pos: [s * 0.172, 0.545, -0.55], ws: 8, hs: 6 }));
    }
    // tow hook, belly skid plate and frame bolts
    B.add(U.mesh(new THREE.TorusGeometry(0.055, 0.017, 7, 16), this.brassMat, { pos: [0, -0.04, -0.5], rot: [0.2, Math.PI / 2, 0] }));
    B.add(U.box(0.3, 0.035, 0.42, this.plateMat, { pos: [0, -0.225, 0.05] }));
    for (const s of [-1, 1]) B.add(U.sphere(0.022, this.brassMat, { pos: [s * 0.235, -0.05, 0.46], ws: 8, hs: 6 }));
    // head sensor fin and extra chin plates
    this.head.add(U.box(0.025, 0.09, 0.16, this.plateMat, { pos: [0, 0.235, -0.06], rot: [0.25, 0, 0] }));
    for (const s of [-1, 1]) {
      this.head.add(U.sphere(0.016, this.brassMat, { pos: [s * 0.15, 0.19, 0.02], ws: 8, hs: 6 }));
      this.head.add(U.box(0.035, 0.05, 0.1, this.darkMat, { pos: [s * 0.13, -0.12, 0.2], rot: [0, 0, s * 0.2] }));
    }
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    this.time += dt; this.clipTime += dt;
    const t = this.time, clip = this.currentClip;
    const k = Math.min(1, dt * 6);
    this.wWalk += ((clip === 'walk' ? 1 : 0) - this.wWalk) * k;
    this.wGallop += ((clip === 'gallop' ? 1 : 0) - this.wGallop) * Math.min(1, dt * 4.5);
    const atkNow = clip === 'attack' && this.clipTime < 1.9;
    const barkNow = clip === 'bark' && this.clipTime < 1.6;
    this.wAttack += ((atkNow ? 1 : 0) - this.wAttack) * Math.min(1, dt * 8);
    this.wBark += ((barkNow ? 1 : 0) - this.wBark) * Math.min(1, dt * 10);
    const wW = this.wWalk, wG = this.wGallop, wA = this.wAttack, wBk = this.wBark;
    const bp = U.clamp(this.clipTime / 1.6, 0, 1);
    const barkEnv = barkNow ? Math.sin(bp * Math.PI) * (0.55 + 0.45 * Math.abs(Math.sin(bp * Math.PI * 3))) : 0;
    const moving = Math.max(wW, wG);

    // attack timeline
    const ap = U.clamp(this.clipTime / 1.9, 0, 1);
    let atkCrouch = 0, atkLeap = 0, atkSnap = 0;
    if (atkNow) {
      if (ap < 0.2) atkCrouch = Math.sin((ap / 0.2) * Math.PI * 0.5);
      else if (ap < 0.42) { atkCrouch = 1 - (ap - 0.2) / 0.22; atkLeap = U.smoothstep(0, 1, (ap - 0.2) / 0.16); }
      else if (ap < 0.62) { atkLeap = 1; atkSnap = Math.sin(((ap - 0.42) / 0.2) * Math.PI); }
      else if (ap < 0.8) { atkLeap = 1 - U.smoothstep(0, 1, (ap - 0.62) / 0.18); atkCrouch = Math.sin(((ap - 0.62) / 0.18) * Math.PI) * 0.6; }
      else { atkCrouch = (1 - (ap - 0.8) / 0.2) * 0.45 * Math.max(0, 1 - (ap - 0.8) / 0.2); }
    }

    // body
    const trotBob = Math.abs(Math.sin(t * 7.2)) * 0.035 * wW;
    const galBob = (Math.sin(t * 11.4) * 0.07 + 0.02) * wG;
    const idleBob = Math.sin(t * 1.7) * 0.012;
    const bodyY = idleBob + trotBob + galBob - atkCrouch * 0.16 + atkLeap * 0.24 * (1 - (ap > 0.62 ? 0.75 : 0.1));
    this.body.position.set(0, this.bodyBase.y + bodyY, this.bodyBase.z + atkLeap * 0.16 - atkCrouch * 0.05);
    this.body.rotation.x = Math.sin(t * 11.4) * 0.06 * wG + Math.sin(t * 7.2) * 0.02 * wW - atkLeap * 0.3 + atkCrouch * 0.06 + 0.015 * Math.sin(t * 1.3);
    this.body.rotation.z = Math.sin(t * 7.2) * 0.025 * wW + Math.sin(t * 1.1) * 0.012;
    this.body.rotation.y = Math.sin(t * 7.2 + 0.5) * 0.035 * wW + Math.sin(t * 1.4) * 0.015;

    // neck & head scanning
    const scanYaw = Math.sin(t * 0.62) * 0.34 + Math.sin(t * 1.7) * 0.07;
    this.neck.rotation.y = scanYaw * (1 - moving * 0.85) * (1 - wA) + Math.sin(t * 11.4 + 0.4) * 0.04 * wG;
    this.neck.rotation.x = 0.03 * Math.sin(t * 0.9) - atkCrouch * 0.25 + atkLeap * 0.35 - wG * 0.08 - barkEnv * 0.22;
    this.head.rotation.y = Math.sin(t * 0.62 + 0.4) * 0.16 * (1 - moving) + Math.sin(t * 1.9) * 0.04;
    this.head.rotation.x = Math.sin(t * 1.3) * 0.035 + atkCrouch * 0.2 - atkLeap * 0.32 + galBob * 0.6 - barkEnv * 0.3 + Math.sin(t * 28) * 0.03 * wBk;
    this.head.rotation.z = Math.sin(t * 0.8) * 0.025;
    // jaw opens for attack snap and barks while idle occasionally
    const bark = Math.pow(Math.max(0, Math.sin(t * 0.9 + 1.0)), 18) * 0.35 * (1 - moving);
    this.jaw.rotation.x = 0.05 + bark + barkEnv * 0.55 + atkSnap * 0.62 + atkLeap * 0.16 + wG * 0.1 + Math.sin(t * 1.2) * 0.015;

    // glass lens pulse
    const pulse = 1.9 + 0.5 * Math.sin(t * 3.2) + atkSnap * 2.2;
    this.lensMat.emissiveIntensity = pulse;
    this.statusMat.emissiveIntensity = 1.5 + 0.6 * Math.sin(t * 5.5) + moving * 0.7 + barkEnv * 1.6;

    // tail: alert upright at rest, streams back while moving
    const [tBase, s1, s2, s3] = this.tail;
    const alert = 1 - moving * 0.8;
    tBase.rotation.x = -0.42 + moving * 0.42 - wA * 0.15;
    tBase.rotation.y = Math.sin(t * 1.6) * 0.22 * alert + Math.sin(t * 7.2) * 0.12 * wW + Math.sin(t * 11.4) * 0.1 * wG + Math.sin(t * 16) * 0.24 * barkEnv;
    s1.rotation.x = -0.72 + moving * 0.42 + Math.sin(t * 2.1) * 0.07 * alert;
    s2.rotation.x = 0.58 - moving * 0.25 + Math.sin(t * 2.1 + 0.5) * 0.1 * alert;
    s3.rotation.x = 0.52 - moving * 0.15 + Math.sin(t * 2.1 + 1.0) * 0.14 * alert;
    s1.rotation.y = Math.sin(t * 2.2 + 0.4) * 0.18;
    s2.rotation.y = Math.sin(t * 2.2 + 0.9) * 0.2;
    s3.rotation.y = Math.sin(t * 2.2 + 1.4) * 0.24;

    // legs
    const freq = (6.6 * wW + 11.4 * wG) / Math.max(0.0001, wW + wG);
    const phaseT = clip === 'gallop' && wG > wW ? t * 11.4 : t * 7.2;
    for (const leg of this.legs) {
      let ph = leg.phase;
      if (wG > 0.5) ph = leg.front ? 0.2 : Math.PI * 0.85;
      const s = Math.sin(phaseT + ph);
      const lift = Math.max(0, -Math.sin(phaseT + ph + 0.55));
      const ampU = 0.46 * wW + 0.6 * wG;
      const ampK = 0.55 * wW + 0.85 * wG;
      let ux = -s * ampU;
      let kx = lift * ampK + 0.08 * wG;
      let fx = s * ampU * 0.45 - lift * ampK * 0.35;
      // fly / lift legs on attack leap
      if (leg.front) {
        ux = U.lerp(ux, -0.95 - atkSnap * 0.25, atkLeap);
        kx = U.lerp(kx, 0.75, atkLeap);
        fx = U.lerp(fx, 0.35, atkLeap);
      } else {
        ux = U.lerp(ux, 0.35, atkCrouch);
        kx = U.lerp(kx, 0.55, atkCrouch);
        fx = U.lerp(fx, -0.35, atkCrouch);
      }
      // idle micro adjust
      ux += Math.sin(t * 1.3 + ph) * 0.015 * (1 - moving);
      leg.upper.rotation.x = ux;
      leg.knee.rotation.x = kx;
      leg.foot.rotation.x = fx;
      leg.upper.rotation.z = leg.side * (0.015 + 0.04 * wG);
      leg.pivot.position.y = leg.restY + (atkLeap * 0.06);
    }

    // steam exhaust puffs
    const activeSteam = Math.min(1, moving * 0.9 + wA * 0.6 + wBk * 0.75);
    this.steamMat.opacity = 0.2 * activeSteam;
    if (activeSteam > 0.02) {
      const pos = this.steam.geometry.attributes.position.array;
      const by = this.body.position.y;
      for (let i = 0; i < this.steamSeeds.length; i++) {
        const sd = this.steamSeeds[i];
        const life = ((t * sd.sp * 0.9 + sd.t) % 1 + 1) % 1;
        pos[i * 3] = sd.s * 0.155 + sd.s * life * 0.05 + Math.sin(t * 3 + i) * 0.02;
        pos[i * 3 + 1] = by + 0.24 + life * 0.55;
        pos[i * 3 + 2] = -0.9 - life * 0.6;
      }
      this.steam.geometry.attributes.position.needsUpdate = true;
    }

    // sparks during the bite
    const sparkAmt = atkSnap * this.effectsEnabled;
    this.sparkMat.opacity = sparkAmt;
    this.sparks.visible = sparkAmt > 0.02;
    if (sparkAmt > 0.02) {
      const pos = this.sparks.geometry.attributes.position.array;
      const life = ((ap - 0.42) / 0.28);
      const lf = U.clamp(life, 0, 1);
      for (let i = 0; i < this.sparkSeeds.length; i++) {
        const sd = this.sparkSeeds[i];
        const d = lf * sd.sp * 0.55;
        pos[i * 3] = sd.x * d * 1.2;
        pos[i * 3 + 1] = this.body.position.y + 0.05 + sd.y * d + lf * lf * 0.2;
        pos[i * 3 + 2] = 1.1 + sd.z * d * 1.3 + lf * 0.3;
      }
      this.sparks.geometry.attributes.position.needsUpdate = true;
    }
  }
}

export { PALETTES as ROBOT_PALETTES };
