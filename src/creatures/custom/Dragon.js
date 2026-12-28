import * as THREE from 'three';
import { CustomCreature } from './base.js';
import * as U from './utils.js';

const PALETTES = {
  crimson: {
    top: '#1f070b', side: '#6d181c', dark: '#3d0e12', belly: '#b37a3f', bellyDark: '#7b5129',
    spine: '#2a1c18', horn: '#2e2521', hornTip: '#9b836c', claw: '#15110e', eye: '#ffb32e', eyeGlow: '#ff7a12',
    membrane: '#551318', membraneEdge: '#190608', membraneHot: '#8c2924',
    fireCore: '#ffe39a', fireMid: '#ff8a2a', fireOuter: '#d43a16', smoke: '#3a2622',
  },
  obsidian: {
    top: '#14161e', side: '#2c3040', dark: '#1d2030', belly: '#8f7255', bellyDark: '#5a4635',
    spine: '#24202b', horn: '#403a4a', hornTip: '#c2b8d9', claw: '#15141c', eye: '#ff4fd8', eyeGlow: '#c02fff',
    membrane: '#5a2360', membraneEdge: '#1d0c25', membraneHot: '#9b3f9a',
    fireCore: '#f6d5ff', fireMid: '#b65bff', fireOuter: '#6a21c9', smoke: '#2b2038',
  },
  azure: {
    top: '#102b40', side: '#1f6284', dark: '#143e58', belly: '#d2c197', bellyDark: '#7f7356',
    spine: '#1d3344', horn: '#cfc5ad', hornTip: '#f0e9d8', claw: '#26303b', eye: '#9fe8ff', eyeGlow: '#3eb8ff',
    membrane: '#23557a', membraneEdge: '#0d2238', membraneHot: '#3f83a6',
    fireCore: '#e9fbff', fireMid: '#58c9ff', fireOuter: '#1e6bdb', smoke: '#1c2c3b',
  },
  frost: {
    top: '#9ba6b5', side: '#dce3eb', dark: '#bcc7d4', belly: '#f4f0e6', bellyDark: '#b9b3a8',
    spine: '#8d98a9', horn: '#bfd0e2', hornTip: '#f6fbff', claw: '#516074', eye: '#a9f1ff', eyeGlow: '#4ec7ff',
    membrane: '#7b9ec2', membraneEdge: '#2f4d70', membraneHot: '#b8d3ee',
    fireCore: '#ffffff', fireMid: '#a5deff', fireOuter: '#4b8fff', smoke: '#a4b2c2',
  },
  emerald: {
    top: '#113021', side: '#2a7650', dark: '#1b4c35', belly: '#cdb67b', bellyDark: '#76663d',
    spine: '#24362b', horn: '#b7a278', hornTip: '#efe3c2', claw: '#1c2821', eye: '#f7e36a', eyeGlow: '#ffb42e',
    membrane: '#3c6444', membraneEdge: '#14291c', membraneHot: '#6f9b62',
    fireCore: '#f6ffbe', fireMid: '#a5e561', fireOuter: '#3f9c45', smoke: '#263528',
  },
  gold: {
    top: '#6e4714', side: '#bd8327', dark: '#8e601c', belly: '#eed7a0', bellyDark: '#9b7a45',
    spine: '#553d20', horn: '#e1c386', hornTip: '#fff1c9', claw: '#3b2c18', eye: '#8ef7ff', eyeGlow: '#42c8ff',
    membrane: '#9c4b21', membraneEdge: '#43190e', membraneHot: '#d17135',
    fireCore: '#fff7d1', fireMid: '#ffbe4d', fireOuter: '#e46a22', smoke: '#4b3523',
  },
  violet: {
    top: '#2a0f3a', side: '#6a3a9c', dark: '#43216b', belly: '#d9c09a', bellyDark: '#85705a',
    spine: '#2c1c3e', horn: '#c9b6dc', hornTip: '#f4ecff', claw: '#221a2c', eye: '#ffe36e', eyeGlow: '#ff9d2e',
    membrane: '#5b2f84', membraneEdge: '#1c0d2e', membraneHot: '#8e60bd',
    fireCore: '#fff0ff', fireMid: '#c88bff', fireOuter: '#7b3ad6', smoke: '#2f2344',
  },
  copper: {
    top: '#3d1c0c', side: '#a85324', dark: '#6d3216', belly: '#e8c08a', bellyDark: '#9a7448',
    spine: '#3a2418', horn: '#d7b48a', hornTip: '#ffeed0', claw: '#2a1a10', eye: '#d9ff8a', eyeGlow: '#8fe03c',
    membrane: '#8b3f1e', membraneEdge: '#33140a', membraneHot: '#c9703d',
    fireCore: '#fff6c8', fireMid: '#ffb347', fireOuter: '#d95a1e', smoke: '#4a2d1d',
  },
  ivory: {
    top: '#cbbfa8', side: '#efe6d4', dark: '#d8ccb5', belly: '#fbf6ea', bellyDark: '#b9ae99',
    spine: '#a5967f', horn: '#e6d9bd', hornTip: '#fffaf0', claw: '#5a5046', eye: '#8af0d0', eyeGlow: '#2fc7a8',
    membrane: '#c9a882', membraneEdge: '#5f4b38', membraneHot: '#e7cba4',
    fireCore: '#fffdf0', fireMid: '#ffe7a8', fireOuter: '#f0b05a', smoke: '#b7ad9d',
  },
  rose: {
    top: '#3d0f22', side: '#c94f7c', dark: '#7d2748', belly: '#f3d3c4', bellyDark: '#b98d7d',
    spine: '#4a2134', horn: '#e6c8c9', hornTip: '#fff2ef', claw: '#3a2028', eye: '#ffe27a', eyeGlow: '#ff9d5c',
    membrane: '#b8486e', membraneEdge: '#3e1426', membraneHot: '#e07a9a',
    fireCore: '#fff5e8', fireMid: '#ffb9cf', fireOuter: '#d95c93', smoke: '#4a3340',
  },
  storm: {
    top: '#1a2230', side: '#4d5f78', dark: '#2e3b4e', belly: '#c9c2b0', bellyDark: '#837e70',
    spine: '#2a3240', horn: '#c2cad6', hornTip: '#f2f6ff', claw: '#1c232e', eye: '#fff27a', eyeGlow: '#ffd23c',
    membrane: '#3d5674', membraneEdge: '#152133', membraneHot: '#6c8cae',
    fireCore: '#fffbe0', fireMid: '#ffe36b', fireOuter: '#5ea6ff', smoke: '#2f3a4a',
  },
};

