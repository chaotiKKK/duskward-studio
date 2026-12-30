import * as THREE from 'three';
import { POND, pathX, groundHeight } from './terrain.js';
import { pickPlayAction } from '../creatures/moods.js';
import { idleClipId } from '../creatures/clips.js';
import { buildCreature } from '../creatures/builder.js';

const _f = new THREE.Vector3();
const _vel0 = new THREE.Vector3();
const _pv1 = new THREE.Vector3();
const _pv2 = new THREE.Vector3();
const _pv3 = new THREE.Vector3();

// Enemy kinds for play mode. Each one is a real modular creature with its own stats.
export const ENEMY_TYPES = [
  { id: 'bramble', name: 'Bramble imp', color: '#3f7d4a', surface: 'scales', bodySize: 0.85, legs: 4, arms: 2, wings: 'none', horns: 'small', tail: 'short', speed: 1.5, health: 36, damage: 7, homeZ: 0, homeOff: 4.2 },
  { id: 'ember', name: 'Ember hound', color: '#b0233a', surface: 'scales', bodySize: 1.0, legs: 4, arms: 2, wings: 'none', horns: 'large', tail: 'long', speed: 1.65, health: 48, damage: 9, homeZ: -12, homeOff: -4.0 },
  { id: 'dusk', name: 'Dusk wraith', color: '#6a4bb0', surface: 'fur', bodySize: 0.95, legs: 2, arms: 2, wings: 'large', horns: 'small', tail: 'long', speed: 1.85, health: 40, damage: 8, homeZ: -24, homeOff: 4.4 },
];

// Clip ids that count as an attack. Only these clips send out a hit pulse.
// Rest, greeting, gesture and movement clips never deal damage.
export const ATTACK_CLIPS = new Set(['attack', 'strike', 'fire', 'shriek', 'beam', 'roar', 'pounce', 'burst', 'hit']);

export function isAttackAction(id) {
  return !!id && ATTACK_CLIPS.has(id);
}

// Damage of a player action, scaled by the creature attack stat.
export function playerAttackDamage(stats = {}) {
  const atk = Math.max(0.5, Number(stats.attack) || 1);
  return Math.round(12 * atk);
}

// Damage of an enemy hit, scaled by the enemy attack stat.
export function enemyDamage(base, attack = 1) {
  const atk = Math.max(0.5, Number(attack) || 1);
  return Math.round((Number(base) || 7) * atk);
}

