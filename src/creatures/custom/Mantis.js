import * as THREE from 'three';
import { CustomCreature } from './base.js';
import * as U from './utils.js';

const PALETTES = {
  jade: {
    shell: '#4fa544', shade: '#2b6c2f', deep: '#194420', belly: '#c7d58a', band: '#7f9a45',
    wing: '#57a947', wingEdge: '#8fce6a', vein: '#2c6a2c', spine: '#33280f', eye: '#8a5a1c', eyeGlow: '#3d2506', ocelli: '#ffe07a',
  },
  orchard: {
    shell: '#d98a3c', shade: '#9b5620', deep: '#5a2c10', belly: '#f2dca4', band: '#c6904c',
    wing: '#cf8a3f', wingEdge: '#f0c27a', vein: '#7b4a1d', spine: '#38200c', eye: '#6c3a14', eyeGlow: '#3a1a06', ocelli: '#ffe9a0',
  },
  orchid: {
    shell: '#d56aa6', shade: '#8c3770', deep: '#4a1a42', belly: '#f5d9e8', band: '#b06a9c',
    wing: '#c9669f', wingEdge: '#f0a6d0', vein: '#6f2a5a', spine: '#33132a', eye: '#7a4a2a', eyeGlow: '#3a1f0c', ocelli: '#ffe9c0',
  },
  teal: {
    shell: '#3aa8a0', shade: '#1e6568', deep: '#0e3a40', belly: '#c9e6d4', band: '#5d9a8a',
    wing: '#42a9a0', wingEdge: '#8ed8cc', vein: '#1c5b5c', spine: '#142a26', eye: '#8a6a24', eyeGlow: '#3d2c08', ocelli: '#ffe89a',
  },
  crimson: {
    shell: '#b83a35', shade: '#75201f', deep: '#3f0f12', belly: '#f0c9a0', band: '#c96a5a',
    wing: '#a83a32', wingEdge: '#e08a72', vein: '#5a1a18', spine: '#331412', eye: '#8a3a18', eyeGlow: '#3d1206', ocelli: '#ffe08a',
  },
  obsidian: {
    shell: '#3a3a46', shade: '#1e1e28', deep: '#0e0e16', belly: '#b9a88f', band: '#5c5c70',
    wing: '#343440', wingEdge: '#7a7a94', vein: '#1a1a24', spine: '#141018', eye: '#a56a2c', eyeGlow: '#3a2208', ocelli: '#ffd0f0',
  },
  frost: {
    shell: '#b8dce8', shade: '#7fa9bf', deep: '#4a6f85', belly: '#eef8fb', band: '#9cc4d4',
    wing: '#a9d2e0', wingEdge: '#e2f5fb', vein: '#5c8ba1', spine: '#2c3f4a', eye: '#5a7aa0', eyeGlow: '#1c2f52', ocelli: '#fff3c0',
  },
  gold: {
    shell: '#d8ac3c', shade: '#9b711f', deep: '#5a3f10', belly: '#f6e6b0', band: '#c9a04c',
    wing: '#d1a23a', wingEdge: '#f4d886', vein: '#7b5a1d', spine: '#3a2a0c', eye: '#7a4a14', eyeGlow: '#3a2206', ocelli: '#fff3a0',
  },
  violet: {
    shell: '#7a4dc0', shade: '#4a2a85', deep: '#28124e', belly: '#e2d0f0', band: '#9a7ac4',
    wing: '#7448b5', wingEdge: '#b79ae4', vein: '#43246e', spine: '#221636', eye: '#7a5a2a', eyeGlow: '#3a250c', ocelli: '#ffe0ff',
  },
};