function profileAt(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [f0, a] = keys[i - 1], [f1, b] = keys[i];
      const k = U.smoothstep(0, 1, (t - f0) / (f1 - f0));
      return [U.lerp(a[0], b[0], k), U.lerp(a[1], b[1], k)];
    }
  }
  return keys[keys.length - 1][1];
}

const ease = (t) => U.smoothstep(0, 1, t);

export class Dragon extends CustomCreature {
  constructor({ seed = 7, palette = 'crimson', size = 1 } = {}) {
    const pal = PALETTES[palette] || PALETTES.crimson;
    super({
      clips: [
        { id: 'idle', label: 'Idle', kind: 'idle' },
        { id: 'walk', label: 'Walk', kind: 'move', speed: 1.05 },
        { id: 'fly', label: 'Fly', kind: 'move', speed: 2.0, fly: true },
        { id: 'fire', label: 'Fire Breath', kind: 'action', duration: 2.2 },
        { id: 'buffet', label: 'Wing Buffet', kind: 'action', duration: 2.0 },
        { id: 'roar', label: 'Roar', kind: 'action', duration: 2.4 },
      ],
      radius: 2.4, center: new THREE.Vector3(0, 1.1, -0.12), flyY: 0.7, size,
    });
    this.palette = pal;
    this.paletteName = palette;
    this.R = U.mulberry32(seed * 31 + 5);
    this.wWalk = 0; this.wFly = 0; this.wFire = 0; this.wBuffet = 0; this.wRoar = 0;
    this.fireAmt = 0;
    this.effectsEnabled = true;
    this.jointSize = 0.048;

    // textures & materials
    const scaleMap = U.makeScaleTexture({ seed: seed + 3, base: '#c9c5be', cell: 24, repeat: [1.5, 2.2] });
    this.scaleMap = scaleMap;
    const cTop = new THREE.Color(pal.top), cSide = new THREE.Color(pal.side), cDark = new THREE.Color(pal.dark), cBelly = new THREE.Color(pal.belly);
    this.colors = { cTop, cSide, cDark, cBelly };

    this.bodyMat = new THREE.MeshStandardMaterial({ map: scaleMap, vertexColors: true, roughness: 0.56, metalness: 0.08 });
    this.scaleMat = new THREE.MeshStandardMaterial({ map: scaleMap, color: pal.side, roughness: 0.56, metalness: 0.08 });
    this.scaleDarkMat = new THREE.MeshStandardMaterial({ map: scaleMap, color: pal.dark, roughness: 0.6, metalness: 0.06 });
    this.bellyMat = new THREE.MeshStandardMaterial({ map: scaleMap, color: pal.belly, roughness: 0.62, metalness: 0.04 });
    this.bellyDarkMat = new THREE.MeshStandardMaterial({ map: scaleMap, color: pal.bellyDark, roughness: 0.64, metalness: 0.04 });
    this.hornMat = new THREE.MeshStandardMaterial({ color: pal.horn, roughness: 0.52, metalness: 0.12 });
    this.hornTipMat = new THREE.MeshStandardMaterial({ color: pal.hornTip, roughness: 0.48, metalness: 0.08 });
    this.clawMat = new THREE.MeshStandardMaterial({ color: pal.claw, roughness: 0.4, metalness: 0.2 });
    this.toothMat = new THREE.MeshStandardMaterial({ color: '#ece3cf', roughness: 0.34, metalness: 0.02 });
    this.eyeMat = new THREE.MeshStandardMaterial({ color: pal.eye, emissive: pal.eye, emissiveIntensity: 1.9, roughness: 0.15, metalness: 0.1 });
    this.pupilMat = new THREE.MeshBasicMaterial({ color: 0x090706 });
    this.mouthMat = new THREE.MeshStandardMaterial({ color: '#5c1e25', roughness: 0.5 });
    const membraneMap = U.makeMembraneTexture({ seed: seed + 8, base: pal.membrane, edge: pal.membraneEdge, vein: '#1a0b0d', hot: pal.membraneHot });
    this.membraneMat = new THREE.MeshStandardMaterial({ map: membraneMap, color: '#ffffff', roughness: 0.82, metalness: 0, side: THREE.DoubleSide, emissive: new THREE.Color(pal.membraneEdge), emissiveIntensity: 0.25, envMapIntensity: 0.35 });
    this.membraneMap = membraneMap;

    // muscular spine: tail tip -> hips -> belly -> chest -> arched neck
    this.profile = [
      [0.0, [0.032, 0.032]], [0.10, [0.075, 0.075]], [0.25, [0.135, 0.135]],
      [0.40, [0.27, 0.28]], [0.55, [0.46, 0.42]], [0.68, [0.42, 0.4]],
      [0.79, [0.3, 0.32]], [0.90, [0.235, 0.255]], [0.97, [0.245, 0.25]], [1.0, [0.2, 0.21]],
    ];
    this.ctrlBase = [
      new THREE.Vector3(0.0, 0.34, -2.88), new THREE.Vector3(0.10, 0.46, -2.24), new THREE.Vector3(-0.08, 0.66, -1.58),
      new THREE.Vector3(0.02, 0.92, -0.96), new THREE.Vector3(0.0, 1.16, -0.36), new THREE.Vector3(0.0, 1.25, 0.2),
      new THREE.Vector3(0.0, 1.34, 0.63), new THREE.Vector3(0.0, 1.62, 0.96), new THREE.Vector3(0.0, 1.84, 1.24),
    ];
    this.ctrl = this.ctrlBase.map((p) => p.clone());
    this.curve = new THREE.CatmullRomCurve3(this.ctrl, false, 'catmullrom', 0.5);
    this.bodySegments = 64; this.bodyRadial = 16;

    this.buildBody();
    this.buildHead();
    this.buildWings();
    this.buildLegs();
    this.buildSpineDecor();
    this.buildDetails();
    this.buildFire();
    this.setupRig();
    this.collectMeshes();
    this.calcStats();
    this.applyView({ rep: 'final' });
    this.update(0);
  }

