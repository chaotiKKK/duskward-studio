import * as THREE from 'three';
import { CustomCreature } from './base.js';
import * as U from './utils.js';

const PALETTES = {
  monarch: {
    name: 'Monarch', base: '#f5831f', mid: '#ffb02e', deep: '#c94f0d', edge: '#120d0a', vein: '#17100c', dot: '#fff4dc',
    body: '#231a15', bodyAccent: '#e7a23a', eye: '#0e0b09', eyeGlow: '#3a1c08', fuzz: '#3a2a1e', sparkle: '#ffc76a',
  },
  morpho: {
    name: 'Blue Morpho', base: '#1c56d6', mid: '#39a0ff', deep: '#1238a0', edge: '#0a1024', vein: '#0a1430', dot: '#cfe4ff',
    body: '#1a1a22', bodyAccent: '#7f8aa8', eye: '#0b0d14', eyeGlow: '#162a4a', fuzz: '#2b2f40', sparkle: '#8fd4ff',
  },
  swallowtail: {
    name: 'Tiger Swallowtail', base: '#f4c62c', mid: '#ffe06a', deep: '#d79c14', edge: '#15110b', vein: '#181109', dot: '#0f0c08',
    body: '#221b12', bodyAccent: '#f1c232', eye: '#0d0b08', eyeGlow: '#3a2c08', fuzz: '#3a2e18', sparkle: '#ffe38a',
  },
  glass: {
    name: 'Glasswing', base: '#c9f1ee', mid: '#eefbf7', deep: '#e08a3f', edge: '#2a1b12', vein: '#3a2a1e', dot: '#fff7ea',
    body: '#241c17', bodyAccent: '#c9a36b', eye: '#0e0c0a', eyeGlow: '#2a1e0c', fuzz: '#3c2e24', sparkle: '#c4fff4',
  },
  ivory: {
    name: 'Ivory Ghost', base: '#efe4cd', mid: '#fff8e8', deep: '#cbb48f', edge: '#2c2116', vein: '#49392a', dot: '#2b2116',
    body: '#2a2119', bodyAccent: '#d8bd92', eye: '#0e0c0a', eyeGlow: '#2c200c', fuzz: '#453526', sparkle: '#fff0c4',
  },
  violet: {
    name: 'Violet Emperor', base: '#6a3fc4', mid: '#a57bff', deep: '#46258f', edge: '#150b2a', vein: '#1e1038', dot: '#f2e6ff',
    body: '#241a2c', bodyAccent: '#9a7bd0', eye: '#0e0a14', eyeGlow: '#2a1a4a', fuzz: '#372a44', sparkle: '#d4c2ff',
  },
  crimson: {
    name: 'Crimson Swallowtail', base: '#c4312e', mid: '#ff6a4d', deep: '#8f1a1c', edge: '#1a0808', vein: '#240b0a', dot: '#ffe6d6',
    body: '#241512', bodyAccent: '#d06a52', eye: '#0f0908', eyeGlow: '#3a1408', fuzz: '#3c2620', sparkle: '#ffb08a',
  },
  emerald: {
    name: 'Emerald Birdwing', base: '#1c8f5a', mid: '#4fd98b', deep: '#0f5a38', edge: '#07180f', vein: '#0b2216', dot: '#dcffe9',
    body: '#15231b', bodyAccent: '#6fc493', eye: '#0a120d', eyeGlow: '#123a24', fuzz: '#23382b', sparkle: '#9dffc4',
  },
  amber: {
    name: 'Amber Ember', base: '#e08a1f', mid: '#ffc44d', deep: '#a85610', edge: '#1c1108', vein: '#2a1a0a', dot: '#fff1c4',
    body: '#2a1c10', bodyAccent: '#f2b24a', eye: '#120c06', eyeGlow: '#4a2a08', fuzz: '#46301a', sparkle: '#ffd98a',
  },
  ocean: {
    name: 'Ocean Azure', base: '#1f9fb8', mid: '#5fe0e8', deep: '#126378', edge: '#07181e', vein: '#0a2028', dot: '#e6fcff',
    body: '#122228', bodyAccent: '#6fc9d8', eye: '#081014', eyeGlow: '#0e3a4a', fuzz: '#1e3a42', sparkle: '#a8f4ff',
  },
};

