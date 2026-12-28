import * as THREE from 'three';
import { CustomCreature } from './base.js';
import * as U from './utils.js';

const PALETTES = {
  chrome: { base: '#9aa6b5', dark: '#2a303a', patina: '#4a6a86', accent: '#e2eaf4', glow: '#7fe9ff', lamp: '#ffd36a', beam: '#9fe8ff' },
  gold: { base: '#b8892f', dark: '#3a2a14', patina: '#4d6a4a', accent: '#f0cf86', glow: '#fff2a8', lamp: '#ffb347', beam: '#ffe08a' },
  emerald: { base: '#3f8f6a', dark: '#173a2c', patina: '#5a7a5a', accent: '#a8e0c0', glow: '#b8ffcf', lamp: '#ffd36a', beam: '#a8ffd0' },
  violet: { base: '#7a4dc0', dark: '#2a1850', patina: '#5a4a8a', accent: '#c9b0f0', glow: '#ffb8ff', lamp: '#ffe27a', beam: '#e0b0ff' },
  crimson: { base: '#b83a30', dark: '#3f1414', patina: '#6a4a3a', accent: '#e08a72', glow: '#ffd0a0', lamp: '#ffb347', beam: '#ffb8a0' },
  obsidian: { base: '#343946', dark: '#0e1016', patina: '#3a4a63', accent: '#8f9bb0', glow: '#ff5bd8', lamp: '#b06bff', beam: '#c88aff' },
  azure: { base: '#3f78b8', dark: '#16284a', patina: '#4a6a9a', accent: '#b8d8f5', glow: '#9fe8ff', lamp: '#ffd36a', beam: '#b0e8ff' },
  copper: { base: '#b8703a', dark: '#3a2414', patina: '#5a7a6a', accent: '#f0b884', glow: '#ffd0a0', lamp: '#ffb347', beam: '#ffd0a8' },
  rose: { base: '#c06088', dark: '#3f1a2c', patina: '#7a5a7a', accent: '#f0b8d0', glow: '#ffb0d8', lamp: '#ffe27a', beam: '#ffc0e0' },
  pearl: { base: '#d9d6ce', dark: '#4a4a52', patina: '#6a7a8a', accent: '#ffffff', glow: '#b8fff0', lamp: '#ffd36a', beam: '#d0fff8' },
};

export class Ufo extends CustomCreature {
  constructor({ seed = 17, palette = 'chrome', size = 1 } = {}) {
    const pal = PALETTES[palette] || PALETTES.chrome;
    super({
      clips: [
        { id: 'hover', label: 'Hover', kind: 'idle' },
        { id: 'fly', label: 'Fly', kind: 'move', speed: 2.2, fly: true },
        { id: 'spin', label: 'Spin', kind: 'action', duration: 2.4 },
        { id: 'beam', label: 'Tractor Beam', kind: 'action', duration: 2.8 },
      ],
      radius: 1.8, center: new THREE.Vector3(0, 1.45, 0), flyY: 0.9, size,
    });
    this.palette = pal;
    this.paletteName = palette;
    this.R = U.mulberry32(seed * 41 + 7);
    this.wFly = 0; this.wSpin = 0; this.wBeam = 0;
    this.hoverBase = 1.45;
    this.jointSize = 0.04;
    this.effectsEnabled = true;

    const hullMap = U.makeMetalTexture({ seed: seed + 5, base: pal.base, dark: pal.dark, patina: pal.patina, accent: pal.accent, repeat: [2, 1] });
    this.hullMat = new THREE.MeshStandardMaterial({ map: hullMap, roughness: 0.36, metalness: 0.82, envMapIntensity: 1.05 });
    this.plateMat = new THREE.MeshStandardMaterial({ color: pal.accent, roughness: 0.28, metalness: 0.9, envMapIntensity: 1.1 });
    this.darkMat = new THREE.MeshStandardMaterial({ color: pal.dark, roughness: 0.46, metalness: 0.78, envMapIntensity: 0.9 });
    this.glassMat = new THREE.MeshPhysicalMaterial({ color: '#bfe9ff', roughness: 0.05, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.3 });
    this.glowMat = new THREE.MeshStandardMaterial({ color: pal.glow, emissive: pal.glow, emissiveIntensity: 1.8, roughness: 0.22, metalness: 0.2 });
    this.lampMat = new THREE.MeshStandardMaterial({ color: pal.lamp, emissive: pal.lamp, emissiveIntensity: 2.0, roughness: 0.25, metalness: 0.2 });
    this.beamMat = new THREE.MeshBasicMaterial({ color: pal.beam, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });

    this.buildCraft();
    this.setupRig();
    this.collectMeshes();
    this.calcStats();
    this.applyView({ rep: 'final' });
    this.update(0);
  }