  buildDetails() {
    const H = this.head;
    for (const s of [-1, 1]) {
      // long chin tendrils and brow hornlets
      H.add(U.curveTube([[s * 0.105, -0.075, 0.4], [s * 0.14, -0.2, 0.5], [s * 0.115, -0.37, 0.47], [s * 0.07, -0.48, 0.38]], (t) => 0.018 * Math.pow(1 - t, 0.8) + 0.003, this.hornTipMat, { tubular: 16, radial: 7 }));
      H.add(U.cone(0.034, 0.13, this.hornTipMat, { pos: [s * 0.115, 0.2, 0.14], rot: [-0.55, 0, s * -0.3], radial: 8 }));
      // cheek scale plates
      for (let i = 0; i < 3; i++) H.add(U.sphere(0.032 - i * 0.005, this.hornMat, { pos: [s * (0.19 + i * 0.012), -0.025 + i * 0.008, 0.1 - i * 0.055], scale: [0.5, 0.85, 1.15] }));
    }
    // extra nose horn
    H.add(U.cone(0.03, 0.1, this.hornTipMat, { pos: [0, 0.14, 0.36], rot: [-0.35, 0, 0], radial: 8 }));
  }

  radiusAt(f) {
    const r = profileAt(this.profile, f);
    const breath = 1 + Math.sin(this.time * 1.5) * 0.012;
    return [r[0] * breath, r[1] * breath];
  }