function makeButterflyWingTexture(kind, pal, seed = 3) {
  return U.canvasTexture(512, 512, (ctx, w, h) => {
    const R = U.mulberry32(seed * 17 + (kind === 'fore' ? 3 : 11));
    ctx.clearRect(0, 0, w, h);
    // --- base gradient radiating from the wing root
    const root = kind === 'fore' ? { x: 0.04 * w, y: 0.7 * h } : { x: 0.08 * w, y: 0.86 * h };
    const g = ctx.createRadialGradient(root.x, root.y, 8, root.x, root.y, 640);
    if (pal.name === 'Blue Morpho') {
      g.addColorStop(0, pal.deep); g.addColorStop(0.22, pal.base); g.addColorStop(0.55, pal.mid); g.addColorStop(0.82, pal.base); g.addColorStop(1, pal.deep);
    } else if (pal.name === 'Glasswing') {
      g.addColorStop(0, '#f0d8b6'); g.addColorStop(0.2, pal.base); g.addColorStop(0.55, pal.mid); g.addColorStop(0.8, pal.base); g.addColorStop(1, '#d8ede8');
    } else {
      g.addColorStop(0, pal.deep); g.addColorStop(0.25, pal.base); g.addColorStop(0.6, pal.mid); g.addColorStop(0.86, pal.base); g.addColorStop(1, pal.deep);
    }
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    // --- soft cell shading
    for (let i = 0; i < 26; i++) {
      const a = Math.atan2((40 + R() * 460) - root.y, (90 + R() * 420) - root.x), r = 80 + R() * 380;
      const cx = root.x + Math.cos(a) * r, cy = root.y + Math.sin(a) * r;
      const rg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 26 + R() * 46);
      const light = R() > 0.45;
      rg.addColorStop(0, light ? 'rgba(255,245,210,0.20)' : 'rgba(40,20,5,0.20)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, cy, 70, 0, 7); ctx.fill();
    }

    // --- tiger stripes for swallowtail
    if (pal.name === 'Tiger Swallowtail') {
      ctx.strokeStyle = pal.edge; ctx.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        const off = 70 + i * 54;
        ctx.lineWidth = 15 + (i % 2) * 5;
        ctx.beginPath();
        if (kind === 'fore') {
          ctx.moveTo(off * 0.3, root.y + 10); ctx.quadraticCurveTo(off * 0.8, h * 0.4, off, 0);
        } else {
          ctx.moveTo(off * 0.2, root.y); ctx.quadraticCurveTo(off * 0.9, h * 0.65, off * 1.05, h);
        }
        ctx.stroke();
      }
    }

    // --- veins fanning to the wing margins
    const veinCol = pal.vein;
    const targets = [];
    const edgeN = kind === 'fore' ? 7 : 6;
    for (let i = 0; i <= edgeN; i++) targets.push([w + 10, (h * 0.08) + (h * 0.78) * (i / edgeN)]);
    for (let i = 1; i <= 4; i++) targets.push([w * (0.2 + i * 0.18), -8]);
    for (let i = 0; i < targets.length; i++) {
      const [tx, ty] = targets[i];
      const mx = (root.x + tx) * 0.5 + (R() - 0.5) * 36, my = (root.y + ty) * 0.5 + (R() - 0.5) * 30;
      ctx.strokeStyle = pal.name === 'Blue Morpho' ? 'rgba(8,16,44,0.62)' : veinCol;
      ctx.lineWidth = pal.name === 'Blue Morpho' ? 4.5 : (pal.name === 'Glasswing' ? 4 : 6.5);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(root.x, root.y); ctx.quadraticCurveTo(mx, my, tx, ty); ctx.stroke();
      // secondary branches
      if (i % 2 === 0) {
        const bx = (root.x + tx) * 0.55, by = (root.y + ty) * 0.55;
        ctx.lineWidth *= 0.55;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + 40, by - 30, Math.min(w, bx + 100 + R() * 60), by - 60 + R() * 120); ctx.stroke();
      }
    }

    // --- dark outer margin
    const ew = pal.name === 'Glasswing' ? 30 : 46;
    ctx.fillStyle = pal.edge;
    ctx.fillRect(0, 0, w, ew * 0.72);
    ctx.fillRect(w - ew, 0, ew, h);
    ctx.fillRect(0, h - ew * 0.72, w, ew * 0.72);
    ctx.fillRect(0, 0, ew * 0.5, h);
    // soften the inner border edge
    const grd = ctx.createLinearGradient(w - ew - 36, 0, w - ew, 0);
    grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, pal.edge);
    ctx.fillStyle = grd; ctx.fillRect(w - ew - 36, 0, 36, h);

    // --- pigment spots: cream dots in the dark border
    const dotCol = pal.dot;
    const dots = [];
    for (let i = 0; i < 9; i++) {
      const u = 0.1 + i * 0.1;
      dots.push([w * 0.955, h * (0.14 + i * 0.085), 5.5 - (i % 2) * 1.4]);
      dots.push([w * (0.2 + u * 0.7), h * 0.045, 4.2 + (i % 2) * 1.1]);
      dots.push([w * (0.2 + u * 0.68), h * 0.955, 4.0 + (i % 2) * 1.0]);
    }
    for (const [x, y, r] of dots) {
      if (pal.name === 'Glasswing') { ctx.fillStyle = '#f6e6ca'; ctx.beginPath(); ctx.arc(x, y, r * 0.8, 0, 7); ctx.fill(); continue; }
      ctx.fillStyle = dotCol; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
    // extra spots near the apex / inner cells
    if (pal.name === 'Monarch' || pal.name === 'Ivory Ghost') {
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = pal.name === 'Monarch' ? 'rgba(255,240,210,0.92)' : 'rgba(44,33,22,0.9)';
        ctx.beginPath(); ctx.ellipse(w * (0.6 + i * 0.075), h * (0.16 + (i % 3) * 0.05), 8 + i, 5.5, 0.4, 0, 7); ctx.fill();
      }
      // dark wing base patch
      ctx.fillStyle = 'rgba(20,12,8,0.35)';
      ctx.beginPath(); ctx.ellipse(root.x, root.y, 120, 95, -0.4, 0, 7); ctx.fill();
    }
    if (pal.name === 'Blue Morpho') {
      // iridescent sheen band
      const sh = ctx.createLinearGradient(0, 0, w, h);
      sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.42, 'rgba(190,240,255,0.22)'); sh.addColorStop(0.56, 'rgba(255,255,255,0)');
      ctx.fillStyle = sh; ctx.fillRect(0, 0, w, h);
    }
    // dark root chitin patch near the body
    ctx.fillStyle = 'rgba(15,10,8,0.55)';
    ctx.beginPath(); ctx.ellipse(0, root.y + 20, 46, 120, 0, 0, 7); ctx.fill();
  }, { wrap: false });
}

