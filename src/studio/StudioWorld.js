import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as U from '../creatures/custom/utils.js';
import { DEFAULT_QUALITY } from '../quality.js';

function makeBackdropMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x05060a) },
      uHorizon: { value: new THREE.Color(0x19233f) },
      uBottom: { value: new THREE.Color(0x06070b) },
      uGlow: { value: new THREE.Color(0x33477a) },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec3 vDir; uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uBottom; uniform vec3 uGlow;
      void main(){
        float h = vDir.y;
        vec3 col = mix(uBottom, uHorizon, smoothstep(-0.25, 0.02, h));
        col = mix(col, uTop, smoothstep(0.02, 0.55, h));
        float g = pow(max(0.0, 1.0 - abs(h) * 4.2), 2.0);
        vec2 d = normalize(vDir.xz + 1e-5);
        float band = 0.55 + 0.45 * d.y;
        col += uGlow * g * band * 0.55;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

class Cloud {
  constructor({ count = 80, color = 0xffb066, size = 0.06, opacity = 0.8, map = null, additive = true, area = [5, 2.4, 5], rise = 0.35, drift = 0.25, seed = 1 } = {}) {
    this.count = count; this.area = area; this.rise = rise; this.drift = drift;
    const R = U.mulberry32(seed * 7919 + 3);
    this.seeds = [];
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.seeds.push({ x: R() - 0.5, y: R(), z: R() - 0.5, ph: R() * 6.283, sp: 0.4 + R() * 0.9, sz: 0.5 + R() * 0.8 });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.mat = new THREE.PointsMaterial({ color, size, map, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true, alphaTest: 0.005 });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 8;
    this.t = 0;
    this.intensity = 1;
    this.baseOpacity = opacity;
  }
  update(dt, center, radius) {
    this.t += dt;
    const t = this.t;
    const pos = this.points.geometry.attributes.position.array;
    const [ax, ay, az] = this.area;
    for (let i = 0; i < this.count; i++) {
      const s = this.seeds[i];
      const life = ((s.y + t * 0.09 * s.sp * this.rise) % 1 + 1) % 1;
      pos[i * 3] = center.x + s.x * ax * radius + Math.sin(t * 0.45 * s.sp + s.ph) * 0.22 * radius;
      pos[i * 3 + 1] = Math.max(0.04, center.y - radius * 0.55 + life * ay * radius) + Math.sin(t * 0.7 + s.ph) * 0.07;
      pos[i * 3 + 2] = center.z + s.z * az * radius + Math.cos(t * 0.38 * s.sp + s.ph) * 0.22 * radius;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.mat.opacity = this.baseOpacity * this.intensity;
  }
}

export class StudioWorld {
  constructor(canvas, container) {
    this.canvas = canvas;
    this.container = container;
    this.quality = DEFAULT_QUALITY;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false, preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.quality.pixelRatio));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x080a0f);
    this.scene.fog = new THREE.FogExp2(0x0b0e16, 0.026);

    this.camera = new THREE.PerspectiveCamera(34, 1, 0.04, 200);
    this.cam = { target: new THREE.Vector3(0, 0.6, 0), radius: 4.2, az: 0.62, el: 0.26, dist: 4.2, want: { target: new THREE.Vector3(0, 0.6, 0), radius: 4.2, az: 0.62, el: 0.26, dist: 4.2 } };
    this.orbit = { dragging: false, lastX: 0, lastY: 0, pointers: new Map(), pinch: 0 };

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.34;

    this.buildEnvironment();
    this.buildLights();
    this.buildPost();
    this.buildFx();
    this.bindInput();
    this.resize();

    this.follow = true;
    this.time = 0;
    this.fxTab = false;
    this.litOn = true;
    this.lightOn = true;
    this.cinema = false;
    this.gridOn = true;
    this.fxConfig = { embers: true, fireflies: true, mist: true, halo: true, bloom: 0.42, fog: 0.03 };
    this.adapter = null;
    this.skeletonToggle = false; this.weightsToggle = false;
  }

  buildEnvironment() {
    this.backdropMat = makeBackdropMaterial();
    const sky = new THREE.Mesh(new THREE.SphereGeometry(80, 32, 20), this.backdropMat);
    sky.frustumCulled = false;
    this.scene.add(sky);

    // floor with a soft radial falloff disc
    this.floorMat = new THREE.MeshStandardMaterial({ color: 0x101218, roughness: 0.9, metalness: 0.0, envMapIntensity: 0.18 });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 72), this.floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.position.y = -0.002;
    this.scene.add(floor);
    this.floor = floor;

    // faint radial glow ring under the creature (studio pedestal light)
    const glowTex = U.canvasTexture(256, 256, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(96,132,255,0.11)'); g.addColorStop(0.42, 'rgba(60,86,190,0.035)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }, { wrap: false });
    this.pedestal = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.pedestal.rotation.x = -Math.PI / 2;
    this.pedestal.position.y = 0.004;
    this.pedestal.renderOrder = -1;
    this.scene.add(this.pedestal);

    // infinite-feeling ground grid with distance fade handled by fog
    this.grid = new THREE.GridHelper(60, 150, 0x3c4f80, 0x1f283d);
    this.grid.material.transparent = true;
    this.grid.material.opacity = 0.5;
    this.grid.material.depthWrite = false;
    this.grid.position.y = 0.006;
    this.scene.add(this.grid);
    this.gridFine = new THREE.GridHelper(60, 300, 0x2a3654, 0x161c2b);
    this.gridFine.material.transparent = true;
    this.gridFine.material.opacity = 0.24;
    this.gridFine.material.depthWrite = false;
    this.gridFine.position.y = 0.005;
    this.scene.add(this.gridFine);
  }

  buildLights() {
    this.hemi = new THREE.HemisphereLight(0x9fb6e8, 0x1a1614, 0.62);
    this.scene.add(this.hemi);

    this.key = new THREE.DirectionalLight(0xfff0dc, 3.0);
    this.key.position.set(4.2, 7.5, 5.2);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.camera.near = 0.5; this.key.shadow.camera.far = 26;
    this.key.shadow.camera.left = -7; this.key.shadow.camera.right = 7; this.key.shadow.camera.top = 7; this.key.shadow.camera.bottom = -7;
    this.key.shadow.bias = -0.0006; this.key.shadow.normalBias = 0.025;
    this.key.shadow.radius = 3;
    this.scene.add(this.key);

    this.rim = new THREE.DirectionalLight(0x6f95ff, 1.9);
    this.rim.position.set(-5, 5.5, -6);
    this.scene.add(this.rim);

    this.rimWarm = new THREE.DirectionalLight(0xff7d4d, 1.15);
    this.rimWarm.position.set(6, 2.4, -4);
    this.scene.add(this.rimWarm);

    this.fill = new THREE.PointLight(0xff9257, 9, 16, 2);
    this.fill.position.set(-4.2, 2.2, 3.4);
    this.scene.add(this.fill);

    this.under = new THREE.PointLight(0x5b8aff, 4.5, 12, 2);
    this.under.position.set(0, 0.9, 2.6);
    this.scene.add(this.under);
  }

  buildPost() {
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.55, 0.84);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }

  buildFx() {
    this.fxGroup = new THREE.Group();
    this.fxGroup.visible = false;
    this.scene.add(this.fxGroup);
    const glow = U.makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 96);
    this.glowTex = glow;
    this.clouds = {
      embers: new Cloud({ count: 70, color: 0xffa257, size: 0.075, opacity: 0.85, map: glow, additive: true, area: [2.6, 2.2, 2.6], rise: 0.7, seed: 3 }),
      fireflies: new Cloud({ count: 40, color: 0xd8f58a, size: 0.085, opacity: 0.9, map: glow, additive: true, area: [3.0, 1.8, 3.0], rise: 0.35, seed: 5 }),
      mist: new Cloud({ count: 22, color: 0x8fa8d8, size: 1.5, opacity: 0.055, map: glow, additive: false, area: [4.4, 0.5, 4.4], rise: 0.1, seed: 9 }),
      motes: new Cloud({ count: 85, color: 0x9ec4ff, size: 0.042, opacity: 0.55, map: glow, additive: true, area: [3.2, 2.4, 3.2], rise: 0.4, seed: 13 }),
    };
    this.clouds.mist.points.renderOrder = 4;
    for (const c of Object.values(this.clouds)) this.fxGroup.add(c.points);
    // halo lights
    this.halo = new THREE.Group();
    this.haloA = new THREE.PointLight(0x4f8dff, 0, 9, 2);
    this.haloB = new THREE.PointLight(0xff5fa8, 0, 9, 2);
    this.halo.add(this.haloA, this.haloB);
    this.fxGroup.add(this.halo);
  }

  applyQuality(q) {
    if (!q) return;
    this.quality = q;
    const pr = Math.min(window.devicePixelRatio || 1, q.pixelRatio || 1);
    this.renderer.setPixelRatio(pr);
    this.composer.setPixelRatio(pr);
    this.renderer.shadowMap.enabled = !!q.shadows;
    this.bloom.enabled = !!q.bloom;
    this.key.castShadow = !!q.shadows;
    const size = q.shadowSize || 1024;
    if (this.key.shadow.mapSize.x !== size) {
      this.key.shadow.mapSize.set(size, size);
      if (this.key.shadow.map) { this.key.shadow.map.dispose(); this.key.shadow.map = null; }
    }
    this.resize();
  }

  setCinemaCss(on) {
    this.cinema = on;
    this.renderer.toneMappingExposure = on ? 1.08 : 1.02;
    this.container.classList.toggle('cinema-on', on);
  }

  setAdapter(adapter) {
    if (this.adapter && this.adapter !== adapter) {
      this.adapter.group.removeFromParent();
    }
    this.adapter = adapter;
    if (adapter) {
      this.scene.add(adapter.group);
      adapter.group.position.set(0, 0, 0);
      this.frameCreature(adapter.info, true);
    }
  }

  detachAdapter(adapter) {
    if (adapter) adapter.group.removeFromParent();
    if (this.adapter === adapter) this.adapter = null;
  }

  frameCreature(info, resetOrbit = true) {
    const fov = (this.camera.fov * Math.PI) / 180;
    const fit = (Math.min(1.25, Math.max(0.75, (window.innerHeight || 900) / (window.innerWidth || 1440) + 0.42)));
    const dist = (info.radius / Math.sin(fov / 2)) * 1.06 * fit;
    const w = this.cam.want;
    w.target.copy(info.center);
    w.radius = info.radius;
    w.dist = dist;
    w.az = info.camAz ?? 0.62;
    w.el = info.camEl ?? 0.26;
    if (resetOrbit) {
      this.cam.target.copy(w.target); this.cam.radius = w.radius; this.cam.dist = w.dist; this.cam.az = w.az; this.cam.el = w.el;
    }
  }

  resetCamera() {
    if (!this.adapter) return;
    const w = this.cam.want;
    w.target.copy(this.adapter.info.center);
    w.az = this.adapter.info.camAz ?? 0.62;
    w.el = this.adapter.info.camEl ?? 0.26;
    const fov = (this.camera.fov * Math.PI) / 180;
    w.dist = (this.adapter.info.radius / Math.sin(fov / 2)) * 1.06;
    this.cam.az = w.az + (this.cam.az - w.az) * 0.0; // snap on next update ease
  }

  setFollow(on) { this.follow = on; }
  setGrid(on) { this.gridOn = on; this.grid.visible = on; this.gridFine.visible = on; this.pedestal.visible = on; }
  setLit(on) {
    this.litOn = on;
    this.key.intensity = on ? 3.0 : 0.35;
    this.hemi.intensity = on ? 0.62 : 0.95;
    this.floorMat.color.set(on ? 0x101218 : 0x16181f);
    this.under.intensity = on ? 4.5 : 8;
  }
  setLight(on) {
    this.lightOn = on;
    this.fill.intensity = on ? 9 : 0;
    this.rimWarm.intensity = on ? 1.15 : 0;
    this.key.color.set(on ? 0xfff0dc : 0xdde9ff);
  }
  setFxTab(on) {
    this.fxTab = on;
    if (on) {
      this.backdropMat.uniforms.uHorizon.value.set('#1d1838');
      this.backdropMat.uniforms.uGlow.value.set('#473c8a');
      this.scene.fog.color.set('#0d0b1a');
    } else {
      this.backdropMat.uniforms.uHorizon.value.set('#19233f');
      this.backdropMat.uniforms.uGlow.value.set('#33477a');
      this.scene.fog.color.set('#0b0e16');
    }
    this.pedestal.material.color.set(on ? 0xc7b6ff : 0xffffff);
  }
  setFxConfig(cfg) {
    this.fxConfig = { ...this.fxConfig, ...cfg };
  }
  syncFxVisibility(stageFinal) {
    const show = this.fxTab && stageFinal && this.adapter && this.quality.fx !== false;
    this.fxGroup.visible = show;
    if (!show) return;
    const c = this.fxConfig;
    for (const key of ['embers', 'fireflies', 'mist', 'motes']) {
      const on = key === 'motes' ? true : !!c[key];
      this.clouds[key].points.visible = on;
    }
    this.clouds.embers.points.visible = this.clouds.embers.points.visible && c.embers;
    this.halo.visible = !!c.halo;
  }

  bindInput() {
    const el = this.canvas;
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      this.orbit.dragging = true;
      this.orbit.lastX = e.clientX; this.orbit.lastY = e.clientY;
      el.setPointerCapture?.(e.pointerId);
      el.classList.add('grabbing');
    });
    el.addEventListener('pointermove', (e) => {
      if (!this.orbit.dragging) return;
      const dx = e.clientX - this.orbit.lastX, dy = e.clientY - this.orbit.lastY;
      this.orbit.lastX = e.clientX; this.orbit.lastY = e.clientY;
      const w = this.cam.want;
      w.az -= dx * 0.0062;
      w.el = Math.max(-0.12, Math.min(1.25, w.el + dy * 0.005));
    });
    const end = (e) => { this.orbit.dragging = false; el.classList.remove('grabbing'); try { el.releasePointerCapture?.(e.pointerId); } catch (_) { /* */ } };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      const w = this.cam.want;
      w.dist = Math.max(w.radius * 1.25, Math.min(w.radius * 14, w.dist * (1 + Math.sign(e.deltaY) * 0.085)));
    }, { passive: false });
    el.addEventListener('dblclick', () => this.resetCamera());
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth || 1440;
    const h = this.container.clientHeight || window.innerHeight || 900;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloom.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    this.time += dt;
    const t = this.time;
    const w = this.cam.want, c = this.cam;
    if (this.follow && !this.orbit.dragging) w.az += Math.sin(t * 0.22) * dt * 0.05;
    const k = 1 - Math.exp(-dt * 6.5);
    c.az += (w.az - c.az) * k;
    c.el += (w.el - c.el) * k;
    c.dist += (w.dist - c.dist) * k;
    c.target.lerp(w.target, k);
    // tiny handheld float
    const az = c.az + Math.sin(t * 0.17) * 0.006;
    const el = c.el + Math.sin(t * 0.23 + 0.7) * 0.004;
    const ce = Math.cos(el);
    this.camera.position.set(c.target.x + Math.sin(az) * ce * c.dist, c.target.y + Math.sin(el) * c.dist, c.target.z + Math.cos(az) * ce * c.dist);
    this.camera.lookAt(c.target);

    // pedestal glow follows creature
    if (this.adapter) {
      const info = this.adapter.info;
      this.pedestal.position.x = info.center.x; this.pedestal.position.z = info.center.z;
      this.pedestal.scale.setScalar(Math.max(0.45, info.radius * 0.62));
      // shadow camera follows
      this.key.target.position.copy(info.center); this.key.target.updateMatrixWorld?.();
    }
    // fx clouds
    this.syncFxVisibility(this.adapter && this.adapter.stage === 'final');
    if (this.fxGroup.visible && this.adapter) {
      const info = this.adapter.info, cc = info.center, rad = info.radius;
      for (const key of ['embers', 'fireflies', 'mist', 'motes']) {
        const cl = this.clouds[key];
        if (cl.points.visible) {
          if (key === 'embers') cl.intensity = 1;
          if (key === 'motes') cl.intensity = 0.7 + 0.25 * Math.sin(t * 1.2);
          if (key === 'fireflies') cl.intensity = 0.65 + 0.35 * Math.sin(t * 2.2);
          cl.update(dt, cc, Math.max(1.1, rad * 0.9));
        }
      }
      this.clouds.fireflies.mat.opacity = 0.65 + 0.3 * Math.sin(t * 2.1);
      this.fxConfig.embers && (this.clouds.embers.mat.color.setHex(0xffa257));
      const on = this.fxConfig.halo ? 1 : 0;
      const rr = rad * 1.35;
      this.haloA.position.set(cc.x + Math.cos(t * 1.1) * rr, cc.y + rad * 0.45 + Math.sin(t * 1.7) * rad * 0.3, cc.z + Math.sin(t * 1.1) * rr);
      this.haloB.position.set(cc.x + Math.cos(t * 1.1 + Math.PI) * rr, cc.y - rad * 0.1, cc.z + Math.sin(t * 1.1 + Math.PI) * rr);
      this.haloA.intensity = 8 * on * (0.8 + 0.2 * Math.sin(t * 3.1));
      this.haloB.intensity = 6.5 * on * (0.8 + 0.2 * Math.sin(t * 2.6 + 1));
    }
    // bloom & fog targets
    const bloomTarget = this.fxTab ? 0.1 + (this.fxConfig.bloom ?? 0.4) * 0.34 : 0.2;
    this.bloom.strength += (bloomTarget - this.bloom.strength) * Math.min(1, dt * 5);
    const fogTarget = this.fxTab ? 0.008 + (this.fxConfig.fog ?? 0.03) * 0.8 : 0.026;
    this.scene.fog.density += (fogTarget - this.scene.fog.density) * Math.min(1, dt * 4);
  }

  render() {
    if (this.bloom && this.bloom.enabled) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.renderer.dispose();
    this.envTex?.dispose?.();
  }
}