  buildBody() {
    const geo = U.taperedTubeGeometry(this.ctrl, (f) => this.radiusAt(f), { segments: this.bodySegments, radial: this.bodyRadial, uvScale: [2.6, 4.0] });
    const count = (this.bodySegments + 1) * (this.bodyRadial + 1);
    const colors = new Float32Array(count * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.bodyGeo = geo;
    // palette: dark dorsal ridge -> red flanks -> warm plated belly
    const tmp = new THREE.Color();
    for (let i = 0; i <= this.bodySegments; i++) {
      const f = i / this.bodySegments;
      for (let j = 0; j <= this.bodyRadial; j++) {
        const a = (j / this.bodyRadial) * Math.PI * 2;
        const ny = Math.sin(a), nx = Math.cos(a);
        const idx = (i * (this.bodyRadial + 1) + j) * 3;
        const topMix = U.smoothstep(-0.15, 0.85, ny);
        const belly = U.smoothstep(-0.02, -0.72, ny) * (f > 0.33 && f < 0.99 ? 0.97 : 0.8);
        const dorsal = U.smoothstep(0.55, 0.98, ny) * 0.55;
        tmp.copy(this.colors.cSide).lerp(this.colors.cTop, Math.max(topMix * 0.55, dorsal));
        tmp.lerp(this.colors.cBelly, belly);
        const shade = 0.9 + 0.14 * Math.abs(nx) * (1 - belly);
        colors[idx] = tmp.r * shade; colors[idx + 1] = tmp.g * shade; colors[idx + 2] = tmp.b * shade;
      }
    }
    geo.attributes.color.needsUpdate = true;
    this.bodyMesh = U.mesh(geo, this.bodyMat, { name: 'dragon-body' });
    this.model.add(this.bodyMesh);
  }

  buildHead() {
    const H = (this.head = new THREE.Group());
    H.position.set(0, 2.05, 1.42);
    this.model.add(H);
    const pal = this.palette;

    H.scale.setScalar(1.1);
    // cranium and tapered muzzle with a strong nose bridge
    H.add(U.sphere(0.25, this.scaleMat, { pos: [0, 0.015, 0.0], scale: [1.12, 0.95, 1.14] }));
    H.add(U.sphere(0.16, this.scaleDarkMat, { pos: [0, 0.105, 0.16], scale: [0.95, 0.55, 1.55] }));
    const snoutGeo = U.taperedTubeGeometry(
      [[0, 0.025, 0.04], [0, 0.01, 0.2], [0, -0.012, 0.37], [0, -0.028, 0.53]],
      (t) => [0.215 - 0.12 * t + 0.014 * Math.sin(t * Math.PI * 0.9), 0.185 - 0.092 * t + 0.022 * Math.sin(t * Math.PI * 0.85)],
      { segments: 18, radial: 14, uvScale: [1.6, 1.3] },
    );
    H.add(U.mesh(snoutGeo, this.scaleMat, { name: 'dragon-snout' }));
    H.add(U.sphere(0.062, this.scaleDarkMat, { pos: [0, 0.008, 0.545], scale: [1.45, 0.62, 0.56] }));
    // nostril pits and a ridge of nose scales
    for (const s of [-1, 1]) H.add(U.sphere(0.018, this.pupilMat, { pos: [s * 0.062, 0.035, 0.572], scale: [1.25, 0.6, 0.65] }));
    for (let i = 0; i < 3; i++) H.add(U.sphere(0.05 - i * 0.008, this.scaleDarkMat, { pos: [0, 0.115 - i * 0.026, 0.25 + i * 0.085], scale: [0.95, 0.55, 1.25] }));

    // heavy brow ridges, cheek bones, recessed glowing eyes
    for (const s of [-1, 1]) {
      H.add(U.sphere(0.08, this.scaleDarkMat, { pos: [s * 0.128, 0.135, 0.195], scale: [1.4, 0.36, 1.1], rot: [-0.05, s * -0.2, s * -0.32] }));
      H.add(U.sphere(0.06, this.scaleDarkMat, { pos: [s * 0.2, 0.025, 0.17], scale: [0.62, 1.12, 1.3] }));
      H.add(U.sphere(0.042, this.eyeMat, { pos: [s * 0.174, 0.078, 0.238], scale: [0.55, 1, 1] }));
      H.add(U.sphere(0.017, this.pupilMat, { pos: [s * 0.197, 0.078, 0.257], scale: [0.34, 1.7, 0.6] }));
    }

    // swept-back crown horns, secondary horns, cheek spikes and fin ears
    for (const s of [-1, 1]) {
      H.add(U.curveTube(
        [[s * 0.125, 0.17, 0.02], [s * 0.185, 0.31, -0.07], [s * 0.215, 0.43, -0.23], [s * 0.185, 0.51, -0.42]],
        (t) => 0.074 * Math.pow(1 - t, 0.8) + 0.006, this.hornMat, { tubular: 22, radial: 10 },
      ));
      H.add(U.curveTube(
        [[s * 0.21, 0.09, 0.0], [s * 0.29, 0.15, -0.13], [s * 0.31, 0.22, -0.31]],
        (t) => 0.046 * Math.pow(1 - t, 0.8) + 0.005, this.hornMat, { tubular: 14, radial: 8 },
      ));
      H.add(U.curveTube(
        [[s * 0.175, -0.01, 0.09], [s * 0.29, -0.005, 0.01], [s * 0.4, -0.04, -0.1]],
        (t) => 0.044 * (1 - t * 0.85) + 0.004, this.hornMat, { tubular: 12, radial: 8 },
      ));
      // frilled ear fin
      H.add(U.sphere(0.075, this.membraneMat, { pos: [s * 0.222, 0.07, -0.105], scale: [0.26, 1.05, 0.75], rot: [-0.2, s * 0.5, s * -0.55] }));
      H.add(U.curveTube(
        [[s * 0.215, 0.03, -0.08], [s * 0.29, 0.08, -0.16], [s * 0.33, 0.13, -0.26]],
        (t) => 0.022 * (1 - t * 0.85) + 0.004, this.hornMat, { tubular: 10, radial: 6 },
      ));
    }
    // small centre crest between the horns
    for (let i = 0; i < 3; i++) H.add(U.cone(0.036 - i * 0.006, 0.1 - i * 0.015, this.hornMat, { pos: [0, 0.235 - i * 0.022, 0.0 - i * 0.085], rot: [-0.8, 0, 0], radial: 8 }));

    // upper teeth: a big fang and two small teeth per side
    for (const s of [-1, 1]) {
      H.add(U.cone(0.024, 0.115, this.toothMat, { pos: [s * 0.092, -0.108, 0.335], rot: [Math.PI, 0, 0], radial: 8 }));
      for (const z of [0.225, 0.42]) H.add(U.cone(0.014, 0.055, this.toothMat, { pos: [s * (0.098 - (z - 0.225) * 0.085), -0.08, z], rot: [Math.PI, 0, 0], radial: 7 }));
    }

    // articulated lower jaw with matching fangs
    const jaw = (this.jaw = new THREE.Group());
    jaw.position.set(0, -0.068, 0.075);
    H.add(jaw);
    const jawGeo = U.taperedTubeGeometry(
      [[0, -0.015, 0.0], [0, -0.045, 0.17], [0, -0.06, 0.34], [0, -0.05, 0.46]],
      (t) => [0.18 * (1 - 0.48 * t) + 0.008, 0.062 * (1 - 0.36 * t) + 0.004],
      { segments: 14, radial: 12, uvScale: [1.2, 1.1] },
    );
    jaw.add(U.mesh(jawGeo, this.bellyDarkMat));
    jaw.add(U.sphere(0.07, this.bellyDarkMat, { pos: [0, -0.035, 0.42], scale: [0.85, 0.62, 0.9] }));
    jaw.add(U.sphere(0.055, this.mouthMat, { pos: [0, -0.005, 0.19], scale: [0.88, 0.28, 2.2] }));
    for (const s of [-1, 1]) {
      jaw.add(U.cone(0.02, 0.085, this.toothMat, { pos: [s * 0.082, 0.02, 0.31], radial: 8 }));
      for (const z of [0.16, 0.36]) jaw.add(U.cone(0.012, 0.042, this.toothMat, { pos: [s * (0.088 - (z - 0.16) * 0.1), 0.0, z], radial: 7 }));
    }

    this.headSway = new THREE.Vector3(0, 0, 0);
    this.headBaseOffset = new THREE.Vector3(0, 0.04, 0.24);
  }

  buildWings() {
    this.wings = [];
    const wingRootPositions = [[1, 0.35, 1.5, 0.17], [-1, -0.35, 1.5, 0.17]];
    // local wing landmarks (right/+X wing; mirrored with scale.x = side)
    const S = [0, 0, 0];
    const E = [0.5, 0.25, -0.09];
    const W = [1.04, 0.25, 0.0];
    const F1 = [2.0, 0.1, -0.3];
    const F2 = [1.92, 0.02, -1.02];
    const F3 = [1.48, -0.02, -1.5];
    const F4 = [0.84, -0.04, -1.42];
    const RB = [0.14, -0.03, -0.62];
    const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
    const S3 = V(S), E3 = V(E), W3 = V(W), F13 = V(F1), F23 = V(F2), F33 = V(F3), F43 = V(F4), RB3 = V(RB);

    const scallop = (a, b, pull, n = 10) => {
      const pts = [];
      for (let k = 1; k < n; k++) {
        const t = k / n;
        const p = new THREE.Vector3().lerpVectors(a, b, t);
        const inward = new THREE.Vector3().subVectors(W3, p);
        p.addScaledVector(inward, pull * Math.sin(Math.PI * t));
        pts.push(p);
      }
      return pts;
    };
    const contour3 = [S3, E3, W3, F13, ...scallop(F13, F23, 0.1), F23, ...scallop(F23, F33, 0.1), F33, ...scallop(F33, F43, 0.095), F43, RB3];
    const yOf = (p) => 0.04 * Math.sin(Math.min(1, Math.max(0, p.x / 2.0)) * Math.PI) - 0.085 * Math.sin(Math.min(1, Math.max(0, -p.z / 1.5)) * Math.PI);
    const contour2 = contour3.map((p) => new THREE.Vector2(p.x, p.z));
    // ensure winding gives valid triangles
    const tris = THREE.ShapeUtils.triangulateShape(contour2, []);
    const pos = new Float32Array(contour3.length * 3), uv = new Float32Array(contour3.length * 2);
    const xmin = -0.08, xmax = 2.08, zmin = -1.6, zmax = 0.08;
    contour3.forEach((p, i) => {
      pos[i * 3] = p.x; pos[i * 3 + 1] = yOf(p); pos[i * 3 + 2] = p.z;
      uv[i * 2] = (p.x - xmin) / (xmax - xmin); uv[i * 2 + 1] = (p.z - zmin) / (zmax - zmin);
    });
    const memGeo = new THREE.BufferGeometry();
    memGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    memGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    memGeo.setIndex(tris.flat());
    memGeo.computeVertexNormals();
    this.membraneGeo = memGeo;

    for (const [side, x, y, z] of wingRootPositions) {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, z);
      this.model.add(pivot);
      const wing = new THREE.Group();
      wing.scale.x = side;
      pivot.add(wing);
      wing.add(U.mesh(memGeo, this.membraneMat, { name: 'dragon-membrane' }));
      // arm & finger bones
      wing.add(U.curveTube([S, E, W], (t) => 0.075 * (1 - t * 0.5), this.scaleDarkMat, { tubular: 18, radial: 9 }));
      for (const tip of [F1, F2, F3, F4]) {
        const mid = [(W[0] + tip[0]) * 0.5, (W[1] + tip[1]) * 0.5 + 0.05, (W[2] + tip[2]) * 0.5];
        wing.add(U.curveTube([W, mid, tip], (t) => 0.042 * Math.pow(1 - t, 0.72) + 0.007, this.hornMat, { tubular: 14, radial: 8 }));
        // clawed knuckle at each finger tip
        wing.add(U.sphere(0.036, this.hornMat, { pos: tip }));
        const dir = new THREE.Vector3(tip[0] - W[0], tip[1] - W[1], tip[2] - W[2]).normalize();
        const claw = U.cone(0.024, 0.13, this.clawMat, { radial: 7 });
        claw.position.set(tip[0] + dir.x * 0.07, tip[1] + dir.y * 0.07, tip[2] + dir.z * 0.07);
        claw.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        wing.add(claw);
      }
      // hooked wrist claw
      wing.add(U.curveTube([[W[0], W[1], W[2]], [W[0] + 0.07, W[1] + 0.13, W[2] + 0.08], [W[0] + 0.1, W[1] + 0.26, W[2] + 0.14]], (t) => 0.042 * (1 - t) + 0.006, this.clawMat, { tubular: 8, radial: 8 }));
      wing.add(U.sphere(0.1, this.scaleDarkMat, { pos: [E[0], E[1], E[2]], scale: [1.1, 0.95, 1] }));
      wing.add(U.sphere(0.085, this.hornMat, { pos: [W[0], W[1], W[2]] }));
      this.wings.push({ pivot, wing, side });
    }
    // rest/closed pose: wings held high like sails behind the shoulders
    for (const w of this.wings) { w.wing.rotation.z = 0.32; w.wing.rotation.y = 0.42; }
    // wing local points for rig display
    this.wingRig = { side1: { root: [0.35, 1.5, 0.17], pts: [S, E, W, F1, F2, F3, F4] }, side2: { root: [-0.35, 1.5, 0.17], pts: [S, E, W, F1, F2, F3, F4] } };
  }

