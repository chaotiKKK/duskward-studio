import * as THREE from 'three';
import * as U from '../creatures/custom/utils.js';
import { DEFAULT_QUALITY } from '../quality.js';
import { pickPlayAction } from '../creatures/moods.js';
import { idleClipId } from '../creatures/clips.js';

export const LEVEL_PRESETS = {
  sunset: {
    name: 'Sunset ruins', label: 'Golden hour',
    skyTop: '#1a2348', skyMid: '#a8553e', skyHorizon: '#ffb56a', sunDir: [-0.42, 0.2, -0.88], sunColor: '#ffd3a2', sunGlow: '#ff9d55', sunSize: 0.06,
    hemiSky: '#ffc092', hemiGround: '#3a2a21', hemiInt: 0.8, sunInt: 3.6, rim: '#6a7dff', rimInt: 0.55,
    fog: '#d48d68', fogDensity: 0.0105, exposure: 1.08,
    grass: '#7a7a44', grass2: '#5b6840', dirt: '#c39a6b', rock: '#b89a82', rockDark: '#7c6454', stoneTint: '#e8c8b4',
    leafLow: '#2c4a32', leafMid: '#3a5937', leafTop: '#566b3c', trunk: '#4b3426',
    stars: 0.0, fireflies: 0.35, snowfall: 0, leafFall: 34, leafColor: '#e79a45',
    water: '#6d8aa0', lamp: '#ffb46b', petals: '#ffd08a',
  },
  moonlit: {
    name: 'Moonlit ruins', label: 'Blue hour',
    skyTop: '#030817', skyMid: '#0e1b3a', skyHorizon: '#263c6b', sunDir: [0.3, 0.52, -0.8], sunColor: '#cfe2ff', sunGlow: '#7ea5ff', sunSize: 0.045,
    hemiSky: '#7896d8', hemiGround: '#0c1019', hemiInt: 0.62, sunInt: 1.9, rim: '#4b6dff', rimInt: 0.9,
    fog: '#14233f', fogDensity: 0.017, exposure: 1.04,
    grass: '#33483f', grass2: '#263d33', dirt: '#6f7370', rock: '#5e6a7c', rockDark: '#313a4b', stoneTint: '#a9b9d6',
    leafLow: '#152c2c', leafMid: '#1d3b38', leafTop: '#2a4b4a', trunk: '#2a2320',
    stars: 1.0, fireflies: 1.0, snowfall: 0, leafFall: 0, leafColor: '#ffd97a',
    water: '#274672', lamp: '#8fb6ff', petals: '#a8c6ff',
  },
  dawn: {
    name: 'Dawn ruins', label: 'First light',
    skyTop: '#29386b', skyMid: '#b56a8f', skyHorizon: '#ffc7a3', sunDir: [0.46, 0.2, -0.86], sunColor: '#ffe1c4', sunGlow: '#ff9bb0', sunSize: 0.055,
    hemiSky: '#e4c3e0', hemiGround: '#2d2532', hemiInt: 0.8, sunInt: 2.9, rim: '#8a7dff', rimInt: 0.6,
    fog: '#c7a3b8', fogDensity: 0.0135, exposure: 1.05,
    grass: '#5f7a5a', grass2: '#4b6650', dirt: '#a8968a', rock: '#a59aa8', rockDark: '#6b6070', stoneTint: '#e4d6e0',
    leafLow: '#24463b', leafMid: '#315a48', leafTop: '#4f7558', trunk: '#3a2d2b',
    stars: 0.18, fireflies: 0.45, snowfall: 0, leafFall: 12, leafColor: '#f4a6ad',
    water: '#7f95b8', lamp: '#ffc7c0', petals: '#ffd3da',
  },
  snow: {
    name: 'Frostbound ruins', label: 'Winter hush',
    skyTop: '#5d7ba8', skyMid: '#b6c9dd', skyHorizon: '#eef1f2', sunDir: [0.35, 0.42, -0.84], sunColor: '#fff4e2', sunGlow: '#dbe9ff', sunSize: 0.05,
    hemiSky: '#e3edff', hemiGround: '#7e8a98', hemiInt: 1.05, sunInt: 2.5, rim: '#84a7ff', rimInt: 0.55,
    fog: '#cfdbe6', fogDensity: 0.015, exposure: 1.0,
    grass: '#dfe6ec', grass2: '#bcc8d2', dirt: '#d6d6d2', rock: '#b8c0ca', rockDark: '#7d8794', stoneTint: '#dfe7f2',
    leafLow: '#5c7278', leafMid: '#8aa0a8', leafTop: '#f2f7fa', trunk: '#3c3430',
    stars: 0.0, fireflies: 0.12, snowfall: 180, leafFall: 0, leafColor: '#ffffff',
    water: '#9dbdd4', lamp: '#cfe6ff', petals: '#ffffff',
  },
  autumn: {
    name: 'Autumn ruins', label: 'Amber canopy',
    skyTop: '#2b2f55', skyMid: '#9c5a3b', skyHorizon: '#f6ae62', sunDir: [-0.5, 0.24, -0.84], sunColor: '#ffd09a', sunGlow: '#ff8340', sunSize: 0.052,
    hemiSky: '#ffbf88', hemiGround: '#33251d', hemiInt: 0.78, sunInt: 3.3, rim: '#7a6bff', rimInt: 0.5,
    fog: '#c1845a', fogDensity: 0.012, exposure: 1.06,
    grass: '#7e6438', grass2: '#695233', dirt: '#a88862', rock: '#a08a78', rockDark: '#66554a', stoneTint: '#e7c9ae',
    leafLow: '#7c341a', leafMid: '#b85a20', leafTop: '#e09535', trunk: '#3f2b1e',
    stars: 0.0, fireflies: 0.4, snowfall: 0, leafFall: 95, leafColor: '#f39a3c',
    water: '#6f8396', lamp: '#ffb060', petals: '#ffb46a',
  },
};

const POND = { x: 0, z: 3.5, r: 4.3, waterY: -0.28 };
const ARCH_Z = [6.5, -5.5, -18.0, -30.5];

function pathX(z) {
  return Math.sin(z * 0.085 + 0.5) * 3.0 + Math.sin(z * 0.031 + 1.2) * 1.6;
}

function noise2(x, z) {
  return (Math.sin(x * 0.11 + 0.7) * Math.cos(z * 0.09 + 0.3) + Math.sin(x * 0.045 - z * 0.06 + 1.1) * 0.85 + Math.sin(x * 0.27 + z * 0.21 + 2.1) * 0.22) / 1.6;
}

function groundHeight(x, z) {
  const px = pathX(z);
  const d = Math.abs(x - px);
  const near = U.smoothstep(1.8, 7.5, d);
  let h = noise2(x, z) * 2.1 * near + near * 0.25;
  // pond basin
  const pd = Math.hypot(x - POND.x, z - POND.z);
  const basin = 1 - U.smoothstep(POND.r - 0.8, POND.r + 2.4, pd);
  h = U.lerp(h, -1.25, basin);
  // flatten the trail corridor
  const trail = 1 - U.smoothstep(1.5, 3.0, d);
  h *= (1 - trail);
  return h;
}

// POND is created after the first path function so it sits beside the trail
POND.x = pathX(POND.z) + 8.4;