export class Mantis extends CustomCreature {
  constructor({ seed = 5, palette = 'jade', size = 1 } = {}) {
    const pal = PALETTES[palette] || PALETTES.jade;
    super({
      clips: [
        { id: 'idle', label: 'Idle', kind: 'idle' },
        { id: 'walk', label: 'Walk', kind: 'move', speed: 0.4 },
        { id: 'strike', label: 'Strike', kind: 'action', duration: 1.5 },
        { id: 'display', label: 'Display', kind: 'action', duration: 2.4 },
        { id: 'clean', label: 'Clean', kind: 'action', duration: 2.6 },
        { id: 'threat', label: 'Threat', kind: 'action', duration: 2.0 },
      ],
      radius: 0.98, center: new THREE.Vector3(0, 0.87, -0.02), flyY: 0, size,
    });
    this.palette = pal;
    this.wWalk = 0; this.wStrike = 0; this.wDisplay = 0; this.wClean = 0; this.wThreat = 0;
    this.jointSize = 0.032;
    this.effectsEnabled = true;

    this.shellMat = new THREE.MeshPhysicalMaterial({ color: pal.shell, roughness: 0.3, metalness: 0.05, clearcoat: 0.75, clearcoatRoughness: 0.22, envMapIntensity: 0.9 });
    this.shadeMat = new THREE.MeshPhysicalMaterial({ color: pal.shade, roughness: 0.36, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.3, envMapIntensity: 0.85 });
    this.deepMat = new THREE.MeshStandardMaterial({ color: pal.deep, roughness: 0.42, metalness: 0.1 });
    this.bellyMat = new THREE.MeshStandardMaterial({ color: pal.belly, roughness: 0.55, metalness: 0.02 });
    this.bandMat = new THREE.MeshStandardMaterial({ color: pal.band, roughness: 0.45, metalness: 0.08 });
    this.spineMat = new THREE.MeshStandardMaterial({ color: pal.spine, roughness: 0.38, metalness: 0.3 });
    this.eyeMat = new THREE.MeshPhysicalMaterial({ color: pal.eye, roughness: 0.16, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1, emissive: new THREE.Color(pal.eyeGlow), emissiveIntensity: 0.55, envMapIntensity: 1.2 });
    this.ocelliMat = new THREE.MeshStandardMaterial({ color: pal.ocelli, emissive: pal.ocelli, emissiveIntensity: 1.8, roughness: 0.3 });
    this.antennaMat = new THREE.MeshStandardMaterial({ color: pal.deep, roughness: 0.4, metalness: 0.15 });

    const leafTex = U.canvasTexture(256, 512, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, pal.shade); g.addColorStop(0.3, pal.wing); g.addColorStop(0.55, pal.wingEdge); g.addColorStop(0.8, pal.wing); g.addColorStop(1, pal.shade);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      // central vein
      ctx.strokeStyle = pal.vein; ctx.lineCap = 'round';
      const cx = w / 2;
      ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(cx, h); ctx.lineTo(cx, 30); ctx.stroke();
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,40,15,0.45)';
      for (let i = 0; i < 9; i++) {
        const y = h - 40 - i * 48;
        const spread = 40 + i * 12;
        for (const s of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(cx, y + 10);
          ctx.quadraticCurveTo(cx + s * spread * 0.6, y + 2, cx + s * spread, y - 34 - i * 6);
          ctx.stroke();
        }
      }
      // fine mottling
      for (let i = 0; i < 400; i++) {
        ctx.fillStyle = `rgba(${i % 2 ? '230,255,190' : '20,60,20'},${0.03 + (i % 5) * 0.012})`;
        const x = Math.random() * w, y = Math.random() * h, r = 2 + Math.random() * 9;
        ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(15,35,12,0.5)'; ctx.lineWidth = 10; ctx.strokeRect(0, 0, w, h);
    }, { wrap: false });
    this.wingMat = new THREE.MeshPhysicalMaterial({ map: leafTex, roughness: 0.42, metalness: 0.05, clearcoat: 0.5, clearcoatRoughness: 0.3, side: THREE.DoubleSide, envMapIntensity: 0.8 });
    this.hindMat = new THREE.MeshStandardMaterial({ color: pal.belly, roughness: 0.5, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });

    // abdomen & thorax curves
    this.abdomenCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.44, -0.86), new THREE.Vector3(0, 0.49, -0.66), new THREE.Vector3(0, 0.56, -0.42),
      new THREE.Vector3(0, 0.62, -0.2), new THREE.Vector3(0, 0.68, -0.02),
    ]);
    this.abdomenPts = [
      [0.035, 0.032], [0.11, 0.105], [0.165, 0.16], [0.19, 0.185], [0.17, 0.175],
    ];
    this.buildBody();
    this.buildHead();
    this.buildForelegs();
    this.buildWalkingLegs();
    this.buildWings();
    this.buildDetails();
    this.setupRig();
    this.collectMeshes();
    this.calcStats();
    this.applyView({ rep: 'final' });
    this.update(0);
  }

  buildBody() {
    const B = (this.torso = new THREE.Group());
    this.model.add(B);
    // abdomen
    const prof = (f) => {
      const k = f * (this.abdomenPts.length - 1);
      const i = Math.min(this.abdomenPts.length - 2, Math.floor(k));
      const t = k - i;
      const a = this.abdomenPts[i], b = this.abdomenPts[i + 1];
      return [U.lerp(a[0], b[0], t), U.lerp(a[1], b[1], t)];
    };
    this.abdomenRadius = prof;
    const abdGeo = U.taperedTubeGeometry(this.abdomenCurve.getPoints(24), prof, { segments: 26, radial: 16, uvScale: [2, 2.5] });
    G_ABD: {
      // tint the underside pale
      const geo = abdGeo, cnt = geo.attributes.position.count;
      const cols = new Float32Array(cnt * 3);
      const rad = 16, segs = 26;
      const cShell = new THREE.Color(this.palette.shell), cShade = new THREE.Color(this.palette.shade), cBelly = new THREE.Color(this.palette.belly);
      for (let i = 0; i <= segs; i++) {
        const f = i / segs;
        for (let j = 0; j <= rad; j++) {
          const a = (j / rad) * Math.PI * 2;
          const ny = Math.sin(a);
          const idx = (i * (rad + 1) + j) * 3;
          const top = U.smoothstep(-0.1, 0.9, ny);
          const col = cShade.clone().lerp(cShell, 0.45 + 0.5 * top);
          const belly = U.smoothstep(-0.15, -0.75, ny) * 0.92;
          col.lerp(cBelly, belly);
          cols[idx] = col.r; cols[idx + 1] = col.g; cols[idx + 2] = col.b;
        }
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    }
    this.abdomenMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.04, clearcoat: 0.6, clearcoatRoughness: 0.25, envMapIntensity: 0.9 });
    const abd = U.mesh(abdGeo, this.abdomenMat, { name: 'mantis-abdomen' });
    B.add(abd);
    // abdominal segment bands
    this.bands = [];
    for (const f of [0.16, 0.3, 0.44, 0.58, 0.72, 0.86]) {
      const p = this.abdomenCurve.getPointAt(f);
      const tan = this.abdomenCurve.getTangentAt(f);
      const r = prof(f);
      const ring = U.mesh(new THREE.TorusGeometry(1, 0.016, 8, 26), this.bandMat, { pos: [p.x, p.y, p.z] });
      ring.scale.set(r[0] * 1.03, r[1] * 1.03, 1);
      ring.rotation.x = -Math.atan2(tan.y, tan.z);
      ring.scale.z = 0.7;
      B.add(ring);
      this.bands.push(ring);
    }
    // thorax block
    B.add(U.sphere(0.185, this.shellMat, { pos: [0, 0.69, -0.03], scale: [1.02, 0.95, 1.35] }));
    B.add(U.sphere(0.17, this.shadeMat, { pos: [0, 0.62, -0.02], scale: [1.0, 0.7, 1.2] }));
    // wing-base plates
    for (const s of [-1, 1]) B.add(U.sphere(0.085, this.bandMat, { pos: [s * 0.11, 0.79, -0.08], scale: [0.8, 0.42, 1.6] }));

    // neck (prothorax) pivot
    const N = (this.neck = new THREE.Group());
    N.position.set(0, 0.72, 0.03);
    B.add(N);
    const neckPts = [new THREE.Vector3(0, -0.02, -0.02), new THREE.Vector3(0, 0.08, 0.07), new THREE.Vector3(0, 0.2, 0.17), new THREE.Vector3(0, 0.32, 0.28)];
    N.add(U.curveTube(neckPts, (t) => 0.078 - 0.02 * t + 0.012 * Math.sin(t * Math.PI), this.shellMat, { tubular: 16, radial: 12 }));
    // shield-like crest on the neck
    N.add(U.sphere(0.075, this.shadeMat, { pos: [0, 0.1, 0.075], scale: [0.72, 1.5, 0.5], rot: [0.72, 0, 0] }));
    for (let i = 0; i < 3; i++) N.add(U.sphere(0.04 - i * 0.006, this.bandMat, { pos: [0, 0.075 + i * 0.09, 0.06 + i * 0.085], scale: [0.7, 0.5, 1.2], rot: [0.72, 0, 0] }));
    this.neckPts = neckPts;
  }

  buildHead() {
    const H = (this.head = new THREE.Group());
    H.position.set(0, 0.36, 0.32);
    this.neck.add(H);
    // triangular skull, wide at the top and tapering to the mandibles
    H.add(U.sphere(0.13, this.shellMat, { pos: [0, 0.0, 0.0], scale: [1.08, 0.86, 0.72] }));
    H.add(U.sphere(0.1, this.shadeMat, { pos: [0, -0.035, 0.04], scale: [0.86, 0.82, 0.72] }));
    for (const s of [-1, 1]) {
      // cheek wedge
      H.add(U.sphere(0.07, this.shellMat, { pos: [s * 0.085, -0.025, 0.01], scale: [0.7, 0.9, 0.62] }));
      // huge compound eyes with a dark pseudo-pupil
      const eye = U.sphere(0.078, this.eyeMat, { pos: [s * 0.108, 0.032, 0.05], scale: [0.72, 1.0, 0.94], name: 'mantis-eye' });
      H.add(eye);
      H.add(U.sphere(0.024, this.antennaMat, { pos: [s * 0.142, 0.04, 0.108], scale: [0.55, 1.45, 0.8] }));
      H.add(U.sphere(0.012, this.ocelliMat, { pos: [s * 0.05, 0.088, 0.068], ws: 8, hs: 6 }));
      // mandibles & palps
      H.add(U.cone(0.028, 0.1, this.deepMat, { pos: [s * 0.03, -0.115, 0.045], rot: [Math.PI + s * 0.2, 0, s * -0.28], radial: 8 }));
      H.add(U.curveTube([[s * 0.065, -0.06, 0.07], [s * 0.075, -0.12, 0.11], [s * 0.05, -0.16, 0.15]], (t) => 0.016 * (1 - t * 0.5), this.bandMat, { tubular: 8, radial: 6 }));
    }
    H.add(U.sphere(0.014, this.ocelliMat, { pos: [0, 0.102, 0.07], ws: 8, hs: 6 }));
    // antennae as animated pivots
    this.antennae = [];
    for (const s of [-1, 1]) {
      const piv = new THREE.Group();
      piv.position.set(s * 0.036, 0.085, 0.055);
      H.add(piv);
      const pts = [[0, 0, 0], [s * 0.03, 0.14, 0.01], [s * 0.085, 0.32, -0.08], [s * 0.16, 0.52, -0.24], [s * 0.24, 0.66, -0.44]];
      piv.add(U.curveTube(pts, (t) => 0.015 * (1 - t * 0.75) + 0.003, this.antennaMat, { tubular: 26, radial: 7 }));
      this.antennae.push({ piv, side: s });
    }
    // little labial plate
    H.add(U.sphere(0.055, this.bellyMat, { pos: [0, -0.075, 0.065], scale: [0.9, 0.7, 0.55] }));
  }

  buildForelegs() {
    this.forelegs = [];
    for (const s of [-1, 1]) {
      const shoulder = new THREE.Group();
      shoulder.position.set(s * 0.125, 0.67, 0.17);
      this.torso.add(shoulder);
      shoulder.add(U.sphere(0.058, this.shadeMat, { scale: [1, 1, 1.1] }));
      shoulder.add(U.sphere(0.036, this.bandMat, { pos: [s * 0.022, 0.01, 0], scale: [0.7, 1, 1.2] }));
      // coxa: short green segment leading into the femur
      const femurPts = [[0, 0, 0], [s * 0.015, 0.14, 0.025], [s * 0.01, 0.3, 0.01], [0, 0.42, -0.03]];
      shoulder.add(U.curveTube(femurPts, (t) => 0.062 * (1 - 0.32 * t) + 0.008 * Math.sin(t * Math.PI), this.shellMat, { tubular: 16, radial: 11 }));
      // pale underside stripe along femur
      shoulder.add(U.curveTube([[0, 0.03, 0.04], [s * 0.012, 0.18, 0.052], [0, 0.36, 0.01]], (t) => 0.032 * (1 - 0.35 * t), this.bellyMat, { tubular: 10, radial: 7 }));
      // femur spines on the inner edge
      for (let i = 0; i < 6; i++) {
        const y = 0.12 + i * 0.048;
        const len = 0.05 + i * 0.011;
        shoulder.add(U.cone(0.016, len, this.spineMat, { pos: [s * -0.01, y, -0.04 - len * 0.1], rot: [-1.95, 0, 0], radial: 6 }));
      }
      const knee = new THREE.Group();
      knee.position.set(0, 0.42, -0.03);
      shoulder.add(knee);
      knee.add(U.sphere(0.056, this.shadeMat));
      // tibia extends along +Y local; folded back against the femur at rest
      const tibiaPts = [[0, 0, 0], [0, 0.12, 0.015], [0, 0.26, 0.025], [s * 0.01, 0.38, 0.0]];
      knee.add(U.curveTube(tibiaPts, (t) => 0.048 * (1 - 0.36 * t) + 0.006, this.shadeMat, { tubular: 14, radial: 10 }));
      knee.add(U.curveTube([[0, 0.03, 0.03], [0, 0.15, 0.042], [0, 0.31, 0.022]], (t) => 0.035 * (1 - 0.4 * t), this.bellyMat, { tubular: 10, radial: 7 }));
      // razor spines along the tibia
      for (let i = 0; i < 8; i++) {
        const y = 0.07 + i * 0.04;
        const len = 0.07 + i * 0.009;
        knee.add(U.cone(0.016, len, this.spineMat, { pos: [0, y, 0.055 + len * 0.34], rot: [1.25, 0, 0], radial: 6 }));
      }
      // hooked terminal claw + tarsus
      knee.add(U.curveTube([[0, 0.36, 0.02], [s * 0.01, 0.44, 0.055], [s * 0.015, 0.47, 0.1]], (t) => 0.024 * (1 - t * 0.8) + 0.004, this.spineMat, { tubular: 8, radial: 7 }));
      knee.add(U.sphere(0.03, this.spineMat, { pos: [0, 0.39, 0.035] }));
      this.forelegs.push({ shoulder, knee, side: s });
    }
    // set folded rest pose
    for (const f of this.forelegs) {
      f.shoulder.rotation.set(0.95, f.side * 0.1, f.side * -0.28);
      f.knee.rotation.set(-2.45, 0, 0);
    }
  }

  buildWalkingLegs() {
    this.walkLegs = [];
    const defs = [
      { name: 'ML', side: 1, z: 0.04, phase: 0 },
      { name: 'MR', side: -1, z: 0.04, phase: Math.PI },
      { name: 'HL', side: 1, z: -0.2, phase: Math.PI },
      { name: 'HR', side: -1, z: -0.2, phase: 0 },
    ];
    for (const d of defs) {
      const { side } = d;
      const hip = new THREE.Group();
      hip.position.set(side * 0.13, 0.58, d.z);
      this.torso.add(hip);
      hip.add(U.sphere(0.048, this.shadeMat));
      const kneeOff = new THREE.Vector3(side * 0.25, 0.13, d.z > 0 ? 0.02 : -0.04);
      // femur (up and out)
      hip.add(U.curveTube([[0, 0, 0], [side * 0.13, 0.09, 0], [kneeOff.x, kneeOff.y, kneeOff.z]], (t) => 0.05 * (1 - 0.28 * t), this.shellMat, { tubular: 12, radial: 9 }));
      hip.add(U.sphere(0.04, this.bandMat, { pos: [0, 0.01, 0], scale: [0.75, 1, 1] }));
      const knee = new THREE.Group();
      knee.position.copy(kneeOff);
      hip.add(knee);
      knee.add(U.sphere(0.05, this.bandMat, { scale: [1, 1, 1.1] }));
      const ankleEnd = new THREE.Vector3(side * 0.2, -0.6, d.z > 0 ? 0.06 : -0.08);
      knee.add(U.curveTube([[0, 0, 0], [side * 0.075, -0.08, 0.01], [side * 0.15, -0.34, 0.02], [ankleEnd.x, ankleEnd.y + 0.04, ankleEnd.z]], (t) => 0.042 * (1 - 0.5 * t) + 0.005, this.shellMat, { tubular: 14, radial: 9 }));
      // small tibial spur
      knee.add(U.cone(0.018, 0.08, this.spineMat, { pos: [side * 0.085, -0.14, 0.05], rot: [1.3, 0, 0], radial: 6 }));
      // tarsus / hooked foot
      knee.add(U.curveTube([[ankleEnd.x, ankleEnd.y + 0.04, ankleEnd.z], [ankleEnd.x + side * 0.03, ankleEnd.y + 0.005, ankleEnd.z + 0.05], [ankleEnd.x + side * 0.035, ankleEnd.y - 0.015, ankleEnd.z + 0.11]], (t) => 0.024 * (1 - t * 0.6) + 0.004, this.shadeMat, { tubular: 9, radial: 7 }));
      knee.add(U.sphere(0.03, this.spineMat, { pos: [ankleEnd.x + side * 0.02, ankleEnd.y + 0.02, ankleEnd.z + 0.03] }));
      this.walkLegs.push({ ...d, hip, knee, kneeOff, ankleEnd });
    }
  }

  buildWings() {
    this.wings = [];
    const len = 0.86, rows = 14, cols = 6;
    const mkLeaf = (widthMul = 1, lengthMul = 1) => {
      const pos = [], uv = [], idx = [];
      for (let r = 0; r <= rows; r++) {
        const t = r / rows;
        const w = (0.028 + 0.3 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.04)), 0.7) * (1 - 0.2 * t)) * widthMul;
        for (let c = 0; c <= cols; c++) {
          const u = c / cols, x = (u - 0.5) * 2 * w;
          pos.push(x, -0.075 * t * t + 0.03 * Math.abs(x) / Math.max(0.01, w) * 0.4, -t * len * lengthMul);
          uv.push(u, 1 - t);
        }
      }
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const a = r * (cols + 1) + c, b = a + cols + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    };
    this.leafGeo = mkLeaf(1, 1);
    const hindGeo = mkLeaf(1.25, 0.82);
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(s * 0.09, 0.81, -0.03);
      this.torso.add(pivot);
      const leaf = U.mesh(this.leafGeo, this.wingMat, { name: 'mantis-wingcase' });
      leaf.rotation.y = s === 1 ? 0 : 0;
      pivot.add(leaf);
      // veins as tubes above the leaf
      const veinMat = new THREE.MeshStandardMaterial({ color: this.palette.vein, roughness: 0.48, metalness: 0.1 });
      this.veinMat = this.veinMat || veinMat;
      for (const off of [-0.13, -0.06, 0.06, 0.13]) {
        pivot.add(U.curveTube([[0, 0.012, -0.02], [off * 0.45, 0.006, -0.23], [off * 0.98, -0.032, -0.5], [off * 0.82, -0.085, -0.74]], (t) => 0.008 * (1 - t * 0.65), veinMat, { tubular: 14, radial: 5 }));
      }
      pivot.add(U.curveTube([[0, 0.02, 0.0], [0, 0.0, -0.26], [0, -0.048, -0.54], [0, -0.098, -0.8]], (t) => 0.013 * (1 - t * 0.7), veinMat, { tubular: 14, radial: 6 }));
      // translucent hind wing tucked underneath
      const hind = U.mesh(hindGeo, this.hindMat, { name: 'mantis-hindwing' });
      hind.position.y = -0.018;
      hind.visible = false;
      pivot.add(hind);
      this.wings.push({ pivot, leaf, hind, side: s });
    }
  }

  buildDetails() {
    const H = this.head;
    // crown spines between the antennae
    for (let i = 0; i < 3; i++) H.add(U.cone(0.022 - i * 0.004, 0.09 - i * 0.015, this.spineMat, { pos: [0, 0.085 - i * 0.015, -0.005 - i * 0.035], rot: [-0.55 - i * 0.15, 0, 0], radial: 7 }));
    // wing-case eyespots, tip spines and knuckle bumps
    for (const w of this.wings) {
      const s = w.side;
      w.pivot.add(U.sphere(0.05, this.bandMat, { pos: [s * 0.05, 0.02, -0.46], scale: [1.5, 0.22, 1.15] }));
      w.pivot.add(U.sphere(0.03, this.ocelliMat, { pos: [s * 0.05, 0.032, -0.46], scale: [1.4, 0.2, 1.0] }));
      w.pivot.add(U.cone(0.03, 0.14, this.spineMat, { pos: [s * 0.02, -0.08, -0.86], rot: [-Math.PI / 2 - 0.2, 0, 0], radial: 7 }));
      for (const z of [-0.2, -0.34, -0.58]) w.pivot.add(U.sphere(0.018, this.shadeMat, { pos: [s * (0.1 + Math.abs(z) * 0.06), 0.03, z], scale: [1.6, 0.3, 0.8], ws: 8, hs: 6 }));
    }
    // small pronotum horns on the thorax
    for (const s of [-1, 1]) this.torso.add(U.cone(0.028, 0.11, this.spineMat, { pos: [s * 0.07, 0.17, -0.08], rot: [-0.4, 0, s * -0.35], radial: 7 }));
  }

  setupRig() {
    const pts = [], names = [], bones = [];
    const add = (n, p) => { pts.push(p); names.push(n); return pts.length - 1; };
    const a0 = add('abdomen-tip', [0, 0.44, -0.86]);
    const a1 = add('abdomen', [0, 0.55, -0.48]);
    const a2 = add('abdomen', [0, 0.64, -0.16]);
    const a3 = add('thorax', [0, 0.7, -0.02]);
    const a4 = add('neck', [0, 0.62, 0.14]);
    const a5 = add('head', [0, 1.09, 0.43]);
    const a6 = add('head-mandible', [0, 0.98, 0.51]);
    bones.push([a0, a1], [a1, a2], [a2, a3], [a3, a4], [a4, a5], [a5, a6]);
    for (const an of this.antennae) {
      const base = add('antenna', [an.side * 0.036, 1.16, 0.48]);
      const tip = add('antenna', [an.side * 0.24, 1.72, 0.08]);
      bones.push([a5, base], [base, tip]);
    }
    for (const f of this.forelegs) {
      const b = f.shoulder.position;
      const s1 = add('foreleg', [b.x, b.y, b.z]);
      const s2 = add('foreleg', [b.x + f.side * 0.01, b.y + 0.36, b.z + 0.02]);
      const s3 = add('foreleg-razor', [b.x - f.side * 0.05, b.y + 0.12, b.z + 0.3]);
      bones.push([a3, s1], [s1, s2], [s2, s3]);
    }
    for (const w of this.wings) {
      const a = add('wing', [w.side * 0.09, 0.82, -0.04]);
      const b = add('wing', [w.side * 0.24, 0.7, -0.7]);
      bones.push([a3, a], [a, b]);
    }
    for (const l of this.walkLegs) {
      const h = add(l.name + '-hip', [l.hip.position.x, l.hip.position.y, l.hip.position.z]);
      const k = add(l.name + '-knee', [l.hip.position.x + l.kneeOff.x, l.hip.position.y + l.kneeOff.y, l.hip.position.z + l.kneeOff.z]);
      const a = add(l.name + '-tarsus', [l.hip.position.x + l.kneeOff.x + l.ankleEnd.x + l.side * 0.03, 0.03, l.hip.position.z + l.kneeOff.z + l.ankleEnd.z + 0.06]);
      bones.push([a2, h], [h, k], [k, a]);
    }
    this.rigPoints = pts; this.rigPointNames = names; this.rigBones = bones;
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    this.time += dt; this.clipTime += dt;
    const t = this.time, clip = this.currentClip;
    const k = Math.min(1, dt * 6);
    this.wWalk += ((clip === 'walk' ? 1 : 0) - this.wWalk) * k;
    const strikeNow = clip === 'strike' && this.clipTime < 1.5;
    const displayNow = clip === 'display' && this.clipTime < 2.4;
    const cleanNow = clip === 'clean' && this.clipTime < 2.6;
    const threatNow = clip === 'threat' && this.clipTime < 2.0;
    this.wStrike += ((strikeNow ? 1 : 0) - this.wStrike) * Math.min(1, dt * 10);
    this.wDisplay += ((displayNow ? 1 : 0) - this.wDisplay) * Math.min(1, dt * 5);
    this.wClean += ((cleanNow ? 1 : 0) - this.wClean) * Math.min(1, dt * 7);
    this.wThreat += ((threatNow ? 1 : 0) - this.wThreat) * Math.min(1, dt * 7);
    const wW = this.wWalk, wD = this.wDisplay;
    const cleanEnv = cleanNow ? Math.sin(Math.min(1, this.clipTime / 2.6) * Math.PI) * this.wClean : 0;
    const threatEnv = threatNow ? Math.sin(Math.min(1, this.clipTime / 2.0) * Math.PI) * this.wThreat : 0;

    // ---- strike timeline
    const sp = U.clamp(this.clipTime / 1.5, 0, 1);
    let windup = 0, slash = 0, recover = 0;
    if (strikeNow) {
      if (sp < 0.26) windup = U.smoothstep(0, 1, sp / 0.26);
      else if (sp < 0.4) { windup = 1 - U.smoothstep(0, 1, (sp - 0.26) / 0.14); slash = U.smoothstep(0, 1, (sp - 0.26) / 0.07); }
      else if (sp < 0.62) { slash = 1; }
      else if (sp < 0.95) { slash = 1 - U.smoothstep(0, 1, (sp - 0.62) / 0.33); }
    }
    const dp = U.clamp(this.clipTime / 2.4, 0, 1);
    const displayEnv = displayNow ? Math.sin(Math.min(1, dp * 1.15) * Math.PI) : 0;
    const dOpen = U.smoothstep(0, 0.16, dp) * (1 - U.smoothstep(0.88, 1, dp));

    // ---- body
    const walkBob = Math.abs(Math.sin(t * 5.6)) * 0.025 * wW;
    const strikeLean = -windup * 0.16 + slash * 0.28;
    this.torso.position.set(Math.sin(t * 1.1) * 0.015 * (1 - wW), walkBob + Math.sin(t * 1.7) * 0.018 + displayEnv * Math.sin(t * 3.1) * 0.02 + threatEnv * 0.05 + cleanEnv * 0.012, strikeLean * 0.4 + wW * 0.015 * Math.sin(t * 5.6));
    this.torso.rotation.x = strikeLean + Math.sin(t * 1.4) * 0.02 + displayEnv * Math.sin(t * 3.1 + 0.5) * 0.035 - threatEnv * 0.1 + cleanEnv * 0.06;
    this.torso.rotation.z = Math.sin(t * 0.9) * 0.03 * (1 - wW) + displayEnv * Math.sin(t * 3.1) * 0.07 + Math.sin(t * 5.6) * 0.025 * wW;
    this.torso.rotation.y = Math.sin(t * 0.7) * 0.04 * (1 - wW) + displayEnv * Math.sin(t * 2.0) * 0.14;

    // ---- neck & head
    this.neck.rotation.x = Math.sin(t * 1.2) * 0.035 + windup * 0.34 - slash * 0.46 + displayEnv * -0.1 + cleanEnv * 0.16 - threatEnv * 0.08;
    this.neck.rotation.y = Math.sin(t * 0.55) * 0.07 * (1 - wD) + displayEnv * Math.sin(t * 2.0 + 0.6) * 0.2;
    this.head.rotation.x = Math.sin(t * 1.5 + 0.5) * 0.05 - windup * 0.2 + slash * 0.25 + displayEnv * Math.sin(t * 3.1) * 0.08 + cleanEnv * 0.15 - threatEnv * 0.05 + Math.sin(t * 30) * 0.015 * threatEnv;
    this.head.rotation.z = Math.sin(t * 1.05) * 0.055 + displayEnv * Math.sin(t * 4.2) * 0.1;
    this.head.rotation.y = Math.sin(t * 0.8 + 1) * 0.12 * (1 - wD) + displayEnv * Math.sin(t * 2.6) * 0.25;
    for (const an of this.antennae) {
      an.piv.rotation.x = Math.sin(t * 1.7 + an.side * 0.8) * 0.09 - slash * 0.28 + Math.sin(t * 22) * 0.02 * wW;
      an.piv.rotation.z = Math.sin(t * 1.25 + an.side * 1.3) * 0.1 * an.side + displayEnv * Math.sin(t * 6.2 + an.side) * 0.1;
      an.piv.rotation.y = Math.sin(t * 0.9 + an.side) * 0.08;
    }

    // ---- raptorial forelegs
    for (const f of this.forelegs) {
      const s = f.side;
      const idleX = 0.95 + Math.sin(t * 1.4 + s * 0.4) * 0.035;
      const idleZ = s * -0.28;
      const idleY = s * 0.1;
      // display: arms lifted & spread to show the warning colours
      const dispX = 0.35 + Math.sin(t * 6.2 + s) * 0.08;
      const dispZ = s * -0.95 + Math.sin(t * 3.1) * 0.1;
      const dispY = s * 0.5;
      // strike: unfold and swing forward, then snap back
      const windX = 1.1, windKnee = -2.95, windZ = s * -0.15;
      const strikeX = 1.45, strikeKnee = 0.3, strikeZ = s * -0.06;
      let sx = U.lerp(idleX, dispX, displayEnv);
      let sz = U.lerp(idleZ, dispZ, displayEnv);
      let sy = U.lerp(idleY, dispY, displayEnv);
      let kx = U.lerp(-2.45 + Math.sin(t * 1.4 + 0.5) * 0.03, -0.45 + Math.sin(t * 6.2 + 0.7) * 0.16, displayEnv);
      // add strike blend
      const pre = Math.max(windup, slash);
      sx = U.lerp(sx, U.lerp(windX, strikeX, slash), pre * this.wStrike);
      sz = U.lerp(sz, U.lerp(windZ, strikeZ, slash), pre * this.wStrike);
      sy = U.lerp(sy, U.lerp(s * 0.55, s * 0.05, slash), pre * this.wStrike);
      kx = U.lerp(kx, U.lerp(windKnee, strikeKnee, slash), pre * this.wStrike);
      // clean: bring forelegs to the mouth and rub them
      sx = U.lerp(sx, 0.72 + Math.sin(t * 11 + s) * 0.08, cleanEnv);
      sy = U.lerp(sy, s * 0.3, cleanEnv);
      sz = U.lerp(sz, s * -0.14, cleanEnv);
      kx = U.lerp(kx, -2.05 + Math.sin(t * 12 + s * 1.4) * 0.28, cleanEnv);
      // threat: raise and spread the raptorial forelegs
      sx = U.lerp(sx, 0.18 + Math.sin(t * 9 + s) * 0.05, threatEnv);
      sy = U.lerp(sy, s * 0.32, threatEnv);
      sz = U.lerp(sz, s * -1.05, threatEnv);
      kx = U.lerp(kx, -0.35 + Math.sin(t * 9 + s * 1.1) * 0.12, threatEnv);
      f.shoulder.rotation.set(sx, sy + Math.sin(t * 6.2 + s) * 0.12 * displayEnv, sz);
      f.knee.rotation.x = kx;
      f.knee.rotation.z = s * 0.06 * slash;
    }

    // ---- wings: leaf cases fold flat along the abdomen, flare open for display
    const flutter = displayEnv * (Math.sin(t * 28) * 0.1 + 0.25) + threatEnv * (Math.sin(t * 17) * 0.12 + 0.18);
    const open = Math.min(1, dOpen + threatEnv * 0.85);
    this.ocelliMat.emissiveIntensity = 1.8 + threatEnv * 2.2 + Math.sin(t * 3.3) * 0.3;
    for (const w of this.wings) {
      const s = w.side;
      const restX = -0.24 + Math.sin(t * 1.2 + s * 0.5) * 0.015 - wW * 0.05;
      const restY = -s * 0.2;
      const restZ = s * -0.15;
      const dX = 0.16 + Math.sin(t * 3.1 + s) * 0.06;
      const dY = -s * (0.95 + flutter);
      const dZ = s * (0.62 + flutter * 0.5);
      w.pivot.rotation.x = U.lerp(restX, dX, open) + slash * 0.15;
      w.pivot.rotation.y = U.lerp(restY, dY, open);
      w.pivot.rotation.z = U.lerp(restZ, dZ, open);
      w.hind.visible = this.rep === 'final' && open > 0.04 && this.effectsEnabled;
      w.hind.rotation.y = s * open * 0.35;
      w.leaf.material.opacity = 1;
    }

    // ---- four walking legs (alternating tetrapod gait)
    for (const leg of this.walkLegs) {
      const s = leg.side;
      const ph = leg.phase;
      const swing = Math.sin(t * 5.6 + ph);
      const lift = Math.max(0, Math.sin(t * 5.6 + ph + 1.1));
      leg.hip.rotation.y = -swing * 0.3 * wW + s * 0.04 * Math.sin(t * 1.1 + ph);
      leg.hip.rotation.z = s * (lift * 0.16 * wW + 0.02 * Math.sin(t * 1.3 + ph)) - displayEnv * s * 0.1 * Math.sin(t * 3.1 + (leg.z > 0 ? 0 : 0.8));
      leg.hip.rotation.x = -swing * 0.1 * wW;
      leg.knee.rotation.x = lift * 0.08 * wW + Math.sin(t * 1.4 + ph) * 0.02 - displayEnv * 0.05;
    }
  }
}

export { PALETTES as MANTIS_PALETTES };
