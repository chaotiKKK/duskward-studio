import * as THREE from 'three';
import { CustomCreature } from './base.js';
import { stepSound, jumpSound, attackSound } from '../../sound.js';

export class ModularCreature extends CustomCreature {
  constructor({ parts = {}, clips = [], ...rest } = {}) {
    super({ clips: clips.length ? clips : [
      { id: 'idle', label: 'Idle', kind: 'idle' },
      { id: 'walk', label: 'Walk', kind: 'move', speed: 1.4, gait: 'walk' },
      { id: 'run', label: 'Run', kind: 'move', speed: 2.6, gait: 'run' },
      { id: 'jump', label: 'Jump', kind: 'action', action: 'jump', duration: 0.8 },
      { id: 'fly', label: 'Fly', kind: 'action', action: 'fly', duration: 1.2 },
      { id: 'attack', label: 'Attack', kind: 'action', action: 'attack', duration: 0.9 },
      { id: 'rest', label: 'Rest', kind: 'action', action: 'rest', duration: 3.0 },
      { id: 'roar', label: 'Roar', kind: 'action', action: 'roar', duration: 1.0 },
    ], ...rest });
    this.parts = parts;
    this._idleT = 0;
    this._stepTimer = 0;
    this._prevClip = null;
    this._stats = { speed: 1, jump: 1, attack: 1 };
    this._health = 100;
    this._maxHealth = 100;
    this._hitTimer = 0;
    this.takeHit = (amount = 10) => {
      if (this._dead) return;
      this._health = Math.max(0, this._health - amount);
      this._hitTimer = 0.4;
    };
    // Ragdoll on death: the body tips over on its side. revive() stands it back up.
    this._dead = false;
    this._deadT = 0;
    this._deathSide = 1;
    this.die = () => {
      if (this._dead) return;
      this._dead = true;
      this._deadT = 0;
      this._health = 0;
      this._hitTimer = 0;
      this._deathSide = Math.random() < 0.5 ? -1 : 1;
    };
    this.revive = () => {
      this._dead = false;
      this._deadT = 0;
      this._health = this._maxHealth;
      this._hitTimer = 0;
      this.currentClip = 'idle';
      this.clipTime = 0;
      this.model.rotation.set(0, 0, 0);
      this.model.position.set(0, 0, 0);
      if (this.parts && this.parts.body) this.parts.body.scale.setScalar(1);
    };
    this._tailAngle = 0;
    this._tailVel = 0;
    this._lookTarget = new THREE.Vector3(0, 0, 1);
    this._hasWings = false;
  }

  setCoatQuality(tier) {
    if (this.parts && this.parts.coatExtras) this.parts.coatExtras.visible = tier !== 'low';
  }