export class PlayWorldMixin {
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
    this.runFailed = false;
    this.runActive = true;
    if (this.shardGroup) this.shardGroup.visible = true;
  }

  layoutHazards(swimmer) {
    // Clean up previous hazards.
    if (this.hazardGroup) { this.scene.remove(this.hazardGroup); this.hazardGroup = null; }
    for (const e of this.enemies) { this.scene.remove(e.group); e.creature?.dispose?.(); }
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
      this.hazards.push({ mesh: spike, pos: new THREE.Vector3(x, y, z), radius: 0.6, damage: 15, kind: 'spike' });
    }
    // Visible dark pits on the trail: fall in and you lose health.
    const pitGeo = new THREE.CircleGeometry(0.95, 24);
    pitGeo.rotateX(-Math.PI / 2);
    const rimGeo = new THREE.TorusGeometry(0.95, 0.09, 6, 24);
    rimGeo.rotateX(Math.PI / 2);
    const pitMat = new THREE.MeshStandardMaterial({ color: 0x0e0a08, roughness: 0.96, metalness: 0 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x4a3f36, roughness: 0.9, metalness: 0.02 });
    for (const [z, off] of [[3.2, -1.15], [-15.2, 1.2], [-33.2, -1.05]]) {
      const x = pathX(z) + off;
      const y = groundHeight(x, z);
      const pit = new THREE.Group();
      const disc = new THREE.Mesh(pitGeo, pitMat);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.y = 0.03;
      pit.add(disc, rim);
      pit.position.set(x, y + 0.055, z);
      group.add(pit);
      this.hazards.push({ mesh: pit, pos: new THREE.Vector3(x, y, z), radius: 0.95, damage: 10, kind: 'pit' });
    }
    // Enemy creatures that guard the trail.
    for (const ty of ENEMY_TYPES) {
      const creature = buildCreature({
        name: ty.name, color: ty.color, surface: ty.surface, bodySize: ty.bodySize,
        legs: ty.legs, arms: ty.arms, wings: ty.wings, horns: ty.horns, tail: ty.tail,
      });
      creature.setClip('idle');
      const g = creature.root;
      const hx = pathX(ty.homeZ) + ty.homeOff, hz = ty.homeZ;
      g.position.set(hx, groundHeight(hx, hz), hz);
      this.scene.add(g);
      this.enemies.push({
        type: ty.id, name: ty.name, group: g, creature,
        speed: ty.speed, radius: 0.72 + ty.bodySize * 0.4,
        attackTimer: 0, mood: 'fierce',
        health: ty.health, maxHealth: ty.health, damageBase: ty.damage,
        home: new THREE.Vector3(hx, 0, hz),
        dead: false, deadTimer: 0, hitTimer: 0,
      });
    }
    this.scene.add(group);
    this.hazardGroup = group;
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
    adapter.group.rotation.z = 0;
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
    this.attackPending = null;
    this.attackHitTimer = 0;
    this.dead = false;
    this.deathTimer = 0;
    this.maxHealth = (adapter.creature && adapter.creature._maxHealth) || 100;
    this.health = this.maxHealth;
    if (adapter.creature) {
      adapter.creature.revive?.();
      if (typeof adapter.creature._health === 'number') adapter.creature._health = this.maxHealth;
    }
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
    for (const e of this.enemies) { this.scene.remove(e.group); e.creature?.dispose?.(); }
    this.hazards = []; this.enemies = [];
    if (this.adapter) this.scene.remove(this.adapter.group);
    this.adapter = null;
    this.runActive = false;
    this.dead = false;
    this.deathTimer = 0;
    this.runFailed = false;
    this.attackPending = null;
    this.attackHitTimer = 0;
    this.health = this.maxHealth;
    if (this.shardGroup) this.shardGroup.visible = false;
    this.keys.forward = this.keys.back = this.keys.left = this.keys.right = this.keys.sprint = false;
  }

  damagePlayer(amount) {
    if (this.dead) return;
    const dmg = Math.max(1, Math.round(Number(amount) || 1));
    this.health = Math.max(0, this.health - dmg);
    const c = this.adapter && this.adapter.creature;
    if (c) {
      if (typeof c.takeHit === 'function') c.takeHit(dmg);
      else if (typeof c._health === 'number') c._health = this.health;
    }
    this.onPlayerEvent?.('hit', { health: this.health, max: this.maxHealth, amount: dmg });
    if (this.health <= 0) {
      // Health reached 0: end the run. The timer stops and the player restarts by hand.
      this.dead = true;
      this.deathTimer = 0;
      this.player.speed = 0;
      this.player.vel.set(0, 0, 0);
      this.attackPending = null;
      this.attackHitTimer = 0;
      if (!this.runDone) {
        this.runTime = this.runElapsed();
        this.runFailed = true;
      }
      this.runActive = false;
      this.runDone = true;
      if (c && typeof c.die === 'function') c.die();
      if (c && c.currentClip) c.currentClip = 'idle';
      this.onPlayerEvent?.('death', { time: this.runTime, shards: this.shardsCollected, total: this.shardTotal });
    }
  }

  forward(h) { return _f.set(Math.sin(h), 0, Math.cos(h)); }

  triggerAction() {
    const a = this.adapter;
    if (!a || this.dead) return null;
    if (this.actionTimer > 0) return null;
    const act = pickPlayAction(a, a.recipe);
    if (!act) return null;
    a.playAction(act.id);
    if (a.kind === 'custom') this.currentMoveClip = act.id;
    this.actionTimer = act.duration;
    if (isAttackAction(act.id)) {
      const stats = (a.creature && a.creature._stats) || {};
      this.attackPending = { damage: playerAttackDamage(stats), radius: 2.4, clip: act.id };
      this.attackHitTimer = 0.24;
    }
    return act.id;
  }

  // Apply the queued hit pulse of a player action to enemies in reach.
  applyPlayerHit(pending) {
    const pl = this.player;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.group.position.x - pl.pos.x, dz = e.group.position.z - pl.pos.z;
      const d = Math.hypot(dx, dz);
      if (d <= pending.radius + e.radius * 0.4) this.damageEnemy(e, pending.damage, pl.pos);
    }
  }

  damageEnemy(e, amount, fromPos) {
    if (e.dead) return;
    const dmg = Math.max(1, Math.round(Number(amount) || 1));
    e.health = Math.max(0, e.health - dmg);
    e.hitTimer = 0.35;
    if (e.creature && typeof e.creature.takeHit === 'function') e.creature.takeHit(dmg);
    if (fromPos) {
      const dx = e.group.position.x - fromPos.x, dz = e.group.position.z - fromPos.z;
      const d = Math.hypot(dx, dz) || 1;
      e.group.position.x += (dx / d) * 0.9;
      e.group.position.z += (dz / d) * 0.9;
    }
    this.onPlayerEvent?.('enemy-hit', { name: e.name, health: e.health, max: e.maxHealth });
    if (e.health <= 0) {
      e.dead = true;
      e.deadTimer = 3.2;
      e.attackTimer = 0;
      if (e.creature && typeof e.creature.die === 'function') e.creature.die();
      this.onPlayerEvent?.('enemy-down', { name: e.name });
    }
  }

  respawnEnemy(e) {
    const h = e.home;
    const jitter = (Math.random() - 0.5) * 1.2;
    e.group.position.set(h.x + jitter, groundHeight(h.x + jitter, h.z), h.z);
    e.group.rotation.z = 0;
    e.dead = false;
    e.deadTimer = 0;
    e.health = e.maxHealth;
    e.hitTimer = 0;
    e.attackTimer = 0;
    e._lastHit = 0;
    if (e.creature) {
      e.creature.revive?.();
      e.creature.setClip('idle');
    }
    this.onPlayerEvent?.('enemy-respawn', { name: e.name });
  }

  updateEnemy(e, dt, pl) {
    if (e.dead) {
      e.deadTimer -= dt;
      if (e.creature) e.creature.update(dt);
      if (e.deadTimer <= 0) this.respawnEnemy(e);
      return;
    }
    const ex = e.group.position.x, ez = e.group.position.z;
    const dx = pl.pos.x - ex, dz = pl.pos.z - ez;
    const d = Math.hypot(dx, dz);
    const active = !this.dead && !pl.isSwimmer && d < 20;
    let vx = 0, vz = 0;
    if (active && d > 0.01) {
      if (d > e.radius * 0.75) { vx = (dx / d) * e.speed; vz = (dz / d) * e.speed; }
    } else {
      // Pathing: walk back toward the home point along the trail.
      const hx = e.home.x - ex, hz = e.home.z - ez, hd = Math.hypot(hx, hz);
      if (hd > 0.4) { vx = (hx / hd) * e.speed * 0.35; vz = (hz / hd) * e.speed * 0.35; }
    }
    // Keep enemies apart so they do not stack.
    for (const o of this.enemies) {
      if (o === e || o.dead) continue;
      const ox = ex - o.group.position.x, oz = ez - o.group.position.z, od = Math.hypot(ox, oz);
      if (od > 1e-4 && od < 1.6) { vx += (ox / od) * 0.8; vz += (oz / od) * 0.8; }
    }
    let nx = ex + vx * dt, nz = ez + vz * dt;
    // Keep enemies inside the trail corridor and out of the pond.
    const px = pathX(nz);
    const off = nx - px;
    if (off > 5.6) nx = px + 5.6; else if (off < -5.6) nx = px - 5.6;
    nz = THREE.MathUtils.clamp(nz, -46, 15.5);
    const pdx = nx - POND.x, pdz = nz - POND.z, pd = Math.hypot(pdx, pdz), prad = POND.r + 0.8;
    if (pd < prad) { nx = POND.x + (pdx / (pd || 0.01)) * prad; nz = POND.z + (pdz / (pd || 0.01)) * prad; }
    // Do not walk through the player.
    if (active && d > 0.01) {
      const ndx = pl.pos.x - nx, ndz = pl.pos.z - nz, nd = Math.hypot(ndx, ndz);
      if (nd < e.radius && nd > 0.01) { nx = pl.pos.x - (ndx / nd) * e.radius; nz = pl.pos.z - (ndz / nd) * e.radius; }
    }
    e.group.position.set(nx, groundHeight(nx, nz), nz);
    const moving = Math.hypot(vx, vz) > 0.05;
    // Attack animation: play the attack clip, then return to walk or idle.
    if (e.attackTimer > 0) {
      e.attackTimer = Math.max(0, e.attackTimer - dt);
      if (e.attackTimer <= 0 && e.creature) e.creature.setClip(moving ? 'walk' : 'idle');
    } else if (e.creature) {
      const want = moving ? 'walk' : 'idle';
      if (e.creature.currentClip !== want) e.creature.setClip(want);
    }
    // Face the player when close, otherwise face the walk direction.
    if (active && d > 0.01) e.group.rotation.y = Math.atan2(dx, dz);
    else if (moving) e.group.rotation.y = Math.atan2(vx, vz);
    if (e.creature) e.creature.update(dt);
    // Contact attack: damage scales with the enemy attack stat.
    if (active && d < e.radius) {
      if (!e._lastHit || (this.clock - e._lastHit) > 1.0) {
        e._lastHit = this.clock;
        e.attackTimer = 0.9;
        if (e.creature) e.creature.setClip('attack', { restart: true });
        const atk = (e.creature && e.creature._stats && e.creature._stats.attack) || 1;
        this.damagePlayer(enemyDamage(e.damageBase, atk));
        // Knockback: push the player away from the enemy.
        if (d > 0.01 && !this.dead) {
          pl.pos.x += (dx / d) * 1.2;
          pl.pos.z += (dz / d) * 1.2;
          pl.speed = 0;
        }
      }
    }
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
    let f = this.forward(pl.heading);
    if (this.dead) {
      // Dead: the run is over. Movement stays off until the player restarts.
      pl.speed = 0;
      pl.vel.set(0, 0, 0);
    } else {
      const turn = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
      const fwd = (keys.forward ? 1 : 0) - (keys.back ? 1 : 0);
      pl.heading += turn * dt * (pl.isSwimmer ? 1.9 : 2.35) * (pl.speed < -0.1 ? -1 : 1);
      const target = fwd > 0 ? pl.maxSpeed * (keys.sprint ? 1 : 0.56) : fwd < 0 ? -pl.maxSpeed * 0.3 : 0;
      pl.speed += (target - pl.speed) * Math.min(1, dt * (Math.abs(target) > Math.abs(pl.speed) ? 3.2 : 4.5));
      if (Math.abs(pl.speed) < 0.02) pl.speed = 0;
      f = this.forward(pl.heading);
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
    }

    // Hazards: spikes and pits deal damage on contact.
    if (!this.dead) {
      for (const h of this.hazards) {
        const d = Math.hypot(pl.pos.x - h.pos.x, pl.pos.z - h.pos.z);
        if (d < h.radius) {
          if (!h._lastHit || (this.clock - h._lastHit) > 1.0) {
            h._lastHit = this.clock;
            this.damagePlayer(h.damage || 10);
          }
        }
      }
    }
    // Enemies: chase the player, path around the trail, and deal damage on contact.
    for (const e of this.enemies) this.updateEnemy(e, dt, pl);

    // Player action hit pulse (attack, strike, roar and other actions).
    if (this.attackHitTimer > 0 && !this.dead) {
      this.attackHitTimer -= dt;
      if (this.attackHitTimer <= 0 && this.attackPending) {
        this.applyPlayerHit(this.attackPending);
        this.attackPending = null;
      }
    }

    // rune shard hunt
    if (this.runActive && !this.runDone && !this.dead) {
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
      if (this.actionTimer <= 0 && !this.dead) {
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
      if (!this.dead) this.currentMoveClip = this.pickMoveClip(a, Math.abs(pl.speed));
    }

    // chase camera
    const speedK = Math.min(1, Math.abs(pl.speed) / pl.maxSpeed);
    if (pl.isSwimmer) {
      const back = _pv1.set(Math.sin(pl.heading), 0, Math.cos(pl.heading)).multiplyScalar(-2.9);
      _pv2.set(pl.pos.x + back.x, POND.waterY + 2.6 + speedK * 0.4, pl.pos.z + back.z);
      _pv3.set(pl.pos.x + f.x * 1.8, POND.waterY + 0.1, pl.pos.z + f.z * 1.8);
    } else {
      const dist = this.chaseDist + speedK * 0.7;
      _pv2.set(pl.pos.x - f.x * dist, pl.pos.y + this.chaseHeight + 0.35, pl.pos.z - f.z * dist);
      _pv3.set(pl.pos.x + f.x * 2.2, pl.pos.y + 0.55 + Math.min(1.2, pl.radius * 0.45), pl.pos.z + f.z * 2.2);
      const gh = groundHeight(_pv2.x, _pv2.z);
      if (_pv2.y < gh + 1.1) _pv2.y = gh + 1.1;
    }
    const k = 1 - Math.exp(-dt * 3.8);
    this.camPos.lerp(_pv2, k);
    this.camLook.lerp(_pv3, 1 - Math.exp(-dt * 5.2));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }
}