  buildCraft() {
    const C = (this.craft = new THREE.Group());
    C.position.set(0, this.hoverBase, 0);
    this.model.add(C);

    // main hull disc and underbelly
    C.add(U.sphere(1, this.hullMat, { scale: [1.55, 0.34, 1.55], name: 'ufo-hull' }));
    C.add(U.sphere(1, this.darkMat, { scale: [1.05, 0.28, 1.05], pos: [0, -0.16, 0] }));
    // rotating rim with lamps and rivets
    const R = (this.rimGroup = new THREE.Group());
    C.add(R);
    R.add(U.mesh(new THREE.TorusGeometry(1.48, 0.13, 12, 44), this.plateMat, { pos: [0, 0, 0], rot: [Math.PI / 2, 0, 0] }));
    R.add(U.mesh(new THREE.TorusGeometry(1.57, 0.045, 8, 44), this.darkMat, { pos: [0, 0, 0], rot: [Math.PI / 2, 0, 0] }));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const x = Math.cos(a) * 1.5, z = Math.sin(a) * 1.5;
      R.add(U.sphere(0.078, i % 2 ? this.glowMat : this.lampMat, { pos: [x, 0.02, z], ws: 12, hs: 9 }));
      R.add(U.sphere(0.03, this.darkMat, { pos: [Math.cos(a + 0.26) * 1.5, 0.15, Math.sin(a + 0.26) * 1.5], ws: 8, hs: 6 }));
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.25;
      R.add(U.box(0.34, 0.025, 0.14, this.glowMat, { pos: [Math.cos(a) * 1.42, 0.055, Math.sin(a) * 1.42], rot: [0, -a, 0] }));
    }
    // seam rings and hull rivets on top
    C.add(U.mesh(new THREE.TorusGeometry(0.7, 0.02, 7, 40), this.darkMat, { pos: [0, 0.305, 0], rot: [Math.PI / 2, 0, 0] }));
    C.add(U.mesh(new THREE.TorusGeometry(1.24, 0.02, 7, 44), this.darkMat, { pos: [0, 0.205, 0], rot: [Math.PI / 2, 0, 0] }));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.13;
      C.add(U.sphere(0.035, this.darkMat, { pos: [Math.cos(a) * 1.12, 0.24, Math.sin(a) * 1.12], ws: 8, hs: 6 }));
    }
    // upper deck, glass dome and base ring
    C.add(U.cylinder(0.86, 0.96, 0.12, this.plateMat, { pos: [0, 0.23, 0], radial: 30 }));
    C.add(U.mesh(new THREE.TorusGeometry(0.66, 0.055, 10, 30), this.plateMat, { pos: [0, 0.3, 0], rot: [Math.PI / 2, 0, 0] }));
    C.add(U.sphere(0.64, this.glassMat, { pos: [0, 0.3, 0], scale: [1, 0.78, 1], ws: 30, hs: 20, cast: false, name: 'ufo-dome' }));
    // cockpit interior: glowing core, seat, console and a tiny pilot
    this.core = U.sphere(0.17, this.glowMat, { pos: [0, 0.4, 0], ws: 18, hs: 12 });
    C.add(this.core);
    C.add(U.box(0.2, 0.22, 0.18, this.darkMat, { pos: [0, 0.37, -0.14] }));
    C.add(U.box(0.26, 0.06, 0.12, this.darkMat, { pos: [0, 0.33, 0.16] }));
    C.add(U.box(0.2, 0.035, 0.04, this.glowMat, { pos: [0, 0.365, 0.2] }));
    C.add(U.sphere(0.065, this.darkMat, { pos: [0, 0.48, -0.07], ws: 12, hs: 9 }));
    C.add(U.sphere(0.095, this.darkMat, { pos: [0, 0.4, -0.06], scale: [1.1, 1.2, 0.9], ws: 12, hs: 9 }));
    // antennae
    C.add(U.cylinderBetween([0, 0.44, -0.56], [0, 1.0, -0.64], 0.018, this.plateMat, 8));
    C.add(U.sphere(0.045, this.glowMat, { pos: [0, 1.02, -0.645], ws: 10, hs: 8 }));
    for (const s of [-1, 1]) {
      C.add(U.cylinderBetween([s * 0.3, 0.4, -0.2], [s * 0.38, 0.72, -0.26], 0.014, this.darkMat, 7));
      C.add(U.sphere(0.03, this.lampMat, { pos: [s * 0.385, 0.735, -0.265], ws: 8, hs: 6 }));
    }
    // landing struts
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const g = new THREE.Group();
      g.rotation.y = a;
      C.add(g);
      g.add(U.cylinderBetween([0.86, -0.24, 0], [1.02, -0.62, 0], 0.036, this.darkMat, 10));
      g.add(U.cylinderBetween([0.98, -0.36, 0], [1.01, -0.61, 0], 0.022, this.plateMat, 8));
      g.add(U.cylinder(0.12, 0.14, 0.055, this.plateMat, { pos: [1.02, -0.65, 0], radial: 16 }));
      g.add(U.sphere(0.04, this.lampMat, { pos: [0.88, -0.28, 0], ws: 10, hs: 7 }));
      g.add(U.sphere(0.022, this.glowMat, { pos: [0.9, -0.3, 0.05], ws: 8, hs: 6 }));
    }
    // underside emitter
    C.add(U.cylinder(0.34, 0.46, 0.18, this.darkMat, { pos: [0, -0.3, 0], radial: 26 }));
    this.emitterRing = U.mesh(new THREE.TorusGeometry(0.36, 0.045, 10, 28), this.glowMat, { pos: [0, -0.395, 0], rot: [Math.PI / 2, 0, 0] });
    C.add(this.emitterRing);
    C.add(U.mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.05, 24), this.glowMat, { pos: [0, -0.405, 0] }));
    // tractor beam cone (hidden until the beam clip plays)
    this.beam = U.cone(1.0, 1.8, this.beamMat, { pos: [0, -1.08, 0], cast: false, receive: false, name: 'ufo-beam' });
    this.beam.userData.noStage = true;
    this.beam.visible = false;
    C.add(this.beam);
    this.fxGroups.push(this.beam);
    // small hull side panels and vents
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      C.add(U.box(0.3, 0.05, 0.16, this.darkMat, { pos: [Math.cos(a) * 1.05, 0.12, Math.sin(a) * 1.05], rot: [0, -a, 0.2] }));
      for (let j = 0; j < 3; j++) C.add(U.box(0.22, 0.018, 0.03, this.glowMat, { pos: [Math.cos(a) * 1.09, 0.135 + j * 0.0, Math.sin(a) * 1.09 + (j - 1) * 0.045], rot: [0, -a, 0.2] }));
    }
  }

  setupRig() {
    const pts = [], names = [], bones = [];
    const add = (n, p) => { pts.push(p); names.push(n); return pts.length - 1; };
    const b = this.hoverBase;
    const center = add('hull', [0, b, 0]);
    const dome = add('dome', [0, b + 0.62, 0]);
    const antenna = add('antenna', [0, b + 1.0, -0.64]);
    const emitter = add('emitter', [0, b - 0.4, 0]);
    const rimL = add('wing', [-1.5, b, 0]);
    const rimR = add('wing', [1.5, b, 0]);
    const rimF = add('wing', [0, b, 1.5]);
    const rimB = add('wing', [0, b, -1.5]);
    bones.push([center, dome], [dome, antenna], [center, emitter], [center, rimL], [center, rimR], [center, rimF], [center, rimB]);
    this.rigPoints = pts; this.rigPointNames = names; this.rigBones = bones;
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    this.time += dt; this.clipTime += dt;
    const t = this.time, clip = this.currentClip;
    this.wFly += ((clip === 'fly' ? 1 : 0) - this.wFly) * Math.min(1, dt * 5);
    const spinNow = clip === 'spin' && this.clipTime < 2.4;
    const beamNow = clip === 'beam' && this.clipTime < 2.8;
    this.wSpin += ((spinNow ? 1 : 0) - this.wSpin) * Math.min(1, dt * 6);
    this.wBeam += ((beamNow ? 1 : 0) - this.wBeam) * Math.min(1, dt * 6);
    const wF = this.wFly;
    const spinEnv = spinNow ? Math.sin(Math.min(1, this.clipTime / 2.4) * Math.PI) * this.wSpin : 0;
    const beamEnv = beamNow ? Math.sin(Math.min(1, this.clipTime / 2.8) * Math.PI) * this.wBeam : 0;
    const C = this.craft;

    C.position.y = this.hoverBase + Math.sin(t * 1.6) * 0.055 + Math.sin(t * 3.7) * 0.02 * wF + beamEnv * 0.13 + spinEnv * 0.05;
    C.rotation.y = Math.sin(t * 0.45) * 0.12 * (1 - spinEnv) + spinEnv * Math.PI * 4;
    C.rotation.x = Math.sin(t * 0.9) * 0.035 + 0.06 * wF + Math.sin(t * 7) * 0.03 * spinEnv + beamEnv * 0.08;
    C.rotation.z = Math.sin(t * 1.1) * 0.035 + Math.sin(t * 7.5) * 0.06 * spinEnv;

    // rim lamps orbit, core bobs inside the dome
    this.rimGroup.rotation.y = -t * 0.35 - spinEnv * Math.PI * 5;
    this.core.position.y = 0.4 + Math.sin(t * 2.2) * 0.025;
    this.core.rotation.y = t * 1.4;
    this.core.scale.setScalar(1 + Math.sin(t * 3.1) * 0.05 + beamEnv * 0.18 + spinEnv * 0.08);

    // tractor beam grows and fades
    const beamOn = this.effectsEnabled && beamEnv > 0.02;
    this.beam.visible = beamOn;
    if (beamOn) {
      const w = 0.7 + beamEnv * 0.35 + Math.sin(t * 11) * 0.05;
      this.beam.scale.set(w, 0.78 + beamEnv * 0.18, w);
      this.beam.rotation.y = t * 0.9;
      this.beamMat.opacity = (0.16 + 0.13 * Math.sin(t * 8)) * beamEnv * (0.8 + 0.2 * Math.abs(Math.sin(t * 2.2)));
    }
    this.emitterRing.scale.setScalar(1 + beamEnv * 0.35 + Math.sin(t * 5) * 0.04);

    this.glowMat.emissiveIntensity = 1.8 + Math.sin(t * 3.2) * 0.4 + beamEnv * 2.4 + spinEnv * 1.6;
    this.lampMat.emissiveIntensity = 1.8 + Math.sin(t * 4.4 + 1) * 0.5 + beamEnv * 2.2 + spinEnv * 2.0;
  }
}

export { PALETTES as UFO_PALETTES };
