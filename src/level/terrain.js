import * as THREE from 'three';
import * as U from '../creatures/custom/utils.js';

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

function spanOff(R) { return 2.8 + (R() - 0.5) * 0.45; }

export { POND, ARCH_Z, pathX, noise2, groundHeight, makeTerrainTexture, makeGodRayTexture, makeSkyMaterial, spanOff };