  buildLegs() {
    this.legs = [];
    const specs = [
      { name: 'FL', side: 1, front: true, phase: 0 },
      { name: 'FR', side: -1, front: true, phase: Math.PI },
      { name: 'HL', side: 1, front: false, phase: Math.PI },
      { name: 'HR', side: -1, front: false, phase: 0 },
    ];
    for (const sp of specs) {
      const { side, front } = sp;
      const kneeDrop = front ? 0.38 : 0.4;
      const ankleDrop = front ? 0.36 : 0.38;
      const pivotY = kneeDrop + ankleDrop + 0.108;
      const pivot = new THREE.Group();
      pivot.position.set(side * (front ? 0.29 : 0.27), pivotY, front ? 0.36 : -0.55);
      this.model.add(pivot);

      const upper = new THREE.Group();
      pivot.add(upper);
      const kneePos = new THREE.Vector3(side * 0.04, -kneeDrop, front ? 0.075 : 0.13);
      upper.add(U.curveTube([[-side * 0.06, 0.08, 0], [side * 0.01, -kneeDrop * 0.42, 0.045], [kneePos.x, kneePos.y, kneePos.z]], (t) => (front ? 0.2 : 0.225) * (1 - 0.26 * t), this.scaleMat, { tubular: 14, radial: 11 }));

      const knee = new THREE.Group();
      knee.position.copy(kneePos);
      upper.add(knee);
      knee.add(U.sphere(front ? 0.082 : 0.09, this.scaleMat, { scale: [0.95, 1.06, 1.16] }));
      const anklePos = new THREE.Vector3(0, -ankleDrop, front ? -0.03 : -0.08);
      knee.add(U.curveTube([[0, 0, 0], [0, -ankleDrop * 0.5, -0.015], [anklePos.x, anklePos.y, anklePos.z]], (t) => 0.132 * (1 - 0.22 * t), this.scaleMat, { tubular: 12, radial: 10 }));
      // spur of scales on the back of the shin
      knee.add(U.cone(0.042, 0.12, this.hornMat, { pos: [0, -ankleDrop * 0.38, -0.135], rot: [-1.1, 0, 0], radial: 7 }));

      const foot = new THREE.Group();
      foot.position.copy(anklePos);
      knee.add(foot);
      foot.add(U.sphere(0.09, this.scaleMat));
      foot.add(U.sphere(0.14, this.scaleMat, { pos: [0, -0.03, 0.085], scale: [1.05, 0.56, 1.48] }));
      for (const cx of [-0.072, 0, 0.072]) {
        foot.add(U.cone(0.031, 0.115, this.clawMat, { pos: [cx, -0.075, 0.19 + (cx === 0 ? 0.025 : 0)], rot: [1.62, 0, cx === 0 ? 0 : (cx > 0 ? 0.16 : -0.16)], radial: 7 }));
      }
      this.legs.push({ ...sp, pivot, upper, knee, foot, kneePos, anklePos });
    }
  }

