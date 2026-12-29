import * as THREE from 'three';
import { CustomCreature } from './base.js';

export class ModularCreature extends CustomCreature {
  constructor({ parts = {}, clips = [], ...rest } = {}) {
    super({ clips: clips.length ? clips : [
      { id: 'idle', label: 'Idle', kind: 'idle' },
      { id: 'walk', label: 'Walk', kind: 'move', speed: 1.4, gait: 'walk' },
      { id: 'jump', label: 'Jump', kind: 'action', action: 'jump', duration: 0.8 },
    ], ...rest });
    this.parts = parts;
    this._idleT = 0;
  }

  update(dt) {
    super.update(dt);
    const clip = this.currentClip || 'idle';
    this._idleT += dt;
    const t = this._idleT;
    const body = this.parts.body;
    const head = this.parts.head;
    const legs = this.parts.legs || [];
    const tail = this.parts.tail;
    if (clip === 'idle') {
      if (body) body.position.y = this._baseBodyY + Math.sin(t * 2) * 0.02;
      if (head) head.rotation.x = Math.sin(t * 1.5) * 0.05;
      if (tail) tail.rotation.z = Math.sin(t * 1.8) * 0.15;
      for (const l of legs) {
        l.rotation.x = Math.sin(t * 1.2 + (l.userData.phase || 0)) * 0.04;
      }
    } else if (clip === 'jump') {
      const p = Math.min(1, this.clipTime / 0.8);
      const up = Math.sin(p * Math.PI);
      if (body) body.position.y = this._baseBodyY + up * 0.35;
      for (const l of legs) { l.rotation.x = -0.6 * up; }
      if (tail) tail.rotation.z = Math.sin(p * Math.PI) * 0.1;
      if (head) head.rotation.x = -0.1 * up;
    } else if (clip === 'walk') {
      const speed = 6;
      if (body) body.position.y = this._baseBodyY + Math.abs(Math.sin(t * speed)) * 0.05;
      if (tail) tail.rotation.z = Math.sin(t * speed * 0.5) * 0.2;
      legs.forEach((l, i) => {
        const phase = (i % 2 === 0) ? 0 : Math.PI;
        l.rotation.x = Math.sin(t * speed + phase) * 0.35;
      });
      if (head) head.rotation.x = Math.sin(t * speed * 0.5) * 0.08;
    }
    // Runtime self-collision: push legs out of the body sphere and apart from each other.
    const bodyY = body ? body.position.y : this._baseBodyY;
    const legLen = this._legLength || 0.9;
    const bodyLimit = (this._bodyRadius || 0.5) + (this._bodySize || 1) * 0.08;
    const limbLimit = (this._bodySize || 1) * 0.16;
    const mid = new THREE.Vector3();
    const mids = legs.map((l) => {
      const m = new THREE.Vector3(0, -legLen * 0.5, 0).applyQuaternion(l.quaternion).add(l.position);
      m.y -= bodyY;
      return m;
    });
    // Body sphere: pull each leg out.
    for (let i = 0; i < legs.length; i++) {
      const l = legs[i]; const m = mids[i];
      const d = Math.sqrt(m.x * m.x + m.y * m.y + m.z * m.z);
      if (d < bodyLimit && d > 1e-6) {
        l.rotation.x *= 0.5;
      }
    }
    // Limb-vs-limb: push overlapping limbs apart by reducing both swings.
    for (let i = 0; i < legs.length; i++) {
      for (let j = i + 1; j < legs.length; j++) {
        const a = mids[i], b = mids[j];
        const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d < limbLimit && d > 1e-6) {
          legs[i].rotation.x *= 0.8;
          legs[j].rotation.x *= 0.8;
        }
      }
    }
  }
}
