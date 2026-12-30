import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { CustomCreature } from './base.js';
import { stepSound, jumpSound, attackSound } from '../../sound.js';

// A real textured 3D model built from a photo mask. Front and back relief form a closed
// volume; separate body parts sit on pivot joints so the model can be rigged and animated.
export class PhotoCreature extends CustomCreature {
  constructor(options = {}) {
    super({
      radius: 0.9, center: new THREE.Vector3(0, 0.68, 0), size: 1,
      clips: [
        { id: 'idle', label: 'Idle', kind: 'idle' },
        { id: 'walk', label: 'Walk', kind: 'move', speed: 1.2, gait: 'walk' },
        { id: 'run', label: 'Run', kind: 'move', speed: 2.4, gait: 'run' },
        { id: 'jump', label: 'Jump', kind: 'action', action: 'jump', duration: 0.8 },
        { id: 'attack', label: 'Attack', kind: 'action', action: 'attack', duration: 0.9 },
        { id: 'wave', label: 'Wave', kind: 'action', action: 'wave', duration: 1.3 },
        { id: 'rest', label: 'Rest', kind: 'action', action: 'rest', duration: 2.6 },
      ],
    });
    this.options = options;
    this._stats = { speed: 1, jump: 1, attack: 1 };
    this._health = 100; this._maxHealth = 100; this._hitTimer = 0; this._dead = false; this._deadT = 0;
    this._stepTimer = 0; this._baseBodyY = 0; this._hasWings = false;
    this.estimated = options.estimated !== false;
    this.sideUsed = !!options.sideUsed;
    this.takeHit = (amount = 10) => { if (this._dead) return; this._health = Math.max(0, this._health - amount); this._hitTimer = 0.4; };
    this.die = () => { if (this._dead) return; this._dead = true; this._deadT = 0; this._health = 0; };
    this.revive = () => {
      this._dead = false; this._deadT = 0; this._health = this._maxHealth; this._hitTimer = 0;
      this.currentClip = 'idle'; this.clipTime = 0;
      this.model.rotation.set(0, 0, 0); this.model.position.set(0, 0, 0);
    };

    const texture = options.texture ? new THREE.TextureLoader().load(options.texture) : null;
    if (texture) { texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4; }
    const material = new THREE.MeshStandardMaterial({ map: texture, color: texture ? 0xffffff : 0xb9a58c, roughness: 0.74, metalness: 0.02 });
    this.material = material;

    const pivots = {};
    const addPivot = (name, pivot) => {
      const g = new THREE.Group();
      g.name = `joint-${name}`;
      g.position.set(pivot[0], pivot[1], pivot[2]);
      this.model.add(g);
      pivots[name] = g;
      return g;
    };
    const parts = options.parts || [];
    let tri = 0, maxY = 0, maxX = 0, maxZ = 0;
    for (const part of parts) {
      const parent = part.name === 'body' ? addPivot('body', part.pivot) : addPivot(part.name, part.pivot);
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(part.positions.length);
      // Store positions relative to the pivot so rotation bends at the joint.
      for (let i = 0; i < part.positions.length; i += 3) {
        pos[i] = part.positions[i] - part.pivot[0];
        pos[i + 1] = part.positions[i + 1] - part.pivot[1];
        pos[i + 2] = part.positions[i + 2] - part.pivot[2];
        maxX = Math.max(maxX, Math.abs(part.positions[i]));
        maxY = Math.max(maxY, part.positions[i + 1]);
        maxZ = Math.max(maxZ, Math.abs(part.positions[i + 2]));
      }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(part.uvs), 2));
      geo.setIndex(part.indices);
      // Weld shared vertices so normals blend smoothly across the relief instead of faceting.
      let smooth = geo;
      try { smooth = mergeVertices(geo, 1e-4); } catch (_) { smooth = geo; }
      smooth.computeVertexNormals();
      smooth.computeBoundingBox();
      const mesh = new THREE.Mesh(smooth, material);
      mesh.name = `photo-${part.name}`;
      mesh.castShadow = true; mesh.receiveShadow = true;
      parent.add(mesh);
      tri += part.indices.length / 3;
    }
    this.pivots = pivots;
    if (!pivots.body) addPivot('body', [0, 0, 0]);
    this._bodyBaseY = pivots.body.position.y;
    // Reference rig for the skeleton overlay and GLB armature.
    const names = ['root', 'hip', 'chest', 'head', 'armL', 'armR', 'legL', 'legR'];
    const bones = [[0, 1], [1, 2], [2, 3], [2, 4], [2, 5], [1, 6], [1, 7]];
    const pts = [
      [0, 0, 0], [0, maxY * 0.42, 0], [0, maxY * 0.72, 0], [0, maxY * 0.9, 0],
      [-maxX * 0.36, maxY * 0.76, 0], [maxX * 0.36, maxY * 0.76, 0],
      [-maxX * 0.22, maxY * 0.1, 0], [maxX * 0.22, maxY * 0.1, 0],
    ];
    this.rigPoints = pts;
    this.rigPointNames = names;
    this.rigBones = bones;
    this.jointSize = Math.max(0.025, maxY * 0.035);
    this.triangles = tri;

    this.materialWarm = material;
    this.collectMeshes();
    this.calcStats({ frame: true });
    this.info.camAz = 0.55; this.info.camEl = 0.2;
    this._bodySize = Math.max(0.5, maxY);
    this._legLength = maxY * 0.42;
  }

  _setPivot(name, rx, ry = 0, rz = 0) {
    const p = this.pivots[name];
    if (!p) return;
    p.rotation.set(rx, ry, rz);
  }

  update(dt) {
    super.update(dt);
    const clip = this.currentClip || 'idle';
    const t = this.time, ct = this.clipTime;
    const body = this.pivots.body;
    if (this._dead) {
      this._deadT += dt;
      const k = Math.min(1, this._deadT / 0.5);
      this.model.rotation.z = (1 - (1 - k) * (1 - k)) * 1.4;
      this.model.position.y = -k * 0.1;
      return;
    }
    this.model.rotation.z = 0; this.model.position.y = 0;
    const idleSway = Math.sin(t * 1.6) * 0.03;
    if (clip === 'idle') {
      if (body) body.scale.y = 1 + Math.sin(t * 1.9) * 0.012;
      this._setPivot('head', Math.sin(t * 1.2) * 0.05, Math.sin(t * 0.7) * 0.08);
      this._setPivot('armL', Math.sin(t * 1.3) * 0.07, 0, 0.05 + idleSway);
      this._setPivot('armR', Math.sin(t * 1.3 + 1) * 0.07, 0, -0.05 - idleSway);
      this._setPivot('legL', 0); this._setPivot('legR', 0);
    } else if (clip === 'walk' || clip === 'run') {
      const speed = clip === 'run' ? 10 : 6;
      const amp = clip === 'run' ? 0.6 : 0.36;
      const s = Math.sin(t * speed);
      if (body) { body.scale.y = 1; body.position.y = this._bodyBaseY + Math.abs(s) * (clip === 'run' ? 0.055 : 0.035); }
      this._setPivot('legL', s * amp); this._setPivot('legR', -s * amp);
      this._setPivot('armL', -s * amp * 0.7, 0, 0.08); this._setPivot('armR', s * amp * 0.7, 0, -0.08);
      this._setPivot('head', Math.sin(t * speed * 0.5) * 0.06);
      this._stepTimer += dt;
      if (this._stepTimer >= (clip === 'run' ? 0.22 : 0.34)) { this._stepTimer = 0; stepSound(); }
    } else if (clip === 'jump') {
      const p = Math.min(1, ct / 0.8), up = Math.sin(p * Math.PI);
      if (body) { body.scale.y = 1; body.position.y = this._bodyBaseY + up * 0.32; }
      this._setPivot('legL', -0.55 * up); this._setPivot('legR', -0.55 * up);
      this._setPivot('armL', -0.5 * up, 0, 0.2); this._setPivot('armR', -0.5 * up, 0, -0.2);
      this._setPivot('head', -0.1 * up);
      if (!this._jumping) { this._jumping = true; jumpSound(); }
      if (p >= 1) this._jumping = false;
    } else if (clip === 'attack') {
      const p = Math.min(1, ct / 0.9), sw = Math.sin(p * Math.PI);
      this._setPivot('armR', -1.1 * sw, 0, -0.3 * sw);
      this._setPivot('armL', -0.5 * sw, 0, 0.2 * sw);
      this._setPivot('head', -0.22 * sw);
      if (body) body.position.y = this._bodyBaseY + sw * 0.04;
      if (ct < 0.05) attackSound(1);
    } else if (clip === 'wave') {
      const p = Math.min(1, ct / 1.3), w = Math.sin(p * Math.PI);
      this._setPivot('armR', 0, 0, -1.25 * w + Math.sin(ct * 11) * 0.18 * w);
      this._setPivot('armL', 0.05);
      this._setPivot('head', 0.08 * w, 0.15 * w);
    } else if (clip === 'rest') {
      if (body) { body.position.y = this._bodyBaseY - 0.14; body.scale.y = 0.92; }
      this._setPivot('legL', 0.6); this._setPivot('legR', 0.6);
      this._setPivot('armL', 0.3, 0, 0.1); this._setPivot('armR', 0.3, 0, -0.1);
      this._setPivot('head', 0.22);
    }
    if (body && clip !== 'walk' && clip !== 'run') {
      if (clip !== 'jump' && clip !== 'attack') body.position.y += (this._bodyBaseY - body.position.y) * Math.min(1, dt * 6);
      if (clip !== 'rest') body.scale.y += (1 - body.scale.y) * Math.min(1, dt * 6);
    }
    if (this._hitTimer > 0) {
      this._hitTimer = Math.max(0, this._hitTimer - dt);
      if (body) body.position.x = Math.sin(this._hitTimer * 40) * 0.02;
    } else if (body) body.position.x = 0;
  }
}

export function buildPhotoCreature(options) {
  return new PhotoCreature(options);
}