  buildSpineDecor() {
    this.spikes = [];
    const fracs = [0.12, 0.19, 0.26, 0.33, 0.4, 0.47, 0.54, 0.61, 0.68, 0.75, 0.82, 0.89, 0.95];
    const spikeGeo = new THREE.ConeGeometry(1, 1, 7);
    for (const f of fracs) {
      const m = new THREE.Mesh(spikeGeo, this.hornMat);
      m.castShadow = true;
      m.userData.frac = f;
      m.userData.small = f < 0.36;
      this.model.add(m);
      this.spikes.push(m);
    }
    this.plates = [];
    const plateGeo = new THREE.SphereGeometry(1, 10, 6);
    for (let f = 0.37; f <= 0.955; f += 0.048) {
      const m = new THREE.Mesh(plateGeo, this.bellyDarkMat);
      m.receiveShadow = true; m.castShadow = false;
      m.userData.frac = f;
      this.model.add(m);
      this.plates.push(m);
    }
  }

  buildFire() {
    const pal = this.palette;
    this.fireGroup = new THREE.Group();
    this.fireGroup.position.set(0, -0.045, 0.63);
    this.fireGroup.userData.fx = true;
    this.head.add(this.fireGroup);
    const glow = U.makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 128);
    this.fireGlowTex = glow;