function makeWingShape(kind) {
  const s = new THREE.Shape();
  if (kind === 'fore') {
    s.moveTo(0.0, 0.04);
    s.bezierCurveTo(0.16, 0.3, 0.46, 0.56, 0.82, 0.62);      // leading edge to apex
    s.bezierCurveTo(0.92, 0.58, 0.94, 0.4, 0.86, 0.24);       // outer margin
    s.bezierCurveTo(0.78, 0.08, 0.6, -0.02, 0.4, -0.04);      // tornus
    s.bezierCurveTo(0.25, -0.07, 0.1, -0.06, 0.0, 0.04);      // inner margin
  } else {
    s.moveTo(0.0, 0.02);
    s.bezierCurveTo(0.16, 0.06, 0.38, 0.04, 0.56, -0.03);     // top edge tucked under forewing
    s.bezierCurveTo(0.66, -0.1, 0.64, -0.26, 0.5, -0.36);     // outer scallop
    s.bezierCurveTo(0.38, -0.45, 0.26, -0.44, 0.17, -0.36);   // rounded bottom
    s.bezierCurveTo(0.07, -0.28, 0.01, -0.12, 0.0, 0.02);
  }
  return s;
}

function wingGeometry(kind, mirror = 1) {
  const shape = makeWingShape(kind);
  const geo = new THREE.ShapeGeometry(shape, 22);
  const pos = geo.attributes.position;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const u = (x - minX) / (maxX - minX), v = (y - minY) / (maxY - minY);
    uv[i * 2] = u; uv[i * 2 + 1] = v;
    // slight camber so the wings catch light
    pos.setZ(i, 0.035 * Math.sin(u * Math.PI) - 0.04 * (u - 0.3) * (v - 0.5));
    if (mirror < 0) pos.setX(i, -x);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

const ease = (t) => U.smoothstep(0, 1, t);

export class Butterfly extends CustomCreature {
  constructor({ seed = 4, palette = 'monarch', size = 1 } = {}) {
    const pal = PALETTES[palette] || PALETTES.monarch;
    super({
      clips: [
        { id: 'idle', label: 'Idle', kind: 'idle' },
        { id: 'glide', label: 'Glide', kind: 'move', speed: 1.5, fly: true },
        { id: 'flutter', label: 'Flutter', kind: 'action', duration: 2.2 },
        { id: 'rest', label: 'Rest', kind: 'action', duration: 2.8 },
      ],
      radius: 1.02, center: new THREE.Vector3(0, 1.18, 0.03), flyY: 1.05, size,
    });
    this.info.camAz = 0.26;
    this.info.camEl = 0.18;
    this.palette = pal;
    this.wGlide = 0; this.wFlutter = 0; this.wRest = 0;
    this.jointSize = 0.028;
    this.effectsEnabled = true;
    this.hoverBase = 1.16;

    this.bodyMat = new THREE.MeshStandardMaterial({ color: pal.body, roughness: 0.62, metalness: 0.12 });
    this.fuzzMat = new THREE.MeshStandardMaterial({ color: pal.fuzz, roughness: 0.95, metalness: 0.0 });
    this.accentMat = new THREE.MeshStandardMaterial({ color: pal.bodyAccent, roughness: 0.5, metalness: 0.15 });
    this.eyeMat = new THREE.MeshPhysicalMaterial({ color: pal.eye, roughness: 0.12, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, emissive: new THREE.Color(pal.eyeGlow), emissiveIntensity: 0.5, envMapIntensity: 1.2 });

    this.wingMats = [];
    const mkMat = (kind) => {
      const map = makeButterflyWingTexture(kind, pal, seed);
      const glow = palette === 'morpho' ? 0.22 : palette === 'glass' ? 0.0 : 0.08;
      const m = new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: palette === 'morpho' ? 0.32 : 0.58, metalness: palette === 'morpho' ? 0.3 : 0.04, emissive: new THREE.Color(pal.mid), emissiveIntensity: glow, emissiveMap: map, shadowSide: THREE.DoubleSide, envMapIntensity: 0.75 });
      if (palette === 'glass') { m.transparent = true; m.opacity = 0.86; }
      m.userData.sharedMat = false;
      this.wingMats.push(m);
      return m;
    };
    this.foreMat = mkMat('fore');
    this.hindMat = mkMat('hind');

    this.foreGeoR = wingGeometry('fore', 1);
    this.foreGeoL = wingGeometry('fore', -1);
    this.hindGeoR = wingGeometry('hind', 1);
    this.hindGeoL = wingGeometry('hind', -1);
    this.hindGeoR.translate(0, 0, -0.012);
    this.hindGeoL.translate(0, 0, -0.012);

    this.buildBody();
    this.buildWings();
    this.buildDetails();
    this.buildMotes();
    this.setupRig();
    this.collectMeshes();
    this.model.position.y = this.hoverBase;
    this.calcStats();
    this.applyView({ rep: 'final' });
    this.update(0);
  }

  buildBody() {
    const M = (this.bodyGroup = new THREE.Group());
    this.model.add(M);
    // abdomen: tapered, slightly curled
    const abdPts = [[0, -0.03, 0], [0, -0.16, 0.01], [0, -0.32, 0.02], [0, -0.46, 0.05], [0, -0.54, 0.1]];
    M.add(U.curveTube(abdPts, (t) => [0.062 * (1 - 0.58 * t) + 0.004, 0.068 * (1 - 0.6 * t) + 0.004], this.bodyMat, { tubular: 22, radial: 12 }));
    // pale segment rings
    const ringMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(this.palette.bodyAccent).lerp(new THREE.Color(this.palette.body), 0.4), roughness: 0.58, metalness: 0.1 });
    for (let i = 0; i < 6; i++) {
      const y = -0.1 - i * 0.068;
      const z = 0.006 + i * 0.012 + i * i * 0.0011;
      const r = 0.06 * (1 - i * 0.1);
      M.add(U.mesh(new THREE.TorusGeometry(r * 0.9, 0.0045, 6, 20), ringMat, { pos: [0, y, z], rot: [Math.PI / 2 - 0.12 * i, 0, 0] }));
    }
    // thorax fuzz, heart and shoulders
    M.add(U.sphere(0.09, this.fuzzMat, { pos: [0, 0.055, 0.01], scale: [0.95, 1.18, 0.95] }));
    M.add(U.sphere(0.076, this.accentMat, { pos: [0, 0.06, 0.025], scale: [0.72, 1.0, 0.72] }));
    M.add(U.sphere(0.062, this.bodyMat, { pos: [0, 0.045, 0.03], scale: [0.9, 1.0, 0.8] }));
    for (const s of [-1, 1]) M.add(U.sphere(0.04, this.fuzzMat, { pos: [s * 0.085, 0.058, 0.005], scale: [1, 0.9, 0.9] }));
    // head
    const H = (this.head = new THREE.Group());
    H.position.set(0, 0.205, 0.015);
    M.add(H);
    H.add(U.sphere(0.066, this.fuzzMat, { pos: [0, 0, 0], scale: [1, 0.95, 0.95] }));
    for (const s of [-1, 1]) {
      H.add(U.sphere(0.05, this.eyeMat, { pos: [s * 0.046, 0.012, 0.022], scale: [0.8, 1, 0.95] }));
      H.add(U.sphere(0.017, this.accentMat, { pos: [s * 0.06, 0.048, 0.04], ws: 8, hs: 6 }));
      // curled proboscis / palps
      H.add(U.curveTube([[s * 0.018, -0.03, 0.045], [s * 0.03, -0.085, 0.07], [s * 0.012, -0.11, 0.055], [0, -0.075, 0.055]], 0.009, this.bodyMat, { tubular: 10, radial: 6 }));
    }
    // antennae on pivots
    this.antennae = [];
    for (const s of [-1, 1]) {
      const piv = new THREE.Group();
      piv.position.set(s * 0.024, 0.055, 0.012);
      H.add(piv);
      piv.add(U.curveTube([[0, 0, 0], [s * 0.03, 0.14, 0.05], [s * 0.09, 0.27, 0.1], [s * 0.16, 0.38, 0.12]], (t) => 0.012 * (1 - t * 0.55), this.bodyMat, { tubular: 16, radial: 7 }));
      piv.add(U.sphere(0.03, this.bodyMat, { pos: [s * 0.17, 0.4, 0.125], scale: [1.5, 0.9, 0.9], rot: [0, 0, s * -0.6] }));
      this.antennae.push({ piv, side: s });
    }
    // delicate legs curled under the thorax
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const z = 0.055 - i * 0.05, y = 0.015 - i * 0.006;
        M.add(U.curveTube([[s * 0.05, y, z], [s * 0.1, y - 0.05, z + 0.03], [s * 0.115, y - 0.13, z + 0.07], [s * 0.085, y - 0.16, z + 0.1]], (t) => 0.012 * (1 - t * 0.6), this.bodyMat, { tubular: 9, radial: 6 }));
      }
    }
  }

  buildWings() {
    this.wings = [];
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(s * 0.062, 0.075, 0.0);
      this.model.add(pivot);
      const fore = U.mesh(s > 0 ? this.foreGeoR : this.foreGeoL, this.foreMat, { name: 'butterfly-forewing' });
      pivot.add(fore);
      // hind wing sits slightly behind and flaps with a small lag
      const hind = U.mesh(s > 0 ? this.hindGeoR : this.hindGeoL, this.hindMat, { name: 'butterfly-hindwing' });
      pivot.add(hind);
      // raised leading-edge vein for a bit of relief
      const edgePts = s > 0
        ? [[0.02, 0.07, 0.02], [0.2, 0.3, 0.04], [0.52, 0.5, 0.045], [0.8, 0.585, 0.02]]
        : [[-0.02, 0.07, 0.02], [-0.2, 0.3, 0.04], [-0.52, 0.5, 0.045], [-0.8, 0.585, 0.02]];
      pivot.add(U.curveTube(edgePts, (t) => 0.014 * (1 - t * 0.55), this.bodyMat, { tubular: 14, radial: 6 }));
      this.wings.push({ pivot, fore, hind, side: s });
      const hp = new THREE.Group();
      const base = new THREE.Vector3(s * 0.062, 0.075, -0.012);
      this.wings[this.wings.length - 1].baseWorld = [s * 0.062, 0.075, 0];
    }
  }

  buildDetails() {
    // swallowtail wing tails, extra wing spots and a fluffy thorax collar
    for (const w of this.wings) {
      const s = w.side;
      w.pivot.add(U.curveTube([[s * 0.4, -0.32, 0.0], [s * 0.46, -0.48, -0.02], [s * 0.5, -0.64, -0.04]], (t) => 0.02 * Math.pow(1 - t, 0.8) + 0.003, this.accentMat, { tubular: 12, radial: 6 }));
      w.pivot.add(U.sphere(0.032, this.accentMat, { pos: [s * 0.46, 0.36, 0.042], scale: [1.6, 0.25, 1.3], ws: 12, hs: 8 }));
      w.pivot.add(U.sphere(0.022, this.accentMat, { pos: [s * 0.62, 0.29, 0.04], scale: [1.5, 0.25, 1.2], ws: 12, hs: 8 }));
      w.pivot.add(U.sphere(0.02, this.fuzzMat, { pos: [s * 0.3, -0.24, 0.02], scale: [1.4, 0.3, 1.1], ws: 10, hs: 6 }));
    }
    this.bodyGroup.add(U.sphere(0.05, this.fuzzMat, { pos: [0, 0.135, -0.005], scale: [1.35, 0.6, 1.1] }));
    this.bodyGroup.add(U.sphere(0.035, this.accentMat, { pos: [0, -0.6, 0.13], scale: [1.0, 1.2, 0.8], ws: 10, hs: 8 }));
  }

  buildMotes() {
    const count = 46;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    this.moteSeeds = [];
    for (let i = 0; i < count; i++) this.moteSeeds.push({ x: (Math.random() - 0.5) * 2.2, y: Math.random() * 1.9, z: (Math.random() - 0.5) * 1.6 + 0.3, ph: Math.random() * 6.28, sp: 0.3 + Math.random() * 0.6 });
    this.moteMat = new THREE.PointsMaterial({ color: this.palette.sparkle, size: 0.045, map: U.makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 64), transparent: true, opacity: 0.65, depthWrite: false, blending: THREE.AdditiveBlending });
    this.motes = new THREE.Points(geo, this.moteMat);
    this.motes.frustumCulled = false;
    this.model.add(this.motes);
    this.moteMesh = this.motes;
    this.extraDetailGroups.push(this.motes);
    this.petalTex = U.makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 64);
  }

  setupRig() {
    const pts = [], names = [], bones = [];
    const add = (n, p) => { pts.push(p); names.push(n); return pts.length - 1; };
    const head = add('head', [0, 0.2, 0.02]);
    const thorax = add('thorax', [0, 0.06, 0.02]);
    const ab1 = add('abdomen', [0, -0.14, 0.01]);
    const ab2 = add('abdomen', [0, -0.34, 0.025]);
    const ab3 = add('abdomen', [0, -0.54, 0.1]);
    bones.push([ab3, ab2], [ab2, ab1], [ab1, thorax], [thorax, head]);
    for (const an of this.antennae) {
      const tip = add('antenna', [an.side * 0.185, 0.66, 0.14]);
      bones.push([head, tip]);
    }
    for (const w of this.wings) {
      const s = w.side;
      const root = add('wing' + (s > 0 ? 'L' : 'R'), [s * 0.062, 0.08, 0]);
      const mid = add('wing-edge' + (s > 0 ? 'L' : 'R'), [s * 0.5, 0.5, 0.03]);
      const tip = add('wing-tip' + (s > 0 ? 'L' : 'R'), [s * 0.88, 0.42, 0.02]);
      const tor = add('wing-finger' + (s > 0 ? 'L' : 'R'), [s * 0.72, -0.02, 0.02]);
      const hind = add('wing' + (s > 0 ? 'L' : 'R') + '-hind', [s * 0.44, -0.27, 0.0]);
      bones.push([thorax, root], [root, mid], [mid, tip], [root, tor], [root, hind]);
    }
    this.rigPoints = pts; this.rigPointNames = names; this.rigBones = bones;
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    this.time += dt; this.clipTime += dt;
    const t = this.time, clip = this.currentClip;
    const k = Math.min(1, dt * 4.5);
    this.wGlide += ((clip === 'glide' ? 1 : 0) - this.wGlide) * k;
    const flutNow = clip === 'flutter' && this.clipTime < 2.2;
    const restNow = clip === 'rest' && this.clipTime < 2.8;
    this.wFlutter += ((flutNow ? 1 : 0) - this.wFlutter) * Math.min(1, dt * 6);
    this.wRest += ((restNow ? 1 : 0) - this.wRest) * Math.min(1, dt * 4);
    const wG = this.wGlide, wF = this.wFlutter;
    const restEnv = restNow ? Math.sin(Math.min(1, this.clipTime / 2.8) * Math.PI) * this.wRest : 0;

    // flap cycles: slow majestic idle, flat glide with tiny corrections, frantic flutter
    const idlePh = t * 6.4;
    const glidePh = t * 2.1;
    const flutPh = t * 14.5;
    // blend phases by weights (sum of weights may exceed 1; normalize for phase only)
    const idleW = Math.max(0, 1 - wG - wF - restEnv);
    const flap = Math.sin(idlePh) * 0.82 * idleW + Math.sin(glidePh) * (0.1 + 0.05 * Math.sin(t * 0.7)) * wG + Math.sin(flutPh) * 1.02 * wF + restEnv * (1.12 + Math.sin(t * 1.8) * 0.05);
    const pitch = -0.02 + Math.sin(t * 2.3) * 0.06 * idleW + 0.42 * wG + (0.14 + Math.sin(t * 3.4) * 0.08) * wF + 0.2 * restEnv;
    const hover = Math.sin(t * 2.3) * 0.055 * idleW + Math.sin(t * 1.3) * 0.05 * wG + (Math.sin(t * 4.4) * 0.1 + 0.04) * wF;

    this.model.position.y = this.hoverBase + hover - 0.42 * restEnv;
    this.model.position.z = Math.sin(t * 0.9) * 0.02 * idleW;
    this.model.rotation.x = pitch;
    this.model.rotation.z = Math.sin(t * 1.8) * 0.035 * idleW + Math.sin(t * 5.6) * 0.06 * wF + Math.sin(t * 0.9) * 0.03 * wG;
    this.model.rotation.y = Math.sin(t * 0.8) * 0.05 * idleW + Math.sin(t * 1.6) * 0.04 * wF + Math.sin(t * 0.5) * 0.02 * restEnv;

    for (const w of this.wings) {
      const s = w.side;
      // right wing (+X): forward/up means rotation.y negative; mirrored left needs positive
      let ang = flap;
      // during flutter add sweeping asymmetry
      const sweep = Math.sin(t * 7.25 + s * 0.6) * 0.07 * wF;
      w.pivot.rotation.y = -s * ang;
      w.pivot.rotation.z = s * (0.035 * Math.sin(t * 1.9) * idleW + 0.1 * Math.sin(t * 6.4 - 0.4) * idleW) + sweep - s * 0.32 * restEnv;
      // hind wing lags a little so the two overlap naturally
      w.hind.rotation.y = s * (Math.sin(idlePh - 0.55) * 0.16 * idleW + Math.sin(flutPh - 0.5) * 0.2 * wF + Math.sin(glidePh - 0.4) * 0.03 * wG);
      w.pivot.rotation.x = s * (0.05 * Math.sin(t * 2.1) * idleW + 0.12 * wG);
    }

    // body counter-sway and antennae
    this.bodyGroup.rotation.z = -Math.sin(t * 6.4) * 0.05 * idleW - Math.sin(t * 3.4) * 0.05 * wF;
    this.bodyGroup.rotation.x = Math.sin(t * 3.2) * 0.06 * idleW - 0.14 * wG + Math.sin(t * 1.5) * 0.04;
    this.head.rotation.x = -0.08 * wG + Math.sin(t * 1.4) * 0.04;
    this.head.rotation.y = Math.sin(t * 0.7) * 0.14 * (1 - wF) + Math.sin(t * 1.9) * 0.05;
    for (const an of this.antennae) {
      an.piv.rotation.x = Math.sin(t * 2.2 + an.side * 0.7) * 0.08 * (1 - wF) + Math.sin(t * 6.4) * 0.04 * idleW - 0.2 * wG;
      an.piv.rotation.z = Math.sin(t * 1.6 + an.side * 1.1) * 0.07 + an.side * 0.04;
    }

    // drifting pollen motes
    const on = this.rep === 'final' && this.effectsEnabled;
    this.motes.visible = on;
    if (on) {
      const pos = this.motes.geometry.attributes.position.array;
      for (let i = 0; i < this.moteSeeds.length; i++) {
        const m = this.moteSeeds[i];
        pos[i * 3] = m.x + Math.sin(t * 0.5 * m.sp + m.ph) * 0.22;
        pos[i * 3 + 1] = 0.3 + ((m.y + t * 0.07 * m.sp) % 1.9) + Math.sin(t * 0.8 + m.ph) * 0.06;
        pos[i * 3 + 2] = m.z + Math.cos(t * 0.4 * m.sp + m.ph) * 0.2;
      }
      this.motes.geometry.attributes.position.needsUpdate = true;
      this.moteMat.opacity = 0.45 + 0.2 * Math.sin(t * 1.7);
    }
  }
}

export { PALETTES as BUTTERFLY_PALETTES };
