import * as THREE from 'three';
import { CustomCreature } from './base.js';
import { stepSound, jumpSound, attackSound } from '../../sound.js';

function base64ToBuffer(dataUrl) {
  const comma = String(dataUrl || '').indexOf(',');
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : String(dataUrl || '');
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

// A local GLB file loaded into the studio. Plays the GLB's own animation clips when present.
export class GlbCreature extends CustomCreature {
  constructor(loaded, options = {}) {
    super({
      radius: 0.9, center: new THREE.Vector3(0, 0.6, 0),
      clips: [{ id: 'idle', label: 'Idle', kind: 'idle' }],
    });
    this.options = options;
    this._stats = { speed: 1, jump: 1, attack: 1 };
    this._health = 100; this._maxHealth = 100; this._hitTimer = 0; this._dead = false;
    this.takeHit = (amount = 10) => { if (!this._dead) this._health = Math.max(0, this._health - amount); };
    this.die = () => { this._dead = true; this._health = 0; };
    this.revive = () => { this._dead = false; this._health = this._maxHealth; this.currentClip = 'idle'; this.clipTime = 0; };

    const scene = loaded.scene || loaded.scenes?.[0];
    if (!scene) throw new Error('The GLB file contains no scene.');
    scene.updateMatrixWorld(true);
    // Normalize size: fit the imported model to about 1.4 units tall, standing on the ground.
    const box = new THREE.Box3().setFromObject(scene, true);
    const size = box.getSize(new THREE.Vector3());
    const scale = size.y > 0.001 ? Math.min(4, 1.4 / size.y) : 1;
    scene.scale.multiplyScalar(scale);
    scene.updateMatrixWorld(true);
    box.setFromObject(scene, true);
    scene.position.y -= box.min.y;
    scene.position.x -= (box.min.x + box.max.x) / 2;
    scene.position.z -= (box.min.z + box.max.z) / 2;
    this.model.add(scene);
    this.scene = scene;
    const meshes = [];
    scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; meshes.push(o); } });
    if (!meshes.length) throw new Error('The GLB file contains no meshes.');

    this.mixer = new THREE.AnimationMixer(scene);
    this.actions = new Map();
    this.clipSources = new Map();
    const anims = loaded.animations || [];
    for (let i = 0; i < anims.length; i++) {
      const a = anims[i];
      const name = String(a.name || `clip_${i + 1}`);
      const id = `glb${i}`;
      const isMove = /walk|run|jog|move|swim|fly/i.test(name);
      const clip = { id, label: name, kind: isMove ? 'move' : 'action', duration: a.duration || 2 };
      this.clips.push(clip);
      this.clipSources.set(id, a);
      this.actions.set(id, { action: this.mixer.clipAction(a), clip });
    }
    // Pick a looping clip for idle when the GLB has one.
    const idle = anims.findIndex((a) => /idle|breath|loop/i.test(a.name || ''));
    if (idle >= 0) {
      const a = anims[idle];
      this.clips[0] = { id: 'glb_idle', label: a.name || 'Idle', kind: 'idle', duration: a.duration || 2 };
      this.clipSources.set('glb_idle', a);
      this.actions.set('glb_idle', { action: this.mixer.clipAction(a), clip: this.clips[0] });
      this.currentClip = 'glb_idle';
    }
    this.rigPoints = [[0, 0, 0], [0, 0.7, 0], [0, 1.3, 0]];
    this.rigPointNames = ['root', 'spine', 'head'];
    this.rigBones = [[0, 1], [1, 2]];
    this.jointSize = 0.04;
    this.collectMeshes();
    this.calcStats({ frame: true });
  }

  setClip(id, opts = {}) {
    super.setClip(id, opts);
    for (const [cid, entry] of this.actions) {
      const on = cid === id;
      if (on) {
        entry.action.reset();
        entry.action.setLoop(THREE.LoopOnce, 1);
        entry.action.clampWhenFinished = entry.clip.kind !== 'idle' && entry.clip.kind !== 'move';
        entry.action.play();
      } else entry.action.stop();
    }
    if (id === 'idle' && this.clips[0]) {
      const first = this.actions.get(this.clips[0].id);
      if (first && !first.action.isRunning()) { first.action.reset(); first.action.play(); }
    }
  }

  update(dt) {
    super.update(dt);
    if (this._dead) { this.model.rotation.z = Math.min(1.4, (this.model.rotation.z || 0) + dt * 2.2); return; }
    this.model.rotation.z = 0;
    const id = this.currentClip;
    if (id === 'idle' && this.clips[0] && this.clips[0].id === 'idle') {
      if (this.mixer) this.mixer.update(dt);
      return;
    }
    if (this.mixer) this.mixer.update(dt);
    const entry = this.actions.get(id);
    if (entry && entry.clip.kind !== 'idle' && entry.clip.kind !== 'move' && entry.clip.duration) {
      // one-shot action returns to idle
      if (this.clipTime >= entry.clip.duration) this.currentClip = 'idle';
    }
    if (this.currentClip === 'idle' && this.clips[0] && this.clips[0].id === 'glb_idle') {
      const idle = this.actions.get('glb_idle');
      if (idle && !idle.action.isRunning()) { idle.action.reset(); idle.action.setLoop(THREE.LoopRepeat, Infinity); idle.action.play(); }
    }
  }
}

export async function buildGlbCreature(options = {}) {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const buffer = options.dataUrl ? base64ToBuffer(options.dataUrl) : options.buffer;
  if (!buffer) throw new Error('No GLB data.');
  const loaded = await new GLTFLoader().parseAsync(buffer, '');
  return new GlbCreature(loaded, options);
}

export function bufferToDataUrl(buffer) {
  const bytes = new Uint8Array(buffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return 'data:model/gltf-binary;base64,' + btoa(bin);
}
