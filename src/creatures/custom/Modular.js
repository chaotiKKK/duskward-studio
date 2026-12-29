import * as THREE from 'three';
import { CustomCreature } from './base.js';

export class ModularCreature extends CustomCreature {
  constructor({ parts = {}, clips = [], ...rest } = {}) {
    super({ clips: clips.length ? clips : [
      { id: 'idle', label: 'Idle', kind: 'idle' },
      { id: 'walk', label: 'Walk', kind: 'move', speed: 1.4, gait: 'walk' },
      { id: 'run', label: 'Run', kind: 'move', speed: 2.6, gait: 'run' },
      { id: 'jump', label: 'Jump', kind: 'action', action: 'jump', duration: 0.8 },
      { id: 'fly', label: 'Fly', kind: 'action', action: 'fly', duration: 1.2 },
    ], ...rest });
    this.parts = parts;
    this._idleT = 0;
    this._tailAngle = 0;
    this._tailVel = 0;
    this._ragdoll = false;
    this._ragdollT = 0;
    this._lookTarget = new THREE.Vector3(0, 0, 1);
    this._hasWings = false;
  }

  ragdoll() { this._ragdoll = true; this._ragdollT = 0; }

  update(dt) {
    super.update(dt);
    const clip = this.currentClip || 'idle';
    this._idleT += dt;
    const t = this._idleT;
    const body = this.parts.body;
    const head = this.parts.head;
    const legs = this.parts.legs || [];
    const arms = this.parts.arms || [];
    const tail = this.parts.tail;
    const wings = this.parts.wings || [];
    const horns = this.parts.horns || [];
    const bodyY = body ? body.position.y : this._baseBodyY;

    // Ragdoll: limbs fall under gravity, no animation.
    if (this._ragdoll) {
      this._ragdollT += dt;
      for (const l of [...legs, ...arms]) {
        l.rotation.x += (Math.PI * 0.5 - l.rotation.x) * Math.min(1, dt * 4);
        l.position.y -= 9.8 * dt * 0.5;
      }
      if (tail) tail.rotation.z += dt * 2;
      return;
    }

    // Tail spring: lags behind body bob.
    const targetTail = (clip === 'walk' || clip === 'run')
      ? Math.sin(t * 6) * 0.25 : Math.sin(t * 1.8) * 0.15;
    const springK = 12, damp = 6;
    this._tailVel += (targetTail - this._tailAngle) * springK * dt;
    this._tailVel *= Math.max(0, 1 - damp * dt);
    this._tailAngle += this._tailVel * dt;
    if (tail) tail.rotation.z = this._tailAngle;

    if (clip === 'idle') {
      if (body) body.position.y = this._baseBodyY + Math.sin(t * 2) * 0.02;
      if (head) head.rotation.x = Math.sin(t * 1.5) * 0.05;
      for (const l of legs) l.rotation.x = Math.sin(t * 1.2 + (l.userData.phase || 0)) * 0.04;
      for (const a of arms) a.rotation.x = Math.sin(t * 1.3 + (a.userData.phase || 0)) * 0.06;
      for (const w of wings) w.rotation.z = Math.sin(t * 2.5) * 0.15;
      for (const h of horns) h.rotation.x = Math.sin(t * 1.1) * 0.03;
    } else if (clip === 'walk') {
      const speed = 6;
      if (body) body.position.y = this._baseBodyY + Math.abs(Math.sin(t * speed)) * 0.05;
      legs.forEach((l, i) => {
        const phase = (i % 2 === 0) ? 0 : Math.PI;
        l.rotation.x = Math.sin(t * speed + phase) * 0.35;
      });
      arms.forEach((a, i) => {
        const phase = (i % 2 === 0) ? Math.PI : 0;
        a.rotation.x = Math.sin(t * speed + phase) * 0.25;
      });
      for (const w of wings) w.rotation.z = Math.sin(t * speed * 2) * 0.25;
      if (head) head.rotation.x = Math.sin(t * speed * 0.5) * 0.08;
    } else if (clip === 'run') {
      const speed = 10;
      if (body) body.position.y = this._baseBodyY + Math.abs(Math.sin(t * speed)) * 0.08;
      legs.forEach((l, i) => {
        const phase = (i % 2 === 0) ? 0 : Math.PI;
        l.rotation.x = Math.sin(t * speed + phase) * 0.55;
      });
      arms.forEach((a, i) => {
        const phase = (i % 2 === 0) ? Math.PI : 0;
        a.rotation.x = Math.sin(t * speed + phase) * 0.4;
      });
      for (const w of wings) w.rotation.z = Math.sin(t * speed * 2.5) * 0.35;
      if (head) head.rotation.x = Math.sin(t * speed * 0.5) * 0.12;
    } else if (clip === 'jump') {
      const p = Math.min(1, this.clipTime / 0.8);
      const up = Math.sin(p * Math.PI);
      if (body) body.position.y = this._baseBodyY + up * 0.35;
      for (const l of legs) l.rotation.x = -0.6 * up;
      for (const a of arms) a.rotation.x = -0.4 * up;
      if (tail) tail.rotation.z = Math.sin(p * Math.PI) * 0.1;
      if (head) head.rotation.x = -0.1 * up;
      for (const w of wings) w.rotation.z = Math.sin(p * Math.PI * 2) * 0.4;
    } else if (clip === 'fly') {
      const p = this.clipTime;
      if (body) body.position.y = this._baseBodyY + Math.sin(p * 4) * 0.05 + 0.15;
      for (const l of legs) l.rotation.x = 0.3;
      for (const a of arms) a.rotation.x = -0.2;
      for (const w of wings) w.rotation.z = Math.sin(p * 8) * 0.5;
      if (tail) tail.rotation.z = Math.sin(p * 3) * 0.15;
      if (head) head.rotation.x = -0.05;
    }

    // Per-leg foot IK: each foot follows the ground height.
    const grounded = this.root.position.y <= 0.05 && !this._ragdoll;
    if (grounded) {
      const legLen = this._legLength || 0.9;
      for (const l of legs) {
        for (let it = 0; it < 3; it++) {
          const pivotY = this.root.position.y + l.position.y;
          const footY = pivotY - legLen * Math.cos(l.rotation.x);
          const err = footY; // target ground Y = 0
          if (Math.abs(err) < 0.005) break;
          const deriv = legLen * Math.sin(l.rotation.x);
          const gain = 0.6;
          l.rotation.x -= (err * gain) / Math.max(0.05, Math.abs(deriv));
          l.rotation.x = Math.max(-1.1, Math.min(1.1, l.rotation.x));
        }
      }
    }

    // Eye tracking: head turns toward look target.
    if (head && this._lookTarget) {
      const dx = this._lookTarget.x - 0;
      const dz = this._lookTarget.z - 0;
      const yaw = Math.atan2(dx, dz);
      head.rotation.y += (yaw * 0.3 - head.rotation.y) * Math.min(1, dt * 4);
    }

    // Capsule-based limb collision: body sphere + limb-vs-limb.
    const legLen = this._legLength || 0.9;
    const bodyR = (this._bodyRadius || 0.5);
    const legThick = (this._bodySize || 1) * 0.08;
    const allLimbs = [...legs, ...arms];
    const caps = allLimbs.map((l) => {
      const foot = new THREE.Vector3(0, -legLen, 0).applyQuaternion(l.quaternion).add(l.position);
      foot.y -= bodyY;
      const mid = new THREE.Vector3(0, -legLen * 0.5, 0).applyQuaternion(l.quaternion).add(l.position);
      mid.y -= bodyY;
      return { l, mid, foot };
    });
    // Body sphere push.
    for (const c of caps) {
      const d = c.mid.length();
      if (d < bodyR + legThick && d > 1e-6) {
        c.l.rotation.x *= 0.5;
      }
    }
    // Limb-vs-limb.
    for (let i = 0; i < caps.length; i++) {
      for (let j = i + 1; j < caps.length; j++) {
        const a = caps[i].mid, b = caps[j].mid;
        const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d < legThick * 2 && d > 1e-6) {
          caps[i].l.rotation.x *= 0.8;
          caps[j].l.rotation.x *= 0.8;
        }
      }
    }
  }
}