  update(dt) {
    super.update(dt);
    const clip = this.currentClip || 'idle';
    // Dead: tip over like a ragdoll and stop all limb animation.
    if (this._dead) {
      this._deadT += dt;
      const k = Math.min(1, this._deadT / 0.5);
      const e = 1 - (1 - k) * (1 - k);
      this.model.rotation.z = e * 1.45 * this._deathSide;
      this.model.position.y = -e * 0.12;
      for (const l of this.parts.legs || []) l.rotation.x = -e * 0.5;
      for (const a of this.parts.arms || []) a.rotation.x = -e * 0.8;
      if (this.parts.head) this.parts.head.rotation.x = e * 0.35;
      return;
    }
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

    // Tail spring: lags behind body bob.
    const targetTail = (clip === 'walk' || clip === 'run')
      ? Math.sin(t * 6) * 0.25 : Math.sin(t * 1.8) * 0.15;
    const springK = 12, damp = 6;
    this._tailVel += (targetTail - this._tailAngle) * springK * dt;
    this._tailVel *= Math.max(0, 1 - damp * dt);
    this._tailAngle += this._tailVel * dt;
    if (tail) tail.rotation.z = this._tailAngle;

    const statSpeed = (this._stats && this._stats.speed) || 1;
    const statAttack = (this._stats && this._stats.attack) || 1;
    if (clip === 'idle') {
      if (body) body.position.y = this._baseBodyY + Math.sin(t * 2) * 0.02;
      if (head) head.rotation.x = Math.sin(t * 1.5) * 0.05;
      for (const l of legs) l.rotation.x = Math.sin(t * 1.2 + (l.userData.phase || 0)) * 0.04;
      for (const a of arms) a.rotation.x = Math.sin(t * 1.3 + (a.userData.phase || 0)) * 0.06;
      for (const w of wings) w.rotation.z = Math.sin(t * 2.5) * 0.15;
      for (const h of horns) h.rotation.x = Math.sin(t * 1.1) * 0.03;
    } else if (clip === 'walk') {
      const speed = 6 * statSpeed;
      if (body) body.position.y = this._baseBodyY + Math.abs(Math.sin(t * speed)) * 0.05;
      legs.forEach((l, i) => {
        const phase = l.userData.phase ?? (i % 2) * Math.PI;
        l.rotation.x = Math.sin(t * speed + phase) * 0.35;
      });
      arms.forEach((a, i) => {
        const phase = (i % 2 === 0) ? Math.PI : 0;
        a.rotation.x = Math.sin(t * speed + phase) * 0.25;
      });
      for (const w of wings) w.rotation.z = Math.sin(t * speed * 2) * 0.25;
      if (head) head.rotation.x = Math.sin(t * speed * 0.5) * 0.08;
    } else if (clip === 'run') {
      const speed = 10 * statSpeed;
      if (body) body.position.y = this._baseBodyY + Math.abs(Math.sin(t * speed)) * 0.08;
      legs.forEach((l, i) => {
        const phase = l.userData.phase ?? (i % 2) * Math.PI;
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
    } else if (clip === 'attack') {
      const p = Math.min(1, this.clipTime / 0.9);
      const swing = Math.sin(p * Math.PI);
      if (body) body.position.y = this._baseBodyY + swing * 0.05;
      for (const a of arms) a.rotation.x = -swing * 0.9 * statAttack;
      for (const l of legs) l.rotation.x = swing * 0.15;
      if (head) head.rotation.x = -swing * 0.15;
      for (const w of wings) w.rotation.z = swing * 0.3;
      if (this.clipTime < 0.05) attackSound(statAttack);
    } else if (clip === 'rest') {
      if (body) body.position.y = this._baseBodyY - 0.15;
      for (const l of legs) l.rotation.x = 0.6;
      for (const a of arms) a.rotation.x = 0.3;
      if (head) head.rotation.x = 0.2;
      if (tail) tail.rotation.z = 0.1;
    } else if (clip === 'roar') {
      const p = Math.min(1, this.clipTime / 1.0);
      const open = Math.sin(p * Math.PI);
      if (head) { head.rotation.x = -open * 0.3; head.scale.setScalar(1 + open * 0.1); }
      if (body) body.position.y = this._baseBodyY + open * 0.03;
      for (const w of wings) w.rotation.z = open * 0.4;
      if (this.clipTime < 0.05) attackSound(statAttack);
    }

    // Per-leg foot IK: each foot follows the terrain height under it.
    const grounded = this.root.position.y <= 0.05;
    if (grounded && (clip === 'idle' || clip === 'walk' || clip === 'run')) {
      const legLen = this._legLength || 0.9;
      const th = (typeof this.terrainHeight === 'function') ? this.terrainHeight : () => 0;
      const cycle = t * (clip === 'walk' ? 6 : 10) * statSpeed;
      for (const l of legs) {
        // Leave the returning foot clear of the ground during the swing phase.
        if (clip !== 'idle' && Math.cos(cycle + (l.userData.phase || 0)) < 0) continue;
        for (let it = 0; it < 3; it++) {
          const foot = new THREE.Vector3(0, -legLen, 0).applyQuaternion(l.quaternion).add(l.position);
          foot.add(this.root.position);
          const targetY = th(foot.x, foot.z);
          const err = foot.y - targetY;
          if (Math.abs(err) < 0.005) break;
          const deriv = legLen * Math.sin(l.rotation.x);
          l.rotation.x -= (err * 0.6) / (Math.sign(deriv || 1) * Math.max(0.05, Math.abs(deriv)));
          l.rotation.x = Math.max(-1.1, Math.min(1.1, l.rotation.x));
        }
      }
    }

    // Flinch on hit.
    if (this._hitTimer > 0) {
      this._hitTimer = Math.max(0, this._hitTimer - dt);
      const f = this._hitTimer / 0.4;
      if (body) body.scale.setScalar(1 - 0.08 * f);
      if (head) head.rotation.x = -0.3 * f;
    } else if (body) {
      body.scale.setScalar(1);
    }

    // Footstep sounds on walk/run.
    if (clip === 'walk' || clip === 'run') {
      this._stepTimer += dt;
      const interval = clip === 'run' ? 0.22 : 0.35;
      if (this._stepTimer >= interval) {
        this._stepTimer = 0;
        stepSound();
      }
    } else {
      this._stepTimer = 0;
    }
    // Jump sound on transition into jump/fly.
    if (clip !== this._prevClip && (clip === 'jump' || clip === 'fly')) {
      jumpSound();
    }
    this._prevClip = clip;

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