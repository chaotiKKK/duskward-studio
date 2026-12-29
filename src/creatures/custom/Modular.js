import * as THREE from 'three';
import { CustomCreature } from './base.js';

export class ModularCreature extends CustomCreature {
  constructor({ parts = {}, clips = [], ...rest } = {}) {
    super({ clips: clips.length ? clips : [
      { id: 'idle', label: 'Idle', kind: 'idle' },
      { id: 'walk', label: 'Walk', kind: 'move', speed: 1.4, gait: 'walk' },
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
    // Runtime self-collision: pull legs back out of the body sphere.
    const bodyY = body ? body.position.y : this._baseBodyY;
    const legLen = this._legLength || 0.9;
    const limit = (this._bodyRadius || 0.5) + (this._bodySize || 1) * 0.08;
    const mid = new THREE.Vector3();
    for (const l of legs) {
      for (let i = 0; i < 4; i++) {
        mid.set(0, -legLen * 0.5, 0).applyQuaternion(l.quaternion).add(l.position);
        const dx = mid.x;
        const dy = mid.y - bodyY;
        const dz = mid.z;
        if (Math.sqrt(dx * dx + dy * dy + dz * dz) >= limit) break;
        l.rotation.x *= 0.5;
      }
    }
  }
}