    const mk = (count, color, size, opacity) => {
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(count * 3);
      const seeds = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) { seeds[i * 3] = this.R(); seeds[i * 3 + 1] = this.R(); seeds[i * 3 + 2] = this.R(); }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({ color, size, map: glow, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, alphaTest: 0.015 });
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      pts.renderOrder = 15;
      this.fireGroup.add(pts);
      return { geo, mat, seeds, count };
    };
    this.fireCore = mk(64, pal.fireCore, 0.34, 0.95);
    this.fireMid = mk(96, pal.fireMid, 0.62, 0.72);
    this.fireOuter = mk(80, pal.fireOuter, 0.95, 0.4);
    this.fireCore.mat.map = glow; this.fireMid.mat.map = glow; this.fireOuter.mat.map = glow;

    const spriteMat = new THREE.SpriteMaterial({ map: glow, color: pal.fireMid, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    this.fireSprite = new THREE.Sprite(spriteMat);
    this.fireSprite.scale.set(0.9, 0.9, 0.9);
    this.fireSprite.position.set(0, 0, 0.12);
    this.fireGroup.add(this.fireSprite);
    this.fireLight = new THREE.PointLight(new THREE.Color(pal.fireMid), 0, 7, 2);
    this.fireLight.position.set(0, 0.05, 0.45);
    this.fireGroup.add(this.fireLight);
    this.fireGroup.visible = false;
  }

  setupRig() {
    const pts = [], names = [], bones = [];
    const add = (name, p) => { pts.push(p); names.push(name); return pts.length - 1; };
    let prev = -1;
    for (let i = 0; i < this.ctrlBase.length; i++) {
      const p = this.ctrlBase[i];
      const id = add(i < 3 ? 'tail' + i : ['tail3', 'tail4', 'tail5', 'spine1', 'spine2', 'neck'][i - 3] || 'neck' + i, [p.x, p.y, p.z]);
      if (prev >= 0) bones.push([prev, id]);
      prev = id;
    }
    const headId = add('head', [0, 1.89, 1.49]);
    bones.push([prev, headId]);
    const jawId = add('jaw', [0, 1.79, 1.9]);
    bones.push([headId, jawId]);
    const snoutId = add('head-snout', [0, 1.88, 2.05]);
    bones.push([headId, snoutId]);

    for (const [sideName, rg] of [['L', this.wingRig.side1], ['R', this.wingRig.side2]]) {
      const s = rg.root[0] > 0 ? 1 : -1;
      let p = -1;
      const ids = [];
      rg.pts.forEach((lp, i) => {
        const id = add((i === 0 ? 'wing' : i === 1 ? 'wing-elbow' : i === 2 ? 'wing-wrist' : 'finger') + sideName + i, [rg.root[0] + lp[0] * s, rg.root[1] + lp[1], rg.root[2] + lp[2]]);
        ids.push(id);
        if (p >= 0) bones.push([p, id]);
        p = id;
      });
    }
    for (const leg of this.legs) {
      const p0 = leg.pivot.position;
      const a = add(leg.name + '-hip', [p0.x, p0.y, p0.z]);
      const b = add(leg.name + '-knee', [p0.x + leg.kneePos.x, p0.y + leg.kneePos.y, p0.z + leg.kneePos.z]);
      const c = add(leg.name + '-ankle', [p0.x + leg.kneePos.x + leg.anklePos.x, p0.y + leg.kneePos.y + leg.anklePos.y, p0.z + leg.kneePos.z + leg.anklePos.z]);
      const d = add(leg.name + '-toe', [p0.x + leg.kneePos.x + leg.anklePos.x, 0.03, p0.z + leg.kneePos.z + leg.anklePos.z + 0.25]);
      bones.push([a, b], [b, c], [c, d]);
    }
    this.rigPoints = pts; this.rigPointNames = names; this.rigBones = bones;
  }

  applyRepExtras(rep) {
    // extra spine decoration hides during clay & skeleton stages via material swap; keep geometry simple
    super.applyRepExtras?.(rep);
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    this.time += dt;
    this.clipTime += dt;
    const t = this.time;
    const clip = this.currentClip;
    const k = Math.min(1, dt * 5.5);
    this.wWalk += ((clip === 'walk' ? 1 : 0) - this.wWalk) * k;
    this.wFly += ((clip === 'fly' ? 1 : 0) - this.wFly) * Math.min(1, dt * 3.5);
    const firingNow = clip === 'fire' && this.clipTime < 2.0 && this.effectsEnabled;
    const buffetNow = clip === 'buffet' && this.clipTime < 1.85 && this.effectsEnabled;
    const roarNow = clip === 'roar' && this.clipTime < 2.4;
    this.wFire += ((firingNow ? 1 : 0) - this.wFire) * Math.min(1, dt * 9);
    this.wBuffet += ((buffetNow ? 1 : 0) - this.wBuffet) * k;
    this.wRoar += ((roarNow ? 1 : 0) - this.wRoar) * Math.min(1, dt * 6);
    this.fireAmt = this.wFire;

    const wW = this.wWalk, wF = this.wFly, wFi = this.wFire, wB = this.wBuffet;
    const roarEnv = clip === 'roar' ? Math.sin(Math.min(1, this.clipTime / 2.4) * Math.PI) : 0;
    const roar = roarEnv * this.wRoar;

    // -------- animated spine (tail, trunk, arched neck)
    for (let i = 0; i < this.ctrl.length; i++) this.ctrl[i].copy(this.ctrlBase[i]);
    const tailAmp = [1.0, 0.9, 0.74, 0.52][0];
    for (let i = 0; i < 4; i++) {
      const amp = (0.11 + 0.1 * wW - 0.05 * wF) * [1.0, 0.86, 0.68, 0.46][i];
      this.ctrl[i].x += Math.sin(t * (1.35 + 0.9 * wW) - i * 0.85) * amp + Math.sin(t * 0.55 + i) * 0.035;
      this.ctrl[i].y += Math.sin(t * 1.15 - i * 0.7) * 0.04 + wF * (0.16 - i * 0.035) + wF * Math.sin(t * 3.6 - i * 0.8) * 0.07;
      this.ctrl[i].z -= wF * (0.08 + i * 0.04);
    }
    // body bob / trot sway
    for (let i = 4; i <= 6; i++) {
      this.ctrl[i].x += Math.sin(t * 1.2 + i * 0.25) * 0.025 * (1 - wF) + Math.sin(t * 5.3) * 0.025 * wW;
      this.ctrl[i].y += Math.sin(t * 1.6 + i * 0.3) * 0.018 + Math.abs(Math.sin(t * 5.2)) * 0.028 * wW - 0.02 * wF;
    }
    // neck & head thrust
    for (let i = 6; i <= 8; i++) {
      const n = i - 6;
      this.ctrl[i].x += Math.sin(t * 0.8 + n * 0.6) * 0.035 * (1 - wFi) + Math.sin(t * 5.2) * 0.02 * wW;
      this.ctrl[i].y += Math.sin(t * 1.25 + n * 0.5) * 0.03 + wB * 0.2 * (0.35 + n * 0.3) - wFi * 0.08 * n - wF * 0.06 + roar * 0.14 * (0.4 + n * 0.35);
      this.ctrl[i].z += wFi * (0.12 + n * 0.05) + wB * 0.04 + wF * 0.03;
    }
    this.curve.points = this.ctrl;
    this.curve.updateArcLengths();
    U.updateTubeGeometry(this.bodyGeo, this.ctrl, (f) => this.radiusAt(f), { segments: this.bodySegments, radial: this.bodyRadial, uvScale: [2.6, 4.0] });

    // -------- root/model motion
    const flyBob = wF * (0.52 + Math.sin(t * 2.2) * 0.07);
    const walkBob = wW * (0.018 + Math.abs(Math.sin(t * 5.2)) * 0.045);
    const buffetLift = wB * Math.max(0, Math.sin(Math.min(1, this.clipTime / 0.45) * Math.PI)) * 0.12;
    this.model.position.y = flyBob + walkBob + buffetLift;
    this.model.rotation.x = -0.035 * wF - 0.09 * wB * Math.sin(Math.min(1, this.clipTime / 0.5) * Math.PI);
    this.model.rotation.z = Math.sin(t * 5.2) * 0.018 * wW;

    // -------- head
    const last = this.ctrl[8];
    this.head.position.set(last.x + Math.sin(t * 0.55) * 0.02 * (1 - wFi), last.y + this.headBaseOffset.y, last.z + this.headBaseOffset.z);
    this.head.rotation.x = Math.sin(t * 0.9) * 0.03 + 0.035 * wW + 0.15 * wFi - 0.16 * wB * Math.sin(Math.min(1, this.clipTime / 0.5) * Math.PI) - 0.3 * roar;
    this.head.rotation.y = Math.sin(t * 0.55) * 0.075 * (1 - 0.7 * wFi) + Math.sin(t * 0.9) * 0.03 * wW + Math.sin(t * 36) * 0.018 * roar;
    this.head.rotation.z = Math.sin(t * 0.7) * 0.022 * (1 - wFi);
    // jaw opens during fire, buffet and a little when walking
    const jawOpen = 0.035 + Math.sin(t * 1.2) * 0.012 + 0.34 * wFi + 0.42 * wB + 0.5 * roar + 0.03 * wW;
    this.jaw.rotation.x = jawOpen;

    // -------- wings
    const foldedZ = 0.32 + Math.sin(t * 1.15) * 0.035, foldedY = 0.42 + Math.sin(t * 0.85 + 0.5) * 0.03;
    const flyZ = 0.16 + Math.sin(t * 7.4) * 0.74 + Math.sin(t * 14.8) * 0.06;
    const flyY = -0.05 + Math.cos(t * 7.4) * 0.1;
    const bufPhase = Math.min(1, this.clipTime / 1.85);
    const bufEnv = Math.sin(bufPhase * Math.PI);
    const bufZ = 0.22 + Math.sin(t * 11.5) * 0.9 * bufEnv;
    const bufY = -0.05 - 0.15 * bufEnv;
    const walkFlapZ = 0.42 + Math.sin(t * 5.2 + 0.6) * 0.07 * wW;
    let z = foldedZ + (walkFlapZ - foldedZ) * wW;
    let y = foldedY + 0.1 * wW;
    z = U.lerp(z, flyZ, wF);
    y = U.lerp(y, flyY, wF);
    z = U.lerp(z, bufZ, wB);
    y = U.lerp(y, bufY, wB);
    z = U.lerp(z, 0.66 + Math.sin(t * 9.5) * 0.1, roar);
    y = U.lerp(y, -0.1, roar);
    // tilt the wing chord upright so the membrane reads as a sail when resting / displaying
    let tilt = 1.02 + Math.sin(t * 0.9) * 0.03;
    tilt = U.lerp(tilt, 0.95, wW);
    tilt = U.lerp(tilt, 1.22 + Math.cos(t * 7.4) * 0.22, wF);
    tilt = U.lerp(tilt, 1.12, wB);
    tilt = U.lerp(tilt, 1.05, roar);
    for (const w of this.wings) {
      // the mirrored wing needs opposite Y/Z rotations to stay symmetric
      w.wing.rotation.z = z * w.side;
      w.wing.rotation.y = (y + Math.sin(t * 1.0 + w.side) * 0.02) * w.side;
      w.wing.rotation.x = tilt;
    }

    // -------- legs
    for (const leg of this.legs) {
      const sw = Math.sin(t * 5.2 + leg.phase);
      const walkUpper = sw * 0.5 * wW;
      const walkKnee = Math.max(0, -Math.sin(t * 5.2 + leg.phase + 0.65)) * 0.62 * wW;
      const walkFoot = (-sw * 0.26 + 0.08) * wW;
      const flyUpper = 0.98 + Math.sin(t * 2.2 + leg.phase) * 0.05;
      const flyKnee = -0.82;
      const flyFoot = 0.55;
      leg.upper.rotation.x = U.lerp(walkUpper, flyUpper, wF) - 0.09 * wB;
      leg.upper.rotation.z = leg.side * (0.03 + 0.11 * wF);
      leg.knee.rotation.x = U.lerp(walkKnee, flyKnee, wF) + 0.16 * wB;
      leg.foot.rotation.x = U.lerp(walkFoot, flyFoot, wF) - 0.12 * wB;
      leg.pivot.position.y = -leg.kneePos.y - leg.anklePos.y + 0.108 + 0.015 * Math.sin(t * 1.5 + leg.phase) * (1 - wF);
    }

    // -------- spine spikes & belly plates follow the deformed tube
    for (const sp of this.spikes) {
      const f = sp.userData.frac;
      const p = this.curve.getPointAt(f);
      const tan = this.curve.getTangentAt(f);
      const r = this.radiusAt(f);
      sp.position.set(p.x, p.y + r[1] * 0.9, p.z);
      sp.rotation.set(-0.48 - 0.35 * wF, 0, 0);
      const s = U.clamp(0.55 + r[0] * 2.0, 0.55, 1.25) * (sp.userData.small ? 0.8 : 1);
      sp.scale.set(0.052 * s, 0.18 * s, 0.052 * s);
    }
    for (const pl of this.plates) {
      const f = pl.userData.frac;
      const p = this.curve.getPointAt(f);
      const tan = this.curve.getTangentAt(f);
      const r = this.radiusAt(f);
      const ty = tan.y, tz = tan.z; // up-normal in the YZ plane
      pl.position.set(p.x, p.y - r[1] * 0.94, p.z);
      pl.rotation.x = -Math.atan2(ty, tz);
      pl.scale.set(r[0] * 1.14, 0.032, 0.055 + r[0] * 0.035);
    }

    // -------- fire breath
    const fireOn = this.effectsEnabled && this.fireAmt > 0.02;
    this.fireGroup.visible = fireOn;
    if (fireOn) {
      const amt = this.fireAmt;
      const jet = (layer, length, spread, sizeMul, speedMul) => {
        const pos = layer.geo.attributes.position.array, S = layer.seeds;
        for (let i = 0; i < layer.count; i++) {
          const life = ((t * 1.55 * speedMul + S[i * 3 + 2]) % 1 + 1) % 1;
          const splay = (0.06 + life * 1.0) * spread;
          pos[i * 3] = (S[i * 3] - 0.5) * 2 * splay + Math.sin(t * 9 + i) * 0.04 * life;
          pos[i * 3 + 1] = (S[i * 3 + 1] - 0.5) * 2 * splay * 0.72 - life * 0.22 * spread + Math.sin(t * 7 + i * 1.7) * 0.03;
          pos[i * 3 + 2] = 0.04 + life * length * (0.55 + 0.45 * amt);
        }
        layer.geo.attributes.position.needsUpdate = true;
        layer.mat.size = sizeMul * (0.8 + 0.25 * Math.sin(t * 32 + layer.count));
        layer.mat.opacity = layer.baseOpacity * amt;
      };
      this.fireCore.baseOpacity = 0.95; this.fireMid.baseOpacity = 0.72; this.fireOuter.baseOpacity = 0.4;
      jet(this.fireCore, 2.4, 0.26, 0.33, 1.15);
      jet(this.fireMid, 3.0, 0.42, 0.62, 1.0);
      jet(this.fireOuter, 3.5, 0.6, 0.98, 0.82);
      this.fireSprite.material.opacity = 0.85 * amt * (0.82 + 0.18 * Math.sin(t * 27));
      this.fireSprite.scale.setScalar(1.0 + 0.5 * amt + Math.sin(t * 20) * 0.12);
      this.fireLight.intensity = 22 * amt * (0.82 + 0.18 * Math.sin(t * 38));
    } else {
      this.fireLight.intensity = 0;
    }
  }
}

export { PALETTES as DRAGON_PALETTES };