function makeTerrainTexture(seed = 4) {
  return U.canvasTexture(512, 512, (ctx, w, h) => {
    const R = U.mulberry32(seed * 31 + 7);
    ctx.fillStyle = '#c4bfb2'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      const x = R() * w, y = R() * h, r = 8 + R() * 46;
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      const tone = 140 + Math.floor(R() * 95);
      const a = 0.08 + R() * 0.14;
      g.addColorStop(0, `rgba(${tone},${tone - 5},${tone - 16},${a})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = R() < 0.5 ? 'rgba(255,250,235,0.07)' : 'rgba(30,24,18,0.08)';
      const x = R() * w, y = R() * h, s = 1 + R() * 3;
      ctx.fillRect(x, y, s, s);
    }
  }, { repeat: [16, 16] });
}

function makeGodRayTexture() {
  return U.canvasTexture(128, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,0.85)'); g.addColorStop(0.45, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const s = ctx.createLinearGradient(0, 0, w, 0);
    s.addColorStop(0, 'rgba(0,0,0,0)'); s.addColorStop(0.3, 'rgba(255,255,255,0.75)'); s.addColorStop(0.7, 'rgba(255,255,255,0.75)'); s.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = s; ctx.fillRect(0, 0, w, h);
  }, { wrap: false });
}

function makeSkyMaterial(p) {
  const sun = new THREE.Vector3(...p.sunDir).normalize();
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(p.skyTop) }, uMid: { value: new THREE.Color(p.skyMid) }, uHorizon: { value: new THREE.Color(p.skyHorizon) },
      uSunDir: { value: sun }, uSunColor: { value: new THREE.Color(p.sunGlow) }, uSunSize: { value: p.sunSize },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec3 vDir; uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uSunSize;
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uTop, smoothstep(0.2, 0.75, h));
        float sd = max(dot(d, normalize(uSunDir)), 0.0);
        float disc = smoothstep(1.0 - uSunSize * 1.05, 1.0 - uSunSize * 0.82, sd);
        float glow = pow(sd, 22.0) * 0.75 + pow(sd, 5.0) * 0.28;
        col += uSunColor * glow;
        col = mix(col, vec3(1.0, 0.93, 0.82) * uSunColor * 1.6, disc * step(-0.02, h));
        // horizontal haze near the horizon
        float haze = exp(-abs(h) * 16.0);
        col = mix(col, uHorizon, haze * 0.45);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

export class LevelWorld {
  constructor(renderer) {
    this.renderer = renderer;
    this.quality = DEFAULT_QUALITY;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(54, 1, 0.08, 480);
    this.clock = 0;
    this.presetId = 'sunset';
    this.preset = LEVEL_PRESETS.sunset;
    this.root = null;
    this.adapter = null;
    this.playMode = false;
    this.keys = { forward: false, back: false, left: false, right: false, sprint: false };
    this.player = {
      pos: new THREE.Vector3(pathX(12), 0, 12), heading: Math.PI, speed: 0, vel: new THREE.Vector3(), maxSpeed: 2.6, isSwimmer: false, radius: 0.6,
    };
    this.camPos = new THREE.Vector3(pathX(14) + 2, 3, 16);
    this.camLook = new THREE.Vector3(pathX(6), 1.6, 6);
    this.actionTimer = 0;
    this.currentMoveClip = 'idle';
    this.chaseDist = 6;
    this.chaseHeight = 3;
    this.stats = { trees: 300, stones: 574, blocks: 600, arches: ARCH_Z.length };
    this.shards = [];
    this.shardGroup = null;
    this.hazardGroup = null;
    this.hazards = [];
    this.enemies = [];
    this.shardsCollected = 0;
    this.shardTotal = 0;
    this.runTime = 0;
    this.runStart = 0;
    this.runActive = false;
    this.runDone = false;
    this.onShardEvent = null;
    this.build('sunset');
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setKey(name, down) {
    if (name in this.keys) this.keys[name] = down;
  }

  // ------------------------------------------------------------------ build
  build(presetId) {
    const p = LEVEL_PRESETS[presetId] || LEVEL_PRESETS.sunset;
    this.presetId = presetId in LEVEL_PRESETS ? presetId : 'sunset';
    this.preset = p;
    if (this.root) {
      this.scene.remove(this.root);
      this.root.traverse((o) => {
        if (o.isMesh || o.isPoints || o.isSprite) {
          o.geometry?.dispose?.();
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) { if (m && !m.userData?.sharedMat) { for (const k of ['map']) m[k]?.dispose?.(); m.dispose?.(); } }
        }
      });
    }
    const root = (this.root = new THREE.Group());
    this.root.name = 'level-root';
    this.scene.add(root);
    this.scene.background = new THREE.Color(p.skyHorizon);
    this.scene.fog = new THREE.FogExp2(new THREE.Color(p.fog), p.fogDensity);
    this.renderer.toneMappingExposure = p.exposure;

    this.buildSky(p, root);
    this.buildTerrain(p, root);
    this.buildStones(p, root);
    this.buildArches(p, root);
    this.buildForest(p, root);
    this.buildDetails(p, root);
    this.buildLights(p, root);
    this.buildAtmosphere(p, root);
    this.buildPond(p, root);
    this.buildShards(p, root);
    this.applyQuality(this.quality);
    this.animateCamera(0);
  }

  applyQuality(q) {
    if (!q) return;
    this.quality = q;
    if (this.sunLight) {
      this.sunLight.castShadow = !!q.shadows;
      const size = q.shadowSize || 1024;
      if (this.sunLight.shadow.mapSize.x !== size) {
        this.sunLight.shadow.mapSize.set(size, size);
        if (this.sunLight.shadow.map) { this.sunLight.shadow.map.dispose(); this.sunLight.shadow.map = null; }
      }
    }
    const pf = q.particles ?? 1;
    if (this.fireflies) this.fireflies.geometry.setDrawRange(0, Math.max(1, Math.round(this.fireflySeeds.length * pf)));
    if (this.flakes) this.flakes.pts.geometry.setDrawRange(0, Math.max(1, Math.round(this.flakes.n * pf)));
    if (this.leaves) this.leaves.pts.geometry.setDrawRange(0, Math.max(1, Math.round(this.leaves.n * pf)));
    if (this.rays) for (const r of this.rays) r.visible = q.rays !== false;
  }

  buildSky(p, root) {
    const sky = new THREE.Mesh(new THREE.SphereGeometry(220, 32, 20), makeSkyMaterial(p));
    sky.frustumCulled = false;
    root.add(sky);
    // stars
    if (p.stars > 0.02) {
      const R = U.mulberry32(77);
      const n = 520;
      const pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const th = R() * Math.PI * 2, ph = Math.acos(0.12 + R() * 0.88);
        pos[i * 3] = Math.sin(ph) * Math.cos(th) * 200;
        pos[i * 3 + 1] = Math.cos(ph) * 200;
        pos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * 200;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const m = new THREE.PointsMaterial({ color: 0xeaf2ff, size: 1.4, sizeAttenuation: false, transparent: true, opacity: p.stars, depthWrite: false, fog: false });
      const stars = new THREE.Points(g, m);
      stars.frustumCulled = false;
      stars.renderOrder = -5;
      root.add(stars);
    }
    // distant mountain silhouettes
    const R = U.mulberry32(31);
    const dark = new THREE.Color(p.skyTop).lerp(new THREE.Color(p.fog), 0.35).multiplyScalar(0.72);
    const mMat = new THREE.MeshBasicMaterial({ color: dark, fog: false });
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + R() * 0.2;
      const rad = 155 + R() * 22;
      const hgt = 24 + R() * 34;
      const m = new THREE.Mesh(new THREE.ConeGeometry(26 + R() * 24, hgt, 5), mMat);
      m.position.set(Math.cos(a) * rad, hgt * 0.34 - 4, Math.sin(a) * rad);
      m.rotation.y = R() * 6;
      root.add(m);
    }
    // sun / moon glow sprite
    const sunDir = new THREE.Vector3(...p.sunDir).normalize();
    const glowTex = U.makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 128);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: p.sunGlow, transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    sprite.position.copy(sunDir).multiplyScalar(190);
    sprite.scale.setScalar(78);
    root.add(sprite);
  }

  buildTerrain(p, root) {
    const size = 240, seg = 120;
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const cGrass = new THREE.Color(p.grass), cGrass2 = new THREE.Color(p.grass2), cDirt = new THREE.Color(p.dirt), cRock = new THREE.Color(p.rockDark);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const h = groundHeight(x, z);
      pos.setY(i, h - 0.015);
      const px = pathX(z);
      const d = Math.abs(x - px);
      const n = noise2(x * 1.7 + 4, z * 1.7 - 2) * 0.5 + 0.5;
      tmp.copy(cGrass).lerp(cGrass2, U.clamp(n, 0, 1));
      // darker forest floor far from the trail
      const far = U.smoothstep(5, 20, d);
      tmp.lerp(cRock, far * 0.35);
      const trail = 1 - U.smoothstep(1.3, 2.6, d + (n - 0.5) * 1.2);
      tmp.lerp(cDirt, trail * 0.92);
      // pond bed
      const pd = Math.hypot(x - POND.x, z - POND.z);
      const bank = 1 - U.smoothstep(POND.r - 0.6, POND.r + 1.8, pd);
      tmp.lerp(new THREE.Color(p.rockDark).multiplyScalar(0.7), bank * 0.8);
      cols[i * 3] = tmp.r; cols[i * 3 + 1] = tmp.g; cols[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    const tex = makeTerrainTexture(5);
    const mat = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.94, metalness: 0.02, envMapIntensity: 0.25 });
    tex.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.name = 'terrain';
    root.add(mesh);
    this.terrain = mesh;
    this.terrainMat = mat;
  }

  buildStones(p, root) {
    const N = 574;
    const R = U.mulberry32(101);
    const tex = U.makeStoneTexture({ seed: 9, base: '#8b8a84', dark: '#4b4a47', light: '#b7b3a8', moss: '#5b6a3e', repeat: [1, 1] });
    const mat = new THREE.MeshStandardMaterial({ map: tex, color: new THREE.Color(p.stoneTint), roughness: 0.88, metalness: 0.03, envMapIntensity: 0.3 });
    // slightly irregular flagstone: squashed icosahedron
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const mesh = new THREE.InstancedMesh(geo, mat, N);
    mesh.receiveShadow = true; mesh.castShadow = true;
    mesh.name = 'stone-path';
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const baseCol = new THREE.Color(p.stoneTint);
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      const z = 17 - t * 82 + (R() - 0.5) * 0.3;
      const cx = pathX(z);
      const lane = (i % 3) - 1;
      const x = cx + lane * 1.2 + (R() - 0.5) * 0.62 + Math.sin(z * 0.5) * 0.18;
      const s = 0.5 + R() * 0.34;
      dummy.position.set(x, 0.025 + R() * 0.025, z);
      dummy.rotation.set((R() - 0.5) * 0.12, R() * Math.PI, (R() - 0.5) * 0.08);
      dummy.scale.set(s * (0.9 + R() * 0.3), 0.055 + R() * 0.035, s * (0.72 + R() * 0.3));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      col.copy(baseCol).multiplyScalar(0.78 + R() * 0.34);
      if (R() < 0.16) col.lerp(new THREE.Color('#6e6a5b'), 0.5);
      mesh.setColorAt(i, col);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    root.add(mesh);
    this.stoneTex = tex;
  }

  buildArches(p, root) {
    const R = U.mulberry32(2027);
    const blocks = [];
    const push = (cx, cy, cz, sx, sy, sz, rx = 0, ry = 0, rz = 0, shade = 1) => blocks.push({ x: cx, y: cy, z: cz, sx, sy, sz, rx, ry, rz, shade });
    const archDefs = [
      { broken: 0, leftH: 6.0, rightH: 6.0 },
      { broken: 0, leftH: 5.6, rightH: 5.9 },
      { broken: 2, leftH: 5.4, rightH: 3.6 }, // collapsed right shoulder
      { broken: 1, leftH: 4.4, rightH: 5.3 }, // weather-beaten
    ];
    const span = 2.35, ringT = 0.72;
    for (let k = 0; k < ARCH_Z.length; k++) {
      const zk = ARCH_Z[k], cx = pathX(zk);
      const def = archDefs[k];
      for (const side of [-1, 1]) {
        const px = cx + side * (span + 0.44);
        const H = side < 0 ? def.leftH : def.rightH;
        const courses = Math.floor(H / 0.52);
        for (let c = 0; c < courses; c++) {
          const jx = (R() - 0.5) * 0.06, jz = (R() - 0.5) * 0.07;
          const w = 0.92 - (c > 6 ? 0.05 : 0) + (R() - 0.5) * 0.05;
          for (const dz of [-0.21, 0.21]) {
            push(px + jx, 0.27 + c * 0.53, zk + dz + jz, w, 0.51, 0.41, 0, (R() - 0.5) * 0.035, 0, 0.86 + R() * 0.25);
          }
        }
        // base plinth + buttress
        for (const dz of [-0.42, 0.42]) push(px + side * 0.02, 0.18, zk + dz, 1.18, 0.36, 0.58, 0, (R() - 0.5) * 0.05, 0, 0.8 + R() * 0.18);
        push(px + side * 0.42, 0.55, zk, 0.5, 0.9, 0.9, 0, 0.02, (R() - 0.5) * 0.05, 0.82 + R() * 0.2);
        // crumbling wall stub running away from the path
        let wx = px + side * 0.85, wTop = 2 + Math.floor(R() * 3);
        for (let c = 0; c < wTop; c++) {
          push(wx + (R() - 0.5) * 0.15, 0.28 + c * 0.5, zk + (R() - 0.5) * 0.14, 0.82, 0.48, 0.86, 0, (R() - 0.5) * 0.12, (R() - 0.5) * 0.05, 0.78 + R() * 0.26);
        }
        // stone finial
        push(px, 0.27 + courses * 0.53 + 0.22, zk, 1.05, 0.42, 1.0, 0, 0.02, 0, 0.95 + R() * 0.12);
      }
      // semicircular arch ring of wedge blocks
      const Rr = span + 0.36, nBlocks = 13;
      const baseY = Math.min(def.rightH, def.leftH) + 0.32;
      for (let i = 0; i < nBlocks; i++) {
        const a = ((i + 0.5) / nBlocks) * Math.PI;
        // collapse pattern: skip blocks on the broken shoulder
        if (def.broken && (i < 3 || (def.broken > 1 && i > 9))) {
          if (R() < 0.82) continue;
        }
        const bx = cx + Math.cos(a) * (Rr + ringT * 0.35);
        const by = baseY + Math.sin(a) * Rr * 0.82;
        const arc = (Math.PI / nBlocks) * Rr * 1.08;
        push(bx, by, zk + (R() - 0.5) * 0.04, arc, ringT, 0.86, 0, (R() - 0.5) * 0.03, a + Math.PI / 2, 0.9 + R() * 0.22);
      }
      // keystone
      push(cx, baseY + Rr * 0.82 + 0.44, zk, 0.5, 0.42, 0.94, 0, 0, 0, 1.05);
    }
    // scattered rubble around each arch until 600 blocks
    let guard = 0;
    while (blocks.length < 600 && guard++ < 5000) {
      const k = Math.floor(R() * ARCH_Z.length);
      const zk = ARCH_Z[k], cx = pathX(zk);
      const side = R() < 0.5 ? -1 : 1;
      const dx = 1.8 + R() * 4.2, dz = (R() - 0.5) * 4.2;
      const x = cx + side * dx, z = zk + dz;
      const gy = groundHeight(x, z);
      const s = 0.28 + R() * 0.46;
      push(x, gy + s * 0.22, z, s * (0.9 + R() * 0.5), s * 0.55, s * (0.7 + R() * 0.4), (R() - 0.5) * 0.5, R() * 3, (R() - 0.5) * 0.5, 0.7 + R() * 0.4);
    }
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const tex = U.makeStoneTexture({ seed: 23, base: '#89857c', dark: '#514c44', light: '#b6b0a2', moss: '#4d5c33', repeat: [1, 1] });
    // box UVs repeat the full texture per face; good enough for weathered blocks
    const mat = new THREE.MeshStandardMaterial({ map: tex, color: new THREE.Color(p.stoneTint).lerp(new THREE.Color('#ffffff'), 0.15), roughness: 0.86, metalness: 0.03, envMapIntensity: 0.35 });
    const mesh = new THREE.InstancedMesh(geo, mat, blocks.length);
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.name = 'ruins';
    const dummy = new THREE.Object3D(), col = new THREE.Color();
    blocks.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(b.rx, b.ry, b.rz);
      dummy.scale.set(b.sx, b.sy, b.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      col.setRGB(0.82 + (b.shade - 1) * 0.4, 0.82 + (b.shade - 1) * 0.4, 0.82 + (b.shade - 1) * 0.4);
      if (R() < 0.2) col.lerp(new THREE.Color('#6c7d4f'), 0.35);
      mesh.setColorAt(i, col);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    root.add(mesh);
    this.blockCount = blocks.length;
    this.ruinTex = tex;
  }

  buildForest(p, root) {
    const N = 300;
    const R = U.mulberry32(404);
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.24, 1, 7), new THREE.MeshStandardMaterial({ color: p.trunk, roughness: 0.9, metalness: 0.02 }), N);
    const geo = new THREE.ConeGeometry(1, 1, 8, 1, false);
    const mats = [p.leafLow, p.leafMid, p.leafTop].map((c, i) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.86, metalness: 0.02, envMapIntensity: 0.25 }));
    const layers = mats.map((m) => new THREE.InstancedMesh(geo, m, N));
    trunks.castShadow = true; trunks.receiveShadow = true;
    layers.forEach((l) => { l.castShadow = true; l.receiveShadow = true; });
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    let count = 0, guard = 0;
    while (count < N && guard++ < 20000) {
      const z = 24 - R() * 116;
      const side = R() < 0.5 ? -1 : 1;
      const off = 5.6 + Math.pow(R(), 0.8) * 44;
      const x = pathX(z) + side * off + (R() - 0.5) * 5;
      const px = pathX(z);
      if (Math.abs(x - px) < 5.2) continue;
      // keep arches, rubble and pond clear
      let blocked = Math.hypot(x - POND.x, z - POND.z) < POND.r + 2.4;
      for (const az of ARCH_Z) if (Math.abs(z - az) < 4.2 && Math.abs(x - pathX(az)) < 6.6) blocked = true;
      if (blocked) continue;
      const gy = groundHeight(x, z);
      const s = 0.8 + R() * 0.95;           // overall size
      const H = (6.0 + R() * 5.5) * s;
      const rad = (1.5 + R() * 1.0) * s;
      dummy.position.set(x, gy + H * 0.13, z);
      dummy.rotation.set(0, R() * 6.3, 0);
      dummy.scale.set(0.75 * s, H * 0.3, 0.75 * s);
      dummy.updateMatrix();
      trunks.setMatrixAt(count, dummy.matrix);
      // three stacked cones
      const tiers = [
        { y: 0.32, r: 1.0, h: 0.44 },
        { y: 0.55, r: 0.78, h: 0.38 },
        { y: 0.76, r: 0.52, h: 0.34 },
      ];
      for (let t = 0; t < 3; t++) {
        const tr = tiers[t];
        dummy.position.set(x, gy + H * tr.y, z);
        dummy.rotation.set(0, (count * 1.37 + t) % 6.3, 0);
        dummy.scale.set(rad * tr.r, H * tr.h, rad * tr.r);
        dummy.updateMatrix();
        layers[t].setMatrixAt(count, dummy.matrix);
        const v = 0.82 + R() * 0.3;
        col.setRGB(v, v, v);
        layers[t].setColorAt(count, col);
      }
      count++;
    }
    // fill any unused slots with identity far away (should not happen)
    for (let i = count; i < N; i++) {
      dummy.position.set(0, -50, 0); dummy.scale.setScalar(0.001); dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix); layers.forEach((l) => l.setMatrixAt(i, dummy.matrix));
    }
    trunks.instanceMatrix.needsUpdate = true;
    root.add(trunks);
    layers.forEach((l) => { l.instanceMatrix.needsUpdate = true; if (l.instanceColor) l.instanceColor.needsUpdate = true; root.add(l); });
    this.treeCount = count;
    this.treeLayers = layers;
  }

  buildDetails(p, root) {
    const R = U.mulberry32(606);
    // ferns / grass tufts along the path edges and around ruins
    const N = 460;
    const bladeGeo = new THREE.ConeGeometry(1, 1, 5);
    const gMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(p.grass2).lerp(new THREE.Color(p.grass), 0.4), roughness: 0.9, metalness: 0.02 });
    const tufts = new THREE.InstancedMesh(bladeGeo, gMat, N * 3);
    tufts.castShadow = false; tufts.receiveShadow = true;
    const dummy = new THREE.Object3D(), col = new THREE.Color();
    let n = 0;
    for (let i = 0; i < N && n < N * 3; i++) {
      const z = 20 - R() * 84;
      const side = R() < 0.5 ? -1 : 1;
      const off = 2.2 + Math.pow(R(), 1.4) * 13;
      let x = pathX(z) + side * off + (R() - 0.5) * 1.2;
      if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 0.7) continue;
      // not on stones
      if (off < 2.0) continue;
      const gy = groundHeight(x, z);
      const snow = p.snowfall > 0;
      for (let b = 0; b < 3; b++) {
        const h = (0.22 + R() * 0.45) * (0.8 + Math.min(1, off * 0.15));
        dummy.position.set(x + (R() - 0.5) * 0.3, gy + h * 0.45, z + (R() - 0.5) * 0.3);
        dummy.rotation.set((R() - 0.5) * 0.6, R() * 6.3, (R() - 0.5) * 0.6);
        dummy.scale.set(0.07 + R() * 0.07, h, 0.07 + R() * 0.07);
        dummy.updateMatrix();
        tufts.setMatrixAt(n, dummy.matrix);
        const v = 0.75 + R() * 0.5;
        if (snow) col.setRGB(v * 0.9, v * 0.93, v * 0.95); else col.setRGB(v, v * 1.05, v * 0.9);
        tufts.setColorAt(n, col);
        n++;
      }
    }
    tufts.count = n;
    tufts.instanceMatrix.needsUpdate = true;
    if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
    root.add(tufts);

    // ivy / moss clumps on the ruins
    const mossMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(p.leafMid).lerp(new THREE.Color(p.leafTop), 0.25), roughness: 0.95, metalness: 0 });
    const mossGeo = new THREE.IcosahedronGeometry(1, 1);
    const moss = new THREE.InstancedMesh(mossGeo, mossMat, 90);
    for (let i = 0; i < 90; i++) {
      const k = Math.floor(R() * ARCH_Z.length), zk = ARCH_Z[k], cx = pathX(zk);
      const side = R() < 0.5 ? -1 : 1;
      const x = cx + side * (spanOff(R) + (R() - 0.5) * 0.5);
      const y = 0.5 + R() * 5.2;
      const z = zk + (R() - 0.5) * 1.0;
      const s = 0.16 + R() * 0.34;
      dummy.position.set(x, y, z);
      dummy.rotation.set(R() * 3, R() * 3, R() * 3);
      dummy.scale.set(s * 1.2, s * 0.8, s * 1.1);
      dummy.updateMatrix();
      moss.setMatrixAt(i, dummy.matrix);
    }
    moss.instanceMatrix.needsUpdate = true;
    root.add(moss);

    // fireflies / floating motes
    const count = 110;
    const pos = new Float32Array(count * 3);
    const seeds = [];
    for (let i = 0; i < count; i++) seeds.push({ z: 16 - R() * 58, off: (R() - 0.5) * 18, y: 0.4 + R() * 4.0, ph: R() * 6.3, sp: 0.4 + R() * 0.8 });
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const glow = U.makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 64);
    this.fireflyMat = new THREE.PointsMaterial({ color: new THREE.Color(p.petals), size: 0.16, map: glow, transparent: true, opacity: 0.85 * Math.min(1, p.fireflies + 0.15), depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    this.fireflies = new THREE.Points(fg, this.fireflyMat);
    this.fireflies.frustumCulled = false;
    this.fireflySeeds = seeds;
    root.add(this.fireflies);

    // light shafts
    this.rays = [];
    const rayTex = makeGodRayTexture();
    const rayMat = new THREE.MeshBasicMaterial({ map: rayTex, color: new THREE.Color(p.sunGlow), transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    this.rayMat = rayMat;
    const sunDir = new THREE.Vector3(...p.sunDir).normalize();
    for (let i = 0; i < 7; i++) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), rayMat);
      const z = 8 - i * 7 + (R() - 0.5) * 3;
      const x = pathX(z) + (R() - 0.5) * 9;
      plane.position.set(x, 6.2 + R() * 2.5, z);
      plane.scale.set(2.4 + R() * 3.4, 17 + R() * 8, 1);
      // orient the shaft along the sun direction
      plane.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), sunDir.clone().negate());
      plane.rotateZ((R() - 0.5) * 0.5);
      plane.renderOrder = 3;
      root.add(plane);
      this.rays.push(plane);
    }
  }

  buildPond(p, root) {
    const geo = new THREE.CircleGeometry(POND.r, 48);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(p.water), roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.86, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.6 });
    const water = new THREE.Mesh(geo, mat);
    water.position.set(POND.x, POND.waterY, POND.z);
    water.receiveShadow = true;
    root.add(water);
    this.water = water;
    // lily pads & reeds for a lived-in pond
    const R = U.mulberry32(808);
    const padMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(p.leafMid).lerp(new THREE.Color(p.leafTop), 0.45), roughness: 0.7, metalness: 0.02, side: THREE.DoubleSide });
    const padGeo = new THREE.CircleGeometry(0.42, 12, 0.35, Math.PI * 1.72);
    padGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 12; i++) {
      const a = R() * 6.3, r = 0.8 + R() * (POND.r - 1.4);
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.set(POND.x + Math.cos(a) * r, POND.waterY + 0.012, POND.z + Math.sin(a) * r);
      pad.rotation.y = R() * 6.3;
      pad.scale.setScalar(0.65 + R() * 0.7);
      root.add(pad);
    }
    const reedMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(p.leafLow).lerp(new THREE.Color(p.grass), 0.4), roughness: 0.9 });
    for (let i = 0; i < 26; i++) {
      const a = Math.PI * (0.55 + R() * 0.9), r = POND.r + 0.05 + R() * 0.5;
      const h = 0.7 + R() * 1.1;
      const reed = new THREE.Mesh(new THREE.ConeGeometry(0.035, h, 5), reedMat);
      reed.position.set(POND.x + Math.cos(a) * r, POND.waterY + h * 0.42, POND.z + Math.sin(a) * r);
      reed.rotation.z = (R() - 0.5) * 0.25;
      root.add(reed);
    }
  }

  buildLights(p, root) {
    const hemi = new THREE.HemisphereLight(new THREE.Color(p.hemiSky), new THREE.Color(p.hemiGround), p.hemiInt);
    root.add(hemi);
    const sun = new THREE.DirectionalLight(new THREE.Color(p.sunColor), p.sunInt);
    const dir = new THREE.Vector3(...p.sunDir).normalize();
    sun.position.copy(dir).multiplyScalar(46).add(new THREE.Vector3(pathX(0), 0, -4));
    sun.target.position.set(pathX(-4), 0, -4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 4; sun.shadow.camera.far = 130;
    sun.shadow.camera.left = -30; sun.shadow.camera.right = 30; sun.shadow.camera.top = 30; sun.shadow.camera.bottom = -30;
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.045;
    root.add(sun, sun.target);
    const fill = new THREE.DirectionalLight(new THREE.Color(p.rim), p.rimInt);
    fill.position.set(-dir.x * 30, 14, -dir.z * 30 + 8);
    root.add(fill);
    // soft light down the trail
    const pathLight = new THREE.PointLight(new THREE.Color(p.lamp), 14, 26, 2);
    pathLight.position.set(pathX(2), 3.2, 2);
    root.add(pathLight);
    const warm = new THREE.PointLight(new THREE.Color(p.sunGlow), 10, 22, 2);
    warm.position.set(pathX(-16) - 2, 2.6, -14);
    root.add(warm);
    this.sunLight = sun;
  }

  buildAtmosphere(p, root) {
    const R = U.mulberry32(909);
    const glow = U.makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 64);
    this.flakes = null; this.leaves = null; this.atmoSeeds = [];
    if (p.snowfall > 0) {
      const n = p.snowfall;
      const pos = new Float32Array(n * 3);
      const seeds = [];
      for (let i = 0; i < n; i++) {
        seeds.push({ x: (R() - 0.5) * 34, y: R() * 16, z: (R() - 0.5) * 34, sp: 0.7 + R() * 0.8, sw: R() * 6.3 });
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const m = new THREE.PointsMaterial({ color: 0xffffff, size: 0.085, map: glow, transparent: true, opacity: 0.85, depthWrite: false, sizeAttenuation: true });
      const pts = new THREE.Points(g, m); pts.frustumCulled = false; root.add(pts);
      this.flakes = { pts, seeds, n };
    }
    if (p.leafFall > 0) {
      const n = p.leafFall;
      const pos = new Float32Array(n * 3);
      const seeds = [];
      for (let i = 0; i < n; i++) seeds.push({ x: (R() - 0.5) * 30, y: R() * 12, z: (R() - 0.5) * 30, sp: 0.35 + R() * 0.5, sw: R() * 6.3, ph: R() * 6.3 });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const m = new THREE.PointsMaterial({ color: new THREE.Color(p.leafColor), size: 0.16, map: glow, transparent: true, opacity: 0.8, depthWrite: false, sizeAttenuation: true });
      const pts = new THREE.Points(g, m); pts.frustumCulled = false; root.add(pts);
      this.leaves = { pts, seeds, n };
    }
  }

  buildShards(p, root) {
    const group = new THREE.Group();
    group.name = 'rune-shards';
    group.visible = false;
    const geo = new THREE.OctahedronGeometry(0.26, 0);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xff9b3d, emissiveIntensity: 1.5, roughness: 0.25, metalness: 0.1, flatShading: true });
    const glowTex = U.makeGlowTexture('rgba(255,225,160,1)', 'rgba(255,170,80,0)', 64);
    const glowMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffc47a, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending });
    const trail = [
      [8, 0.8], [1.5, -1.8], [-5.5, 2.1], [-12.5, -0.9],
      [-19.5, 2.4], [-26.5, -2.1], [-33.5, 1.3], [-40.5, -1.2],
    ];
    this.shards = trail.map(([z, off], i) => {
      const holder = new THREE.Group();
      const mesh = new THREE.Mesh(geo, mat);
      const glow = new THREE.Sprite(glowMat);
      glow.scale.setScalar(1.25);
      holder.add(mesh, glow);
      const x = pathX(z) + off;
      const y = groundHeight(x, z) + 0.95;
      const trailPos = { x, y, z };
      holder.position.set(x, y, z);
      holder.userData.baseY = y;
      group.add(holder);
      return { holder, mesh, collected: false, phase: i * 0.9, trail: trailPos };
    });
    root.add(group);
    this.shardGroup = group;
    this.shardTotal = this.shards.length;
    this.shardsCollected = 0;
    this.runTime = 0;
    this.runStart = 0;
    this.runActive = false;
    this.runDone = false;
  }

  layoutShards(swimmer) {
    if (!this.shards.length) return;
    this.shards.forEach((sh, i) => {
      let pos;
      if (swimmer) {
        const a = (i / this.shards.length) * Math.PI * 2;
        const r = POND.r * 0.62;
        pos = { x: POND.x + Math.cos(a) * r, y: POND.waterY + 0.75, z: POND.z + Math.sin(a) * r };
      } else {
        pos = sh.trail;
      }
      sh.holder.position.set(pos.x, pos.y, pos.z);
      sh.holder.userData.baseY = pos.y;
      sh.holder.visible = true;
      sh.collected = false;
    });
    this.shardsCollected = 0;
    this.shardTotal = this.shards.length;
    this.runTime = 0;
    this.runStart = performance.now();
    this.runDone = false;
    this.runActive = true;
    if (this.shardGroup) this.shardGroup.visible = true;
  }

  layoutHazards(swimmer) {
    // Clean up previous hazards.
    if (this.hazardGroup) { this.scene.remove(this.hazardGroup); this.hazardGroup = null; }
    for (const e of this.enemies) this.scene.remove(e.group);
    this.hazards = []; this.enemies = [];
    if (swimmer) return;
    const group = new THREE.Group();
    group.name = 'hazards';
    // Spikes along the trail.
    for (let i = 0; i < 5; i++) {
      const z = 8 - i * 6;
      const x = pathX(z) + (i % 2 === 0 ? 2.5 : -2.5);
      const y = groundHeight(x, z);
      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(0.25, 0.9, 6),
        new THREE.MeshStandardMaterial({ color: 0xff3344, emissive: 0x440011, roughness: 0.6 })
      );
      spike.position.set(x, y + 0.45, z);
      group.add(spike);
      this.hazards.push({ mesh: spike, pos: new THREE.Vector3(x, y, z), radius: 0.6 });
    }
    this.scene.add(group);
    this.hazardGroup = group;
    // One enemy creature that chases the player.
    const enemyGroup = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 12, 8),
      new THREE.MeshStandardMaterial({ color: 0x882244, emissive: 0x220011, roughness: 0.5 })
    );
    body.position.y = 0.5;
    enemyGroup.add(body);
    // Attack indicator: a forward spike that lunges on attack.
    const spike = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.7, 6),
      new THREE.MeshStandardMaterial({ color: 0xff5566, emissive: 0x440011, roughness: 0.4 })
    );
    spike.position.set(0, 0.5, -0.6);
    spike.rotation.x = Math.PI / 2;
    enemyGroup.add(spike);
    enemyGroup.position.set(pathX(0) + 4, groundHeight(pathX(0) + 4, 0), 0);
    this.scene.add(enemyGroup);
    this.enemies.push({ group: enemyGroup, body, spike, speed: 1.6, radius: 0.9, cooldown: 0, attackTimer: 0 });
  }

  // Real elapsed run time, independent of the clamped simulation step.
  runElapsed() {
    if (this.runDone) return this.runTime;
    if (!this.runActive || !this.runStart) return 0;
    return (performance.now() - this.runStart) / 1000;
  }

  // ------------------------------------------------------------------ play
  setPlayCreature(adapter) {
    if (this.adapter && this.adapter !== adapter) {
      this.scene.remove(this.adapter.group);
    }
    this.adapter = adapter;
    adapter.group.position.set(0, 0, 0);
    adapter.treadmill = false;
    this.scene.add(adapter.group);
    const info = adapter.info;
    const swimmer = !!info.swimmer;
    const pl = this.player;
    pl.isSwimmer = swimmer;
    if (swimmer) {
      pl.pos.set(POND.x - POND.r * 0.35, POND.waterY - 0.2, POND.z + 0.6);
      pl.heading = Math.PI * 0.6;
    } else {
      pl.pos.set(pathX(12), 0, 12);
      pl.heading = Math.PI;
    }
    pl.speed = 0; pl.vel.set(0, 0, 0);
    const moveSpeeds = adapter.clips.filter((c) => c.kind === 'move').map((c) => c.speed || 1.4);
    const fastest = Math.max(1.4, ...moveSpeeds);
    pl.maxSpeed = swimmer ? Math.min(2.6, fastest * 0.8) : Math.min(3.4, Math.max(1.9, fastest * 0.85));
    pl.radius = info.radius;
    this.actionTimer = 0;
    const idleId = idleClipId(adapter.clips);
    this.currentMoveClip = idleId;
    adapter.idleForStudio();
    if (!swimmer) adapter.setClip(idleId);
    this.chaseDist = THREE.MathUtils.clamp(2.4 + info.radius * 1.1, 2.4, 5.4);
    this.chaseHeight = THREE.MathUtils.clamp(1.05 + info.radius * 0.8, 1.25, 3.4);
    const f = this.forward(pl.heading);
    this.camPos.set(pl.pos.x - f.x * this.chaseDist, pl.pos.y + this.chaseHeight + 0.5, pl.pos.z - f.z * this.chaseDist);
    this.camLook.copy(pl.pos).addScaledVector(f, 2.2);
    this.camLook.y += Math.max(0.5, info.radius * 0.45);
    this.layoutShards(swimmer);
    this.layoutHazards(swimmer);
  }

  clearPlayCreature() {
    if (this.hazardGroup) { this.scene.remove(this.hazardGroup); this.hazardGroup = null; }
    for (const e of this.enemies) this.scene.remove(e.group);
    this.hazards = []; this.enemies = [];
    if (this.adapter) this.scene.remove(this.adapter.group);
    this.adapter = null;
    this.runActive = false;
    if (this.shardGroup) this.shardGroup.visible = false;
    this.keys.forward = this.keys.back = this.keys.left = this.keys.right = this.keys.sprint = false;
  }

  forward(h) { return _f.set(Math.sin(h), 0, Math.cos(h)); }

  triggerAction() {
    const a = this.adapter;
    if (!a) return null;
    if (this.actionTimer > 0) return null;
    const act = pickPlayAction(a, a.recipe);
    if (!act) return null;
    a.playAction(act.id);
    if (a.kind === 'custom') this.currentMoveClip = act.id;
    this.actionTimer = act.duration;
    return act.id;
  }

  pickMoveClip(adapter, speed) {
    const moves = adapter.clips.filter((c) => c.kind === 'move');
    if (!moves.length || speed < 0.08) return idleClipId(adapter.clips);
    if (adapter.kind === 'custom') {
      // custom creatures: pick the fastest gait the current speed can carry
      const sorted = [...moves].sort((x, y) => (x.speed || 1) - (y.speed || 1));
      let best = sorted[0];
      for (const m of sorted) if (speed >= (m.speed || 1) * 0.82) best = m;
      return best.id;
    }
    // library: follow() selects the gait from speed. No explicit clip changes needed, but show a matching label.
    let best = moves[0];
    for (const m of moves) if (speed >= (m.speed || 0) * 0.8) best = m;
    return best.id;
  }

  updatePlay(dt) {
    const a = this.adapter, pl = this.player, keys = this.keys;
    if (!a) return;
    dt = Math.min(dt, 0.05);
    const turn = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
    const fwd = (keys.forward ? 1 : 0) - (keys.back ? 1 : 0);
    pl.heading += turn * dt * (pl.isSwimmer ? 1.9 : 2.35) * (pl.speed < -0.1 ? -1 : 1);
    const target = fwd > 0 ? pl.maxSpeed * (keys.sprint ? 1 : 0.56) : fwd < 0 ? -pl.maxSpeed * 0.3 : 0;
    pl.speed += (target - pl.speed) * Math.min(1, dt * (Math.abs(target) > Math.abs(pl.speed) ? 3.2 : 4.5));
    if (Math.abs(pl.speed) < 0.02) pl.speed = 0;
    const f = this.forward(pl.heading);
    pl.pos.x += f.x * pl.speed * dt;
    pl.pos.z += f.z * pl.speed * dt;
    if (pl.isSwimmer) {
      // keep inside the pond
      const dx = pl.pos.x - POND.x, dz = pl.pos.z - POND.z;
      const d = Math.hypot(dx, dz), lim = POND.r - 1.0;
      if (d > lim) { pl.pos.x = POND.x + (dx / d) * lim; pl.pos.z = POND.z + (dz / d) * lim; }
      pl.pos.y = POND.waterY - 0.22 + Math.sin(this.clock * 1.4) * 0.05;
    } else {
      // stay in the playable corridor
      const px = pathX(pl.pos.z);
      const off = pl.pos.x - px;
      if (off > 6.2) pl.pos.x = px + 6.2; else if (off < -6.2) pl.pos.x = px - 6.2;
      pl.pos.z = THREE.MathUtils.clamp(pl.pos.z, -46, 15.5);
      // block pond for walkers
      const dx = pl.pos.x - POND.x, dz = pl.pos.z - POND.z, d = Math.hypot(dx, dz), rad = POND.r + 0.4;
      if (d < rad) { pl.pos.x = POND.x + (dx / (d || 0.01)) * rad; pl.pos.z = POND.z + (dz / (d || 0.01)) * rad; }
      pl.pos.y = 0;
    }
    pl.vel.copy(f).multiplyScalar(pl.speed);
    if (pl.isSwimmer) pl.vel.y = 0;

    // Hazards: spikes deal damage on contact.
    if (this.adapter && this.adapter.creature && typeof this.adapter.creature.takeHit === 'function') {
      for (const h of this.hazards) {
        const d = Math.hypot(pl.pos.x - h.pos.x, pl.pos.z - h.pos.z);
        if (d < h.radius) {
          if (!h._lastHit || (this.clock - h._lastHit) > 1.0) {
            h._lastHit = this.clock;
            this.adapter.creature.takeHit(15);
          }
        }
      }
    }
    // Enemies: chase the player and deal damage on contact.
    for (const e of this.enemies) {
      const ex = e.group.position.x, ez = e.group.position.z;
      const dx = pl.pos.x - ex, dz = pl.pos.z - ez;
      const d = Math.hypot(dx, dz);
      if (d > 0.01) {
        e.group.position.x += (dx / d) * e.speed * dt;
        e.group.position.z += (dz / d) * e.speed * dt;
      }
      e.group.position.y = groundHeight(e.group.position.x, e.group.position.z);
      // Attack animation: lunge when close.
      if (e.attackTimer > 0) {
        e.attackTimer = Math.max(0, e.attackTimer - dt);
        const t = 1 - e.attackTimer / 0.35;
        const lunge = Math.sin(t * Math.PI) * 0.6;
        e.spike.position.z = -0.6 - lunge;
        e.body.scale.setScalar(1 + 0.15 * Math.sin(t * Math.PI));
      } else {
        e.spike.position.z = -0.6;
        e.body.scale.setScalar(1);
      }
      // Face the player.
      if (d > 0.01) e.group.rotation.y = Math.atan2(dx, dz);
      if (d < e.radius && this.adapter && this.adapter.creature && typeof this.adapter.creature.takeHit === 'function') {
        if (!e._lastHit || (this.clock - e._lastHit) > 1.0) {
          e._lastHit = this.clock;
          e.attackTimer = 0.35;
          this.adapter.creature.takeHit(20);
          // Knockback: push player away from enemy.
          if (d > 0.01) {
            const k = 1.2;
            pl.pos.x += (dx / d) * k;
            pl.pos.z += (dz / d) * k;
            pl.speed = 0;
          }
        }
      }
    }

    // rune shard hunt
    if (this.runActive && !this.runDone) {
      this.runTime = this.runElapsed();
      const reach = 1.05 + Math.min(0.55, (pl.radius || 0.5) * 0.45);
      for (const sh of this.shards) {
        if (sh.collected) continue;
        const dx = pl.pos.x - sh.holder.position.x, dz = pl.pos.z - sh.holder.position.z;
        if (dx * dx + dz * dz <= reach * reach) {
          sh.collected = true;
          sh.holder.visible = false;
          this.shardsCollected++;
          if (this.shardsCollected >= this.shardTotal) {
            this.runTime = this.runElapsed();
            this.runDone = true; this.runActive = false;
            this.onShardEvent?.('done', this.shardsCollected, this.shardTotal, this.runTime);
          } else {
            this.onShardEvent?.('collect', this.shardsCollected, this.shardTotal, this.runTime);
          }
        }
      }
    }

    // action timer -> back to locomotion
    if (this.actionTimer > 0) {
      this.actionTimer -= dt;
      if (this.actionTimer <= 0) {
        if (a.kind === 'custom') { this.currentMoveClip = '__reset__'; }
        else a.animal.stopAction();
      }
    }

    if (a.kind === 'custom') {
      const sp = Math.abs(pl.speed);
      if (this.actionTimer <= 0) {
        const want = this.pickMoveClip(a, sp);
        if (want !== this.currentMoveClip) {
          this.currentMoveClip = want;
          a.setClip(want, { heading: pl.heading });
        }
      }
      a.drive(pl.pos, pl.vel, pl.heading, sp);
    } else {
      if (pl.isSwimmer) {
        a.drive(pl.pos, pl.vel, pl.heading, Math.abs(pl.speed));
      } else {
        a.drive(pl.pos, _vel0.copy(f).multiplyScalar(pl.speed), pl.heading, Math.abs(pl.speed));
      }
      // display label only
      this.currentMoveClip = this.pickMoveClip(a, Math.abs(pl.speed));
    }

    // chase camera
    const speedK = Math.min(1, Math.abs(pl.speed) / pl.maxSpeed);
    if (pl.isSwimmer) {
      const back = _v1.set(Math.sin(pl.heading), 0, Math.cos(pl.heading)).multiplyScalar(-2.9);
      _v2.set(pl.pos.x + back.x, POND.waterY + 2.6 + speedK * 0.4, pl.pos.z + back.z);
      _v3.set(pl.pos.x + f.x * 1.8, POND.waterY + 0.1, pl.pos.z + f.z * 1.8);
    } else {
      const dist = this.chaseDist + speedK * 0.7;
      _v2.set(pl.pos.x - f.x * dist, pl.pos.y + this.chaseHeight + 0.35, pl.pos.z - f.z * dist);
      _v3.set(pl.pos.x + f.x * 2.2, pl.pos.y + 0.55 + Math.min(1.2, pl.radius * 0.45), pl.pos.z + f.z * 2.2);
      const gh = groundHeight(_v2.x, _v2.z);
      if (_v2.y < gh + 1.1) _v2.y = gh + 1.1;
    }
    const k = 1 - Math.exp(-dt * 3.8);
    this.camPos.lerp(_v2, k);
    this.camLook.lerp(_v3, 1 - Math.exp(-dt * 5.2));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  animateCamera(dt) {
    const t = this.clock;
    const z = 10 - ((t * 0.85) % 38);
    const px = pathX(z);
    _v2.set(px + 2.6 + Math.sin(t * 0.11) * 1.4, 2.9 + Math.sin(t * 0.17) * 0.35, z + 3.2);
    _v3.set(pathX(z - 7), 2.2, z - 7);
    const gh = groundHeight(_v2.x, _v2.z) + 0.8;
    if (_v2.y < gh) _v2.y = gh;
    if (dt <= 0) { this.camPos.copy(_v2); this.camLook.copy(_v3); }
    else {
      this.camPos.lerp(_v2, 1 - Math.exp(-dt * 1.8));
      this.camLook.lerp(_v3, 1 - Math.exp(-dt * 2.4));
    }
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  update(dt, mode = 'levels') {
    dt = Math.min(dt, 0.05);
    this.clock += dt;
    const t = this.clock;
    if (this.rayMat) this.rayMat.opacity = 0.1 + 0.045 * Math.sin(t * 0.7);
    if (this.fireflies) {
      const pos = this.fireflies.geometry.attributes.position.array;
      const seeds = this.fireflySeeds;
      for (let i = 0; i < seeds.length; i++) {
        const s = seeds[i];
        pos[i * 3] = pathX(s.z) + s.off + Math.sin(t * 0.5 * s.sp + s.ph) * 0.9;
        pos[i * 3 + 1] = s.y + Math.sin(t * 0.8 * s.sp + s.ph * 1.7) * 0.5;
        pos[i * 3 + 2] = s.z + Math.cos(t * 0.4 * s.sp + s.ph) * 0.9;
      }
      this.fireflies.geometry.attributes.position.needsUpdate = true;
      this.fireflyMat.opacity = (0.45 + 0.3 * Math.sin(t * 2.3)) * Math.min(1, this.preset.fireflies + 0.3);
    }
    const cx = this.camPos.x, cz = this.camPos.z;
    if (this.flakes) {
      const pos = this.flakes.pts.geometry.attributes.position.array;
      for (let i = 0; i < this.flakes.n; i++) {
        const s = this.flakes.seeds[i];
        const x = ((s.x + Math.sin(t * 0.6 + s.sw) * 1.2) % 34 + 34) % 34 - 17 + cx;
        const y = 16 - ((s.y + t * 1.1 * s.sp) % 16);
        const z = ((s.z + Math.cos(t * 0.4 + s.sw) * 0.8) % 34 + 34) % 34 - 17 + cz;
        pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      }
      this.flakes.pts.geometry.attributes.position.needsUpdate = true;
    }
    if (this.leaves) {
      const pos = this.leaves.pts.geometry.attributes.position.array;
      for (let i = 0; i < this.leaves.n; i++) {
        const s = this.leaves.seeds[i];
        const x = ((s.x + Math.sin(t * 0.7 * s.sp + s.sw) * 1.8 + t * 0.6 * s.sp) % 30 + 30) % 30 - 15 + cx;
        const y = 12 - ((s.y + t * 0.55 * s.sp) % 12);
        const z = ((s.z + Math.cos(t * 0.5 * s.sp + s.ph) * 1.2) % 30 + 30) % 30 - 15 + cz;
        pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      }
      this.leaves.pts.geometry.attributes.position.needsUpdate = true;
    }
    // water shimmer
    if (this.water) {
      this.water.material.opacity = 0.84 + 0.03 * Math.sin(t * 1.6);
      this.water.position.y = POND.waterY + Math.sin(t * 0.9) * 0.008;
    }
    // rune shard animation
    if (this.shardGroup) {
      this.shardGroup.visible = mode === 'play' && !!this.adapter;
      if (this.shardGroup.visible) {
        for (const sh of this.shards) {
          if (sh.collected) continue;
          sh.holder.rotation.y = t * 1.6 + sh.phase;
          sh.holder.position.y = sh.holder.userData.baseY + Math.sin(t * 2.2 + sh.phase) * 0.14;
          sh.mesh.scale.setScalar(1 + Math.sin(t * 3.1 + sh.phase) * 0.08);
        }
      }
    }
    if (mode === 'play') this.updatePlay(dt);
    else this.animateCamera(dt);
  }
}

function spanOff(R) { return 2.8 + (R() - 0.5) * 0.45; }

const _f = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _vel0 = new THREE.Vector3();

export { pathX, groundHeight, POND };
